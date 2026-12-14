import type {
  ClinicalExtraction,
  DraftClinicalRecord,
  LangCode,
} from '../types/clinical';
import { parseUniversalDeterministic } from './nlpOffline';
import { evaluateClinicalTriage } from './triage';

export interface VoiceBackendStatus {
  sarvam_enabled: boolean;
  gemini_enabled: boolean;
  gemini_model: string;
}

export async function fetchVoiceBackendStatus(): Promise<VoiceBackendStatus> {
  try {
    const resp = await fetch('/api/voice/status');
    if (!resp.ok) throw new Error('status error');
    return (await resp.json()) as VoiceBackendStatus;
  } catch {
    return {
      sarvam_enabled: false,
      gemini_enabled: false,
      gemini_model: 'gemini-2.5-flash',
    };
  }
}

export async function transcribeAudioCloud(
  blob: Blob,
  lang: LangCode
): Promise<{ transcript: string; engine_used: string }> {
  const formData = new FormData();
  formData.append('file', blob, 'recording.webm');
  formData.append('lang', lang);

  const resp = await fetch('/api/voice/transcribe', {
    method: 'POST',
    body: formData,
  });
  if (!resp.ok) {
    throw new Error(`Transcribe failed (${resp.status})`);
  }
  const json = (await resp.json()) as { transcript: string; engine_used: string };
  return json;
}

export async function extractClinicalWithFallback(
  transcript: string,
  lang: LangCode,
  isOnline: boolean,
  confidence = 1.0
): Promise<DraftClinicalRecord> {
  const localParsed: ClinicalExtraction = parseUniversalDeterministic(transcript);

  if (!isOnline) {
    await new Promise((r) => setTimeout(r, 220));
    return evaluateClinicalTriage({
      ...localParsed,
      raw_transcript: transcript,
      confidence,
      engine_used: 'On-Device Offline Engine',
    });
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('/api/voice/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript, lang, confidence }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as ClinicalExtraction & {
      engine_used?: string;
    };

    return evaluateClinicalTriage({
      category: data.category || localParsed.category,
      patient_name: data.patient_name || localParsed.patient_name,
      ward: data.ward || localParsed.ward,
      age_text: data.age_text || localParsed.age_text,
      gestation_months: data.gestation_months ?? localParsed.gestation_months,
      postnatal_days: data.postnatal_days ?? localParsed.postnatal_days,
      bp_systolic: data.bp_systolic ?? localParsed.bp_systolic,
      bp_diastolic: data.bp_diastolic ?? localParsed.bp_diastolic,
      hb: data.hb ?? localParsed.hb,
      rbs: data.rbs ?? localParsed.rbs,
      weight_kg: data.weight_kg ?? localParsed.weight_kg,
      temp_f: data.temp_f ?? localParsed.temp_f,
      spo2_pct: data.spo2_pct ?? localParsed.spo2_pct,
      fever_days: data.fever_days ?? localParsed.fever_days,
      vaccine_status: data.vaccine_status || localParsed.vaccine_status,
      med_adherence: data.med_adherence || localParsed.med_adherence,
      vaccines: data.vaccines?.length ? data.vaccines : localParsed.vaccines,
      symptoms: data.symptoms?.length ? data.symptoms : localParsed.symptoms,
      stock_needed: data.stock_needed?.length ? data.stock_needed : localParsed.stock_needed,
      mapped_terms: data.mapped_terms?.length ? data.mapped_terms : localParsed.mapped_terms,
      raw_transcript: transcript,
      confidence,
      engine_used: data.engine_used || 'On-Device Offline Engine',
    });
  } catch {
    return evaluateClinicalTriage({
      ...localParsed,
      raw_transcript: transcript,
      confidence,
      engine_used: 'On-Device Offline Engine',
    });
  }
}
