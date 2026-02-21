import { NextResponse } from "next/server";

export async function GET() {
    const gemini = process.env.GEMINI_API_KEY || "";
    const rapid = process.env.RAPIDAPI_KEY || "";

    return NextResponse.json({
        config: {
            GEMINI_API_KEY: {
                isSet: !!gemini,
                length: gemini.length,
                prefix: gemini.substring(0, 4) + "...",
            },
            RAPIDAPI_KEY: {
                isSet: !!rapid,
                length: rapid.length,
                prefix: rapid.substring(0, 4) + "...",
            },
        },
        message: "API keys checked successfully",
    });
}
