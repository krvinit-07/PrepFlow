export type CardDifficulty = "easy" | "medium" | "hard";

export interface AppUser {
  id: number;
  full_name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AppUser;
}

export interface Deck {
  id: number;
  user_id: number;
  title: string;
  topic: string;
  description: string | null;
  created_at: string;
  card_count: number;
  due_count: number;
}

export interface Flashcard {
  id: number;
  deck_id: number;
  question: string;
  answer: string;
  difficulty: CardDifficulty;
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  next_review_at: string;
  created_at: string;
}

export interface DailyActivity {
  day: string;
  reviews: number;
}

export interface AnalyticsSummary {
  total_decks: number;
  total_cards: number;
  due_now: number;
  total_reviews: number;
  accuracy_percent: number;
  streak_days: number;
  recent_activity: DailyActivity[];
}
