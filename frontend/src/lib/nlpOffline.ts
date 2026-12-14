import type {
  ClinicalCategory,
  ClinicalExtraction,
  DraftClinicalRecord,
  MappedTerm,
} from '../types/clinical';

const ORDINAL_MONTHS: Record<string, number> = {
  pehla: 1, pahila: 1, pratham: 1, ondraam: 1,
  doosra: 2, dusra: 2, dwitiya: 2, irandaam: 2,
  teesra: 3, tisra: 3, tritiya: 3, moondraam: 3,
  chautha: 4, choutha: 4, chaturtha: 4, naangaam: 4,
  paanchwan: 5, panchwa: 5, pachva: 5, pancham: 5, aindhaam: 5,
  chhatha: 6, chhatwan: 6, sahava: 6, shashtha: 6, aaraam: 6,
  saatwan: 7, satwan: 7, satva: 7, saatam: 7, saptam: 7, ezhaam: 7,
  aathwan: 8, athwan: 8, athva: 8, astam: 8, ettaam: 8,
  nauwan: 9, navva: 9, nabam: 9, onbadhaam: 9,
  daswan: 10, dahava: 10, dasam: 10,
};

const SPOKEN_COUNT_WORDS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, chaudah: 14,
};

function normalizeIndicDigits(input: string): string {
  // Convert Devanagari (०-९), Odia (୦-୯), and Tamil (௦-௯) numerals to ASCII 0-9
  return input
    .replace(/[\u0966-\u096F]/g, (c) => String(c.charCodeAt(0) - 0x0966))
    .replace(/[\u0B66-\u0B6F]/g, (c) => String(c.charCodeAt(0) - 0x0b66))
    .replace(/[\u0BE6-\u0BEF]/g, (c) => String(c.charCodeAt(0) - 0x0be6));
}

export function parseUniversalDeterministic(rawTranscript: string): ClinicalExtraction {
  const text = normalizeIndicDigits((rawTranscript || '').trim());
  const lower = text.toLowerCase();
  const mapped_terms: MappedTerm[] = [];
  const symptoms: string[] = [];
  const stock_needed: string[] = [];
  const vaccines: string[] = [];

  // 1. Patient Name
  let patient_name: string | null = null;
  const explicitName = text.match(
    /(?:naam|name|patient)\s*(?:hai|is|aahe|:)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)/i
  );
  if (explicitName) {
    patient_name = explicitName[1].replace(/\b(hai|aahe|ward|umar|bp)\b/gi, '').trim();
  } else {
    const lead = text.split(/,|\bward\b|\bumar\b|\bage\b|\bbp\b|\bsugar\b/i)[0].trim();
    const cleaned = lead.replace(/^(patient|naam|mrs\.?|mr\.?|smt\.?)\s+/i, '').trim();
    if (cleaned && cleaned.length >= 2 && !/\d/.test(cleaned) && cleaned.split(/\s+/).length <= 3) {
      patient_name = cleaned;
    }
  }
  if (patient_name) {
    patient_name = patient_name.replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // 2. Ward
  let ward: string | null = null;
  const wardMatch = text.match(/ward\s*(?:no\.?|number)?\s*(\d+[A-Za-z]?)/i);
  if (wardMatch) ward = `Ward ${wardMatch[1]}`;

  // 3. Age vs Gestation Months vs Postnatal Days
  let gestation_months: number | null = null;
  let postnatal_days: number | null = null;
  let age_text: string | null = null;

  const childAgeMonthMatch = lower.match(
    /(\d{1,2})\s*(?:mahine|mahina|month|months)\s*(?:ka|ki|ke)?\s*(?:bacha|baccha|bachchi|baby|child|shishu)/i
  );
  if (childAgeMonthMatch) {
    age_text = `${childAgeMonthMatch[1]} months`;
    mapped_terms.push({
      raw: childAgeMonthMatch[0],
      clinical: `Infant Age ${childAgeMonthMatch[1]} months`,
    });
  }

  const ageYearsMatch =
    lower.match(/(?:umar|age|vay|bayasa|vayadhu)\s*(\d{1,3})\b/i) ||
    lower.match(/(\d{1,2})\s*(?:saal|sal|years|yrs|varsha)\s*(?:ka|ki|ke)?/i);
  if (ageYearsMatch && !age_text) {
    age_text = `${parseInt(ageYearsMatch[1], 10)} yrs`;
  }

  const pncMatch = lower.match(/(?:delivery|prasav|postnatal|pnc)[^,\n]{0,20}?(\d{1,2})\s*(?:din|day|days)/i);
  if (pncMatch) {
    postnatal_days = parseInt(pncMatch[1], 10);
    mapped_terms.push({ raw: pncMatch[0], clinical: `Postnatal Day ${postnatal_days}` });
  }

  if (!childAgeMonthMatch) {
    for (const [w, num] of Object.entries(ORDINAL_MONTHS)) {
      const re = new RegExp(`\\b${w}\\b(?:\\s+(?:mahina|mahine|month|masa|maatham))?`, 'i');
      if (re.test(lower)) {
        gestation_months = num;
        mapped_terms.push({ raw: `${w} mahina`, clinical: `${num} Months Gestation` });
        break;
      }
    }
    if (gestation_months === null) {
      const gm = lower.match(
        /(?:garbh\w*|pregnan\w*|anc)?\s*(\d{1,2})\s*(?:th|wan|va)?\s*(?:mahina|mahine|month|months|masa|maatham)(?!\s*(?:ka|ki)\s*(?:bacha|baccha|child|baby))/i
      );
      if (gm && !/bacha|baccha|baby|tika|vaccine/i.test(lower)) {
        gestation_months = parseInt(gm[1], 10);
      }
    }
  }

  // 4. Blood Pressure
  let bp_systolic: number | null = null;
  let bp_diastolic: number | null = null;
  const bpMatch =
    text.match(/(?:bp|blood\s*pressure|b\.p\.?)\s*(?:hai|is|aahe|:)?\s*(\d{2,3})\s*(?:by|\/|over|bata|-|\s)\s*(\d{2,3})/i) ||
    text.match(/\b(\d{2,3})\s*(?:by|\/|over)\s*(\d{2,3})\b/i);
  if (bpMatch) {
    bp_systolic = parseInt(bpMatch[1], 10);
    bp_diastolic = parseInt(bpMatch[2], 10);
  }

  // 5. Blood Sugar
  let rbs: number | null = null;
  const sugarMatch = text.match(/(?:sugar|rbs|fbs|glucose|madhumeh)\s*(?:hai|is|aaya|aayi|:)?\s*(\d{2,3})/i);
  if (sugarMatch) {
    rbs = parseInt(sugarMatch[1], 10);
    mapped_terms.push({ raw: `sugar ${rbs}`, clinical: `RBS ${rbs} mg/dL` });
  }

  // 6. Hemoglobin
  let hb: number | null = null;
  const hbMatch = text.match(/(?:hb|hemoglobin|haemoglobin|khoon)\s*(?:hai|is|:)?\s*(\d{1,2}(?:\.\d)?)/i);
  if (hbMatch) {
    const val = parseFloat(hbMatch[1]);
    if (val >= 2 && val <= 20) hb = val;
  }

  // 7. Weight
  let weight_kg: number | null = null;
  const wtMatch =
    text.match(/(?:wazan|vajan|weight|bhar)\s*(?:hai|is|:)?\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:kilo|kg|kilogram)?/i) ||
    text.match(/(\d{1,2}(?:\.\d{1,2})?)\s*(?:kilo|kg)\b/i);
  if (wtMatch) {
    weight_kg = parseFloat(wtMatch[1]);
    mapped_terms.push({ raw: `${weight_kg} kilo`, clinical: `Weight ${weight_kg} kg` });
  }

  // 8. Temperature
  let temp_f: number | null = null;
  const tempMatch =
    text.match(/(?:bukhar|bukhaar|fever|taap|temperature|temp|jwara|kaichal)\s*(?:hai|is|:)?\s*(\d{2,3}(?:\.\d)?)/i) ||
    text.match(/(\d{2,3}\.\d)\s*(?:degree|f|°f)?/i);
  if (tempMatch) {
    const tVal = parseFloat(tempMatch[1]);
    if (tVal >= 94 && tVal <= 108) {
      temp_f = tVal;
      mapped_terms.push({ raw: `bukhar ${tVal}`, clinical: `Temp ${tVal} °F` });
    }
  }

  // 9. SpO2
  let spo2_pct: number | null = null;
  const spo2Match = text.match(/(?:oxygen|spo2|sp02|saturation|o2)\s*(?:hai|is|:)?\s*(\d{2,3})\s*(?:percent|%)?/i);
  if (spo2Match) {
    spo2_pct = parseInt(spo2Match[1], 10);
    mapped_terms.push({ raw: `oxygen ${spo2_pct}%`, clinical: `SpO2 ${spo2_pct}%` });
  }

  // 10. Fever duration
  let fever_days: number | null = null;
  const daysNumMatch = lower.match(/(\d{1,2})\s*(?:din|day|days)\s*(?:se|since)?/);
  if (daysNumMatch && !pncMatch) {
    fever_days = parseInt(daysNumMatch[1], 10);
  } else {
    for (const [w, num] of Object.entries(SPOKEN_COUNT_WORDS)) {
      const re = new RegExp(`\\b${w}\\s+(?:din|day|days)\\b`, 'i');
      if (re.test(lower)) {
        fever_days = num;
        mapped_terms.push({ raw: `${w} din`, clinical: `${num} Days Duration` });
        break;
      }
    }
  }

  // 11. Vaccine status
  let vaccine_status: string | null = null;
  if (/mr\s*(?:1|one)?\s*(?:tika|teeka|vaccine)?\s*(?:baki|baaki|due|pending)/i.test(lower)) {
    vaccine_status = 'MR-1 Due';
    vaccines.push('MR-1 Due');
    mapped_terms.push({ raw: 'MR tika baki hai', clinical: 'MR-1 Immunization Due' });
  } else if (/penta(?:valent)?[-\s]*([123])\s*(?:diya|laga|given)/i.test(lower)) {
    const m = lower.match(/penta(?:valent)?[-\s]*([123])/i);
    if (m) {
      vaccine_status = `Pentavalent-${m[1]} Given`;
      vaccines.push(vaccine_status);
    }
  } else if (/(?:tika|teeka|vaccine)\s*(?:baki|baaki|due)/i.test(lower)) {
    vaccine_status = 'Routine Vaccine Due';
    vaccines.push(vaccine_status);
    mapped_terms.push({ raw: 'tika baki', clinical: 'Immunization Due' });
  } else if (/(?:tika|teeka|vaccine)\s*(?:laga|diya|given|complete)/i.test(lower)) {
    vaccine_status = 'Immunization Administered';
    vaccines.push(vaccine_status);
  }

  // 12. Med adherence
  let med_adherence: string | null = null;
  const medOutMatch = text.match(
    /(metformin|amlodipine|telmisartan|insulin|bp\s+ki\s+goli|sugar\s+ki\s+goli)\s*(?:khatam|samapt|out\s+of\s+stock|nahi\s+hai|band)/i
  );
  if (medOutMatch) {
    const drug = medOutMatch[1].replace(/\b\w/g, (c) => c.toUpperCase());
    med_adherence = `${drug} out of stock`;
    stock_needed.push(`${drug} Refill`);
    mapped_terms.push({ raw: medOutMatch[0], clinical: `${drug} Out of Stock` });
  }

  // 13. Symptoms dictionary
  const symptomDict: Array<{ re: RegExp; clinical: string }> = [
    { re: /pairon\s+mein\s+sujan|pair\s+sujan|sujan|payala\s+suj|pada\s+phula|kaal\s+veekkam|edema|swelling/i, clinical: 'Pedal Edema' },
    { re: /chakkar|matha\s+ghura|mayakkam|dizziness|giddiness/i, clinical: 'Dizziness' },
    { re: /sar\s+dard|sir\s+dard|doke\s+dukhi|thalai\s+vali|headache/i, clinical: 'Headache' },
    { re: /dhundhla|andhera|blurred\s+vision/i, clinical: 'Blurred Vision' },
    { re: /dast|loose\s+motion|diarrhea|diarrhoea|jhada/i, clinical: 'Acute Diarrhea' },
    { re: /thand\s+lag|kampkampi|chills|rigors/i, clinical: 'Chills / Rigors' },
    { re: /tez\s+saans|saans\s+phool|fast\s+breathing|breathless/i, clinical: 'Fast Breathing' },
    { re: /doodh\s+nahi\s+pee|unable\s+to\s+feed|not\s+feeding/i, clinical: 'Unable to Feed' },
    { re: /susti|lethargy|behoshi/i, clinical: 'Lethargy' },
    { re: /dehydration|paani\s+ki\s+kami/i, clinical: 'Dehydration' },
    { re: /rash|daane|red\s+spots/i, clinical: 'Skin Rash' },
    { re: /vaginal\s+bleeding|khoon\s+behna|rakta\s*srab|bleeding/i, clinical: 'Vaginal Bleeding' },
    { re: /khansi|cough/i, clinical: 'Persistent Cough' },
  ];
  symptomDict.forEach((rule) => {
    const m = text.match(rule.re);
    if (m) {
      symptoms.push(rule.clinical);
      mapped_terms.push({ raw: m[0], clinical: rule.clinical });
    }
  });

  // 14. Supplies dictionary
  const stockDict: Array<{ re: RegExp; clinical: string }> = [
    { re: /laal\s+goli|lal\s+goli|iron\s+ki\s+goli|iron\s+tablet|ifa\b/i, clinical: 'IFA Iron Tablets' },
    { re: /ors\s*(?:diya|packet|chahiye)?/i, clinical: 'ORS Provided / Needed' },
    { re: /zinc/i, clinical: 'Zinc Tablets' },
    { re: /calcium|safed\s+goli/i, clinical: 'Calcium Tablets' },
    { re: /paracetamol|pcm/i, clinical: 'Paracetamol' },
  ];
  stockDict.forEach((rule) => {
    const m = text.match(rule.re);
    if (m && !stock_needed.includes(rule.clinical)) {
      stock_needed.push(rule.clinical);
      mapped_terms.push({ raw: m[0], clinical: rule.clinical });
    }
  });

  // 15. Auto-Category Routing
  let category: ClinicalCategory = 'general';
  const ageNum = ageYearsMatch ? parseInt(ageYearsMatch[1], 10) : null;
  if (
    gestation_months !== null ||
    postnatal_days !== null ||
    /garbh|pregnan|anc\b|pnc\b|laal\s+goli|iron\s+ki\s+goli|pairon\s+mein\s+sujan/i.test(lower)
  ) {
    category = 'maternal';
  } else if (
    childAgeMonthMatch ||
    vaccine_status !== null ||
    weight_kg !== null ||
    /bacha|baccha|baby|shishu|child|tika|teeka|ors\b/i.test(lower) ||
    (ageNum !== null && ageNum <= 5)
  ) {
    category = 'child';
  } else if (
    rbs !== null ||
    med_adherence !== null ||
    /sugar|diabetes|metformin|amlodipine|insulin|hypertension/i.test(lower) ||
    (bp_systolic !== null && ageNum !== null && ageNum >= 30)
  ) {
    category = 'ncd';
  }

  const seenMap = new Set<string>();
  const uniqueMapped = mapped_terms.filter((m) => {
    const k = m.clinical.toLowerCase();
    if (seenMap.has(k)) return false;
    seenMap.add(k);
    return true;
  });

  return {
    category,
    patient_name,
    ward,
    age_text,
    gestation_months,
    postnatal_days,
    bp_systolic,
    bp_diastolic,
    hb,
    rbs,
    weight_kg,
    temp_f,
    spo2_pct,
    fever_days,
    vaccine_status,
    med_adherence,
    vaccines,
    symptoms,
    stock_needed,
    mapped_terms: uniqueMapped,
  };
}

export function buildSpokenVitalSummary(d: DraftClinicalRecord): string {
  const parts: string[] = [];
  if (d.ward && d.ward !== 'Ward Unspecified') parts.push(d.ward);
  if (d.category === 'maternal') {
    if (d.gestation_months) parts.push(`mahina ${d.gestation_months}`);
    if (d.bp_systolic && d.bp_diastolic) parts.push(`BP ${d.bp_systolic} by ${d.bp_diastolic}`);
    if (d.hb) parts.push(`Hb ${d.hb}`);
  } else if (d.category === 'child') {
    if (d.age_text) parts.push(d.age_text);
    if (d.weight_kg) parts.push(`wazan ${d.weight_kg} kilo`);
    if (d.temp_f) parts.push(`bukhar ${d.temp_f}`);
    if (d.vaccine_status) parts.push(d.vaccine_status);
  } else if (d.category === 'ncd') {
    if (d.rbs) parts.push(`sugar ${d.rbs}`);
    if (d.bp_systolic && d.bp_diastolic) parts.push(`BP ${d.bp_systolic} by ${d.bp_diastolic}`);
  } else {
    if (d.temp_f) parts.push(`bukhar ${d.temp_f}`);
    if (d.spo2_pct) parts.push(`oxygen ${d.spo2_pct} percent`);
    if (d.fever_days) parts.push(`${d.fever_days} din`);
  }
  return parts.join(', ');
}

export type TargetedEditOutcome =
  | { handled: false }
  | { handled: true; action: 'commit'; openEscalate: boolean }
  | {
      handled: true;
      action: 'patched';
      nextDraft: DraftClinicalRecord;
      retryCount: number;
      shouldSpeak: boolean;
      toastMessage: string;
      toastTone: 'pine' | 'ochre';
      openKeypadField?: 'bp';
      spokenOverride?: string;
    };

export function parseTargetedVoiceEdit(
  utterance: string,
  draft: DraftClinicalRecord,
  retryCount: number,
  evaluateFn: (d: DraftClinicalRecord) => DraftClinicalRecord
): TargetedEditOutcome {
  const text = normalizeIndicDigits(utterance.trim());
  const lower = text.toLowerCase();
  const bpIssue = draft.confidence_issues.find((i) => i.field === 'bp');

  // 1. Confirmation phrases ("Haan, save karo")
  const isConfirm =
    /^(haan|han|yes|save|save\s+karo|confirm|theek\s+hai|ok|ho|aam|हां|हो|ஆம்|ହଁ)/i.test(lower) ||
    /\b(save\s+kar|confirm\s+kar|alert\s+bhej)\b/i.test(lower);
  if (isConfirm) {
    if (bpIssue && bpIssue.suggested_a && bpIssue.suggested_b) {
      const next = evaluateFn({
        ...draft,
        bp_systolic: bpIssue.suggested_a,
        bp_diastolic: bpIssue.suggested_b,
      });
      return {
        handled: true,
        action: 'patched',
        nextDraft: next,
        retryCount: 0,
        shouldSpeak: true,
        toastMessage: `BP verified as ${next.bp_systolic}/${next.bp_diastolic} mmHg`,
        toastTone: 'pine',
      };
    }
    if (draft.risk_level !== 'VERIFY') {
      return {
        handled: true,
        action: 'commit',
        openEscalate: draft.risk_level === 'HIGH_RISK',
      };
    }
  }

  // 2. Targeted Ward patch ("Ward 4 nahi, Ward 6 hai")
  const wardPatch =
    text.match(/ward\s*\d+\s*(?:nahi|nahin|not|naahi)[,\s]+ward\s*(\d+[A-Za-z]?)/i) ||
    text.match(/ward\s*(?:no\.?|number)?\s*(\d+[A-Za-z]?)/i);
  if (wardPatch && !/\bbp\b|\bsugar\b|\bbukhar\b/i.test(lower) && text.length < 48) {
    const newWard = `Ward ${wardPatch[1]}`;
    const next = evaluateFn({ ...draft, ward: newWard });
    return {
      handled: true,
      action: 'patched',
      nextDraft: next,
      retryCount,
      shouldSpeak: false,
      spokenOverride: newWard,
      toastMessage: `Updated only Ward to ${newWard}`,
      toastTone: 'pine',
    };
  }

  // 3. Targeted BP patch ("BP 130 by 85")
  const bpPatch = text.match(/(\d{2,3})\s*(?:by|\/|over|bata|-|\s)\s*(\d{2,3})/i);
  if (bpPatch && text.length < 48) {
    const s = parseInt(bpPatch[1], 10);
    const dia = parseInt(bpPatch[2], 10);
    const next = evaluateFn({
      ...draft,
      bp_systolic: s,
      bp_diastolic: dia,
      confidence: Math.max(draft.confidence, 0.9),
    });
    const stillBad = next.confidence_issues.some((i) => i.field === 'bp');

    if (stillBad) {
      const nextRetry = retryCount + 1;
      return {
        handled: true,
        action: 'patched',
        nextDraft: next,
        retryCount: nextRetry,
        shouldSpeak: false,
        openKeypadField: nextRetry >= 2 ? 'bp' : undefined,
        toastMessage:
          nextRetry >= 2
            ? '2 voice retries failed — opening single-field keypad'
            : `Still implausible (${s}/${dia}) · Retry ${nextRetry}/2`,
        toastTone: 'ochre',
      };
    }

    return {
      handled: true,
      action: 'patched',
      nextDraft: next,
      retryCount: 0,
      shouldSpeak: true,
      toastMessage: `Updated BP to ${s}/${dia} mmHg`,
      toastTone: 'pine',
    };
  }

  // 4. Targeted Sugar / SpO2 / Temp patch
  const sugarPatch = lower.match(/(?:sugar|rbs)\s*(?:hai|is)?\s*(\d{2,3})/i);
  if (sugarPatch && text.length < 40) {
    const next = evaluateFn({ ...draft, rbs: parseInt(sugarPatch[1], 10) });
    return {
      handled: true,
      action: 'patched',
      nextDraft: next,
      retryCount,
      shouldSpeak: true,
      toastMessage: `Updated Blood Sugar to ${next.rbs} mg/dL`,
      toastTone: 'pine',
    };
  }

  const spo2Patch = lower.match(/(?:oxygen|spo2)\s*(?:hai|is)?\s*(\d{2,3})/i);
  if (spo2Patch && text.length < 40) {
    const next = evaluateFn({ ...draft, spo2_pct: parseInt(spo2Patch[1], 10) });
    return {
      handled: true,
      action: 'patched',
      nextDraft: next,
      retryCount,
      shouldSpeak: true,
      toastMessage: `Updated SpO2 to ${next.spo2_pct}%`,
      toastTone: 'pine',
    };
  }

  // 5. Failed retry on amber BP
  if (bpIssue && text.length < 45) {
    const nextRetry = retryCount + 1;
    return {
      handled: true,
      action: 'patched',
      nextDraft: draft,
      retryCount: nextRetry,
      shouldSpeak: false,
      openKeypadField: nextRetry >= 2 ? 'bp' : undefined,
      toastMessage:
        nextRetry >= 2
          ? '2 voice retries failed — opening single-field keypad'
          : `Could not verify BP (${nextRetry}/2). Say "BP 145 by 95" or tap BP.`,
      toastTone: 'ochre',
    };
  }

  return { handled: false };
}
