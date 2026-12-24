from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Deck, Flashcard, User
from app.schemas import DeckCreate, DeckOut, FlashcardCreate, FlashcardOut
from app.security import get_current_user

router = APIRouter(prefix="/api/v1/decks", tags=["Decks & Flashcards"])


def _require_owned_deck(db: Session, deck_id: int, user_id: int) -> Deck:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot access another user's deck")
    return deck


def _deck_to_out(db: Session, deck: Deck) -> DeckOut:
    now = datetime.now(timezone.utc)
    card_count = int(db.scalar(select(func.count(Flashcard.id)).where(Flashcard.deck_id == deck.id)) or 0)
    due_count = int(
        db.scalar(
            select(func.count(Flashcard.id)).where(
                Flashcard.deck_id == deck.id,
                Flashcard.next_review_at <= now,
            )
        )
        or 0
    )
    return DeckOut(
        id=deck.id,
        user_id=deck.user_id,
        title=deck.title,
        topic=deck.topic,
        description=deck.description,
        created_at=deck.created_at,
        card_count=card_count,
        due_count=due_count,
    )


@router.get("", response_model=list[DeckOut])
def list_decks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[DeckOut]:
    decks = db.scalars(
        select(Deck).where(Deck.user_id == current_user.id).order_by(Deck.created_at.desc())
    ).all()
    return [_deck_to_out(db, d) for d in decks]


@router.post("", response_model=DeckOut, status_code=status.HTTP_201_CREATED)
def create_deck(
    payload: DeckCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckOut:
    deck = Deck(
        user_id=current_user.id,
        title=payload.title.strip(),
        topic=payload.topic.strip(),
        description=payload.description.strip() if payload.description else None,
    )
    db.add(deck)
    db.commit()
    db.refresh(deck)
    return _deck_to_out(db, deck)


@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(
    deck_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    deck = _require_owned_deck(db, deck_id, current_user.id)
    db.delete(deck)
    db.commit()


@router.get("/{deck_id}/cards", response_model=list[FlashcardOut])
def list_deck_cards(
    deck_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Flashcard]:
    _require_owned_deck(db, deck_id, current_user.id)
    return list(
        db.scalars(
            select(Flashcard).where(Flashcard.deck_id == deck_id).order_by(Flashcard.created_at.desc())
        ).all()
    )


@router.post("/{deck_id}/cards", response_model=FlashcardOut, status_code=status.HTTP_201_CREATED)
def create_card(
    deck_id: int,
    payload: FlashcardCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Flashcard:
    _require_owned_deck(db, deck_id, current_user.id)
    card = Flashcard(
        deck_id=deck_id,
        question=payload.question.strip(),
        answer=payload.answer.strip(),
        difficulty=payload.difficulty.value,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


@router.get("/{deck_id}/due", response_model=list[FlashcardOut])
def get_due_cards_for_deck(
    deck_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Flashcard]:
    _require_owned_deck(db, deck_id, current_user.id)
    now = datetime.now(timezone.utc)
    return list(
        db.scalars(
            select(Flashcard)
            .where(Flashcard.deck_id == deck_id, Flashcard.next_review_at <= now)
            .order_by(Flashcard.next_review_at.asc(), Flashcard.id.asc())
        ).all()
    )
