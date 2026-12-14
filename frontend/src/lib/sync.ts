import type { FollowupBucket, ServerVisitDto } from './api';
import { db } from './db';
import type { VisitRecord } from '../types/clinical';

export interface SyncRunResult {
  synced: number;
  duplicates: number;
  pulled: number;
  offlineOrFailed: boolean;
}

export function serverVisitToLocal(v: ServerVisitDto): VisitRecord {
  return {
    id: v.id,
    client_uuid: v.client_uuid,
    patient_id: v.patient_id,
    patient_name: v.patient_name,
    ward: v.ward,
    age_text: v.age_text,
    abha_id: v.abha_id,
    category: v.category,
    gestation_months: v.gestation_months,
    postnatal_days: v.postnatal_days,
    bp_systolic: v.bp_systolic,
    bp_diastolic: v.bp_diastolic,
    hb: v.hb,
    rbs: v.rbs,
    weight_kg: v.weight_kg,
    temp_f: v.temp_f,
    spo2_pct: v.spo2_pct,
    fever_days: v.fever_days,
    vaccine_status: v.vaccine_status,
    med_adherence: v.med_adherence,
    vaccines: v.vaccines || [],
    symptoms: v.symptoms || [],
    stock_needed: v.stock_needed || [],
    mapped_terms: v.mapped_terms || [],
    risk_level: v.risk_level,
    risk_reason: v.risk_reason,
    syncStatus: 'synced',
    recorded_at: v.created_at,
    followup_due: v.followup_due_at || v.created_at,
    raw_transcript: v.transcript,
    engine_used: v.engine_used,
    confidence: v.confidence,
    notified_via: v.referral?.notified_via ?? null,
    phone: null,
  };
}

export function buildVisitSyncPayload(v: VisitRecord) {
  return {
    client_uuid: v.client_uuid,
    patient_name: v.patient_name,
    ward: v.ward,
    age_text: v.age_text,
    phone: v.phone ?? null,
    abha_id: v.abha_id,
    category: v.category,
    gestation_months: v.gestation_months,
    postnatal_days: v.postnatal_days,
    bp_systolic: v.bp_systolic,
    bp_diastolic: v.bp_diastolic,
    hb: v.hb,
    rbs: v.rbs,
    temp_f: v.temp_f,
    spo2_pct: v.spo2_pct,
    fever_days: v.fever_days,
    weight_kg: v.weight_kg,
    vaccine_status: v.vaccine_status,
    med_adherence: v.med_adherence,
    vaccines: v.vaccines,
    symptoms: v.symptoms,
    stock_needed: v.stock_needed,
    mapped_terms: v.mapped_terms,
    transcript: v.raw_transcript,
    engine_used: v.engine_used,
    confidence: v.confidence,
    created_at: v.recorded_at,
  };
}

export async function runOfflineToOnlineSync(token?: string | null): Promise<SyncRunResult> {
  const queuedVisits = await db.visits.where('syncStatus').equals('queued').toArray();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let synced = 0;
  let duplicates = 0;

  try {
    if (queuedVisits.length > 0) {
      const resp = await fetch('/api/visits/sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          visits: queuedVisits.map(buildVisitSyncPayload),
        }),
      });
      if (!resp.ok) throw new Error(`Sync HTTP ${resp.status}`);

      const body = (await resp.json()) as {
        synced_count: number;
        duplicate_count: number;
        results: Array<{
          client_uuid: string;
          visit_id: string;
          patient_id: string;
          status: string;
        }>;
      };

      synced = body.synced_count;
      duplicates = body.duplicate_count;

      await db.transaction('rw', db.visits, db.patients, db.sync_outbox, async () => {
        for (const item of body.results) {
          const local = await db.visits.get(item.client_uuid);
          if (local) {
            await db.visits.update(item.client_uuid, {
              syncStatus: 'synced',
              patient_id: item.patient_id,
            });
            const existingPatient = await db.patients.get(item.patient_id);
            if (!existingPatient) {
              await db.patients.put({
                id: item.patient_id,
                full_name: local.patient_name,
                ward: local.ward,
                category_primary: local.category,
                age_text: local.age_text,
                phone: local.phone ?? null,
                abha_id: local.abha_id,
                created_at: local.recorded_at,
              });
            }
          }
        }
        await db.sync_outbox.clear();
      });
    }

    // Pull latest server visits and merge non-destructively (preserving any local queued items)
    let pulled = 0;
    const listResp = await fetch('/api/visits?limit=200', { headers });
    if (listResp.ok) {
      const serverList = (await listResp.json()) as ServerVisitDto[];
      await db.transaction('rw', db.visits, db.patients, async () => {
        for (const sv of serverList) {
          const existingLocal = await db.visits.get(sv.client_uuid);
          if (existingLocal && existingLocal.syncStatus === 'queued') continue;

          const existingPat = await db.patients.get(sv.patient_id);
          if (!existingPat) {
            await db.patients.put({
              id: sv.patient_id,
              full_name: sv.patient_name,
              ward: sv.ward,
              category_primary: sv.category,
              age_text: sv.age_text,
              phone: null,
              abha_id: sv.abha_id,
              created_at: sv.created_at,
            });
          }

          await db.visits.put(serverVisitToLocal(sv));
          pulled += 1;
        }
      });
    }

    return { synced, duplicates, pulled, offlineOrFailed: false };
  } catch {
    return { synced: 0, duplicates: 0, pulled: 0, offlineOrFailed: true };
  }
}

export interface ComputedFollowupItem {
  visit: VisitRecord;
  bucket: FollowupBucket;
  hoursRemaining: number;
}

export function classifyFollowup(dueIso: string, nowMs = Date.now()): {
  bucket: FollowupBucket;
  hoursRemaining: number;
} {
  const dueMs = new Date(dueIso).getTime();
  const hours = Math.round(((dueMs - nowMs) / 3600000) * 10) / 10;
  if (hours < 0) return { bucket: 'overdue', hoursRemaining: hours };
  if (hours <= 24) return { bucket: 'due_24h', hoursRemaining: hours };
  if (hours <= 48) return { bucket: 'due_48h', hoursRemaining: hours };
  if (hours <= 72) return { bucket: 'due_72h', hoursRemaining: hours };
  return { bucket: 'later', hoursRemaining: hours };
}
