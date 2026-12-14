"""Unit tests for deterministic NHM/WHO triage rules and plausibility guard."""

from app.services.nlp_offline import parse_universal_deterministic
from app.services.triage import evaluate_clinical_triage


def test_plausibility_guard_diastolic_gte_systolic():
    res = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Kavita Bai",
            "bp_systolic": 145,
            "bp_diastolic": 195,
            "confidence": 0.95,
        }
    )
    assert res.risk_level == "VERIFY"
    assert len(res.confidence_issues) == 1
    assert res.confidence_issues[0].field == "bp"
    assert res.confidence_issues[0].suggested_a == 145
    assert res.confidence_issues[0].suggested_b == 95


def test_plausibility_guard_bp_bounds():
    low_sys = evaluate_clinical_triage(
        {"category": "ncd", "patient_name": "Ram", "bp_systolic": 55, "bp_diastolic": 40}
    )
    high_sys = evaluate_clinical_triage(
        {"category": "ncd", "patient_name": "Ram", "bp_systolic": 265, "bp_diastolic": 110}
    )
    low_dia = evaluate_clinical_triage(
        {"category": "ncd", "patient_name": "Ram", "bp_systolic": 110, "bp_diastolic": 25}
    )
    high_dia = evaluate_clinical_triage(
        {"category": "ncd", "patient_name": "Ram", "bp_systolic": 180, "bp_diastolic": 155}
    )
    for res in (low_sys, high_sys, low_dia, high_dia):
        assert res.risk_level == "VERIFY"
        assert res.confidence_issues[0].field == "bp"


def test_plausibility_guard_low_confidence_triggers_verify():
    res = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Lakshmi Devi",
            "bp_systolic": 118,
            "bp_diastolic": 76,
            "confidence": 0.72,
        }
    )
    assert res.risk_level == "VERIFY"
    assert any(issue.field == "confidence" for issue in res.confidence_issues)


def test_maternal_high_risk_rules():
    # BP >= 140/90
    bp_high = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Sunita Devi",
            "bp_systolic": 145,
            "bp_diastolic": 95,
            "symptoms": ["Pedal Edema"],
        }
    )
    assert bp_high.risk_level == "HIGH_RISK"
    assert bp_high.followup_hours == 24

    # Vaginal bleeding
    bleeding = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Radha Devi",
            "bp_systolic": 110,
            "bp_diastolic": 70,
            "symptoms": ["Vaginal Bleeding"],
        }
    )
    assert bleeding.risk_level == "HIGH_RISK"
    assert "bleeding" in bleeding.risk_reason.lower()

    # Severe anemia Hb < 7.0
    anemia = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Sita Devi",
            "bp_systolic": 112,
            "bp_diastolic": 74,
            "hb": 6.5,
        }
    )
    assert anemia.risk_level == "HIGH_RISK"
    assert "anemia" in anemia.risk_reason.lower()

    # Normal maternal
    normal = evaluate_clinical_triage(
        {
            "category": "maternal",
            "patient_name": "Lakshmi Devi",
            "bp_systolic": 118,
            "bp_diastolic": 76,
            "hb": 10.8,
        }
    )
    assert normal.risk_level == "NORMAL"
    assert normal.followup_hours == 48


def test_ncd_high_risk_rules():
    high_bp = evaluate_clinical_triage(
        {
            "category": "ncd",
            "patient_name": "Harishankar Mahto",
            "bp_systolic": 142,
            "bp_diastolic": 88,
            "rbs": 150,
        }
    )
    assert high_bp.risk_level == "HIGH_RISK"

    high_rbs = evaluate_clinical_triage(
        {
            "category": "ncd",
            "patient_name": "Rameshwar Yadav",
            "bp_systolic": 124,
            "bp_diastolic": 80,
            "rbs": 205,
        }
    )
    assert high_rbs.risk_level == "HIGH_RISK"

    normal_ncd = evaluate_clinical_triage(
        {
            "category": "ncd",
            "patient_name": "Mohan Lal",
            "bp_systolic": 128,
            "bp_diastolic": 82,
            "rbs": 162,
        }
    )
    assert normal_ncd.risk_level == "NORMAL"
    assert normal_ncd.followup_hours == 72


def test_child_and_general_high_fever_rules():
    child_high = evaluate_clinical_triage(
        {"category": "child", "patient_name": "Chotu Aarav", "temp_f": 102.0}
    )
    assert child_high.risk_level == "HIGH_RISK"

    child_ok = evaluate_clinical_triage(
        {"category": "child", "patient_name": "Chotu Aarav", "temp_f": 101.4}
    )
    assert child_ok.risk_level == "NORMAL"

    general_high = evaluate_clinical_triage(
        {"category": "general", "patient_name": "Meena Kumari", "temp_f": 102.4}
    )
    assert general_high.risk_level == "HIGH_RISK"


def test_offline_nlp_parses_vernacular_and_routes_category():
    parsed = parse_universal_deterministic(
        "Sunita Devi, Ward 4, saatwan mahina hai, BP 145 by 95, pairon mein sujan hai, aur laal goli khatam ho gayi"
    )
    assert parsed.category == "maternal"
    assert parsed.patient_name == "Sunita Devi"
    assert parsed.ward == "Ward 4"
    assert parsed.gestation_months == 7
    assert parsed.bp_systolic == 145
    assert parsed.bp_diastolic == 95
    assert "Pedal Edema" in parsed.symptoms
    assert "IFA Iron Tablets" in parsed.stock_needed
