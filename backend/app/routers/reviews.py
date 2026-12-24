from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Deck, Flashcard, ReviewLog, User
from app.schemas import AnalyticsSummaryOut, DailyActivityOut, FlashcardOut, ReviewRequest
from app.security import get_current_user
from app.services.sm2_service import compute_sm2_schedule

router = APIRouter(tags=["Reviews & Analytics"])


@router.get("/api/v1/reviews/due", response_model=list[FlashcardOut])
def list_all_due_cards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Flashcard]:
    now = datetime.now(timezone.utc)
    return list(
        db.scalars(
            select(Flashcard)
            .join(Deck, Deck.id == Flashcard.deck_id)
            .where(Deck.user_id == current_user.id, Flashcard.next_review_at <= now)
            .order_by(Flashcard.next_review_at.asc(), Flashcard.id.asc())
        ).all()
    )


@router.post("/api/v1/cards/{card_id}/review", response_model=FlashcardOut)
def submit_card_review(
    card_id: int,
    payload: ReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Flashcard:
    card = db.get(Flashcard, card_id)
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flashcard not found")

    deck = db.get(Deck, card.deck_id)
    if deck is None or deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot review another user's card")

    now = datetime.now(timezone.utc)
    schedule = compute_sm2_schedule(
        repetitions=card.repetitions,
        interval_days=card.interval_days,
        ease_factor=card.ease_factor,
        quality=payload.quality,
        now=now,
    )

    card.repetitions = schedule.repetitions
    card.interval_days = schedule.interval_days
    card.ease_factor = schedule.ease_factor
    card.next_review_at = schedule.next_review_at

    db.add(ReviewLog(card_id=card.id, user_id=current_user.id, quality=payload.quality, reviewed_at=now))
    db.commit()
    db.refresh(card)
    return card


def _compute_streak(review_days: set[date], today: date) -> int:
    if not review_days:
        return 0
    cursor = today if today in review_days else (today - timedelta(days=1))
    streak = 0
    while cursor in review_days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


@router.get("/api/v1/analytics/summary", response_model=AnalyticsSummaryOut)
def analytics_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AnalyticsSummaryOut:
    now = datetime.now(timezone.utc)
    today = now.date()

    total_decks = int(db.scalar(select(func.count(Deck.id)).where(Deck.user_id == current_user.id)) or 0)
    total_cards = int(
        db.scalar(
            select(func.count(Flashcard.id))
            .join(Deck, Deck.id == Flashcard.deck_id)
            .where(Deck.user_id == current_user.id)
        )
        or 0
    )
    due_now = int(
        db.scalar(
            select(func.count(Flashcard.id))
            .join(Deck, Deck.id == Flashcard.deck_id)
            .where(Deck.user_id == current_user.id, Flashcard.next_review_at <= now)
        )
        or 0
    )

    logs = db.scalars(select(ReviewLog).where(ReviewLog.user_id == current_user.id)).all()
    total_reviews = len(logs)
    passed = sum(1 for log in logs if log.quality >= 3)
    accuracy = round((passed / total_reviews) * 100.0, 1) if total_reviews else 0.0

    counts_by_day: dict[date, int] = {}
    for log in logs:
        d = log.reviewed_at.date()
        counts_by_day[d] = counts_by_day.get(d, 0) + 1

    streak = _compute_streak(set(counts_by_day.keys()), today)
    recent = [
        DailyActivityOut(day=today - timedelta(days=offset), reviews=counts_by_day.get(today - timedelta(days=offset), 0))
        for offset in range(6, -1, -1)
    ]

    return AnalyticsSummaryOut(
        total_decks=total_decks,
        total_cards=total_cards,
        due_now=due_now,
        total_reviews=total_reviews,
        accuracy_percent=accuracy,
        streak_days=streak,
        recent_activity=recent,
    )
