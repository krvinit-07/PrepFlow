import type {
  AnalyticsSummary,
  AppUser,
  AuthResponse,
  CardDifficulty,
  Deck,
  Flashcard,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String(data.detail)
        : `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return data as T;
}

export const api = {
  register(payload: {
    full_name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMe(token: string): Promise<AppUser> {
    return request<AppUser>("/api/v1/auth/me", {}, token);
  },

  listDecks(token: string): Promise<Deck[]> {
    return request<Deck[]>("/api/v1/decks", {}, token);
  },

  createDeck(
    token: string,
    payload: { title: string; topic: string; description?: string },
  ): Promise<Deck> {
    return request<Deck>(
      "/api/v1/decks",
      { method: "POST", body: JSON.stringify(payload) },
      token,
    );
  },

  listCards(token: string, deckId: number): Promise<Flashcard[]> {
    return request<Flashcard[]>(`/api/v1/decks/${deckId}/cards`, {}, token);
  },

  createCard(
    token: string,
    deckId: number,
    payload: { question: string; answer: string; difficulty: CardDifficulty },
  ): Promise<Flashcard> {
    return request<Flashcard>(
      `/api/v1/decks/${deckId}/cards`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    );
  },

  getDueCards(token: string, deckId: number): Promise<Flashcard[]> {
    return request<Flashcard[]>(`/api/v1/decks/${deckId}/due`, {}, token);
  },

  submitReview(
    token: string,
    cardId: number,
    quality: number,
  ): Promise<Flashcard> {
    return request<Flashcard>(
      `/api/v1/cards/${cardId}/review`,
      { method: "POST", body: JSON.stringify({ quality }) },
      token,
    );
  },

  getAnalytics(token: string): Promise<AnalyticsSummary> {
    return request<AnalyticsSummary>("/api/v1/analytics/summary", {}, token);
  },
};
