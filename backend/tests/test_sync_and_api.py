"""Integration tests for sync idempotency, patient linking, auth/RBAC, referrals, and zero-key voice routes."""

from httpx import AsyncClient


async def test_sync_idempotency_and_patient_linking(client: AsyncClient):
    login_resp = await client.post("/api/auth/demo-login", json={"role": "ASHA_WORKER"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    visit_1 = {
        "client_uuid": "offline-uuid-001",
        "patient_name": "Sunita Devi",
        "ward": "Ward 4",
        "category": "maternal",
        "gestation_months": 7,
        "bp_systolic": 145,
        "bp_diastolic": 95,
        "symptoms": ["Pedal Edema"],
        "stock_needed": ["IFA Iron Tablets"],
        "transcript": "Sunita Devi, Ward 4, saatwan mahina, BP 145 by 95",
        "confidence": 0.94,
    }

    # First sync creates visit + HIGH_RISK referral
    resp1 = await client.post("/api/visits/sync", json={"visits": [visit_1]}, headers=headers)
    assert resp1.status_code == 200
    data1 = resp1.json()
    assert data1["synced_count"] == 1
    assert data1["duplicate_count"] == 0
    assert data1["results"][0]["status"] == "created"
    assert data1["results"][0]["risk_level"] == "HIGH_RISK"
    assert data1["results"][0]["referral_id"] is not None
    patient_id_1 = data1["results"][0]["patient_id"]
    visit_id_1 = data1["results"][0]["visit_id"]

    # Re-syncing the exact same client_uuid must be idempotent
    resp2 = await client.post("/api/visits/sync", json={"visits": [visit_1]}, headers=headers)
    assert resp2.status_code == 200
    data2 = resp2.json()
    assert data2["synced_count"] == 0
    assert data2["duplicate_count"] == 1
    assert data2["results"][0]["status"] == "already_synced"
    assert data2["results"][0]["visit_id"] == visit_id_1

    # Duplicate client_uuid within the same batch must also be idempotent
    visit_2 = {
        **visit_1,
        "client_uuid": "offline-uuid-002",
        "bp_systolic": 122,
        "bp_diastolic": 80,
        "symptoms": [],
    }
    resp3 = await client.post(
        "/api/visits/sync",
        json={"visits": [visit_2, visit_2]},
        headers=headers,
    )
    assert resp3.status_code == 200
    data3 = resp3.json()
    assert data3["synced_count"] == 1
    assert data3["duplicate_count"] == 1
    assert data3["results"][0]["patient_id"] == patient_id_1

    # Patient profile should have both visits linked chronologically
    p_resp = await client.get(f"/api/patients/{patient_id_1}")
    assert p_resp.status_code == 200
    p_data = p_resp.json()
    assert p_data["full_name"] == "Sunita Devi"
    assert len(p_data["visits"]) == 2


async def test_referral_rbac_and_status_workflow(client: AsyncClient):
    asha_login = await client.post("/api/auth/demo-login", json={"role": "ASHA_WORKER"})
    doc_login = await client.post("/api/auth/demo-login", json={"role": "PHC_DOCTOR"})
    asha_headers = {"Authorization": f"Bearer {asha_login.json()['access_token']}"}
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    sync_resp = await client.post(
        "/api/visits/sync",
        json={
            "visits": [
                {
                    "client_uuid": "high-risk-ncd-101",
                    "patient_name": "Rameshwar Yadav",
                    "ward": "Ward 2",
                    "category": "ncd",
                    "bp_systolic": 158,
                    "bp_diastolic": 96,
                    "rbs": 284,
                    "confidence": 0.96,
                }
            ]
        },
        headers=asha_headers,
    )
    referral_id = sync_resp.json()["results"][0]["referral_id"]
    assert referral_id is not None

    # ASHA can record notified_via (WhatsApp/SMS)
    notify_resp = await client.patch(
        f"/api/referrals/{referral_id}",
        json={"notified_via": "whatsapp"},
        headers=asha_headers,
    )
    assert notify_resp.status_code == 200
    assert notify_resp.json()["notified_via"] == "whatsapp"

    # ASHA cannot acknowledge/resolve clinical referral
    forbidden_resp = await client.patch(
        f"/api/referrals/{referral_id}",
        json={"status": "ACKNOWLEDGED"},
        headers=asha_headers,
    )
    assert forbidden_resp.status_code == 403

    # PHC_DOCTOR transitions OPEN -> ACKNOWLEDGED -> RESOLVED
    ack_resp = await client.patch(
        f"/api/referrals/{referral_id}",
        json={"status": "ACKNOWLEDGED", "doctor_notes": "Start Amlodipine 5mg and review at PHC."},
        headers=doc_headers,
    )
    assert ack_resp.status_code == 200
    assert ack_resp.json()["status"] == "ACKNOWLEDGED"

    res_resp = await client.patch(
        f"/api/referrals/{referral_id}",
        json={"status": "RESOLVED"},
        headers=doc_headers,
    )
    assert res_resp.status_code == 200
    assert res_resp.json()["status"] == "RESOLVED"


async def test_zero_key_voice_endpoints(client: AsyncClient):
    status_resp = await client.get("/api/voice/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["sarvam_enabled"] is False
    assert status_resp.json()["gemini_enabled"] is False

    extract_resp = await client.post(
        "/api/voice/extract",
        json={
            "transcript": "Kavita Bai, Ward 3, chhatha mahina, BP 145 by 195, thoda sir dard hai",
            "lang": "hi",
            "confidence": 0.95,
        },
    )
    assert extract_resp.status_code == 200
    body = extract_resp.json()
    assert body["engine_used"] == "On-Device Offline Engine"
    assert body["triage"]["risk_level"] == "VERIFY"
    assert body["triage"]["confidence_issues"][0]["suggested_b"] == 95

    transcribe_resp = await client.post(
        "/api/voice/transcribe",
        files={"file": ("clip.webm", b"dummy", "audio/webm")},
        data={"lang": "hi"},
    )
    assert transcribe_resp.status_code == 503
