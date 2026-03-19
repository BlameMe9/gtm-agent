import { NextResponse } from "next/server";
import { seedDatabase } from "@/lib/agents/seed-data";
import { logger } from "@/lib/logger";

export async function POST(): Promise<NextResponse> {
  try {
    await seedDatabase();
    logger.info("Database seeded successfully");
    return NextResponse.json({ success: true, message: "Database seeded" });
  } catch (err) {
    logger.error("Seed failed", { error: String(err) });
    return NextResponse.json(
      { error: "Failed to seed database" },
      { status: 500 },
    );
  }
}
