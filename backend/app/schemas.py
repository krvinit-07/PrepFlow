from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models import CardDifficulty

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(pattern=EMAIL_PATTERN, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN)
    password: str = Field(min_length=1)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DeckCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    topic: str = Field(min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=300)


class DeckOut(BaseModel):
    id: int
    user_id: int
    title: str
    topic: str
    description: str | None
    created_at: datetime
    card_count: int = 0
    due_count: int = 0


class FlashcardCreate(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    answer: str = Field(min_length=1, max_length=4000)
    difficulty: CardDifficulty = CardDifficulty.MEDIUM


class FlashcardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    question: str
    answer: str
    difficulty: str
    repetitions: int
    interval_days: int
    ease_factor: float
    next_review_at: datetime
    created_at: datetime


class ReviewRequest(BaseModel):
    quality: int = Field(ge=0, le=5)


class DailyActivityOut(BaseModel):
    day: date
    reviews: int


class AnalyticsSummaryOut(BaseModel):
    total_decks: int
    total_cards: int
    due_now: int
    total_reviews: int
    accuracy_percent: float
    streak_days: int
    recent_activity: list[DailyActivityOut]
