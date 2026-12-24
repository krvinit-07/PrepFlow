"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  AnalyticsSummary,
  AppUser,
  CardDifficulty,
  Deck,
  Flashcard,
} from "@/lib/types";

const TOKEN_KEY = "prepflow_web_jwt";

export default function HomePage() {
  const [jwt, setJwt] = useState<string | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [dueCards, setDueCards] = useState<Flashcard[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [deckTitle, setDeckTitle] = useState("");
  const [deckTopic, setDeckTopic] = useState("Python");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [difficulty, setDifficulty] = useState<CardDifficulty>("medium");

  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? null;
  const currentDueCard = dueCards[0] ?? null;

  const refreshOverview = useCallback(async (token: string) => {
    const [deckList, summary] = await Promise.all([
      api.listDecks(token),
      api.getAnalytics(token),
    ]);
    setDecks(deckList);
    setAnalytics(summary);
    setSelectedDeckId((prev) => {
      if (prev && deckList.some((d) => d.id === prev)) return prev;
      return deckList[0]?.id ?? null;
    });
  }, []);

  const refreshDeck = useCallback(async (token: string, deckId: number) => {
    const [cardList, dueList] = await Promise.all([
      api.listCards(token, deckId),
      api.getDueCards(token, deckId),
    ]);
    setCards(cardList);
    setDueCards(dueList);
    setShowAnswer(false);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(TOKEN_KEY);
    if (!saved) return;
    api
      .getMe(saved)
      .then((me) => {
        setJwt(saved);
        setUser(me);
      })
      .catch(() => window.localStorage.removeItem(TOKEN_KEY));
  }, []);

  useEffect(() => {
    if (!jwt) return;
    refreshOverview(jwt).catch((err: Error) => setError(err.message));
  }, [jwt, refreshOverview]);

  useEffect(() => {
    if (!jwt || !selectedDeckId) {
      setCards([]);
      setDueCards([]);
      return;
    }
    refreshDeck(jwt, selectedDeckId).catch((err: Error) => setError(err.message));
  }, [jwt, selectedDeckId, refreshDeck]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setError(null);
    try {
      const res =
        authMode === "register"
          ? await api.register({ full_name: fullName, email, password })
          : await api.login({ email, password });
      window.localStorage.setItem(TOKEN_KEY, res.access_token);
      setJwt(res.access_token);
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(TOKEN_KEY);
    setJwt(null);
    setUser(null);
    setDecks([]);
    setCards([]);
    setDueCards([]);
    setAnalytics(null);
  }

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDeck(e: React.FormEvent) {
    e.preventDefault();
    if (!jwt) return;
    await runAction(async () => {
      const created = await api.createDeck(jwt, { title: deckTitle, topic: deckTopic });
      setDeckTitle("");
      await refreshOverview(jwt);
      setSelectedDeckId(created.id);
    });
  }

  async function handleCreateCard(e: React.FormEvent) {
    e.preventDefault();
    if (!jwt || !selectedDeckId) return;
    await runAction(async () => {
      await api.createCard(jwt, selectedDeckId, { question, answer, difficulty });
      setQuestion("");
      setAnswer("");
      await Promise.all([refreshOverview(jwt), refreshDeck(jwt, selectedDeckId)]);
    });
  }

  async function handleRateCard(quality: number) {
    if (!jwt || !selectedDeckId || !currentDueCard) return;
    await runAction(async () => {
      await api.submitReview(jwt, currentDueCard.id, quality);
      await Promise.all([refreshOverview(jwt), refreshDeck(jwt, selectedDeckId)]);
    });
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">
          Prep<span>Flow</span>
        </div>
        {user && (
          <div className="row">
            <span className="muted">{user.full_name}</span>
            <button type="button" className="btn btn-secondary" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="container">
        {error && <div className="error-banner">{error}</div>}

        {!user ? (
          <section className="auth-card">
            <h2>{authMode === "login" ? "Sign In" : "Create Account"}</h2>
            <p className="muted">
              Build interview decks and study with SM-2 spaced repetition.
            </p>
            <form onSubmit={handleAuth}>
              {authMode === "register" && (
                <div className="field">
                  <label htmlFor="full-name">Full name</label>
                  <input
                    id="full-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="row">
                <button type="submit" className="btn" disabled={authLoading}>
                  {authLoading ? "Please wait..." : authMode === "login" ? "Sign In" : "Register"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
                >
                  {authMode === "login" ? "Create account" : "Back to sign in"}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
            {analytics && (
              <div className="stats-row">
                <div className="stat-box">
                  <div className="muted">Due Now</div>
                  <div className="num">{analytics.due_now}</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Total Cards</div>
                  <div className="num">{analytics.total_cards}</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Accuracy</div>
                  <div className="num">{analytics.accuracy_percent}%</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Streak</div>
                  <div className="num">{analytics.streak_days}d</div>
                </div>
              </div>
            )}

            <div className="grid-layout">
              <aside>
                <div className="card">
                  <h2>Decks</h2>
                  {decks.length === 0 ? (
                    <p className="muted">Create a deck to begin.</p>
                  ) : (
                    decks.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`deck-item ${d.id === selectedDeckId ? "active" : ""}`}
                        onClick={() => setSelectedDeckId(d.id)}
                      >
                        <div>
                          <strong>{d.title}</strong>
                        </div>
                        <div className="muted">
                          {d.topic} · {d.due_count} due / {d.card_count} cards
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="card">
                  <h3>New Deck</h3>
                  <form onSubmit={handleCreateDeck}>
                    <div className="field">
                      <label htmlFor="d-title">Title</label>
                      <input
                        id="d-title"
                        required
                        value={deckTitle}
                        onChange={(e) => setDeckTitle(e.target.value)}
                        placeholder="Python & FastAPI"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="d-topic">Topic</label>
                      <input
                        id="d-topic"
                        required
                        value={deckTopic}
                        onChange={(e) => setDeckTopic(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn" disabled={busy}>
                      Create Deck
                    </button>
                  </form>
                </div>
              </aside>

              <section>
                {!activeDeck ? (
                  <div className="card">
                    <p className="muted">Select or create a deck to study and add cards.</p>
                  </div>
                ) : (
                  <>
                    <div className="card">
                      <h2>Study Queue — {activeDeck.title}</h2>
                      {!currentDueCard ? (
                        <p className="muted">All cards in this deck are reviewed for now!</p>
                      ) : (
                        <div className="flashcard-box">
                          <div className="muted" style={{ marginBottom: 8 }}>
                            {dueCards.length} due · {currentDueCard.difficulty.toUpperCase()} ·
                            Interval {currentDueCard.interval_days}d
                          </div>
                          <h3 style={{ fontSize: "1.15rem", marginBottom: 12 }}>
                            {currentDueCard.question}
                          </h3>
                          {!showAnswer ? (
                            <button
                              type="button"
                              className="btn"
                              onClick={() => setShowAnswer(true)}
                            >
                              Show Answer
                            </button>
                          ) : (
                            <>
                              <p style={{ margin: "12px 0 18px" }}>{currentDueCard.answer}</p>
                              <div className="row">
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  disabled={busy}
                                  onClick={() => handleRateCard(1)}
                                >
                                  Again (1)
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  disabled={busy}
                                  onClick={() => handleRateCard(3)}
                                >
                                  Hard (3)
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  disabled={busy}
                                  onClick={() => handleRateCard(4)}
                                >
                                  Good (4)
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  disabled={busy}
                                  onClick={() => handleRateCard(5)}
                                >
                                  Easy (5)
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="card">
                      <h3>Add Flashcard</h3>
                      <form onSubmit={handleCreateCard}>
                        <div className="field">
                          <label htmlFor="c-q">Question</label>
                          <textarea
                            id="c-q"
                            rows={2}
                            required
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="c-a">Answer</label>
                          <textarea
                            id="c-a"
                            rows={3}
                            required
                            value={answer}
                            onChange={(e) => setAnswer(e.target.value)}
                          />
                        </div>
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <select
                            value={difficulty}
                            onChange={(e) => setDifficulty(e.target.value as CardDifficulty)}
                            style={{
                              background: "var(--bg)",
                              color: "var(--text)",
                              border: "1px solid var(--border)",
                              borderRadius: 6,
                              padding: "8px 10px",
                            }}
                          >
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                          </select>
                          <button type="submit" className="btn" disabled={busy}>
                            Add Card
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="card">
                      <h3>All Cards ({cards.length})</h3>
                      {cards.map((c) => (
                        <div key={c.id} className="list-row">
                          <div>
                            <strong>{c.question}</strong>
                            <div className="muted">
                              Reps: {c.repetitions} · Interval: {c.interval_days}d · EF:{" "}
                              {c.ease_factor.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
