import mongoose from "mongoose";
import { RecommendationLog } from "@/types";

// Augment the NodeJS global type to hold the cached connection promise.
// This prevents Next.js hot-reloads in development from spawning duplicate
// MongoDB connections, which would exhaust the Atlas free-tier connection pool.
declare global {
  // eslint-disable-next-line no-var
  var mongooseConnection: Promise<typeof mongoose> | null;
}

let cached = global.mongooseConnection ?? null;

async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached) {
    return cached;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI environment variable is not set");
  }

  cached = mongoose.connect(process.env.MONGODB_URI, {
    bufferCommands: false,
  });

  global.mongooseConnection = cached;
  return cached;
}

// Recommendation log schema
// Stores the full outcome of each AI recommendation session for analytics.
const recommendationSchema = new mongoose.Schema<RecommendationLog>({
  query: { type: String, required: true },
  size_filter: { type: String, required: true },
  color_filter: { type: String, required: true },
  results: { type: mongoose.Schema.Types.Mixed, required: true },
  timestamp: { type: Date, default: Date.now },
});

// Guard against Mongoose model re-compilation on hot reloads
const RecommendationModel =
  mongoose.models.Recommendation ||
  mongoose.model<RecommendationLog>("Recommendation", recommendationSchema);

// Logs a recommendation outcome to MongoDB.
// Wrapped in try/catch so any DB failure is silent to the end user —
// logging is observability infrastructure, not business logic.
export async function logRecommendation(
  log: Omit<RecommendationLog, "timestamp">
): Promise<void> {
  try {
    await connectToDatabase();
    await RecommendationModel.create({ ...log, timestamp: new Date() });
    console.log("[mongodb] Recommendation logged successfully");
  } catch (err) {
    console.error("[mongodb] Failed to log recommendation (non-fatal):", err);
  }
}
