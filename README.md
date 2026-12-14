# ASHA-Vaani — Voice-First Clinical Field Logger for Rural India

**ASHA-Vaani** is a mobile-first, offline-first healthcare PWA and PHC triage platform built for India's ASHA and Anganwadi frontline workers. Speak naturally in **Hindi, Marathi, Odia, or Tamil** (including Hinglish/regional code-switching) to log doorstep patient visits, automatically route records across **Maternal (ANC/PNC)**, **Child & Immunization (HBNC)**, **NCD & Chronic Care**, and **General / Fever** registers, run deterministic NHM/WHO clinical triage, manage longitudinal patient timelines & follow-ups, and escalate urgent cases to the **PHC Medical Officer Triage Inbox**.

- **Live Demo:** https://tejrai07.github.io/AshaVaani/
- **YouTube Walkthrough (< 3 min):** https://youtu.be/kTpp6vsIJUA

---

## Architecture Overview

- **`/frontend`**: React 18 + TypeScript + Vite + Tailwind CSS + Dexie.js (IndexedDB) + `vite-plugin-pwa` (Workbox offline cache).
- **`/backend`**: Python 3.12+ + FastAPI + SQLAlchemy 2 (async) + Pydantic v2 + Alembic (SQLite default locally; PostgreSQL/Supabase via `DATABASE_URL`).
- **`./index.html`**: Original single-file static prototype preserved for reference.

---

## Quick Start (One Command via Docker)

**No API keys or `.env` files are required.**

```bash
docker compose up --build
```

- **App (PWA Frontend + `/api` proxy):** `http://localhost:3000`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`

---

## Local Development (Without Docker)

### 1. Backend (FastAPI + SQLite)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Vite React PWA)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api` to `http://localhost:8000`).

---

## Dual-Engine Voice & Extraction Pipeline (Zero-Key Default)

| Layer | Default / Offline (Zero API Keys) | Optional Cloud Upgrade (Backend Env Only) |
| :--- | :--- | :--- |
| **Speech-to-Text** | Browser Web Speech API (`hi-IN`, `mr-IN`, `or-IN`, `ta-IN`) + Web Audio waveform | `SARVAM_API_KEY` -> `POST /api/voice/transcribe` (Sarvam `saaras:v4`, `mode="codemix"`) |
| **Clinical Extraction** | Deterministic On-Device NLP parser (Indic numerals, colloquial mappings, category routing) | `GEMINI_API_KEY` -> `POST /api/voice/extract` (`google-genai` strict Pydantic schema, `GEMINI_MODEL`, auto-fallback to offline engine) |
| **Clinical Triage** | Deterministic NHM/WHO rules + Plausibility Guard (client & server; never LLM-classified) | Deterministic NHM/WHO rules + Plausibility Guard |

---

## Demo Accounts & Quick-Login

The backend seeds two demo accounts automatically on startup (also accessible via 1-click **Demo Quick-Login** in the **SIGN IN** modal):

- **ASHA Worker (Mobile Field Logger):** Phone `9876543210` · PIN `1234`
- **PHC Doctor (Desktop Triage Inbox):** Phone `9876500001` · PIN `1234`

---

## Verification Tests

```powershell
# Backend unit & integration tests (triage, plausibility guard, sync idempotency, RBAC, zero-key voice)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + production PWA build
cd frontend
npm run build
```

```

- **App (PWA Frontend + `/api` proxy):** `http://localhost:3000`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`

---

## Local Development (Without Docker)

### 1. Backend (FastAPI + SQLite)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Vite React PWA)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api` to `http://localhost:8000`).

---

## Dual-Engine Voice & Extraction Pipeline (Zero-Key Default)

| Layer | Default / Offline (Zero API Keys) | Optional Cloud Upgrade (Backend Env Only) |
| :--- | :--- | :--- |
| **Speech-to-Text** | Browser Web Speech API (`hi-IN`, `mr-IN`, `or-IN`, `ta-IN`) + Web Audio waveform | `SARVAM_API_KEY` -> `POST /api/voice/transcribe` (Sarvam `saaras:v4`, `mode="codemix"`) |
| **Clinical Extraction** | Deterministic On-Device NLP parser (Indic numerals, colloquial mappings, category routing) | `GEMINI_API_KEY` -> `POST /api/voice/extract` (`google-genai` strict Pydantic schema, `GEMINI_MODEL`, auto-fallback to offline engine) |
| **Clinical Triage** | Deterministic NHM/WHO rules + Plausibility Guard (client & server; never LLM-classified) | Deterministic NHM/WHO rules + Plausibility Guard |

---

## Demo Accounts & Quick-Login

The backend seeds two demo accounts automatically on startup (also accessible via 1-click **Demo Quick-Login** in the **SIGN IN** modal):

- **ASHA Worker (Mobile Field Logger):** Phone `9876543210` · PIN `1234`
- **PHC Doctor (Desktop Triage Inbox):** Phone `9876500001` · PIN `1234`

---

## Verification Tests

```powershell
# Backend unit & integration tests (triage, plausibility guard, sync idempotency, RBAC, zero-key voice)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + production PWA build
cd frontend
npm run build
```