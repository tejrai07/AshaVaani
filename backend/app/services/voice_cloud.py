"""Optional cloud STT (Sarvam saaras:v4) and Extraction (Gemini) with safe fallback."""

import asyncio
import json
from typing import Optional

import httpx

from app.config import settings
from app.schemas import ClinicalExtractionSchema, LangCodeType
from app.services.nlp_offline import parse_universal_deterministic

LOCALE_MAP: dict[LangCodeType, str] = {
    "hi": "hi-IN",
    "mr": "mr-IN",
    "or": "or-IN",
    "ta": "ta-IN",
}

SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"


async def transcribe_with_sarvam(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
    lang: LangCodeType,
) -> tuple[str, str]:
    """Transcribe audio blob using Sarvam saaras:v4 (codemix mode).

    Raises RuntimeError if SARVAM_API_KEY is missing or upstream call fails.
    """
    if not settings.sarvam_api_key:
        raise RuntimeError("SARVAM_API_KEY is not configured")

    locale = LOCALE_MAP.get(lang, "hi-IN")
    headers = {"api-subscription-key": settings.sarvam_api_key}
    files = {"file": (filename or "recording.webm", audio_bytes, content_type or "audio/webm")}
    data = {
        "model": settings.sarvam_model,
        "mode": "codemix",
        "language_code": locale,
    }

    async with httpx.AsyncClient(timeout=25.0) as client:
        resp = await client.post(SARVAM_STT_URL, headers=headers, files=files, data=data)
        resp.raise_for_status()
        payload = resp.json()

    transcript = (payload.get("transcript") or "").strip()
    detected_lang = payload.get("language_code") or locale
    return transcript, detected_lang


def _merge_with_fallback(
    cloud: ClinicalExtractionSchema,
    backup: ClinicalExtractionSchema,
) -> ClinicalExtractionSchema:
    return ClinicalExtractionSchema(
        category=cloud.category or backup.category,
        patient_name=cloud.patient_name or backup.patient_name,
        ward=cloud.ward or backup.ward,
        age_text=cloud.age_text or backup.age_text,
        gestation_months=cloud.gestation_months if cloud.gestation_months is not None else backup.gestation_months,
        postnatal_days=cloud.postnatal_days if cloud.postnatal_days is not None else backup.postnatal_days,
        bp_systolic=cloud.bp_systolic if cloud.bp_systolic is not None else backup.bp_systolic,
        bp_diastolic=cloud.bp_diastolic if cloud.bp_diastolic is not None else backup.bp_diastolic,
        hb=cloud.hb if cloud.hb is not None else backup.hb,
        rbs=cloud.rbs if cloud.rbs is not None else backup.rbs,
        weight_kg=cloud.weight_kg if cloud.weight_kg is not None else backup.weight_kg,
        temp_f=cloud.temp_f if cloud.temp_f is not None else backup.temp_f,
        spo2_pct=cloud.spo2_pct if cloud.spo2_pct is not None else backup.spo2_pct,
        fever_days=cloud.fever_days if cloud.fever_days is not None else backup.fever_days,
        vaccine_status=cloud.vaccine_status or backup.vaccine_status,
        med_adherence=cloud.med_adherence or backup.med_adherence,
        vaccines=cloud.vaccines or backup.vaccines,
        symptoms=cloud.symptoms or backup.symptoms,
        stock_needed=cloud.stock_needed or backup.stock_needed,
        mapped_terms=cloud.mapped_terms or backup.mapped_terms,
    )


async def extract_clinical_with_fallback(
    transcript: str,
    lang: LangCodeType = "hi",
) -> tuple[ClinicalExtractionSchema, str]:
    """Extract structured clinical fields using Gemini when configured, else offline NLP.

    Automatically falls back to deterministic on-device NLP on timeout, error, or missing key.
    """
    backup = parse_universal_deterministic(transcript)
    if not settings.gemini_api_key:
        return backup, "On-Device Offline Engine"

    system_instruction = (
        "You are a clinical vernacular NLP extractor for ASHA-Vaani, an Indian frontline healthcare logger.\n"
        "Classify the spoken utterance into exactly one category: maternal, child, ncd, or general.\n"
        "Rules:\n"
        "1. Extract exact spoken numbers even if clinically implausible (e.g., BP 145 by 195 -> "
        "bp_systolic=145, bp_diastolic=195) so our safety validator catches it.\n"
        "2. Normalize colloquial Hindi/Marathi/Odia/Tamil phrases to concise clinical English in "
        "symptoms, stock_needed, and mapped_terms.\n"
        "3. Return null for any field not mentioned. Never invent data."
    )

    def _call_gemini_sync() -> Optional[ClinicalExtractionSchema]:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.gemini_api_key)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=f'Spoken field note ({lang}): "{transcript}"',
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=ClinicalExtractionSchema,
                temperature=0.1,
            ),
        )
        if not response or not response.text:
            return None
        data = json.loads(response.text)
        return ClinicalExtractionSchema.model_validate(data)

    try:
        parsed = await asyncio.wait_for(asyncio.to_thread(_call_gemini_sync), timeout=12.0)
        if parsed is None:
            return backup, "On-Device Offline Engine"
        return _merge_with_fallback(parsed, backup), f"Gemini ({settings.gemini_model})"
    except Exception:
        return backup, "On-Device Offline Engine"
