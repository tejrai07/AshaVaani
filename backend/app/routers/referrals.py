"""PHC Doctor referral inbox and status workflow endpoints."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Patient, Referral, User, Visit
from app.schemas import ReferralOut, ReferralUpdateRequest
from app.services.auth import get_current_user
from app.services.visits import visit_to_out

router = APIRouter(prefix="/api/referrals", tags=["referrals"])


async def _serialize_referral(db: AsyncSession, referral: Referral) -> ReferralOut:
    visit = referral.visit
    history_res = await db.execute(
        select(Visit)
        .options(selectinload(Visit.patient), selectinload(Visit.referral))
        .where(Visit.patient_id == visit.patient_id)
        .order_by(Visit.created_at.desc())
        .limit(10)
    )
    history = history_res.scalars().all()
    return ReferralOut(
        id=referral.id,
        visit_id=referral.visit_id,
        status=referral.status,
        doctor_notes=referral.doctor_notes,
        notified_via=referral.notified_via,
        updated_at=referral.updated_at,
        visit=visit_to_out(visit),
        patient_history=[visit_to_out(h) for h in history],
    )


@router.get("", response_model=list[ReferralOut])
async def list_referrals(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
) -> list[ReferralOut]:
    stmt = (
        select(Referral)
        .options(
            selectinload(Referral.visit).selectinload(Visit.patient),
            selectinload(Referral.visit).selectinload(Visit.referral),
        )
        .order_by(Referral.updated_at.desc())
    )
    if status_filter and status_filter != "ALL":
        stmt = stmt.where(Referral.status == status_filter)

    res = await db.execute(stmt)
    referrals = res.scalars().all()
    return [await _serialize_referral(db, r) for r in referrals]


@router.patch("/{referral_id}", response_model=ReferralOut)
async def update_referral(
    referral_id: str,
    body: ReferralUpdateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ReferralOut:
    stmt = (
        select(Referral)
        .options(
            selectinload(Referral.visit).selectinload(Visit.patient),
            selectinload(Referral.visit).selectinload(Visit.referral),
        )
        .where(Referral.id == referral_id)
    )
    res = await db.execute(stmt)
    referral = res.scalar_one_or_none()
    if referral is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referral not found")

    if (body.status is not None or body.doctor_notes is not None) and user.role != "PHC_DOCTOR":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only PHC_DOCTOR can update referral status or clinical notes",
        )

    if body.status is not None:
        referral.status = body.status
    if body.doctor_notes is not None:
        referral.doctor_notes = body.doctor_notes
    if body.notified_via is not None:
        referral.notified_via = body.notified_via
    referral.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(referral)
    return await _serialize_referral(db, referral)
