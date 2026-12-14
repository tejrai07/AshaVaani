import { CATEGORIES } from './constants';
import type { VisitRecord } from '../types/clinical';

export function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatVitalPills(r: VisitRecord): string[] {
  const pills: string[] = [];
  if (r.category === 'maternal') {
    if (r.gestation_months) pills.push(`${r.gestation_months}m ANC`);
    if (r.postnatal_days) pills.push(`PNC Day ${r.postnatal_days}`);
    if (r.bp_systolic && r.bp_diastolic) pills.push(`${r.bp_systolic}/${r.bp_diastolic} mmHg`);
    if (r.hb) pills.push(`Hb ${r.hb}`);
  } else if (r.category === 'child') {
    if (r.age_text) pills.push(r.age_text);
    if (r.weight_kg) pills.push(`${r.weight_kg} kg`);
    if (r.temp_f) pills.push(`${r.temp_f} °F`);
    if (r.vaccine_status) pills.push(r.vaccine_status);
  } else if (r.category === 'ncd') {
    if (r.rbs) pills.push(`RBS ${r.rbs} mg/dL`);
    if (r.bp_systolic && r.bp_diastolic) pills.push(`${r.bp_systolic}/${r.bp_diastolic} mmHg`);
    if (r.age_text) pills.push(r.age_text);
  } else {
    if (r.temp_f) pills.push(`${r.temp_f} °F`);
    if (r.spo2_pct) pills.push(`SpO2 ${r.spo2_pct}%`);
    if (r.fever_days) pills.push(`${r.fever_days}d fever`);
  }
  return pills;
}

export function buildPhcReferralText(r: VisitRecord): string {
  const cat = CATEGORIES[r.category] || CATEGORIES.general;
  const vitals = formatVitalPills(r).join(' | ') || 'See notes';
  return [
    'URGENT CLINICAL REFERRAL — ASHA-VAANI',
    '--------------------------------------',
    `Record ID : ${r.id}`,
    `Section   : ${cat.label}`,
    `Patient   : ${r.patient_name}`,
    `Location  : ${r.ward}`,
    `Vitals    : ${vitals}`,
    `Triage    : ${r.risk_level} — ${r.risk_reason}`,
    `Findings  : ${(r.symptoms || []).join(', ') || 'None'}`,
    `Supplies  : ${(r.stock_needed || []).join(', ') || r.med_adherence || 'None'}`,
    `Logged At : ${formatTimeShort(r.recorded_at)}`,
    `48h Review: ${formatTimeShort(r.followup_due)}`,
    '--------------------------------------',
    'Requested : Priority PHC Medical Officer review.',
  ].join('\n');
}

export function downloadFilteredCsv(rowsData: VisitRecord[], filterTag: string): boolean {
  if (rowsData.length === 0) return false;

  const headers = [
    'Record_ID',
    'Clinical_Section',
    'Patient_Name',
    'Ward',
    'Age',
    'Gestation_Months',
    'Postnatal_Days',
    'BP_Systolic_mmHg',
    'BP_Diastolic_mmHg',
    'Hemoglobin_gdL',
    'Blood_Sugar_mgdL',
    'Weight_kg',
    'Temp_F',
    'SpO2_Pct',
    'Fever_Days',
    'Immunization_Status',
    'Medication_Adherence',
    'Symptoms',
    'Supplies_Needed',
    'Risk_Classification',
    'Risk_Notes',
    'Sync_Status',
    'Recorded_At_ISO',
    'FollowUp_ISO',
  ];

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];

  rowsData.forEach((r) => {
    lines.push(
      [
        r.id,
        CATEGORIES[r.category]?.label || r.category,
        r.patient_name,
        r.ward,
        r.age_text || '',
        r.gestation_months ?? '',
        r.postnatal_days ?? '',
        r.bp_systolic ?? '',
        r.bp_diastolic ?? '',
        r.hb ?? '',
        r.rbs ?? '',
        r.weight_kg ?? '',
        r.temp_f ?? '',
        r.spo2_pct ?? '',
        r.fever_days ?? '',
        r.vaccine_status || '',
        r.med_adherence || '',
        (r.symptoms || []).join('; '),
        (r.stock_needed || []).join('; '),
        r.risk_level,
        r.risk_reason || '',
        r.syncStatus,
        r.recorded_at,
        r.followup_due,
      ]
        .map(esc)
        .join(',')
    );
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const tag = filterTag === 'all' ? 'All_Sections' : filterTag;
  a.href = url;
  a.download = `ASHA-Vaani_${tag}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
