import { NextResponse } from "next/server";
import { generateBriefs } from "@/lib/agents/creative-strategy";
import { logger } from "@/lib/logger";
import type { AccountType } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();

    if (typeof body !== "object" || body === null || !("accountType" in body)) {
      return NextResponse.json(
        { error: "Request body must include 'accountType'" },
        { status: 400 },
      );
    }

    const { accountType, batchSize } = body as {
      accountType: AccountType;
      batchSize?: number;
    };

    if (accountType !== "brainrot_to_cta" && accountType !== "reaction_swap_to_cta") {
      return NextResponse.json(
        { error: "accountType must be 'brainrot_to_cta' or 'reaction_swap_to_cta'" },
        { status: 400 },
      );
    }

    const briefs = await generateBriefs({ accountType, batchSize });
    return NextResponse.json({ briefs, count: briefs.length });
  } catch (err) {
    logger.error("Strategy API failed", { error: String(err) });
    return NextResponse.json(
      { error: "Internal server error during brief generation" },
      { status: 500 },
    );
  }
}
