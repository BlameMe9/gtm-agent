import { NextResponse } from "next/server";
import { syncPerformance, runDailyLearning, runWeeklyLearning } from "@/lib/agents/analytics-learner";
import { logger } from "@/lib/logger";
import type { AccountType } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null || !("action" in body)) {
      return NextResponse.json(
        { error: "Request body must include 'action' (sync | daily | weekly)" },
        { status: 400 },
      );
    }

    const { action, accountType } = body as {
      action: string;
      accountType?: AccountType;
    };

    if (action === "sync") {
      const snapshots = await syncPerformance();
      return NextResponse.json({ snapshots, count: snapshots.length });
    }

    if (action === "daily" || action === "weekly") {
      if (!accountType) {
        return NextResponse.json(
          { error: "accountType required for daily/weekly learning" },
          { status: 400 },
        );
      }

      const update =
        action === "daily"
          ? await runDailyLearning(accountType)
          : await runWeeklyLearning(accountType);

      return NextResponse.json({ update });
    }

    return NextResponse.json(
      { error: "action must be 'sync', 'daily', or 'weekly'" },
      { status: 400 },
    );
  } catch (err) {
    logger.error("Analytics API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during analytics" },
      { status: 500 },
    );
  }
}
