"""Pydantic v2 request and response schemas for ASHA-Vaani API."""

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


CategoryType = Literal["maternal", "child", "ncd", "general"]
RiskLevelType = Literal["NORMAL", "VERIFY", "HIGH_RISK"]
RoleType = Literal["ASHA_WORKER", "PHC_DOCTOR"]
ReferralStatusType = Literal["OPEN", "ACKNOWLEDGED", "RESOLVED"]
LangCodeType = Literal["hi", "mr", "or", "ta"]


class MappedTerm(BaseModel):
    raw: str
    clinical: str


class TriageIssue(BaseModel):
    field: str
    label: str
    reason: str
    suggested_a: Optional[int] = None
    suggested_b: Optional[int] = None


class MissingField(BaseModel):
    field: str
    label: str


class TriageResult(BaseModel):
    risk_level: RiskLevelType
    risk_reason: str
    missing_fields: list[MissingField] = Field(default_factory=list)
    confidence_issues: list[TriageIssue] = Field(default_factory=list)
    followup_hours: int = 48


# ---------------------------------------------------------------------------
# Auth schemas
# ---------------------------------------------------------------------------
class LoginRequest(BaseModel):
    phone: str = Field(min_length=4, max_length=32)
    pin: str = Field(min_length=4, max_length=16)


class DemoLoginRequest(BaseModel):
    role: RoleType = "ASHA_WORKER"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    phone: str
    role: RoleType
    ward: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------------------------------------------------------------------
# Voice / NLP schemas
# ---------------------------------------------------------------------------
class VoiceStatusOut(BaseModel):
    sarvam_enabled: bool
    gemini_enabled: bool
    gemini_model: str


class VoiceTranscribeOut(BaseModel):
    transcript: str
    language_code: str
    engine_used: str = "Sarvam saaras:v4"


class ClinicalExtractionSchema(BaseModel):
    """Strict schema used for both Gemini structured output and deterministic NLP."""

    category: CategoryType = "general"
    patient_name: Optional[str] = None
    ward: Optional[str] = None
    age_text: Optional[str] = None
    gestation_months: Optional[int] = None
    postnatal_days: Optional[int] = None
    bp_systolic: Optional[int] = None
    bp_diastolic: Optional[int] = None
    hb: Optional[float] = None
    rbs: Optional[int] = None
    weight_kg: Optional[float] = None
    temp_f: Optional[float] = None
    spo2_pct: Optional[int] = None
    fever_days: Optional[int] = None
    vaccine_status: Optional[str] = None
    med_adherence: Optional[str] = None
    vaccines: list[str] = Field(default_factory=list)
    symptoms: list[str] = Field(default_factory=list)
    stock_needed: list[str] = Field(default_factory=list)
    mapped_terms: list[MappedTerm] = Field(default_factory=list)


class VoiceExtractRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=4000)
    lang: LangCodeType = "hi"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


class VoiceExtractOut(ClinicalExtractionSchema):
    transcript: str
    confidence: float
    engine_used: str
    triage: TriageResult


# ---------------------------------------------------------------------------
# Visit & Sync schemas
# ---------------------------------------------------------------------------
class VisitPayload(BaseModel):
    client_uuid: str = Field(min_length=4, max_length=64)
    patient_name: str = Field(min_length=1, max_length=120)
    ward: str = Field(default="Ward Unspecified", max_length=64)
    age_text: Optional[str] = Field(default=None, max_length=64)
    phone: Optional[str] = Field(default=None, max_length=32)
    abha_id: Optional[str] = Field(default=None, max_length=64)

    category: CategoryType = "general"
    gestation_months: Optional[int] = None
    postnatal_days: Optional[int] = None
    bp_systolic: Optional[int] = None
    bp_diastolic: Optional[int] = None
    hb: Optional[float] = None
    rbs: Optional[int] = None
    temp_f: Optional[float] = None
    spo2_pct: Optional[int] = None
    fever_days: Optional[int] = None
    weight_kg: Optional[float] = None
    vaccine_status: Optional[str] = None
    med_adherence: Optional[str] = None

    vaccines: list[str] = Field(default_factory=list)
    symptoms: list[str] = Field(default_factory=list)
    stock_needed: list[str] = Field(default_factory=list)
    mapped_terms: list[MappedTerm] = Field(default_factory=list)

    transcript: str = ""
    engine_used: str = "On-Device Offline Engine"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    created_at: Optional[datetime] = None


class VisitSyncRequest(BaseModel):
    visits: list[VisitPayload] = Field(min_length=1, max_length=200)


class ReferralBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: ReferralStatusType
    doctor_notes: Optional[str] = None
    notified_via: Optional[str] = None
    updated_at: datetime


class VisitOut(BaseModel):
    id: str
    client_uuid: str
    patient_id: str
    patient_name: str
    ward: str
    age_text: Optional[str] = None
    abha_id: Optional[str] = None
    recorded_by: Optional[str] = None
    category: CategoryType
    gestation_months: Optional[int] = None
    postnatal_days: Optional[int] = None
    bp_systolic: Optional[int] = None
    bp_diastolic: Optional[int] = None
    hb: Optional[float] = None
    rbs: Optional[int] = None
    temp_f: Optional[float] = None
    spo2_pct: Optional[int] = None
    fever_days: Optional[int] = None
    weight_kg: Optional[float] = None
    vaccine_status: Optional[str] = None
    med_adherence: Optional[str] = None
    vaccines: list[str] = Field(default_factory=list)
    symptoms: list[str] = Field(default_factory=list)
    stock_needed: list[str] = Field(default_factory=list)
    mapped_terms: list[MappedTerm] = Field(default_factory=list)
    risk_level: RiskLevelType
    risk_reason: str
    followup_due_at: Optional[datetime] = None
    transcript: str
    engine_used: str
    confidence: float
    created_at: datetime
    referral: Optional[ReferralBriefOut] = None


class SyncItemResult(BaseModel):
    client_uuid: str
    visit_id: str
    patient_id: str
    status: Literal["created", "already_synced"]
    risk_level: RiskLevelType
    referral_id: Optional[str] = None


class VisitSyncResponse(BaseModel):
    synced_count: int
    duplicate_count: int
    results: list[SyncItemResult]


# ---------------------------------------------------------------------------
# Patient & Follow-up schemas
# ---------------------------------------------------------------------------
class PatientSummaryOut(BaseModel):
    id: str
    full_name: str
    ward: str
    category_primary: CategoryType
    age_text: Optional[str] = None
    phone: Optional[str] = None
    abha_id: Optional[str] = None
    visit_count: int
    latest_risk_level: Optional[RiskLevelType] = None
    latest_visit_at: Optional[datetime] = None
    created_at: datetime


class PatientDetailOut(BaseModel):
    id: str
    full_name: str
    ward: str
    category_primary: CategoryType
    age_text: Optional[str] = None
    phone: Optional[str] = None
    abha_id: Optional[str] = None
    created_at: datetime
    visits: list[VisitOut]


class FollowupOut(BaseModel):
    visit_id: str
    patient_id: str
    patient_name: str
    ward: str
    category: CategoryType
    risk_level: RiskLevelType
    risk_reason: str
    followup_due_at: datetime
    bucket: Literal["overdue", "due_24h", "due_48h", "due_72h", "later"]
    hours_remaining: float


# ---------------------------------------------------------------------------
# Referral schemas
# ---------------------------------------------------------------------------
class ReferralOut(BaseModel):
    id: str
    visit_id: str
    status: ReferralStatusType
    doctor_notes: Optional[str] = None
    notified_via: Optional[str] = None
    updated_at: datetime
    visit: VisitOut
    patient_history: list[VisitOut] = Field(default_factory=list)


class ReferralUpdateRequest(BaseModel):
    status: Optional[ReferralStatusType] = None
    doctor_notes: Optional[str] = Field(default=None, max_length=2000)
    notified_via: Optional[str] = Field(default=None, max_length=64)
