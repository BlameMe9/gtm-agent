import { NextResponse } from "next/server";
import { renderVideo, renderBatch } from "@/lib/agents/video-engine";
import { logger } from "@/lib/logger";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { briefId, briefIds } = body as {
      briefId?: string;
      briefIds?: string[];
    };

    if (briefIds && Array.isArray(briefIds)) {
      const jobs = await renderBatch(briefIds);
      return NextResponse.json({ jobs, count: jobs.length });
    }

    if (briefId && typeof briefId === "string") {
      const job = await renderVideo(briefId);
      return NextResponse.json({ job });
    }

    return NextResponse.json(
      { error: "Request must include 'briefId' or 'briefIds'" },
      { status: 400 },
    );
  } catch (err) {
    logger.error("Render API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during render" },
      { status: 500 },
    );
  }
}
