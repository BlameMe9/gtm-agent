import { NextResponse } from "next/server";
import { extractHooks } from "@/lib/agents/hook-extractor";
import { loadCollection } from "@/lib/store";
import { logger } from "@/lib/logger";
import type { SourceVideo } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null || !("videoId" in body)) {
      return NextResponse.json(
        { error: "Request body must include 'videoId'" },
        { status: 400 },
      );
    }

    const { videoId } = body as { videoId: string };
    const videos = await loadCollection<SourceVideo>("source_videos");
    const video = videos.find((v) => v.id === videoId);

    if (!video) {
      return NextResponse.json(
        { error: `Video not found: ${videoId}` },
        { status: 404 },
      );
    }

    const segments = await extractHooks(video);
    return NextResponse.json({ segments, count: segments.length });
  } catch (err) {
    logger.error("Hook extraction API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during hook extraction" },
      { status: 500 },
    );
  }
}
