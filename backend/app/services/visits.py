"""Patient deduplication, idempotent visit sync, serialization, and demo seeding."""

from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Patient, Referral, User, Visit
from app.schemas import (
    FollowupOut,
    MappedTerm,
    ReferralBriefOut,
    SyncItemResult,
    VisitOut,
    VisitPayload,
)
from app.services.auth import hash_pin
from app.services.triage import compute_followup_due_at, evaluate_clinical_triage


def visit_to_out(visit: Visit, patient: Optional[Patient] = None) -> VisitOut:
    p = patient or visit.patient
    referral_out = (
        ReferralBriefOut.model_validate(visit.referral) if getattr(visit, "referral", None) else None
    )
    mapped = [MappedTerm(**m) if isinstance(m, dict) else m for m in (visit.mappings_json or [])]
    return VisitOut(
        id=visit.id,
        client_uuid=visit.client_uuid,
        patient_id=visit.patient_id,
        patient_name=p.full_name if p else "Unknown",
        ward=p.ward if p else "Ward Unspecified",
        age_text=p.age_text if p else None,
        abha_id=p.abha_id if p else None,
        recorded_by=visit.recorded_by,
        category=visit.category,
        gestation_months=visit.gestation_months,
        postnatal_days=visit.postnatal_days,
        bp_systolic=visit.bp_systolic,
        bp_diastolic=visit.bp_diastolic,
        hb=visit.hb,
        rbs=visit.rbs,
        temp_f=visit.temp_f,
        spo2_pct=visit.spo2_pct,
        fever_days=visit.fever_days,
        weight_kg=visit.weight_kg,
        vaccine_status=visit.vaccine_status,
        med_adherence=visit.med_adherence,
        vaccines=list(visit.vaccines_json or []),
        symptoms=list(visit.symptoms_json or []),
        stock_needed=list(visit.stock_needed_json or []),
        mapped_terms=mapped,
        risk_level=visit.risk_level,
        risk_reason=visit.risk_reason,
        followup_due_at=visit.followup_due_at,
        transcript=visit.transcript,
        engine_used=visit.engine_used,
        confidence=visit.confidence,
        created_at=visit.created_at,
        referral=referral_out,
    )


async def find_or_create_patient(db: AsyncSession, payload: VisitPayload) -> Patient:
    """Link repeat visits to an existing patient by ABHA ID or normalized Name + Ward."""
    clean_name = payload.patient_name.strip()
    clean_ward = (payload.ward or "Ward Unspecified").strip()

    patient: Optional[Patient] = None
    if payload.abha_id:
        res = await db.execute(select(Patient).where(Patient.abha_id == payload.abha_id.strip()))
        patient = res.scalar_one_or_none()

    if patient is None:
        stmt = select(Patient).where(
            func.lower(Patient.full_name) == clean_name.lower(),
            func.lower(Patient.ward) == clean_ward.lower(),
        )
        res = await db.execute(stmt)
        candidates = res.scalars().all()
        for cand in candidates:
            if payload.phone and cand.phone and cand.phone.strip() != payload.phone.strip():
                continue
            patient = cand
            break

    if patient is not None:
        if payload.age_text and not patient.age_text:
            patient.age_text = payload.age_text
        if payload.phone and not patient.phone:
            patient.phone = payload.phone.strip()
        if payload.abha_id and not patient.abha_id:
            patient.abha_id = payload.abha_id.strip()
        return patient

    patient = Patient(
        full_name=clean_name,
        ward=clean_ward,
        category_primary=payload.category,
        age_text=payload.age_text,
        phone=payload.phone.strip() if payload.phone else None,
        abha_id=payload.abha_id.strip() if payload.abha_id else None,
    )
    db.add(patient)
    await db.flush()
    return patient


async def upsert_visit_from_payload(
    db: AsyncSession,
    payload: VisitPayload,
    recorded_by: Optional[str],
    seen_in_batch: Optional[dict[str, SyncItemResult]] = None,
) -> tuple[Visit, SyncItemResult]:
    """Idempotently persist a visit by client_uuid, evaluate triage, and auto-open referral."""
    if seen_in_batch and payload.client_uuid in seen_in_batch:
        cached = seen_in_batch[payload.client_uuid]
        res = await db.execute(
            select(Visit)
            .options(selectinload(Visit.patient), selectinload(Visit.referral))
            .where(Visit.id == cached.visit_id)
        )
        existing = res.scalar_one()
        return existing, SyncItemResult(
            client_uuid=existing.client_uuid,
            visit_id=existing.id,
            patient_id=existing.patient_id,
            status="already_synced",
            risk_level=existing.risk_level,
            referral_id=existing.referral.id if existing.referral else None,
        )

    existing_res = await db.execute(
        select(Visit)
        .options(selectinload(Visit.patient), selectinload(Visit.referral))
        .where(Visit.client_uuid == payload.client_uuid)
    )
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        result = SyncItemResult(
            client_uuid=existing.client_uuid,
            visit_id=existing.id,
            patient_id=existing.patient_id,
            status="already_synced",
            risk_level=existing.risk_level,
            referral_id=existing.referral.id if existing.referral else None,
        )
        if seen_in_batch is not None:
            seen_in_batch[payload.client_uuid] = result
        return existing, result

    patient = await find_or_create_patient(db, payload)
    triage = evaluate_clinical_triage(payload)
    created_at = payload.created_at or datetime.now(timezone.utc)
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    followup_due = compute_followup_due_at(created_at, triage.followup_hours)

    visit = Visit(
        client_uuid=payload.client_uuid,
        patient_id=patient.id,
        recorded_by=recorded_by,
        category=payload.category,
        gestation_months=payload.gestation_months,
        postnatal_days=payload.postnatal_days,
        bp_systolic=payload.bp_systolic,
        bp_diastolic=payload.bp_diastolic,
        hb=payload.hb,
        rbs=payload.rbs,
        temp_f=payload.temp_f,
        spo2_pct=payload.spo2_pct,
        fever_days=payload.fever_days,
        weight_kg=payload.weight_kg,
        vaccine_status=payload.vaccine_status,
        med_adherence=payload.med_adherence,
        vaccines_json=list(payload.vaccines),
        symptoms_json=list(payload.symptoms),
        stock_needed_json=list(payload.stock_needed),
        mappings_json=[m.model_dump() for m in payload.mapped_terms],
        risk_level=triage.risk_level,
        risk_reason=triage.risk_reason,
        followup_due_at=followup_due,
        transcript=payload.transcript,
        engine_used=payload.engine_used,
        confidence=payload.confidence,
        created_at=created_at,
    )
    db.add(visit)
    await db.flush()

    referral: Optional[Referral] = None
    if triage.risk_level == "HIGH_RISK":
        referral = Referral(visit_id=visit.id, status="OPEN")
        db.add(referral)
        await db.flush()

    # Refresh relationships cleanly
    await db.refresh(visit, attribute_names=["patient", "referral"])

    result = SyncItemResult(
        client_uuid=visit.client_uuid,
        visit_id=visit.id,
        patient_id=patient.id,
        status="created",
        risk_level=visit.risk_level,
        referral_id=referral.id if referral else None,
    )
    if seen_in_batch is not None:
        seen_in_batch[payload.client_uuid] = result
    return visit, result


def classify_followup_bucket(due_at: datetime, now: Optional[datetime] = None) -> tuple[str, float]:
    ref = now or datetime.now(timezone.utc)
    if due_at.tzinfo is None:
        due_at = due_at.replace(tzinfo=timezone.utc)
    hours = round((due_at - ref).total_seconds() / 3600.0, 1)
    if hours < 0:
        return "overdue", hours
    if hours <= 24:
        return "due_24h", hours
    if hours <= 48:
        return "due_48h", hours
    if hours <= 72:
        return "due_72h", hours
    return "later", hours


def build_followup_out(visit: Visit, now: Optional[datetime] = None) -> FollowupOut:
    due = visit.followup_due_at or compute_followup_due_at(visit.created_at, 48)
    bucket, hours = classify_followup_bucket(due, now=now)
    return FollowupOut(
        visit_id=visit.id,
        patient_id=visit.patient_id,
        patient_name=visit.patient.full_name,
        ward=visit.patient.ward,
        category=visit.category,
        risk_level=visit.risk_level,
        risk_reason=visit.risk_reason,
        followup_due_at=due,
        bucket=bucket,
        hours_remaining=hours,
    )


async def seed_demo_data(db: AsyncSession) -> None:
    """Idempotently seed demo ASHA/PHC accounts and the 4 baseline rural records."""
    demo_users = [
        {
            "name": "Priya Sharma (ASHA)",
            "phone": "9876543210",
            "role": "ASHA_WORKER",
            "ward": "Ward 4",
            "pin": "1234",
        },
        {
            "name": "Dr. Arvind Verma (MO)",
            "phone": "9876500001",
            "role": "PHC_DOCTOR",
            "ward": "Block PHC",
            "pin": "1234",
        },
    ]

    asha_user: Optional[User] = None
    for spec in demo_users:
        res = await db.execute(select(User).where(User.phone == spec["phone"]))
        user = res.scalar_one_or_none()
        if user is None:
            user = User(
                name=spec["name"],
                phone=spec["phone"],
                role=spec["role"],
                ward=spec["ward"],
                pin_hash=hash_pin(spec["pin"]),
            )
            db.add(user)
            await db.flush()
        if spec["role"] == "ASHA_WORKER":
            asha_user = user

    visit_count_res = await db.execute(select(func.count(Visit.id)))
    if (visit_count_res.scalar_one() or 0) > 0:
        await db.commit()
        return

    now = datetime.now(timezone.utc)
    seed_payloads = [
        VisitPayload(
            client_uuid="seed-rch-2026-4112",
            patient_name="Lakshmi Devi",
            ward="Ward 2",
            age_text="24 yrs",
            category="maternal",
            gestation_months=6,
            bp_systolic=118,
            bp_diastolic=76,
            hb=10.8,
            stock_needed=["IFA Iron Tablets"],
            mapped_terms=[
                MappedTerm(raw="chhatha mahina", clinical="6 Months ANC"),
                MappedTerm(raw="laal goli", clinical="IFA Iron Tablets"),
            ],
            transcript="Lakshmi Devi, Ward 2, chhatha mahina ANC, BP 118 by 76, Hb 10.8, sab theek hai, laal goli chahiye.",
            engine_used="On-Device Offline Engine",
            created_at=now - timedelta(hours=3),
        ),
        VisitPayload(
            client_uuid="seed-rch-2026-4098",
            patient_name="Anjali Sahu",
            ward="Ward 4",
            age_text="26 yrs",
            category="maternal",
            postnatal_days=7,
            bp_systolic=124,
            bp_diastolic=80,
            hb=11.2,
            temp_f=98.4,
            symptoms=["Postnatal Day 7 Checkup"],
            stock_needed=["Calcium Tablets"],
            mapped_terms=[MappedTerm(raw="delivery ke 7 din baad", clinical="Postnatal Day 7 (PNC)")],
            transcript="Anjali Sahu, Ward 4, delivery ke 7 din baad PNC visit, BP 124 by 80, maa aur bacha swasth hain, calcium goli di.",
            engine_used="On-Device Offline Engine",
            created_at=now - timedelta(hours=9),
        ),
        VisitPayload(
            client_uuid="seed-hbnc-2026-2041",
            patient_name="Rohan Das",
            ward="Ward 1",
            age_text="6 months",
            category="child",
            weight_kg=6.8,
            temp_f=98.6,
            vaccine_status="Pentavalent-3 Given (MR-1 Due at 9m)",
            vaccines=["Pentavalent-3 Given"],
            stock_needed=["Vitamin A Due Next Visit"],
            mapped_terms=[MappedTerm(raw="Penta-3 tika laga", clinical="Pentavalent-3 Given")],
            transcript="Rohan Das, 6 mahine ka bacha, Ward 1, wazan 6.8 kilo, Penta-3 tika laga, bukhar nahi hai.",
            engine_used="On-Device Offline Engine",
            created_at=now - timedelta(hours=19),
        ),
        VisitPayload(
            client_uuid="seed-ncd-2026-8815",
            patient_name="Harishankar Mahto",
            ward="Ward 3",
            age_text="58 yrs",
            category="ncd",
            bp_systolic=146,
            bp_diastolic=92,
            rbs=162,
            med_adherence="Amlodipine 5mg refill due in 3 days",
            symptoms=["Stage 1 Hypertension Follow-up"],
            stock_needed=["Amlodipine 5mg"],
            mapped_terms=[MappedTerm(raw="BP ki goli kam hai", clinical="Amlodipine 5mg Refill Due")],
            transcript="Harishankar Mahto, umar 58, Ward 3, BP 146 by 92, sugar 162, BP ki goli kam hai.",
            engine_used="On-Device Offline Engine",
            created_at=now - timedelta(hours=27),
        ),
    ]

    for payload in seed_payloads:
        await upsert_visit_from_payload(db, payload, recorded_by=asha_user.id if asha_user else None)

    await db.commit()
