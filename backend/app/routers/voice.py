"""Voice STT (optional Sarvam) and Clinical Extraction (optional Gemini + offline fallback)."""

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.config import settings
from app.schemas import (
    LangCodeType,
    VoiceExtractOut,
    VoiceExtractRequest,
    VoiceStatusOut,
    VoiceTranscribeOut,
)
from app.services.triage import evaluate_clinical_triage
from app.services.voice_cloud import extract_clinical_with_fallback, transcribe_with_sarvam

router = APIRouter(prefix="/api/voice", tags=["voice"])


@router.get("/status", response_model=VoiceStatusOut)
async def voice_status() -> VoiceStatusOut:
    return VoiceStatusOut(
        sarvam_enabled=bool(settings.sarvam_api_key),
        gemini_enabled=bool(settings.gemini_api_key),
        gemini_model=settings.gemini_model,
    )


@router.post("/transcribe", response_model=VoiceTranscribeOut)
async def transcribe_audio(
    file: UploadFile = File(...),
    lang: LangCodeType = Form("hi"),
) -> VoiceTranscribeOut:
    if not settings.sarvam_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SARVAM_API_KEY is not configured; use browser Web Speech API.",
        )

    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty audio upload")

    try:
        transcript, detected_lang = await transcribe_with_sarvam(
            audio_bytes=audio_bytes,
            filename=file.filename or "recording.webm",
            content_type=file.content_type or "audio/webm",
            lang=lang,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Sarvam STT failed: {exc}",
        ) from exc

    return VoiceTranscribeOut(
        transcript=transcript,
        language_code=detected_lang,
        engine_used=f"Sarvam {settings.sarvam_model}",
    )


@router.post("/extract", response_model=VoiceExtractOut)
async def extract_clinical(body: VoiceExtractRequest) -> VoiceExtractOut:
    extracted, engine_used = await extract_clinical_with_fallback(
        transcript=body.transcript,
        lang=body.lang,
    )
    triage_input = {
        **extracted.model_dump(),
        "confidence": body.confidence,
    }
    triage = evaluate_clinical_triage(triage_input)
    return VoiceExtractOut(
        **extracted.model_dump(),
        transcript=body.transcript,
        confidence=body.confidence,
        engine_used=engine_used,
        triage=triage,
    )
