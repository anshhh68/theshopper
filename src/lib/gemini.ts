import { GoogleGenerativeAI } from "@google/generative-ai";
import { ScoredProduct } from "@/types";

// Singleton client — reused across requests within the same Node.js instance
let genAI: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!genAI) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is not set");
    }
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

function buildPrompt(product: ScoredProduct): string {
  const snippetList = product.review_snippets
    .map((s, i) => `  ${i + 1}. "${s}"`)
    .join("\n");

  return `You are a sports equipment expert helping a buyer choose boxing gloves.

Product: ${product.title}
Price: ₹${product.price_inr.toLocaleString("en-IN")}
Size: ${product.size}
Color: ${product.color}
Rating: ${product.rating}/5 (${product.review_count} reviews)
Customer review highlights:
${snippetList}

Write exactly ONE sentence starting with "Recommended because" explaining why this product stands out for someone looking for boxing gloves. Do not use bullet points, markdown formatting, or multiple sentences.`;
}

async function justifySingle(product: ScoredProduct): Promise<string> {
  const client = getClient();
  const model = client.getGenerativeModel({ model: "gemini-2.5-flash" });

  const result = await model.generateContent(buildPrompt(product));
  const text = result.response.text().trim();

  // Normalize: if the model omits the required prefix, prepend it
  if (!text.toLowerCase().startsWith("recommended because")) {
    return `Recommended because ${text}`;
  }
  return text;
}

// Generates one justification sentence per product.
// All calls are made in parallel; individual failures fall back to a
// rule-based sentence rather than failing the entire request.
export async function generateJustifications(
  products: ScoredProduct[]
): Promise<string[]> {
  const results = await Promise.allSettled(
    products.map((p) => justifySingle(p))
  );

  return results.map((result, i) => {
    if (result.status === "fulfilled") {
      return result.value;
    }
    console.error(
      `[gemini] Justification failed for "${products[i].title}":`,
      result.reason
    );
    // Rule-based fallback — never exposes errors to the UI
    return `Recommended because it holds a ${products[i].rating}/5 rating across ${products[i].review_count} reviews, making it one of the top-rated options in its category.`;
  });
}
