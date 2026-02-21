import { NextRequest, NextResponse } from "next/server";
import { getGloveProducts } from "@/lib/flipkart";
import { filterAndRank } from "@/lib/mlFilter";
import { generateJustifications } from "@/lib/gemini";
import { logRecommendation } from "@/lib/mongodb";
import { RecommendRequest, RecommendedProduct } from "@/types";

export async function POST(req: NextRequest) {
  try {
    // 1. Parse and validate the request body
    const body: RecommendRequest = await req.json();
    const { query, size, color } = body;

    if (!query || typeof query !== "string" || query.trim() === "") {
      return NextResponse.json(
        { error: "A product query is required." },
        { status: 400 }
      );
    }

    // 2. Fetch products from the data source (mock or live Flipkart)
    const allProducts = await getGloveProducts(query.trim());

    // 3. ML filter + rank → top 3 scored products
    const topProducts = filterAndRank(
      allProducts,
      size || "Any",
      color || "Any",
      3
    );

    // 4. Generate Gemini justifications in parallel (with per-item fallbacks)
    const justifications = await generateJustifications(topProducts);

    // 5. Assemble the final response payload
    const results: RecommendedProduct[] = topProducts.map((p, i) => ({
      title: p.title,
      price: p.price_inr,
      size: p.size,
      color: p.color,
      rating: p.rating,
      ai_justification: justifications[i],
    }));

    // 6. Log to MongoDB — fire-and-forget, intentionally not awaited.
    //    The response is sent immediately; DB latency does not affect the user.
    void logRecommendation({
      query: query.trim(),
      size_filter: size || "Any",
      color_filter: color || "Any",
      results,
    });

    // 7. Return the recommendation payload
    return NextResponse.json({ results });
  } catch (err) {
    console.error("[/api/recommend] Unexpected error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
