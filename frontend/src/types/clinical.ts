export type ClinicalCategory = 'maternal' | 'child' | 'ncd' | 'general';

export type RiskLevel = 'NORMAL' | 'VERIFY' | 'HIGH_RISK';

export type LangCode = 'hi' | 'mr' | 'or' | 'ta';

export type ActiveTab = 'record' | 'register' | 'followups' | 'alerts';

export type SyncStatus = 'synced' | 'queued';

export type DemoScenarioKey =
  | 'maternal_high'
  | 'maternal_normal'
  | 'noisy_bp'
  | 'child_imm'
  | 'ncd_chronic';

export interface MappedTerm {
  raw: string;
  clinical: string;
}

export interface TriageIssue {
  field: string;
  label: string;
  reason: string;
  suggested_a?: number | null;
  suggested_b?: number | null;
}

export interface MissingField {
  field: string;
  label: string;
}

export interface ClinicalExtraction {
  category: ClinicalCategory;
  patient_name: string | null;
  ward: string | null;
  age_text: string | null;
  phone?: string | null;
  abha_id?: string | null;
  gestation_months: number | null;
  postnatal_days: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  hb: number | null;
  rbs: number | null;
  weight_kg: number | null;
  temp_f: number | null;
  spo2_pct: number | null;
  fever_days: number | null;
  vaccine_status: string | null;
  med_adherence: string | null;
  vaccines: string[];
  symptoms: string[];
  stock_needed: string[];
  mapped_terms: MappedTerm[];
}

export interface DraftClinicalRecord extends ClinicalExtraction {
  ward: string;
  raw_transcript: string;
  confidence: number;
  engine_used: string;
  missing_fields: MissingField[];
  confidence_issues: TriageIssue[];
  risk_level: RiskLevel;
  risk_reason: string;
  followup_hours: number;
}

export interface PatientRecord {
  id: string;
  full_name: string;
  ward: string;
  category_primary: ClinicalCategory;
  age_text: string | null;
  phone: string | null;
  abha_id: string | null;
  created_at: string;
}

export interface VisitRecord {
  id: string;
  client_uuid: string;
  patient_id: string;
  patient_name: string;
  ward: string;
  age_text: string | null;
  phone?: string | null;
  abha_id: string | null;
  category: ClinicalCategory;
  gestation_months: number | null;
  postnatal_days: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  hb: number | null;
  rbs: number | null;
  weight_kg: number | null;
  temp_f: number | null;
  spo2_pct: number | null;
  fever_days: number | null;
  vaccine_status: string | null;
  med_adherence: string | null;
  vaccines: string[];
  symptoms: string[];
  stock_needed: string[];
  mapped_terms: MappedTerm[];
  risk_level: RiskLevel;
  risk_reason: string;
  syncStatus: SyncStatus;
  recorded_at: string;
  followup_due: string;
  raw_transcript: string;
  engine_used: string;
  confidence: number;
  notified_via?: string | null;
}

export interface SyncOutboxItem {
  id?: number;
  client_uuid: string;
  payload: VisitRecord;
  created_at: string;
  attempts: number;
}

export type KeypadField =
  | 'bp'
  | 'rbs'
  | 'temp_f'
  | 'spo2_pct'
  | 'gestation_months';
