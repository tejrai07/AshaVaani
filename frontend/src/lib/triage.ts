import type {
  ClinicalExtraction,
  DraftClinicalRecord,
  MissingField,
  RiskLevel,
  TriageIssue,
} from '../types/clinical';

export function evaluateClinicalTriage(
  record: ClinicalExtraction & {
    raw_transcript?: string;
    confidence?: number;
    engine_used?: string;
  }
): DraftClinicalRecord {
  const missing_fields: MissingField[] = [];
  const confidence_issues: TriageIssue[] = [];
  const confidence = record.confidence ?? 1.0;

  if (!record.patient_name || record.patient_name.trim().length < 2) {
    missing_fields.push({ field: 'patient_name', label: 'Patient Name' });
  }

  // Plausibility Guard for BP: dia >= sys, sys < 60 or > 260, dia < 30 or > 150
  if (record.bp_systolic !== null && record.bp_diastolic !== null) {
    const s = record.bp_systolic;
    const d = record.bp_diastolic;
    if (d >= s || s < 60 || s > 260 || d < 30 || d > 150) {
      let sugDia = d;
      if (d >= 150 && d <= 199) sugDia = d - 100;
      else if (d >= s) sugDia = Math.max(60, Math.min(95, s - 40));
      confidence_issues.push({
        field: 'bp',
        label: 'Blood Pressure',
        reason: `BP ${s}/${d} mmHg is clinically implausible (systolic 60-260, diastolic 30-150, diastolic < systolic).`,
        suggested_a: s,
        suggested_b: sugDia,
      });
    }
  } else if ((record.bp_systolic === null) !== (record.bp_diastolic === null)) {
    confidence_issues.push({
      field: 'bp',
      label: 'Blood Pressure',
      reason: 'Both systolic and diastolic BP values are required.',
    });
  }

  if (record.gestation_months !== null && (record.gestation_months < 1 || record.gestation_months > 10)) {
    confidence_issues.push({
      field: 'gestation_months',
      label: 'Gestation Months',
      reason: `Gestation ${record.gestation_months} months is outside valid pregnancy range (1-10).`,
    });
  }

  if (record.rbs !== null && (record.rbs < 25 || record.rbs > 700)) {
    confidence_issues.push({
      field: 'rbs',
      label: 'Blood Sugar',
      reason: `Blood Sugar ${record.rbs} mg/dL is outside valid glucometer range (25-700).`,
    });
  }

  if (record.temp_f !== null && (record.temp_f < 94 || record.temp_f > 108)) {
    confidence_issues.push({
      field: 'temp_f',
      label: 'Temperature',
      reason: `Temperature ${record.temp_f} °F is outside clinical range (94-108 °F).`,
    });
  }

  if (record.spo2_pct !== null && (record.spo2_pct < 50 || record.spo2_pct > 100)) {
    confidence_issues.push({
      field: 'spo2_pct',
      label: 'SpO2',
      reason: `SpO2 ${record.spo2_pct}% is outside valid pulse oximeter range (50-100%).`,
    });
  }

  if (record.hb !== null && (record.hb < 2.0 || record.hb > 20.0)) {
    confidence_issues.push({
      field: 'hb',
      label: 'Hemoglobin',
      reason: `Hemoglobin ${record.hb} g/dL is outside valid range (2.0-20.0 g/dL).`,
    });
  }

  if (confidence < 0.8) {
    confidence_issues.push({
      field: 'confidence',
      label: 'Voice Confidence',
      reason: `Speech recognition confidence (${confidence.toFixed(2)}) is below 0.80; verify extracted vitals.`,
    });
  }

  if (record.category === 'maternal' && record.bp_systolic === null && record.bp_diastolic === null) {
    missing_fields.push({ field: 'bp', label: 'Blood Pressure (BP)' });
  }

  let risk_level: RiskLevel = 'NORMAL';
  let risk_reason = 'Vitals within safe range for routine community follow-up.';
  let followup_hours = record.category === 'ncd' ? 72 : 48;

  if (confidence_issues.length > 0 || missing_fields.length > 0) {
    risk_level = 'VERIFY';
    risk_reason = confidence_issues[0]?.reason || `Missing ${missing_fields[0]?.label}.`;
    followup_hours = 24;
  } else {
    const symLower = (record.symptoms || []).join(' ').toLowerCase();

    if (record.category === 'maternal') {
      const highBP =
        (record.bp_systolic !== null && record.bp_systolic >= 140) ||
        (record.bp_diastolic !== null && record.bp_diastolic >= 90);
      const bleeding = /bleeding/.test(symLower);
      const severeAnemia = record.hb !== null && record.hb < 7.0;

      const reasons: string[] = [];
      if (highBP) {
        const hasEdema = /edema|headache|blurred/.test(symLower);
        reasons.push(
          `Preeclampsia Alert: BP ${record.bp_systolic}/${record.bp_diastolic} mmHg (>= 140/90)${
            hasEdema ? ' with danger symptoms' : ''
          }`
        );
      }
      if (bleeding) {
        reasons.push('Obstetric Bleeding Alert: Vaginal bleeding reported');
      }
      if (severeAnemia) {
        reasons.push(`Severe Anemia Alert (PMSMA): Hemoglobin ${record.hb} g/dL (< 7.0 g/dL)`);
      }

      if (reasons.length > 0) {
        risk_level = 'HIGH_RISK';
        risk_reason = `${reasons.join(' · ')}.`;
        followup_hours = 24;
      } else {
        risk_reason = 'ANC/PNC vitals stable. Continue routine MCP card schedule.';
      }
    } else if (record.category === 'child') {
      const highFever = record.temp_f !== null && record.temp_f >= 102.0;
      const dangerSigns = /fast breathing|unable to feed|lethargy|severe dehydration|bleeding/.test(symLower);
      if (highFever || dangerSigns) {
        risk_level = 'HIGH_RISK';
        followup_hours = 24;
        risk_reason = highFever
          ? `Pediatric High Fever Alert: Temp ${record.temp_f} °F (>= 102 °F).`
          : 'Pediatric IMNCI Danger Sign detected. Immediate PHC referral required.';
      } else {
        risk_reason = record.vaccine_status
          ? `HBNC routine care logged. Immunization note: ${record.vaccine_status}.`
          : 'No IMNCI danger signs. Continue ORS/home care and 48h check.';
      }
    } else if (record.category === 'ncd') {
      const highBP =
        (record.bp_systolic !== null && record.bp_systolic >= 140) ||
        (record.bp_diastolic !== null && record.bp_diastolic >= 90);
      const highSugar = record.rbs !== null && record.rbs >= 200;
      const hypoSugar = record.rbs !== null && record.rbs < 70;

      if (highBP || highSugar || hypoSugar) {
        risk_level = 'HIGH_RISK';
        followup_hours = 24;
        const parts: string[] = [];
        if (highSugar) parts.push(`Uncontrolled Hyperglycemia (RBS ${record.rbs} mg/dL >= 200)`);
        if (hypoSugar) parts.push(`Hypoglycemia Alert (RBS ${record.rbs} mg/dL < 70)`);
        if (highBP) parts.push(`Hypertension Alert (BP ${record.bp_systolic}/${record.bp_diastolic} mmHg >= 140/90)`);
        risk_reason = `NP-NCD Urgent Referral: ${parts.join(' & ')}.`;
      } else {
        risk_reason = 'NP-NCD chronic follow-up recorded; monitor adherence and refill.';
      }
    } else {
      const highFever = record.temp_f !== null && record.temp_f >= 102.0;
      const hypoxia = record.spo2_pct !== null && record.spo2_pct < 94;
      const prolongedFever = record.fever_days !== null && record.fever_days >= 5;
      const vectorWarning = /rash|bleeding|chills/.test(symLower);

      if (highFever || hypoxia || prolongedFever || (record.temp_f !== null && record.temp_f >= 101 && vectorWarning)) {
        risk_level = 'HIGH_RISK';
        followup_hours = 24;
        const reasons: string[] = [];
        if (hypoxia) reasons.push(`Hypoxia (SpO2 ${record.spo2_pct}% < 94%)`);
        if (highFever) reasons.push(`High Fever (${record.temp_f} °F >= 102 °F)`);
        if (prolongedFever) reasons.push(`Prolonged Fever (${record.fever_days} days)`);
        if (vectorWarning) reasons.push('Possible Dengue/Malaria warning signs');
        risk_reason = `Urgent PHC Assessment: ${reasons.join(' · ')}.`;
      } else {
        risk_reason = 'General OPD visit logged; advise hydration and 48h review.';
      }
    }
  }

  return {
    ...record,
    ward: record.ward || 'Ward Unspecified',
    raw_transcript: record.raw_transcript || '',
    confidence,
    engine_used: record.engine_used || 'On-Device Offline Engine',
    missing_fields,
    confidence_issues,
    risk_level,
    risk_reason,
    followup_hours,
  };
}
