"""Visits, offline batch sync, and follow-up scheduler endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Patient, User, Visit
from app.schemas import (
    FollowupOut,
    VisitOut,
    VisitPayload,
    VisitSyncRequest,
    VisitSyncResponse,
)
from app.services.auth import get_current_user_optional
from app.services.visits import (
    build_followup_out,
    upsert_visit_from_payload,
    visit_to_out,
)

router = APIRouter(prefix="/api", tags=["visits"])


@router.get("/visits", response_model=list[VisitOut])
async def list_visits(
    category: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
) -> list[VisitOut]:
    stmt = (
        select(Visit)
        .join(Patient, Visit.patient_id == Patient.id)
        .options(selectinload(Visit.patient), selectinload(Visit.referral))
        .order_by(Visit.created_at.desc())
        .limit(limit)
    )
    if category and category != "all":
        stmt = stmt.where(Visit.category == category)
    if risk_level:
        stmt = stmt.where(Visit.risk_level == risk_level)
    if ward:
        stmt = stmt.where(Patient.ward == ward)

    res = await db.execute(stmt)
    visits = res.scalars().all()

    if q and q.strip():
        needle = q.strip().lower()
        visits = [
            v
            for v in visits
            if needle in v.patient.full_name.lower()
            or needle in v.patient.ward.lower()
            or needle in v.client_uuid.lower()
            or needle in " ".join(v.symptoms_json or []).lower()
            or needle in " ".join(v.stock_needed_json or []).lower()
        ]

    return [visit_to_out(v) for v in visits]


@router.post("/visits", response_model=VisitOut)
async def create_visit(
    payload: VisitPayload,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
) -> VisitOut:
    visit, _ = await upsert_visit_from_payload(
        db,
        payload,
        recorded_by=user.id if user else None,
    )
    await db.commit()
    return visit_to_out(visit)


@router.post("/visits/sync", response_model=VisitSyncResponse)
async def sync_visits(
    body: VisitSyncRequest,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
) -> VisitSyncResponse:
    results = []
    seen_in_batch = {}
    for payload in body.visits:
        _, item_res = await upsert_visit_from_payload(
            db,
            payload,
            recorded_by=user.id if user else None,
            seen_in_batch=seen_in_batch,
        )
        results.append(item_res)

    await db.commit()
    created = sum(1 for r in results if r.status == "created")
    dupes = len(results) - created
    return VisitSyncResponse(
        synced_count=created,
        duplicate_count=dupes,
        results=results,
    )


@router.get("/followups", response_model=list[FollowupOut])
async def list_followups(
    bucket: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[FollowupOut]:
    stmt = (
        select(Visit)
        .options(selectinload(Visit.patient))
        .order_by(Visit.followup_due_at.asc())
    )
    res = await db.execute(stmt)
    visits = res.scalars().all()

    items = [build_followup_out(v) for v in visits]
    if bucket and bucket != "all":
        items = [i for i in items if i.bucket == bucket]
    return items
