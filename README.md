# DentIA

AI decision support for dental practices: X-ray analysis, a literature assistant with cited sources,
appointments, reports, prescriptions, and online booking for patients.

> Decision support only. Every AI suggestion must be reviewed and confirmed by a qualified dentist.
> This project uses **synthetic patient data only**.

## What is inside

| Folder | Role | Port |
|---|---|---|
| `frontend/` | React + Vite app: doctor, secretary and public patient pages | 5173 |
| `backend/` | FastAPI API: analyses, assistant, reports, secretaries, watch agent | 8000 |
| `vision/` | DENTEX YOLO models (caries, deep caries, periapical lesions, impacted teeth, tooth numbers) | 8002 |
| `rag/` | Literature retrieval (ChromaDB + bge-m3), see `rag/README.md` | 8003 |
| `rag-mock/` | PubMed search + ingestion used by the automatic watch agent | 8001 |
| `db/` | Supabase SQL migrations (run in order), plus `seed_demo.sql` | — |
| `workflows/` | n8n workflows (appointment reminders, RAG updates) | — |

The database and authentication run on Supabase. The answer model runs locally with Ollama.

## Run it (Windows)

Requirements: Python 3.10–3.12, Node.js, [Ollama](https://ollama.com).

```powershell
cd dentiaMVP
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup.ps1                  # once: builds the Python environments of every service
cd frontend; npm install; cd ..   # once
ollama pull bge-m3           # once: embedding model
ollama pull qwen2.5:3b       # once: answer model
.\start.ps1                  # every time: opens one window per service
```

Then open http://localhost:5173.

Configuration lives in `backend/.env`, `frontend/.env.local`, `rag/.env` and `rag-mock/.env`
(copy the matching `.env.example` files). Never commit them.

## Demo data

`db/seed_demo.sql` fills the practice of one doctor with a realistic history (24 synthetic patients,
about 400 appointments over 12 weeks, reports, prescriptions, patient requests). Run it once in the
Supabase SQL Editor; `db/seed_demo_undo.sql` removes all of it. Seeded patients have no email address,
so the n8n reminder workflow never contacts them.

## Roles

- **Doctor**: dashboard, patients and tooth chart, X-ray analysis and review, reports, prescriptions,
  agenda, clinical assistant, notifications, team settings.
- **Secretary**: booking requests, agenda, patient contact details (no medical data).
- **Patient** (no account): find a practice at `/cabinets` and send a booking request.
