"""Longitudinal patient profile and visit timeline endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Patient, Visit
from app.schemas import PatientDetailOut, PatientSummaryOut
from app.services.visits import visit_to_out

router = APIRouter(prefix="/api/patients", tags=["patients"])


@router.get("", response_model=list[PatientSummaryOut])
async def list_patients(
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[PatientSummaryOut]:
    stmt = (
        select(Patient)
        .options(selectinload(Patient.visits))
        .order_by(Patient.created_at.desc())
    )
    if category and category != "all":
        stmt = stmt.where(Patient.category_primary == category)
    res = await db.execute(stmt)
    patients = res.scalars().all()

    if q and q.strip():
        needle = q.strip().lower()
        patients = [
            p
            for p in patients
            if needle in p.full_name.lower()
            or needle in p.ward.lower()
            or (p.abha_id and needle in p.abha_id.lower())
        ]

    summaries: list[PatientSummaryOut] = []
    for p in patients:
        sorted_visits = sorted(p.visits, key=lambda v: v.created_at, reverse=True)
        latest = sorted_visits[0] if sorted_visits else None
        summaries.append(
            PatientSummaryOut(
                id=p.id,
                full_name=p.full_name,
                ward=p.ward,
                category_primary=p.category_primary,
                age_text=p.age_text,
                phone=p.phone,
                abha_id=p.abha_id,
                visit_count=len(sorted_visits),
                latest_risk_level=latest.risk_level if latest else None,
                latest_visit_at=latest.created_at if latest else None,
                created_at=p.created_at,
            )
        )
    return summaries


@router.get("/{patient_id}", response_model=PatientDetailOut)
async def get_patient_detail(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
) -> PatientDetailOut:
    stmt = (
        select(Patient)
        .options(selectinload(Patient.visits).selectinload(Visit.referral))
        .where(Patient.id == patient_id)
    )
    res = await db.execute(stmt)
    patient = res.scalar_one_or_none()
    if patient is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    sorted_visits = sorted(patient.visits, key=lambda v: v.created_at, reverse=True)
    return PatientDetailOut(
        id=patient.id,
        full_name=patient.full_name,
        ward=patient.ward,
        category_primary=patient.category_primary,
        age_text=patient.age_text,
        phone=patient.phone,
        abha_id=patient.abha_id,
        created_at=patient.created_at,
        visits=[visit_to_out(v, patient=patient) for v in sorted_visits],
    )
