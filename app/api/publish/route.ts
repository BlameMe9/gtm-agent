import { NextResponse } from "next/server";
import { publishPost, publishBatch } from "@/lib/agents/publisher";
import { logger } from "@/lib/logger";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { renderJobId, renderJobIds } = body as {
      renderJobId?: string;
      renderJobIds?: string[];
    };

    if (renderJobIds && Array.isArray(renderJobIds)) {
      const jobs = await publishBatch(renderJobIds);
      return NextResponse.json({ jobs, count: jobs.length });
    }

    if (renderJobId && typeof renderJobId === "string") {
      const job = await publishPost(renderJobId);
      return NextResponse.json({ job });
    }

    return NextResponse.json(
      { error: "Request must include 'renderJobId' or 'renderJobIds'" },
      { status: 400 },
    );
  } catch (err) {
    logger.error("Publish API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during publish" },
      { status: 500 },
    );
  }
}
