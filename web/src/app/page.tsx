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

  // Studio UI controls
  const [activeTab, setActiveTab] = useState<"study" | "bank" | "add">("study");
  const [showNewDeck, setShowNewDeck] = useState(false);

  // Forms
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
      setShowNewDeck(false);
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
      setActiveTab("study");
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

  if (!user) {
    return (
      <div className="pf-auth-stage">
        <section className="pf-auth-card">
          <div className="pf-flex" style={{ marginBottom: 12 }}>
            <span className="pf-pill">SM-2 Spaced Repetition</span>
            <span className="pf-pill mint">Streak Analytics</span>
          </div>
          <h1 style={{ margin: "0 0 6px", fontSize: "1.65rem" }}>
            {authMode === "login" ? "PrepFlow Study Studio" : "Create PrepFlow Studio"}
          </h1>
          <p className="pf-muted" style={{ marginTop: 0, marginBottom: 22 }}>
            Master technical interview concepts on an adaptive memory schedule.
          </p>
          {error && <div className="pf-error">{error}</div>}
          <form onSubmit={handleAuth}>
            {authMode === "register" && (
              <div className="pf-field">
                <label htmlFor="full-name">Full name</label>
                <input
                  id="full-name"
                  className="pf-input"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vinit Kumar"
                />
              </div>
            )}
            <div className="pf-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                className="pf-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vinit@prep.in"
              />
            </div>
            <div className="pf-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                className="pf-input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="pf-flex" style={{ marginTop: 8 }}>
              <button type="submit" className="pf-btn" disabled={authLoading}>
                {authLoading ? "Please wait..." : authMode === "login" ? "Enter Studio" : "Register"}
              </button>
              <button
                type="button"
                className="pf-btn pf-btn-ghost"
                onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
              >
                {authMode === "login" ? "Create account" : "Back to sign in"}
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  return (
    <>
      <header className="pf-header">
        <div className="pf-brand">
          <div className="pf-brand-dot">⚡</div>
          <span>PrepFlow</span>
        </div>

        {analytics && (
          <div className="pf-telemetry">
            <span className="pf-stat-pill">
              Due Now <strong>{analytics.due_now}</strong>
            </span>
            <span className="pf-stat-pill">
              Total Cards <strong>{analytics.total_cards}</strong>
            </span>
            <span className="pf-stat-pill">
              Accuracy <strong>{analytics.accuracy_percent}%</strong>
            </span>
            <span className="pf-stat-pill">
              Streak <strong>{analytics.streak_days}d</strong>
            </span>
          </div>
        )}

        <div className="pf-flex">
          <span style={{ fontSize: "0.9rem", color: "var(--text-soft)" }}>{user.full_name}</span>
          <button type="button" className="pf-btn pf-btn-ghost pf-btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="pf-workspace">
        <aside className="pf-sidebar">
          <div className="pf-flex" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: "1.02rem" }}>Deck Library</h2>
            <button
              type="button"
              className="pf-btn pf-btn-ghost pf-btn-sm"
              onClick={() => setShowNewDeck((v) => !v)}
            >
              {showNewDeck ? "Close" : "+ Deck"}
            </button>
          </div>

          {showNewDeck && (
            <form
              onSubmit={handleCreateDeck}
              style={{
                marginBottom: 14,
                padding: 12,
                borderRadius: 12,
                background: "var(--surface-raised)",
                border: "1px solid var(--border)",
              }}
            >
              <div className="pf-field">
                <label htmlFor="d-title">Title</label>
                <input
                  id="d-title"
                  className="pf-input"
                  required
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder="Python & FastAPI"
                />
              </div>
              <div className="pf-field">
                <label htmlFor="d-topic">Topic</label>
                <input
                  id="d-topic"
                  className="pf-input"
                  required
                  value={deckTopic}
                  onChange={(e) => setDeckTopic(e.target.value)}
                />
              </div>
              <button type="submit" className="pf-btn pf-btn-sm" style={{ width: "100%" }} disabled={busy}>
                Create Deck
              </button>
            </form>
          )}

          {decks.length === 0 ? (
            <p className="pf-muted">Create your first deck to start studying.</p>
          ) : (
            decks.map((d) => {
              const reviewedPct =
                d.card_count > 0
                  ? Math.max(8, Math.round(((d.card_count - d.due_count) / d.card_count) * 100))
                  : 0;
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`pf-deck-btn ${d.id === selectedDeckId ? "active" : ""}`}
                  onClick={() => setSelectedDeckId(d.id)}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{d.title}</div>
                  <div className="pf-flex" style={{ justifyContent: "space-between", marginTop: 4 }}>
                    <span className="pf-muted" style={{ fontSize: "0.78rem" }}>
                      {d.topic}
                    </span>
                    <span className="mono" style={{ fontSize: "0.75rem", color: "#ddd6fe" }}>
                      {d.due_count} due / {d.card_count}
                    </span>
                  </div>
                  <div className="pf-deck-bar">
                    <div className="pf-deck-bar-fill" style={{ width: `${reviewedPct}%` }} />
                  </div>
                </button>
              );
            })
          )}
        </aside>

        <section>
          {error && <div className="pf-error">{error}</div>}

          {!activeDeck ? (
            <div className="pf-card">
              <p className="pf-muted" style={{ margin: 0 }}>
                Select or create a deck from the sidebar to enter study mode.
              </p>
            </div>
          ) : (
            <>
              <div className="pf-stage-tabs">
                <div>
                  <div className="pf-muted" style={{ fontSize: "0.76rem", textTransform: "uppercase" }}>
                    ACTIVE DECK · {activeDeck.topic}
                  </div>
                  <h1 style={{ margin: "2px 0 0", fontSize: "1.4rem" }}>{activeDeck.title}</h1>
                </div>

                <div className="pf-tab-group">
                  <button
                    type="button"
                    className={`pf-tab ${activeTab === "study" ? "active" : ""}`}
                    onClick={() => setActiveTab("study")}
                  >
                    Study Queue ({dueCards.length})
                  </button>
                  <button
                    type="button"
                    className={`pf-tab ${activeTab === "bank" ? "active" : ""}`}
                    onClick={() => setActiveTab("bank")}
                  >
                    Card Bank ({cards.length})
                  </button>
                  <button
                    type="button"
                    className={`pf-tab ${activeTab === "add" ? "active" : ""}`}
                    onClick={() => setActiveTab("add")}
                  >
                    + Add Card
                  </button>
                </div>
              </div>

              {activeTab === "study" && (
                <>
                  {!currentDueCard ? (
                    <div className="pf-flashcard" style={{ textAlign: "center" }}>
                      <span className="pf-pill mint">ALL CAUGHT UP</span>
                      <h2 style={{ margin: "14px 0 8px" }}>
                        Every card in {activeDeck.title} is scheduled!
                      </h2>
                      <p className="pf-muted" style={{ marginBottom: 18 }}>
                        Add a new interview prompt or switch decks in the library.
                      </p>
                      <button
                        type="button"
                        className="pf-btn"
                        onClick={() => setActiveTab("add")}
                      >
                        + Add Flashcard
                      </button>
                    </div>
                  ) : (
                    <div className="pf-flashcard">
                      <div className="pf-flex" style={{ justifyContent: "space-between" }}>
                        <div className="pf-flex" style={{ gap: 8 }}>
                          <span className="pf-pill amber">{currentDueCard.difficulty.toUpperCase()}</span>
                          <span className="pf-pill mono">
                            Interval {currentDueCard.interval_days}d · EF{" "}
                            {currentDueCard.ease_factor.toFixed(2)}
                          </span>
                        </div>
                        <span className="mono pf-muted" style={{ fontSize: "0.8rem" }}>
                          {dueCards.length} remaining in queue
                        </span>
                      </div>

                      <div className="pf-question">{currentDueCard.question}</div>

                      {!showAnswer ? (
                        <button
                          type="button"
                          className="pf-btn"
                          onClick={() => setShowAnswer(true)}
                        >
                          Show Answer
                        </button>
                      ) : (
                        <>
                          <div className="pf-answer-box">{currentDueCard.answer}</div>
                          <div className="pf-rate-dock">
                            <button
                              type="button"
                              className="pf-rate-btn again"
                              disabled={busy}
                              onClick={() => handleRateCard(1)}
                            >
                              <span>Again (1)</span>
                              <span className="mono" style={{ fontSize: "0.72rem", opacity: 0.85 }}>
                                Reset 1d
                              </span>
                            </button>
                            <button
                              type="button"
                              className="pf-rate-btn hard"
                              disabled={busy}
                              onClick={() => handleRateCard(3)}
                            >
                              <span>Hard (3)</span>
                              <span className="mono" style={{ fontSize: "0.72rem", opacity: 0.85 }}>
                                Shorten
                              </span>
                            </button>
                            <button
                              type="button"
                              className="pf-rate-btn good"
                              disabled={busy}
                              onClick={() => handleRateCard(4)}
                            >
                              <span>Good (4)</span>
                              <span className="mono" style={{ fontSize: "0.72rem", opacity: 0.9 }}>
                                SM-2 Next
                              </span>
                            </button>
                            <button
                              type="button"
                              className="pf-rate-btn easy"
                              disabled={busy}
                              onClick={() => handleRateCard(5)}
                            >
                              <span>Easy (5)</span>
                              <span className="mono" style={{ fontSize: "0.72rem", opacity: 0.85 }}>
                                Boost EF
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {cards.length > 0 && (
                    <div className="pf-card">
                      <div className="pf-flex" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                        <h3 style={{ margin: 0, fontSize: "0.98rem" }}>
                          Deck Schedule Snapshot ({cards.length})
                        </h3>
                        <button
                          type="button"
                          className="pf-btn pf-btn-ghost pf-btn-sm"
                          onClick={() => setActiveTab("add")}
                        >
                          + New Card
                        </button>
                      </div>
                      {cards.map((c) => (
                        <div key={c.id} className="pf-card-row">
                          <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{c.question}</div>
                          <span className="pf-pill mono">
                            Reps {c.repetitions} · {c.interval_days}d · EF {c.ease_factor.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === "bank" && (
                <div className="pf-card">
                  <h3 style={{ marginTop: 0 }}>All Cards in {activeDeck.title}</h3>
                  {cards.length === 0 ? (
                    <p className="pf-muted">No flashcards in this deck yet.</p>
                  ) : (
                    cards.map((c) => (
                      <div key={c.id} className="pf-card-row" style={{ alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontWeight: 700 }}>{c.question}</div>
                          <div className="pf-muted" style={{ marginTop: 4 }}>
                            {c.answer}
                          </div>
                        </div>
                        <span className="pf-pill mono" style={{ flexShrink: 0 }}>
                          {c.interval_days}d · EF {c.ease_factor.toFixed(2)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "add" && (
                <div className="pf-card">
                  <h3 style={{ marginTop: 0 }}>Compose New Flashcard</h3>
                  <form onSubmit={handleCreateCard}>
                    <div className="pf-field">
                      <label htmlFor="c-q">Interview Prompt / Question</label>
                      <textarea
                        id="c-q"
                        className="pf-input"
                        rows={3}
                        required
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                      />
                    </div>
                    <div className="pf-field">
                      <label htmlFor="c-a">Ideal Answer &amp; Key Points</label>
                      <textarea
                        id="c-a"
                        className="pf-input"
                        rows={4}
                        required
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                      />
                    </div>
                    <div className="pf-flex" style={{ justifyContent: "space-between" }}>
                      <select
                        className="pf-input"
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as CardDifficulty)}
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <button type="submit" className="pf-btn" disabled={busy}>
                        Save Flashcard
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
