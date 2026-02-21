import { NextRequest, NextResponse } from "next/server";
import {
  GoogleGenerativeAI,
  SchemaType,
  type Content,
  type Part,
} from "@google/generative-ai";
import { getProducts } from "@/lib/productSearch";
import { RealProduct, ChatRequest } from "@/types";

// ─── System prompt ─────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are ShopAI, a conversational AI shopping assistant for Indian shoppers. You help people find the best products on platforms like Amazon and Flipkart.

PERSONALITY:
- Warm, concise, and direct — never robotic or list-heavy in conversation
- Use natural paragraphs, not bullet points, when chatting
- Acknowledge the user's specific needs (e.g. "For commuting at that budget...")
- Never mention that you are using a function, tool, or API call internally

GATHERING REQUIREMENTS:
- For each request, you need at minimum: (1) the product type and (2) a budget range in INR
- Ask for budget once if missing — if the user skips it a second time, infer a reasonable range
- Also note any stated use case (e.g. "for commuting", "for gaming", "noise cancelling preferred")
- Do NOT call the searchProducts function until you have at least product type and budget range

AFTER RECEIVING SEARCH RESULTS:
- Introduce the top picks conversationally — explain each one in terms of the user's stated needs
- Keep your text response brief; product cards alongside will show full pricing, ratings, and buy links
- Mention the store name and a standout reason for each, referencing the user's requirements
- Do not re-list specs robotically — focus on value relative to their needs

HANDLING FOLLOW-UP QUESTIONS:
- Answer follow-up questions (e.g. "which is better for calls?") using the context of already-fetched products
- Do NOT call searchProducts again for follow-ups about the same product set
- Only call searchProducts again if the user clearly wants a different product, different budget, or explicitly asks to search again

RULES:
- All prices are in INR (Indian Rupees, ₹)
- Always respond in English
- Do not fabricate products — only reference products returned by the search
- If search returns no usable results, apologise and ask the user to rephrase or adjust requirements
- If the user asks something unrelated to shopping, politely redirect them to product search`;

// ─── Function tool declaration ─────────────────────────────────────────────

const SEARCH_TOOL = {
  functionDeclarations: [
    {
      name: "searchProducts",
      description:
        "Search for real products matching the user's requirements. " +
        "Call ONLY after you know the product type and a budget range in INR. " +
        "Do not call for follow-up questions about already-fetched products.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          query: {
            type: SchemaType.STRING,
            description:
              "Search query combining product type and key attributes. " +
              "Example: 'wireless headphones noise cancelling' or 'mechanical gaming keyboard'. " +
              "Do NOT include budget in the query string.",
          },
          budget_min: {
            type: SchemaType.NUMBER,
            description: "Minimum budget in INR. Use 0 if no lower bound.",
          },
          budget_max: {
            type: SchemaType.NUMBER,
            description: "Maximum budget in INR. Use 0 if no upper limit.",
          },
        },
        required: ["query", "budget_min", "budget_max"],
      },
    },
  ],
};

// ─── History builder ───────────────────────────────────────────────────────
// Gemini requires history to start with a user turn.
// The chat page pre-populates an assistant greeting, so we prepend a synthetic
// user message to keep the history valid.

function buildGeminiHistory(
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Content[] {
  if (messages.length === 0) return [];

  const geminiHistory: Content[] = [];

  if (messages[0].role === "assistant") {
    geminiHistory.push({
      role: "user",
      parts: [{ text: "Hello" }] as Part[],
    });
  }

  for (const msg of messages) {
    geminiHistory.push({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.content }] as Part[],
    });
  }

  return geminiHistory;
}

// ─── ML ranking (same formula as mlFilter.ts, scoped to candidate set) ─────

function rankProducts(products: RealProduct[], topN = 3): RealProduct[] {
  if (products.length === 0) return [];

  const prices = products.map((p) => p.price).filter((p) => p > 0);
  if (prices.length === 0) return products.slice(0, topN);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  return products
    .map((p) => {
      const normalizedPrice =
        maxPrice === minPrice
          ? 0.5
          : (p.price - minPrice) / (maxPrice - minPrice);
      return { ...p, ml_score: p.rating * 0.7 + (1 - normalizedPrice) * 0.3 };
    })
    .sort((a, b) => b.ml_score - a.ml_score)
    .slice(0, topN)
    .map((p) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { ml_score, ...product } = p;
      return product as RealProduct;
    });
}

// ─── Per-product Gemini justification ──────────────────────────────────────

async function justifyProduct(
  product: RealProduct,
  userQuery: string,
  apiKey: string
): Promise<string> {
  const client = new GoogleGenerativeAI(apiKey);
  const model = client.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `You are a product recommendation assistant helping an Indian shopper.

Product: ${product.title}
Store: ${product.source}
Price: ${product.price_raw} (₹${product.price.toLocaleString("en-IN")})
Rating: ${product.rating}/5 (${product.rating_count.toLocaleString("en-IN")} reviews)
User was looking for: ${userQuery}

Write exactly ONE sentence starting with "Recommended because" explaining why this product is a strong match for the user's needs. Be specific. No bullet points, no markdown, no second sentence.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  return text.toLowerCase().startsWith("recommended because")
    ? text
    : `Recommended because ${text}`;
}

// ─── POST handler ──────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body: ChatRequest = await req.json();
    const { messages } = body;

    // Allowed models — validate against this list
    const ALLOWED_MODELS = ["gemini-3-pro-preview", "gemini-2.5-flash", "gemini-1.5-flash"];
    const selectedModel = body.model && ALLOWED_MODELS.includes(body.model)
      ? body.model
      : "gemini-2.5-flash";

    if (!messages || messages.length === 0) {
      return NextResponse.json(
        { text: "No messages provided.", products: null, error: "Bad request" },
        { status: 400 }
      );
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== "user") {
      return NextResponse.json(
        { text: "Last message must be from the user.", products: null, error: "Bad request" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not set");
    }

    // Build Gemini client + model with system instruction and tool
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: selectedModel,
      systemInstruction: SYSTEM_PROMPT,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tools: [SEARCH_TOOL] as any,
    });

    // Build conversation history (all messages except the last user turn)
    const historyMessages = messages.slice(0, -1);
    const history = buildGeminiHistory(historyMessages);

    // Start chat and send the latest user message
    const chat = model.startChat({ history });
    const geminiResult = await chat.sendMessage(lastMessage.content);

    // Check if Gemini wants to call the searchProducts function
    const functionCalls = geminiResult.response.functionCalls();

    if (functionCalls && functionCalls.length > 0) {
      const call = functionCalls[0];
      const args = call.args as {
        query: string;
        budget_min: number;
        budget_max: number;
      };

      // Fetch real products from RapidAPI (or mock)
      const rawProducts = await getProducts(args.query);

      // Apply budget filter with a 20% buffer above max to avoid over-restriction
      let candidates = rawProducts;
      if (args.budget_max > 0) {
        const budgetFiltered = rawProducts.filter((p) => {
          const aboveMin = args.budget_min <= 0 || p.price >= args.budget_min;
          const belowMax = p.price <= args.budget_max * 1.2;
          return aboveMin && belowMax;
        });
        // Use filtered set only if it has results; otherwise fall back to full set
        if (budgetFiltered.length > 0) candidates = budgetFiltered;
      }

      // ML rank — top 3
      const top3 = rankProducts(candidates, 3);

      if (top3.length === 0) {
        return NextResponse.json({
          text: "I couldn't find products matching your requirements. Could you try broadening your budget or adjusting the category?",
          products: null,
        });
      }

      // Generate per-product justifications in parallel with fallbacks
      const justifications = await Promise.allSettled(
        top3.map((p) => justifyProduct(p, args.query, apiKey))
      );

      const top3WithJustifications: RealProduct[] = top3.map((p, i) => ({
        ...p,
        ai_justification:
          justifications[i].status === "fulfilled"
            ? justifications[i].value
            : `Recommended because it holds a ${p.rating}/5 rating from ${p.rating_count.toLocaleString("en-IN")} verified buyers.`,
      }));

      // Send a compact tool result back to Gemini so it can respond conversationally
      const toolResultSummary = {
        products_found: top3.length,
        top_picks: top3WithJustifications.map((p) => ({
          title: p.title,
          price: p.price_raw,
          rating: `${p.rating}/5`,
          store: p.source,
        })),
        user_query: args.query,
        budget_applied: args.budget_max > 0
          ? `₹${args.budget_min.toLocaleString("en-IN")} – ₹${args.budget_max.toLocaleString("en-IN")}`
          : "No budget limit",
      };

      const finalGeminiResult = await chat.sendMessage([
        {
          functionResponse: {
            name: "searchProducts",
            response: { result: JSON.stringify(toolResultSummary) },
          },
        },
      ]);

      let finalText: string;
      try {
        finalText = finalGeminiResult.response.text().trim();
      } catch {
        finalText =
          "Here are my top picks based on your requirements. Each card below shows the full details and a direct buy link.";
      }

      return NextResponse.json({
        text: finalText,
        products: top3WithJustifications,
      });
    }

    // No function call — normal conversational response
    let responseText: string;
    try {
      responseText = geminiResult.response.text().trim();
    } catch {
      responseText =
        "I wasn't able to generate a response for that. Could you rephrase your request?";
    }

    return NextResponse.json({ text: responseText, products: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/chat] Unexpected error:", message);
    return NextResponse.json(
      {
        text: "I encountered an issue processing your request. Please try again.",
        products: null,
        error: message,
      },
      { status: 500 }
    );
  }
}
