import { NextResponse } from "next/server";
import { runFullPipeline } from "@/lib/agents/orchestrator";
import { logger } from "@/lib/logger";
import type { AccountType } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { accountType, keywords, batchSize, dryRun } = body as {
      accountType?: AccountType;
      keywords?: string[];
      batchSize?: number;
      dryRun?: boolean;
    };

    if (!accountType) {
      return NextResponse.json(
        { error: "accountType is required" },
        { status: 400 },
      );
    }

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: "keywords must be a non-empty array" },
        { status: 400 },
      );
    }

    const result = await runFullPipeline({
      accountType,
      keywords,
      batchSize,
      dryRun,
    });

    return NextResponse.json(result);
  } catch (err) {
    logger.error("Orchestrate API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during orchestration" },
      { status: 500 },
    );
  }
}
