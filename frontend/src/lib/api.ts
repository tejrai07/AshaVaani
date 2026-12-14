export type UserRole = 'ASHA_WORKER' | 'PHC_DOCTOR';
export type ReferralStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export type FollowupBucket = 'overdue' | 'due_24h' | 'due_48h' | 'due_72h' | 'later';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  ward: string;
}

export interface AuthSession {
  access_token: string;
  user: AuthUser;
}

export interface ReferralBrief {
  id: string;
  status: ReferralStatus;
  doctor_notes: string | null;
  notified_via: string | null;
  updated_at: string;
}

export interface ServerVisitDto {
  id: string;
  client_uuid: string;
  patient_id: string;
  patient_name: string;
  ward: string;
  age_text: string | null;
  abha_id: string | null;
  recorded_by: string | null;
  category: 'maternal' | 'child' | 'ncd' | 'general';
  gestation_months: number | null;
  postnatal_days: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  hb: number | null;
  rbs: number | null;
  temp_f: number | null;
  spo2_pct: number | null;
  fever_days: number | null;
  weight_kg: number | null;
  vaccine_status: string | null;
  med_adherence: string | null;
  vaccines: string[];
  symptoms: string[];
  stock_needed: string[];
  mapped_terms: Array<{ raw: string; clinical: string }>;
  risk_level: 'NORMAL' | 'VERIFY' | 'HIGH_RISK';
  risk_reason: string;
  followup_due_at: string | null;
  transcript: string;
  engine_used: string;
  confidence: number;
  created_at: string;
  referral: ReferralBrief | null;
}

export interface ServerReferralDto {
  id: string;
  visit_id: string;
  status: ReferralStatus;
  doctor_notes: string | null;
  notified_via: string | null;
  updated_at: string;
  visit: ServerVisitDto;
  patient_history: ServerVisitDto[];
}

export interface ServerPatientDetailDto {
  id: string;
  full_name: string;
  ward: string;
  category_primary: 'maternal' | 'child' | 'ncd' | 'general';
  age_text: string | null;
  phone: string | null;
  abha_id: string | null;
  created_at: string;
  visits: ServerVisitDto[];
}

const AUTH_STORAGE_KEY = 'asha_vaani_auth_v1';

export function loadStoredAuth(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed?.access_token && parsed?.user?.role) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(session: AuthSession | null): void {
  try {
    if (!session) localStorage.removeItem(AUTH_STORAGE_KEY);
    else localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function loginWithPin(phone: string, pin: string): Promise<AuthSession> {
  const resp = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, pin }),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || 'Invalid phone or PIN');
  }
  const data = (await resp.json()) as AuthSession;
  saveStoredAuth(data);
  return data;
}

export async function demoQuickLogin(role: UserRole): Promise<AuthSession> {
  const resp = await fetch('/api/auth/demo-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || `Demo login failed (${resp.status})`);
  }
  const data = (await resp.json()) as AuthSession;
  saveStoredAuth(data);
  return data;
}

export async function fetchPatientDetailFromApi(
  patientId: string,
  token?: string | null
): Promise<ServerPatientDetailDto | null> {
  try {
    const resp = await fetch(`/api/patients/${encodeURIComponent(patientId)}`, {
      headers: authHeaders(token),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as ServerPatientDetailDto;
  } catch {
    return null;
  }
}

export async function fetchReferralsFromApi(
  statusFilter: string,
  token?: string | null
): Promise<ServerReferralDto[]> {
  const qs = statusFilter && statusFilter !== 'ALL' ? `?status=${encodeURIComponent(statusFilter)}` : '';
  const resp = await fetch(`/api/referrals${qs}`, {
    headers: authHeaders(token),
  });
  if (!resp.ok) {
    throw new Error(`Failed to load referrals (${resp.status})`);
  }
  return (await resp.json()) as ServerReferralDto[];
}

export async function updateReferralApi(
  referralId: string,
  patch: {
    status?: ReferralStatus;
    doctor_notes?: string;
    notified_via?: string;
  },
  token: string
): Promise<ServerReferralDto> {
  const resp = await fetch(`/api/referrals/${encodeURIComponent(referralId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || `Update failed (${resp.status})`);
  }
  return (await resp.json()) as ServerReferralDto;
}
