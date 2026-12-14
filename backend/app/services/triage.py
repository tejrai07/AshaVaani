"""Deterministic NHM / WHO clinical triage and plausibility guard.

Never delegates risk classification to an LLM. Runs identically on every visit
extraction and visit sync payload.
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.schemas import MissingField, TriageIssue, TriageResult


def _get(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def evaluate_clinical_triage(record: Any) -> TriageResult:
    """Evaluate plausibility, mandatory fields, and NHM/WHO high-risk rules."""
    missing_fields: list[MissingField] = []
    confidence_issues: list[TriageIssue] = []

    category = _get(record, "category", "general") or "general"
    patient_name = (_get(record, "patient_name") or "").strip()
    bp_sys: Optional[int] = _get(record, "bp_systolic")
    bp_dia: Optional[int] = _get(record, "bp_diastolic")
    gestation_months: Optional[int] = _get(record, "gestation_months")
    hb: Optional[float] = _get(record, "hb")
    rbs: Optional[int] = _get(record, "rbs")
    temp_f: Optional[float] = _get(record, "temp_f")
    spo2_pct: Optional[int] = _get(record, "spo2_pct")
    fever_days: Optional[int] = _get(record, "fever_days")
    weight_kg: Optional[float] = _get(record, "weight_kg")
    vaccine_status: Optional[str] = _get(record, "vaccine_status")
    symptoms: list[str] = _get(record, "symptoms") or []
    confidence: float = float(_get(record, "confidence", 1.0) if _get(record, "confidence") is not None else 1.0)

    # 1. Mandatory patient name
    if len(patient_name) < 2:
        missing_fields.append(MissingField(field="patient_name", label="Patient Name"))

    # 2. Plausibility guard across all vitals
    if bp_sys is not None and bp_dia is not None:
        if bp_dia >= bp_sys or bp_sys < 60 or bp_sys > 260 or bp_dia < 30 or bp_dia > 150:
            sug_dia = bp_dia
            if 150 <= bp_dia <= 199:
                sug_dia = bp_dia - 100
            elif bp_dia >= bp_sys:
                sug_dia = max(60, min(95, bp_sys - 40))
            confidence_issues.append(
                TriageIssue(
                    field="bp",
                    label="Blood Pressure",
                    reason=(
                        f"BP {bp_sys}/{bp_dia} mmHg is clinically implausible "
                        "(systolic 60-260, diastolic 30-150, diastolic < systolic)."
                    ),
                    suggested_a=bp_sys,
                    suggested_b=sug_dia,
                )
            )
    elif (bp_sys is None) != (bp_dia is None):
        confidence_issues.append(
            TriageIssue(
                field="bp",
                label="Blood Pressure",
                reason="Both systolic and diastolic BP values are required.",
            )
        )

    if gestation_months is not None and (gestation_months < 1 or gestation_months > 10):
        confidence_issues.append(
            TriageIssue(
                field="gestation_months",
                label="Gestation Months",
                reason=f"Gestation {gestation_months} months is outside valid pregnancy range (1-10).",
            )
        )

    if rbs is not None and (rbs < 25 or rbs > 700):
        confidence_issues.append(
            TriageIssue(
                field="rbs",
                label="Blood Sugar",
                reason=f"Blood Sugar {rbs} mg/dL is outside valid glucometer range (25-700).",
            )
        )

    if temp_f is not None and (temp_f < 94.0 or temp_f > 108.0):
        confidence_issues.append(
            TriageIssue(
                field="temp_f",
                label="Temperature",
                reason=f"Temperature {temp_f} °F is outside clinical range (94-108 °F).",
            )
        )

    if spo2_pct is not None and (spo2_pct < 50 or spo2_pct > 100):
        confidence_issues.append(
            TriageIssue(
                field="spo2_pct",
                label="SpO2",
                reason=f"SpO2 {spo2_pct}% is outside valid pulse oximeter range (50-100%).",
            )
        )

    if hb is not None and (hb < 2.0 or hb > 20.0):
        confidence_issues.append(
            TriageIssue(
                field="hb",
                label="Hemoglobin",
                reason=f"Hemoglobin {hb} g/dL is outside valid range (2.0-20.0 g/dL).",
            )
        )

    if weight_kg is not None and (weight_kg < 0.5 or weight_kg > 200.0):
        confidence_issues.append(
            TriageIssue(
                field="weight_kg",
                label="Weight",
                reason=f"Weight {weight_kg} kg is outside valid range (0.5-200 kg).",
            )
        )

    if confidence < 0.80:
        confidence_issues.append(
            TriageIssue(
                field="confidence",
                label="Voice Confidence",
                reason=f"Speech recognition confidence ({confidence:.2f}) is below 0.80; verify extracted vitals.",
            )
        )

    # 3. Category-specific mandatory check
    if category == "maternal" and (bp_sys is None or bp_dia is None):
        missing_fields.append(MissingField(field="bp", label="Blood Pressure (BP)"))

    # 4. Hold in VERIFY if any plausibility or missing issue exists
    if confidence_issues or missing_fields:
        reason = confidence_issues[0].reason if confidence_issues else f"Missing {missing_fields[0].label}."
        return TriageResult(
            risk_level="VERIFY",
            risk_reason=reason,
            missing_fields=missing_fields,
            confidence_issues=confidence_issues,
            followup_hours=24,
        )

    # 5. Deterministic NHM / WHO High-Risk Rules
    sym_lower = " ".join(symptoms).lower()

    if category == "maternal":
        high_bp = (bp_sys is not None and bp_sys >= 140) or (bp_dia is not None and bp_dia >= 90)
        bleeding = "bleeding" in sym_lower
        severe_anemia = hb is not None and hb < 7.0

        reasons: list[str] = []
        if high_bp:
            has_edema = any(k in sym_lower for k in ("edema", "headache", "blurred"))
            reasons.append(
                f"Preeclampsia Alert: BP {bp_sys}/{bp_dia} mmHg (>= 140/90)"
                + (" with danger symptoms" if has_edema else "")
            )
        if bleeding:
            reasons.append("Obstetric Bleeding Alert: Vaginal bleeding reported")
        if severe_anemia:
            reasons.append(f"Severe Anemia Alert (PMSMA): Hemoglobin {hb} g/dL (< 7.0 g/dL)")

        if reasons:
            return TriageResult(
                risk_level="HIGH_RISK",
                risk_reason=" · ".join(reasons) + ".",
                followup_hours=24,
            )
        return TriageResult(
            risk_level="NORMAL",
            risk_reason="ANC/PNC vitals stable. Continue routine MCP card schedule.",
            followup_hours=48,
        )

    if category == "child":
        high_fever = temp_f is not None and temp_f >= 102.0
        danger_signs = any(
            k in sym_lower
            for k in ("fast breathing", "unable to feed", "lethargy", "severe dehydration", "bleeding")
        )
        if high_fever or danger_signs:
            reason = (
                f"Pediatric High Fever Alert: Temp {temp_f} °F (>= 102 °F)."
                if high_fever
                else "Pediatric IMNCI Danger Sign detected. Immediate PHC referral required."
            )
            return TriageResult(risk_level="HIGH_RISK", risk_reason=reason, followup_hours=24)

        reason = (
            f"HBNC routine care logged. Immunization note: {vaccine_status}."
            if vaccine_status
            else "No IMNCI danger signs. Continue ORS/home care and 48h check."
        )
        return TriageResult(risk_level="NORMAL", risk_reason=reason, followup_hours=48)

    if category == "ncd":
        high_bp = (bp_sys is not None and bp_sys >= 140) or (bp_dia is not None and bp_dia >= 90)
        high_sugar = rbs is not None and rbs >= 200
        hypo_sugar = rbs is not None and rbs < 70

        if high_bp or high_sugar or hypo_sugar:
            parts: list[str] = []
            if high_sugar:
                parts.append(f"Uncontrolled Hyperglycemia (RBS {rbs} mg/dL >= 200)")
            if hypo_sugar:
                parts.append(f"Hypoglycemia Alert (RBS {rbs} mg/dL < 70)")
            if high_bp:
                parts.append(f"Hypertension Alert (BP {bp_sys}/{bp_dia} mmHg >= 140/90)")
            return TriageResult(
                risk_level="HIGH_RISK",
                risk_reason=f"NP-NCD Urgent Referral: {' & '.join(parts)}.",
                followup_hours=24,
            )
        return TriageResult(
            risk_level="NORMAL",
            risk_reason="NP-NCD chronic follow-up recorded; monitor adherence and refill.",
            followup_hours=72,
        )

    # General / Fever & Communicable
    high_fever = temp_f is not None and temp_f >= 102.0
    hypoxia = spo2_pct is not None and spo2_pct < 94
    prolonged_fever = fever_days is not None and fever_days >= 5
    vector_warning = any(k in sym_lower for k in ("rash", "bleeding", "chills"))

    if high_fever or hypoxia or prolonged_fever or (temp_f is not None and temp_f >= 101.0 and vector_warning):
        reasons = []
        if hypoxia:
            reasons.append(f"Hypoxia (SpO2 {spo2_pct}% < 94%)")
        if high_fever:
            reasons.append(f"High Fever ({temp_f} °F >= 102 °F)")
        if prolonged_fever:
            reasons.append(f"Prolonged Fever ({fever_days} days)")
        if vector_warning:
            reasons.append("Possible Dengue/Malaria warning signs")
        return TriageResult(
            risk_level="HIGH_RISK",
            risk_reason=f"Urgent PHC Assessment: {' · '.join(reasons)}.",
            followup_hours=24,
        )

    return TriageResult(
        risk_level="NORMAL",
        risk_reason="General OPD visit logged; advise hydration and 48h review.",
        followup_hours=48,
    )


def compute_followup_due_at(base_time: Optional[datetime], followup_hours: int) -> datetime:
    dt = base_time or datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt + timedelta(hours=followup_hours)
