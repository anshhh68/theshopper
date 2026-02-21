import axios from "axios";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { RealProduct } from "@/types";

// ─── Parse helpers ─────────────────────────────────────────────────────────

function parsePrice(raw: string | number | undefined): number {
  if (raw === undefined || raw === null) return 0;
  const cleaned = String(raw).replace(/[₹$£€,\s]/g, "").replace(/[^0-9.]/g, "");
  const value = parseFloat(cleaned);
  return isNaN(value) ? 0 : Math.round(value);
}

function parseRating(raw: string | number | undefined): number {
  if (raw === undefined || raw === null) return 0;
  const value = parseFloat(String(raw));
  if (isNaN(value)) return 0;
  return Math.min(5, Math.max(0, parseFloat(value.toFixed(1))));
}

function parseReviewCount(raw: string | number | undefined): number {
  if (raw === undefined || raw === null) return 0;
  const cleaned = String(raw).replace(/[^0-9]/g, "");
  return parseInt(cleaned, 10) || 0;
}

// ─── Mock dataset (last resort when everything fails) ──────────────────────

const MOCK_PRODUCTS: RealProduct[] = [
  {
    title: "Sony WH-1000XM5 Wireless Noise Cancelling Headphones",
    price: 24990,
    price_raw: "₹24,990",
    buy_link: "https://www.amazon.in/s?k=sony+wh-1000xm5+headphones",
    image: "",
    rating: 4.6,
    rating_count: 8420,
    source: "Amazon (Demo)",
  },
  {
    title: "boAt Rockerz 450 Bluetooth On-Ear Headphone",
    price: 1299,
    price_raw: "₹1,299",
    buy_link: "https://www.amazon.in/s?k=boat+rockerz+450",
    image: "",
    rating: 4.1,
    rating_count: 52300,
    source: "Amazon (Demo)",
  },
  {
    title: "JBL Tune 760NC Wireless Over-Ear Noise Cancelling Headphones",
    price: 6999,
    price_raw: "₹6,999",
    buy_link: "https://www.amazon.in/s?k=jbl+tune+760nc",
    image: "",
    rating: 4.3,
    rating_count: 14200,
    source: "Flipkart (Demo)",
  },
  {
    title: "Sennheiser HD 450BT Wireless Bluetooth Headphone",
    price: 9490,
    price_raw: "₹9,490",
    buy_link: "https://www.amazon.in/s?k=sennheiser+hd+450bt",
    image: "",
    rating: 4.4,
    rating_count: 5670,
    source: "Amazon (Demo)",
  },
  {
    title: "Noise ColorFit Pro 4 Smart Watch with Bluetooth Calling",
    price: 2499,
    price_raw: "₹2,499",
    buy_link: "https://www.amazon.in/s?k=noise+colorfit+pro+4",
    image: "",
    rating: 4.0,
    rating_count: 31400,
    source: "Amazon (Demo)",
  },
  {
    title: "Xiaomi 11X 5G (Cosmic Black, 8GB RAM, 128GB Storage)",
    price: 26999,
    price_raw: "₹26,999",
    buy_link: "https://www.flipkart.com/search?q=xiaomi+11x+5g",
    image: "",
    rating: 4.5,
    rating_count: 19800,
    source: "Flipkart (Demo)",
  },
  {
    title: "Logitech G502 HERO High Performance Wired Gaming Mouse",
    price: 5495,
    price_raw: "₹5,495",
    buy_link: "https://www.amazon.in/s?k=logitech+g502+hero",
    image: "",
    rating: 4.7,
    rating_count: 7320,
    source: "Amazon (Demo)",
  },
  {
    title: "realme Buds Air 5 Pro ANC True Wireless Earbuds",
    price: 3999,
    price_raw: "₹3,999",
    buy_link: "https://www.amazon.in/s?k=realme+buds+air+5+pro",
    image: "",
    rating: 4.2,
    rating_count: 9800,
    source: "Amazon (Demo)",
  },
  {
    title: "Samsung Galaxy M34 5G (Midnight Blue, 8GB, 128GB)",
    price: 18999,
    price_raw: "₹18,999",
    buy_link: "https://www.flipkart.com/search?q=samsung+galaxy+m34+5g",
    image: "",
    rating: 4.3,
    rating_count: 24500,
    source: "Flipkart (Demo)",
  },
  {
    title: "HP Victus Gaming Laptop | i5-12450H | RTX 3050",
    price: 65990,
    price_raw: "₹65,990",
    buy_link: "https://www.amazon.in/s?k=hp+victus+gaming+laptop",
    image: "",
    rating: 4.4,
    rating_count: 3200,
    source: "Amazon (Demo)",
  },
];

// ─── Gemini-powered product generation (fallback when RapidAPI fails) ──────

async function fetchProductsViaGemini(query: string, limit: number): Promise<RealProduct[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[productSearch] No GEMINI_API_KEY set, cannot use Gemini fallback.");
    return [];
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `You are a product database assistant for Indian e-commerce.
Given the search query: "${query}"

Generate exactly ${limit} realistic product results that a shopper in India would find on Amazon.in or Flipkart.
Each product must be a real product that actually exists (not made up). Use accurate, realistic Indian pricing in INR.

Return ONLY a valid JSON array (no markdown, no explanation, no backticks) with this exact shape:
[
  {
    "title": "Full product name",
    "price": 2499,
    "price_raw": "₹2,499",
    "buy_link": "https://www.amazon.in/s?k=search+terms",
    "image": "",
    "rating": 4.3,
    "rating_count": 1200,
    "source": "Amazon" or "Flipkart"
  }
]

Important rules:
- Use real product names from well-known brands
- Prices must be realistic Indian MRP in INR
- buy_link should be a search URL on amazon.in or flipkart.com
- rating between 3.5 and 5.0
- rating_count between 500 and 50000
- source should alternate between "Amazon" and "Flipkart"
- Return ONLY the JSON array, nothing else`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Strip markdown fences if Gemini wraps them
    const cleaned = text.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "").trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed)) return [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return parsed.slice(0, limit).map((p: any): RealProduct => ({
      title: String(p.title || "Unknown Product"),
      price: typeof p.price === "number" ? p.price : parsePrice(p.price),
      price_raw: String(p.price_raw || `₹${(p.price || 0).toLocaleString("en-IN")}`),
      buy_link: String(p.buy_link || `https://www.amazon.in/s?k=${encodeURIComponent(query)}`),
      image: String(p.image || ""),
      rating: parseRating(p.rating),
      rating_count: parseReviewCount(p.rating_count),
      source: String(p.source || "Amazon") + " (AI)",
    })).filter((p) => p.price > 0);
  } catch (err) {
    console.error("[productSearch] Gemini fallback also failed:", err);
    return [];
  }
}

// ─── Live RapidAPI fetch (Flipkart) ────────────────────────────────────────

async function fetchRealTimeFlipkartData(query: string, limit: number): Promise<RealProduct[]> {
  try {
    const response = await axios.get(
      "https://real-time-flipkart-data2.p.rapidapi.com/products-search",
      {
        params: { query, limit: String(limit) },
        headers: {
          "X-RapidAPI-Key": process.env.RAPIDAPI_KEY!,
          "X-RapidAPI-Host": "real-time-flipkart-data2.p.rapidapi.com",
        },
        timeout: 10000,
      }
    );

    const rawList = response.data?.data || response.data?.products || response.data || [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (Array.isArray(rawList) ? rawList : Object.values(rawList)).slice(0, limit).map((p: any): RealProduct => {
      const priceNum = parsePrice(p.product_price ?? p.price ?? p.selling_price);
      return {
        title: String(p.product_title ?? p.title ?? p.name ?? "Unknown Product"),
        price: priceNum,
        price_raw: String(p.product_price ?? p.price ?? p.selling_price ?? "N/A"),
        buy_link: String(p.offer_page_url ?? p.product_url ?? p.url ?? ""),
        image: String(
          (Array.isArray(p.product_photos) ? p.product_photos[0] : "") ||
          p.product_photo || p.thumbnail || p.image || p.image_url || ""
        ),
        rating: parseRating(p.product_rating ?? p.rating ?? p.overall_rating),
        rating_count: parseReviewCount(
          p.product_num_reviews ?? p.reviews_count ?? p.review_count ?? p.total_reviews
        ),
        source: ("Flipkart"),
      };
    })
      .filter((p) => p.buy_link.startsWith("http") && p.price > 0);
  } catch (err) {
    console.warn("[productSearch] Flipkart fallback API call failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

// ─── Live RapidAPI fetch (primary) ─────────────────────────────────────────

async function fetchLiveProducts(
  query: string,
  country: string,
  language: string,
  limit: number
): Promise<RealProduct[]> {
  // Step 1: Try primary RapidAPI
  try {
    const response = await axios.get(
      "https://real-time-product-search.p.rapidapi.com/search",
      {
        params: { q: query, country, language, limit: String(limit) },
        headers: {
          "X-RapidAPI-Key": process.env.RAPIDAPI_KEY!,
          "X-RapidAPI-Host": "real-time-product-search.p.rapidapi.com",
        },
        timeout: 10000,
      }
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawList: any[] =
      response.data?.data?.products ??
      response.data?.products ??
      [];

    const products = rawList
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((p: any): RealProduct => {
        const priceNum = parsePrice(p.product_price ?? p.price);
        return {
          title: String(p.product_title ?? p.title ?? "Unknown Product"),
          price: priceNum,
          price_raw: String(p.product_price ?? p.price ?? "N/A"),
          buy_link: String(p.offer_page_url ?? p.product_url ?? ""),
          image: String(
            (Array.isArray(p.product_photos) ? p.product_photos[0] : "") ||
            p.product_photo ||
            p.thumbnail ||
            ""
          ),
          rating: parseRating(p.product_rating ?? p.rating),
          rating_count: parseReviewCount(
            p.product_num_reviews ?? p.reviews_count ?? p.review_count
          ),
          source: String(p.product_store ?? p.store ?? "Online Store"),
        };
      })
      .filter((p) => p.buy_link.startsWith("http") && p.price > 0);

    if (products.length > 0) return products;
  } catch (err) {
    console.warn("[productSearch] Primary API failed:", err instanceof Error ? err.message : err);
  }

  // Step 2: Try Flipkart fallback
  console.log("[productSearch] Trying Flipkart fallback...");
  const flipkartProducts = await fetchRealTimeFlipkartData(query, limit);
  if (flipkartProducts.length > 0) return flipkartProducts;

  // Step 3: Try Gemini-generated product suggestions
  console.log("[productSearch] RapidAPI failed completely. Using Gemini to generate product suggestions...");
  const geminiProducts = await fetchProductsViaGemini(query, limit);
  if (geminiProducts.length > 0) return geminiProducts;

  return [];
}

// ─── Public API ────────────────────────────────────────────────────────────

export interface GetProductsOptions {
  country?: string;
  language?: string;
  limit?: number;
}

export async function getProducts(
  query: string,
  options: GetProductsOptions = {}
): Promise<RealProduct[]> {
  const { country = "in", language = "en", limit = 10 } = options;
  const hasKey = process.env.RAPIDAPI_KEY?.trim();

  if (!hasKey) {
    console.warn("[productSearch] RAPIDAPI_KEY not set — trying Gemini fallback first.");
    const geminiProducts = await fetchProductsViaGemini(query, limit);
    if (geminiProducts.length > 0) return geminiProducts;
    console.warn("[productSearch] Gemini fallback also unavailable — returning demo mock data.");
    return MOCK_PRODUCTS;
  }

  try {
    const products = await fetchLiveProducts(query, country, language, limit);
    return products.length > 0 ? products : MOCK_PRODUCTS;
  } catch (err) {
    console.error(
      "[productSearch] All product sources failed, falling back to demo mock data:",
      err
    );
    return MOCK_PRODUCTS;
  }
}
