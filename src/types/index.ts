// Raw product shape — used by the data layer and ML filter
export interface GloveProduct {
  id: string;
  title: string;
  price_inr: number;
  size: string;           // "8oz" | "10oz" | "12oz" | "14oz" | "16oz"
  color: string;          // "Red" | "Blue" | "Black"
  rating: number;         // 0.0 – 5.0
  review_count: number;
  review_snippets: string[]; // 2–3 short review phrases for Gemini
}

// Intermediate type after ML scoring — internal only
export interface ScoredProduct extends GloveProduct {
  ml_score: number;
}

// Final shape returned to the browser
export interface RecommendedProduct {
  title: string;
  price: number;          // price_inr renamed for the response
  size: string;
  color: string;
  rating: number;
  ai_justification: string;
}

// POST request body sent by the search form
export interface RecommendRequest {
  query: string;
  size: string;           // "Any" or a specific size string
  color: string;          // "Any" or a specific color string
}

// API response shape
export interface RecommendResponse {
  results: RecommendedProduct[];
  error?: string;
}

// MongoDB document shape for logging
export interface RecommendationLog {
  query: string;
  size_filter: string;
  color_filter: string;
  results: RecommendedProduct[];
  timestamp: Date;
}

// ─── Universal AI Shopping Assistant types ─────────────────────────────────

// Real product returned from RapidAPI with a genuine buy link
export interface RealProduct {
  title: string;
  price: number;            // Cleaned numeric INR value (e.g. 2499)
  price_raw: string;        // Display string as returned by API (e.g. "₹2,499")
  buy_link: string;         // offer_page_url — real purchase URL
  image: string;            // product_photos[0] or empty string
  rating: number;           // Parsed float, 0–5
  rating_count: number;     // Parsed integer
  source: string;           // Store name (e.g. "Amazon", "Flipkart")
  ai_justification?: string; // One-sentence Gemini justification after ranking
}

// Intermediate scored shape — only used inside /api/chat, never sent to client
export interface ScoredRealProduct extends RealProduct {
  ml_score: number;
}

// Chat message — used in both client state and API transport
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: RealProduct[];  // Only present on assistant messages that triggered a search
  timestamp: Date;
}

// POST body sent by the chat page to /api/chat
export interface ChatRequest {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  model?: string;
}

// Response shape from /api/chat
export interface ChatResponse {
  text: string;
  products: RealProduct[] | null; // null when no product search was triggered
  error?: string;
}
