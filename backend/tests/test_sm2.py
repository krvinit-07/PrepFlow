from datetime import datetime, timezone
import pytest

from app.services.sm2_service import compute_sm2_schedule


def test_sm2_progression_and_reset() -> None:
    now = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)

    r1 = compute_sm2_schedule(repetitions=0, interval_days=0, ease_factor=2.5, quality=4, now=now)
    assert r1.repetitions == 1
    assert r1.interval_days == 1

    r2 = compute_sm2_schedule(
        repetitions=r1.repetitions,
        interval_days=r1.interval_days,
        ease_factor=r1.ease_factor,
        quality=5,
        now=now,
    )
    assert r2.repetitions == 2
    assert r2.interval_days == 6

    r3 = compute_sm2_schedule(
        repetitions=r2.repetitions,
        interval_days=r2.interval_days,
        ease_factor=r2.ease_factor,
        quality=5,
        now=now,
    )
    assert r3.repetitions == 3
    assert r3.interval_days > 6

    # Failing recall resets repetitions to 0 and interval to 1 day
    reset = compute_sm2_schedule(
        repetitions=r3.repetitions,
        interval_days=r3.interval_days,
        ease_factor=1.3,
        quality=1,
        now=now,
    )
    assert reset.repetitions == 0
    assert reset.interval_days == 1
    assert reset.ease_factor >= 1.3


def test_sm2_rejects_invalid_quality() -> None:
    with pytest.raises(ValueError):
        compute_sm2_schedule(repetitions=0, interval_days=0, ease_factor=2.5, quality=6)
