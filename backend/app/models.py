"""SQLAlchemy 2.0 ORM models for ASHA-Vaani."""

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(24), nullable=False, default="ASHA_WORKER")
    ward: Mapped[str] = mapped_column(String(64), nullable=False, default="Ward 1")
    pin_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    visits: Mapped[list["Visit"]] = relationship("Visit", back_populates="recorder")


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    full_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    ward: Mapped[str] = mapped_column(String(64), index=True, nullable=False, default="Ward Unspecified")
    category_primary: Mapped[str] = mapped_column(String(32), nullable=False, default="general")
    age_text: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    abha_id: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    visits: Mapped[list["Visit"]] = relationship(
        "Visit", back_populates="patient", order_by="Visit.created_at.desc()"
    )


class Visit(Base):
    __tablename__ = "visits"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    client_uuid: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), index=True, nullable=False)
    recorded_by: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    category: Mapped[str] = mapped_column(String(32), index=True, nullable=False, default="general")
    gestation_months: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    postnatal_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    bp_systolic: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    bp_diastolic: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    hb: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rbs: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    temp_f: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    spo2_pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    fever_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    weight_kg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    vaccine_status: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    med_adherence: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)

    vaccines_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    symptoms_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    stock_needed_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    mappings_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    risk_level: Mapped[str] = mapped_column(String(16), index=True, nullable=False, default="NORMAL")
    risk_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    followup_due_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    transcript: Mapped[str] = mapped_column(Text, nullable=False, default="")
    engine_used: Mapped[str] = mapped_column(String(64), nullable=False, default="On-Device Offline Engine")
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True, nullable=False)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="visits")
    recorder: Mapped[Optional["User"]] = relationship("User", back_populates="visits")
    referral: Mapped[Optional["Referral"]] = relationship(
        "Referral", back_populates="visit", uselist=False, cascade="all, delete-orphan"
    )


class Referral(Base):
    __tablename__ = "referrals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    visit_id: Mapped[str] = mapped_column(ForeignKey("visits.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(24), index=True, nullable=False, default="OPEN")
    doctor_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notified_via: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    visit: Mapped["Visit"] = relationship("Visit", back_populates="referral")
