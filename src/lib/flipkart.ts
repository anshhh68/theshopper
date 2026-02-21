import { GloveProduct } from "@/types";
import { mockGloves } from "@/lib/data/mockGloves";

// Attempts a live Flipkart call via RapidAPI.
// Only invoked when RAPIDAPI_KEY is present in env.
async function fetchLiveGloves(query: string): Promise<GloveProduct[]> {
  const axios = (await import("axios")).default;

  const response = await axios.get(
    "https://real-time-flipkart-api.p.rapidapi.com/product-search",
    {
      params: { q: query, page: "1" },
      headers: {
        "X-RapidAPI-Key": process.env.RAPIDAPI_KEY!,
        "X-RapidAPI-Host": "real-time-flipkart-api.p.rapidapi.com",
      },
      timeout: 8000,
    }
  );

  // Transform the live API response shape into our internal GloveProduct shape
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (response.data.products || []).map((p: any, i: number) => ({
    id: p.pid || `live-${i}`,
    title: p.title || "Unknown Product",
    price_inr: parseInt(p.price?.replace(/[^0-9]/g, "") || "0", 10),
    size: p.size || "Any",
    color: p.color || "Any",
    rating: parseFloat(p.rating || "0"),
    review_count: parseInt(p.rating_count?.replace(/[^0-9]/g, "") || "0", 10),
    review_snippets: p.highlights?.slice(0, 3) || [],
  }));
}

// Main data access function used by the API route.
// Returns mock data by default; switches to live only when RAPIDAPI_KEY is set.
export async function getGloveProducts(query: string): Promise<GloveProduct[]> {
  const hasLiveKey =
    process.env.RAPIDAPI_KEY && process.env.RAPIDAPI_KEY.trim() !== "";

  if (hasLiveKey) {
    try {
      return await fetchLiveGloves(query);
    } catch (err) {
      console.warn(
        "[flipkart] Live API call failed, falling back to mock dataset:",
        err
      );
      return mockGloves;
    }
  }

  // Default: always return the mock dataset
  return mockGloves;
}
