from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_decks_cards_reviews_and_analytics_flow(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}

    _, t1 = register_user(client, full_name="Vinit Kumar", email="vinit@example.com")
    _, outsider = register_user(client, full_name="Other User", email="other@example.com")

    deck_res = client.post(
        "/api/v1/decks",
        headers={"Authorization": f"Bearer {t1}"},
        json={"title": "Python & FastAPI Prep", "topic": "Backend", "description": "Core interview concepts"},
    )
    assert deck_res.status_code == 201
    deck_id = deck_res.json()["id"]

    # Ownership isolation
    assert (
        client.get(f"/api/v1/decks/{deck_id}/cards", headers={"Authorization": f"Bearer {outsider}"}).status_code
        == 403
    )

    c1 = client.post(
        f"/api/v1/decks/{deck_id}/cards",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "question": "What is the difference between a list and a tuple?",
            "answer": "Lists are mutable; tuples are immutable and hashable when containing hashable items.",
            "difficulty": "easy",
        },
    ).json()
    c2 = client.post(
        f"/api/v1/decks/{deck_id}/cards",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "question": "How does FastAPI Dependency Injection work?",
            "answer": "Using Depends() to resolve shared resources like DB sessions and auth guards per request.",
            "difficulty": "medium",
        },
    ).json()

    due_before = client.get("/api/v1/reviews/due", headers={"Authorization": f"Bearer {t1}"}).json()
    assert len(due_before) == 2

    # Review card 1 with high quality (5) -> scheduled 1 day ahead, no longer due right now
    rev1 = client.post(
        f"/api/v1/cards/{c1['id']}/review",
        headers={"Authorization": f"Bearer {t1}"},
        json={"quality": 5},
    )
    assert rev1.status_code == 200
    assert rev1.json()["repetitions"] == 1
    assert rev1.json()["interval_days"] == 1

    # Review card 2 with low quality (2) -> reset repetitions=0, scheduled 1 day ahead
    rev2 = client.post(
        f"/api/v1/cards/{c2['id']}/review",
        headers={"Authorization": f"Bearer {t1}"},
        json={"quality": 2},
    )
    assert rev2.status_code == 200
    assert rev2.json()["repetitions"] == 0

    due_after = client.get(f"/api/v1/decks/{deck_id}/due", headers={"Authorization": f"Bearer {t1}"}).json()
    assert len(due_after) == 0

    summary = client.get("/api/v1/analytics/summary", headers={"Authorization": f"Bearer {t1}"}).json()
    assert summary["total_decks"] == 1
    assert summary["total_cards"] == 2
    assert summary["due_now"] == 0
    assert summary["total_reviews"] == 2
    assert summary["accuracy_percent"] == 50.0
    assert summary["streak_days"] == 1
    assert len(summary["recent_activity"]) == 7
