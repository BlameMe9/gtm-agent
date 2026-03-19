import { NextResponse } from "next/server";
import { discoverSources } from "@/lib/agents/source-scraper";
import { logger } from "@/lib/logger";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null || !("keywords" in body)) {
      return NextResponse.json(
        { error: "Request body must include 'keywords' array" },
        { status: 400 },
      );
    }

    const { keywords, minViews, minDurationSeconds, maxDurationSeconds } = body as {
      keywords: string[];
      minViews?: number;
      minDurationSeconds?: number;
      maxDurationSeconds?: number;
    };

    if (!Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: "'keywords' must be a non-empty array of strings" },
        { status: 400 },
      );
    }

    const videos = await discoverSources({
      keywords,
      minViews,
      minDurationSeconds,
      maxDurationSeconds,
    });

    return NextResponse.json({ videos, count: videos.length });
  } catch (err) {
    logger.error("Source discovery API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during source discovery" },
      { status: 500 },
    );
  }
}
