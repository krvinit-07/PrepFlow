from dataclasses import dataclass
from datetime import datetime, timedelta, timezone


@dataclass(frozen=True)
class SM2Result:
    repetitions: int
    interval_days: int
    ease_factor: float
    next_review_at: datetime


def compute_sm2_schedule(
    *,
    repetitions: int,
    interval_days: int,
    ease_factor: float,
    quality: int,
    now: datetime | None = None,
) -> SM2Result:
    """
    Compute next SM-2 spaced-repetition schedule for quality in [0, 5].

    - quality < 3 resets repetitions to 0 and interval to 1 day.
    - quality >= 3 advances intervals: 1 day -> 6 days -> round(interval * ease_factor).
    - ease_factor is clamped to a minimum of 1.3.
    """
    if quality < 0 or quality > 5:
        raise ValueError("quality must be between 0 and 5")

    ref = now or datetime.now(timezone.utc)

    if quality < 3:
        new_reps = 0
        new_interval = 1
    else:
        if repetitions == 0:
            new_interval = 1
        elif repetitions == 1:
            new_interval = 6
        else:
            new_interval = max(1, round(interval_days * ease_factor))
        new_reps = repetitions + 1

    new_ef = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    new_ef = round(max(1.3, new_ef), 4)

    return SM2Result(
        repetitions=new_reps,
        interval_days=new_interval,
        ease_factor=new_ef,
        next_review_at=ref + timedelta(days=new_interval),
    )
