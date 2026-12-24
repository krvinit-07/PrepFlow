# PrepFlow

Spaced-repetition (SM-2) & interview practice platform built for **Web** (Next.js + TypeScript) and **Mobile** (Flutter) backed by **FastAPI + PostgreSQL**.

## Architecture

- **`backend/`**: FastAPI, SQLAlchemy 2.0, PostgreSQL (`psycopg` driver, SQLite fallback for local dev), JWT auth, SM-2 spaced-repetition scheduler (`sm2_service.py`), streak & accuracy analytics, and `pytest` tests.
- **`web/`**: Next.js 15 + React 19 + TypeScript study dashboard with deck/card management, interactive flashcard review, and analytics summary.
- **`mobile/`**: Flutter (Material 3) mobile app for daily flashcard review and streak tracking.

## Quickstart

### Backend (`FastAPI`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### Web (`Next.js + TypeScript`)
```powershell
cd web
npm.cmd install
npm.cmd run dev
```

### Mobile (`Flutter`)
```powershell
cd mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000
```
