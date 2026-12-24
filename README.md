# PrepFlow

Spaced-repetition (`SM-2`) & technical interview preparation platform built for **Web** (Next.js + TypeScript) and **Mobile** (Flutter) backed by **FastAPI + PostgreSQL**.

## Interface & Output Demo

![PrepFlow Study Queue & SM-2 Flashcard Dashboard](docs/screenshots/dashboard.png)

*Shown above: Active **Python & FastAPI** study session showing revealed answer + SM-2 rating controls (`Again (1)`, `Hard (3)`, `Good (4)`, `Easy (5)`), top-level study metrics (`Due Now`, `Total Cards`, `Accuracy`, `Streak`), deck switching, and per-card repetition/easiness-factor (`EF`) state.*

## Key Engineering Highlights

- **SM-2 Spaced Repetition Engine (`sm2_service.py`):** Dynamically updates `repetitions`, `interval_days`, `easiness_factor`, and `next_review_at` after every review quality grade (`0–5`).
- **Streak & Retention Analytics:** Tracks due queue size, total cards, review accuracy percentage, and daily study streak across decks.
- **Unified Web + Mobile API:** Designed for seamless study continuity across Next.js 15 web sessions and Flutter Material 3 mobile sessions.

## Architecture

- **`backend/`**: FastAPI, SQLAlchemy 2.0, PostgreSQL (`psycopg` driver with SQLite fallback for local dev), JWT auth, SM-2 scheduler, and `pytest` tests (`3/3` passing).
- **`web/`**: Next.js 15 + React 19 + TypeScript study dashboard with deck creation, flashcard composer, interactive answer reveal, and analytics cards.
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

## Core API Endpoints

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` — JWT authentication
- `GET /api/v1/decks`, `POST /api/v1/decks`, `DELETE /api/v1/decks/{deck_id}` — Deck lifecycle management
- `GET /api/v1/decks/{deck_id}/cards`, `POST /api/v1/decks/{deck_id}/cards` — Flashcard creation & listing
- `GET /api/v1/decks/{deck_id}/due`, `GET /api/v1/reviews/due` — Fetch cards due for review
- `POST /api/v1/cards/{card_id}/review` — Submit review quality (`0–5`) and advance SM-2 schedule
- `GET /api/v1/analytics/summary` — Fetch `due_now`, card totals, accuracy, and streak metrics
