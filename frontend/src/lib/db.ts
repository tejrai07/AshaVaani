import Dexie, { type Table } from 'dexie';
import type { PatientRecord, SyncOutboxItem, VisitRecord } from '../types/clinical';

class AshaVaaniDB extends Dexie {
  patients!: Table<PatientRecord, string>;
  visits!: Table<VisitRecord, string>;
  sync_outbox!: Table<SyncOutboxItem, number>;

  constructor() {
    super('asha_vaani_db');
    this.version(1).stores({
      patients: 'id, full_name, ward, category_primary, abha_id, created_at',
      visits: 'client_uuid, id, patient_id, category, risk_level, syncStatus, recorded_at, followup_due',
      sync_outbox: '++id, client_uuid, created_at',
    });
  }
}

export const db = new AshaVaaniDB();

export function buildPreSeededData(): { patients: PatientRecord[]; visits: VisitRecord[] } {
  const now = Date.now();
  const t1 = new Date(now - 3 * 3600 * 1000);
  const t2 = new Date(now - 9 * 3600 * 1000);
  const t3 = new Date(now - 19 * 3600 * 1000);
  const t4 = new Date(now - 27 * 3600 * 1000);

  const patients: PatientRecord[] = [
    {
      id: 'pat-lakshmi-ward2',
      full_name: 'Lakshmi Devi',
      ward: 'Ward 2',
      category_primary: 'maternal',
      age_text: '24 yrs',
      phone: null,
      abha_id: null,
      created_at: t1.toISOString(),
    },
    {
      id: 'pat-anjali-ward4',
      full_name: 'Anjali Sahu',
      ward: 'Ward 4',
      category_primary: 'maternal',
      age_text: '26 yrs',
      phone: null,
      abha_id: null,
      created_at: t2.toISOString(),
    },
    {
      id: 'pat-rohan-ward1',
      full_name: 'Rohan Das',
      ward: 'Ward 1',
      category_primary: 'child',
      age_text: '6 months',
      phone: null,
      abha_id: null,
      created_at: t3.toISOString(),
    },
    {
      id: 'pat-harishankar-ward3',
      full_name: 'Harishankar Mahto',
      ward: 'Ward 3',
      category_primary: 'ncd',
      age_text: '58 yrs',
      phone: null,
      abha_id: null,
      created_at: t4.toISOString(),
    },
  ];

  const visits: VisitRecord[] = [
    {
      id: 'RCH-2026-4112',
      client_uuid: 'seed-rch-2026-4112',
      patient_id: 'pat-lakshmi-ward2',
      patient_name: 'Lakshmi Devi',
      ward: 'Ward 2',
      age_text: '24 yrs',
      abha_id: null,
      category: 'maternal',
      gestation_months: 6,
      postnatal_days: null,
      bp_systolic: 118,
      bp_diastolic: 76,
      hb: 10.8,
      rbs: null,
      weight_kg: null,
      temp_f: null,
      spo2_pct: null,
      fever_days: null,
      vaccine_status: null,
      med_adherence: null,
      vaccines: [],
      symptoms: [],
      stock_needed: ['IFA Iron Tablets'],
      mapped_terms: [
        { raw: 'chhatha mahina', clinical: '6 Months ANC' },
        { raw: 'laal goli', clinical: 'IFA Iron Tablets' },
      ],
      risk_level: 'NORMAL',
      risk_reason: 'ANC/PNC vitals stable. Continue routine MCP card schedule.',
      syncStatus: 'synced',
      recorded_at: t1.toISOString(),
      followup_due: new Date(t1.getTime() + 48 * 3600 * 1000).toISOString(),
      raw_transcript:
        'Lakshmi Devi, Ward 2, chhatha mahina ANC, BP 118 by 76, Hb 10.8, sab theek hai, laal goli chahiye.',
      engine_used: 'On-Device Offline Engine',
      confidence: 1.0,
    },
    {
      id: 'RCH-2026-4098',
      client_uuid: 'seed-rch-2026-4098',
      patient_id: 'pat-anjali-ward4',
      patient_name: 'Anjali Sahu',
      ward: 'Ward 4',
      age_text: '26 yrs',
      abha_id: null,
      category: 'maternal',
      gestation_months: null,
      postnatal_days: 7,
      bp_systolic: 124,
      bp_diastolic: 80,
      hb: 11.2,
      rbs: null,
      weight_kg: null,
      temp_f: 98.4,
      spo2_pct: null,
      fever_days: null,
      vaccine_status: null,
      med_adherence: null,
      vaccines: [],
      symptoms: ['Postnatal Day 7 Checkup'],
      stock_needed: ['Calcium Tablets'],
      mapped_terms: [{ raw: 'delivery ke 7 din baad', clinical: 'Postnatal Day 7 (PNC)' }],
      risk_level: 'NORMAL',
      risk_reason: 'Postnatal recovery stable; exclusive breastfeeding established',
      syncStatus: 'synced',
      recorded_at: t2.toISOString(),
      followup_due: new Date(t2.getTime() + 48 * 3600 * 1000).toISOString(),
      raw_transcript:
        'Anjali Sahu, Ward 4, delivery ke 7 din baad PNC visit, BP 124 by 80, maa aur bacha swasth hain, calcium goli di.',
      engine_used: 'On-Device Offline Engine',
      confidence: 1.0,
    },
    {
      id: 'HBNC-2026-2041',
      client_uuid: 'seed-hbnc-2026-2041',
      patient_id: 'pat-rohan-ward1',
      patient_name: 'Rohan Das',
      ward: 'Ward 1',
      age_text: '6 months',
      abha_id: null,
      category: 'child',
      gestation_months: null,
      postnatal_days: null,
      bp_systolic: null,
      bp_diastolic: null,
      hb: null,
      rbs: null,
      weight_kg: 6.8,
      temp_f: 98.6,
      spo2_pct: null,
      fever_days: null,
      vaccine_status: 'Pentavalent-3 Given (MR-1 Due at 9m)',
      med_adherence: null,
      vaccines: ['Pentavalent-3 Given'],
      symptoms: [],
      stock_needed: ['Vitamin A Due Next Visit'],
      mapped_terms: [{ raw: 'Penta-3 tika laga', clinical: 'Pentavalent-3 Given' }],
      risk_level: 'NORMAL',
      risk_reason: 'Normal weight-for-age; immunization updated',
      syncStatus: 'synced',
      recorded_at: t3.toISOString(),
      followup_due: new Date(t3.getTime() + 48 * 3600 * 1000).toISOString(),
      raw_transcript:
        'Rohan Das, 6 mahine ka bacha, Ward 1, wazan 6.8 kilo, Penta-3 tika laga, bukhar nahi hai.',
      engine_used: 'On-Device Offline Engine',
      confidence: 1.0,
    },
    {
      id: 'NCD-2026-8815',
      client_uuid: 'seed-ncd-2026-8815',
      patient_id: 'pat-harishankar-ward3',
      patient_name: 'Harishankar Mahto',
      ward: 'Ward 3',
      age_text: '58 yrs',
      abha_id: null,
      category: 'ncd',
      gestation_months: null,
      postnatal_days: null,
      bp_systolic: 146,
      bp_diastolic: 92,
      hb: null,
      rbs: 162,
      weight_kg: null,
      temp_f: null,
      spo2_pct: null,
      fever_days: null,
      vaccine_status: null,
      med_adherence: 'Amlodipine 5mg refill due in 3 days',
      vaccines: [],
      symptoms: ['Stage 1 Hypertension Follow-up'],
      stock_needed: ['Amlodipine 5mg'],
      mapped_terms: [{ raw: 'BP ki goli kam hai', clinical: 'Amlodipine 5mg Refill Due' }],
      risk_level: 'HIGH_RISK',
      risk_reason: 'NP-NCD Urgent Referral: Hypertension Alert (BP 146/92 mmHg >= 140/90).',
      syncStatus: 'synced',
      recorded_at: t4.toISOString(),
      followup_due: new Date(t4.getTime() + 24 * 3600 * 1000).toISOString(),
      raw_transcript:
        'Harishankar Mahto, umar 58, Ward 3, BP 146 by 92, sugar 162, BP ki goli kam hai.',
      engine_used: 'On-Device Offline Engine',
      confidence: 1.0,
    },
  ];

  return { patients, visits };
}

export async function ensureSeeded(): Promise<void> {
  const count = await db.visits.count();
  if (count > 0) return;
  const { patients, visits } = buildPreSeededData();
  await db.transaction('rw', db.patients, db.visits, async () => {
    await db.patients.bulkPut(patients);
    await db.visits.bulkPut(visits);
  });
}

export async function resetDemoDatabase(): Promise<void> {
  const { patients, visits } = buildPreSeededData();
  await db.transaction('rw', db.patients, db.visits, db.sync_outbox, async () => {
    await db.sync_outbox.clear();
    await db.visits.clear();
    await db.patients.clear();
    await db.patients.bulkPut(patients);
    await db.visits.bulkPut(visits);
  });
}

export async function saveVisitLocally(
  visit: Omit<VisitRecord, 'patient_id'>,
  queueForSync: boolean
): Promise<VisitRecord> {
  const cleanName = visit.patient_name.trim();
  const cleanWard = visit.ward.trim();
  const cleanAbha = visit.abha_id?.trim() || null;
  const cleanPhone = visit.phone?.trim() || null;

  return db.transaction('rw', db.patients, db.visits, db.sync_outbox, async () => {
    let existing = cleanAbha
      ? await db.patients.where('abha_id').equals(cleanAbha).first()
      : undefined;

    if (!existing) {
      existing = await db.patients
        .filter((p) => {
          const sameNameWard =
            p.full_name.trim().toLowerCase() === cleanName.toLowerCase() &&
            p.ward.trim().toLowerCase() === cleanWard.toLowerCase();
          if (!sameNameWard) return false;
          if (cleanPhone && p.phone && p.phone.trim() !== cleanPhone) return false;
          return true;
        })
        .first();
    }

    const patientId = existing ? existing.id : crypto.randomUUID();
    if (!existing) {
      await db.patients.put({
        id: patientId,
        full_name: cleanName,
        ward: cleanWard,
        category_primary: visit.category,
        age_text: visit.age_text,
        phone: cleanPhone,
        abha_id: cleanAbha,
        created_at: visit.recorded_at,
      });
    } else {
      await db.patients.update(patientId, {
        age_text: existing.age_text || visit.age_text,
        phone: existing.phone || cleanPhone,
        abha_id: existing.abha_id || cleanAbha,
      });
    }

    const fullVisit: VisitRecord = {
      ...visit,
      patient_id: patientId,
    };
    await db.visits.put(fullVisit);

    if (queueForSync) {
      await db.sync_outbox.add({
        client_uuid: fullVisit.client_uuid,
        payload: fullVisit,
        created_at: new Date().toISOString(),
        attempts: 0,
      });
    }

    return fullVisit;
  });
}
