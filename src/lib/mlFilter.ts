import { GloveProduct, ScoredProduct } from "@/types";

// Maps a price to a 0–1 scale within the given min/max range.
// Returns 0 for the cheapest product, 1 for the most expensive.
function normalizePrice(
  price: number,
  minPrice: number,
  maxPrice: number
): number {
  if (maxPrice === minPrice) return 0.5; // avoid division by zero
  return (price - minPrice) / (maxPrice - minPrice);
}

// Scoring formula:
//   score = (rating * 0.7) + (1 - normalizedPrice) * 0.3
//
// Higher rating   → higher score   (weighted 70%)
// Lower price     → higher score   (weighted 30%)
//
// Price is normalized WITHIN the filtered candidate set, not across all
// products, so relative price comparisons remain meaningful.
export function filterAndRank(
  products: GloveProduct[],
  sizeFilter: string,
  colorFilter: string,
  topN: number = 3
): ScoredProduct[] {
  // Step 1: Apply size and color filters
  let candidates = products.filter((p) => {
    const sizeMatch = sizeFilter === "Any" || p.size === sizeFilter;
    const colorMatch = colorFilter === "Any" || p.color === colorFilter;
    return sizeMatch && colorMatch;
  });

  // Graceful degradation: if the filter combo yields nothing, use all products
  if (candidates.length === 0) {
    console.warn(
      `[mlFilter] No products match size=${sizeFilter} color=${colorFilter}. Returning top results from full set.`
    );
    candidates = products;
  }

  // Step 2: Compute price bounds within the candidate set
  const prices = candidates.map((p) => p.price_inr);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  // Step 3: Score each candidate
  const scored: ScoredProduct[] = candidates.map((p) => ({
    ...p,
    ml_score:
      p.rating * 0.7 +
      (1 - normalizePrice(p.price_inr, minPrice, maxPrice)) * 0.3,
  }));

  // Step 4: Sort descending by score and return the top N
  return scored.sort((a, b) => b.ml_score - a.ml_score).slice(0, topN);
}
