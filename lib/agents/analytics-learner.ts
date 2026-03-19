import crypto from "crypto";
import { logger } from "@/lib/logger";
import { loadCollection, appendToCollection, saveCollection } from "@/lib/store";
import { fetchVideoAnalytics } from "@/lib/integrations/tiktok-analytics";
import type {
  PublishJob,
  PerformanceSnapshot,
  HookPattern,
  CreativeBrief,
  RenderJob,
  LearningUpdate,
  AccountType,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Sync performance data from TikTok
// ---------------------------------------------------------------------------

export async function syncPerformance(): Promise<PerformanceSnapshot[]> {
  logger.info("Syncing performance data from TikTok");

  const publishJobs = await loadCollection<PublishJob>("publish_jobs");
  const completedJobs = publishJobs.filter(
    (j) => j.status === "completed" && j.platformPostId,
  );

  const newSnapshots: PerformanceSnapshot[] = [];

  for (const job of completedJobs) {
    // Always refresh analytics for recent posts, even if we have a prior snapshot
    const analytics = await fetchVideoAnalytics(job.platformPostId!);

    if (!analytics) continue;

    const snapshot: PerformanceSnapshot = {
      id: crypto.randomUUID(),
      publishJobId: job.id,
      ...analytics,
      collectedAt: new Date().toISOString(),
    };

    await appendToCollection("performance_snapshots", snapshot);
    newSnapshots.push(snapshot);
  }

  logger.info("Performance sync complete", { synced: newSnapshots.length });
  return newSnapshots;
}

// ---------------------------------------------------------------------------
// Daily learning cycle — rank yesterday's creatives, queue variants
// ---------------------------------------------------------------------------

interface RankedPost {
  publishJobId: string;
  briefId: string;
  hookPatternId: string;
  ctaVariant: string;
  engagementScore: number;
}

function computeEngagement(snap: PerformanceSnapshot): number {
  return (
    snap.avgWatchTimeSeconds * 10 +
    snap.likeCount * 0.5 +
    snap.shareCount * 2 +
    snap.linkClicks * 5 +
    snap.profileVisits * 3
  );
}

export async function runDailyLearning(
  accountType: AccountType,
): Promise<LearningUpdate> {
  logger.info("Running daily learning cycle", { accountType });

  const publishJobs = await loadCollection<PublishJob>("publish_jobs");
  const snapshots = await loadCollection<PerformanceSnapshot>("performance_snapshots");
  const briefs = await loadCollection<CreativeBrief>("creative_briefs");
  const renderJobs = await loadCollection<RenderJob>("render_jobs");
  const hooks = await loadCollection<HookPattern>("hook_patterns");

  // Get account-specific completed posts
  const accountJobs = publishJobs.filter(
    (j) => j.accountType === accountType && j.status === "completed",
  );

  // Rank posts by engagement
  const ranked: RankedPost[] = [];

  for (const job of accountJobs) {
    const snap = snapshots
      .filter((s) => s.publishJobId === job.id)
      .sort((a, b) => new Date(b.collectedAt).getTime() - new Date(a.collectedAt).getTime())[0];

    if (!snap) continue;

    const renderJob = renderJobs.find((r) => r.id === job.renderJobId);
    if (!renderJob) continue;

    const brief = briefs.find((b) => b.id === renderJob.briefId);
    if (!brief) continue;

    ranked.push({
      publishJobId: job.id,
      briefId: brief.id,
      hookPatternId: brief.hookPatternId,
      ctaVariant: brief.ctaVariant,
      engagementScore: computeEngagement(snap),
    });
  }

  ranked.sort((a, b) => b.engagementScore - a.engagementScore);

  if (ranked.length === 0) {
    logger.warn("No ranked posts available for learning");
    const update: LearningUpdate = {
      id: crypto.randomUUID(),
      cycle: "daily",
      ranAt: new Date().toISOString(),
      promotedPatternIds: [],
      retiredPatternIds: [],
      newBriefIds: [],
      summary: "No posts to learn from yet",
    };
    await appendToCollection("learning_updates", update);
    return update;
  }

  // Compute average engagement
  const avgScore = ranked.reduce((sum, r) => sum + r.engagementScore, 0) / ranked.length;

  // Update hook pattern win rates
  const hookPerformance = new Map<string, { wins: number; total: number }>();

  for (const post of ranked) {
    const existing = hookPerformance.get(post.hookPatternId) ?? { wins: 0, total: 0 };
    existing.total++;
    if (post.engagementScore > avgScore) existing.wins++;
    hookPerformance.set(post.hookPatternId, existing);
  }

  const updatedHooks = hooks.map((hook) => {
    const perf = hookPerformance.get(hook.id);
    if (!perf) return hook;

    return {
      ...hook,
      winRate: perf.wins / perf.total,
      useCount: hook.useCount + perf.total,
    };
  });

  await saveCollection("hook_patterns", updatedHooks);

  // Identify promoted and retired patterns
  const promoted: string[] = [];
  const retired: string[] = [];

  for (const hook of updatedHooks) {
    const perf = hookPerformance.get(hook.id);
    if (!perf) continue;

    if (hook.winRate > 0.6 && perf.total >= 3) {
      promoted.push(hook.id);
    }

    if (hook.winRate < 0.3 && perf.total >= 5 && hook.status === "active") {
      retired.push(hook.id);
    }
  }

  // Retire underperforming patterns
  if (retired.length > 0) {
    const finalHooks = updatedHooks.map((h) =>
      retired.includes(h.id) ? { ...h, status: "retired" as const } : h,
    );
    await saveCollection("hook_patterns", finalHooks);
  }

  const update: LearningUpdate = {
    id: crypto.randomUUID(),
    cycle: "daily",
    ranAt: new Date().toISOString(),
    promotedPatternIds: promoted,
    retiredPatternIds: retired,
    newBriefIds: [],
    summary: `Ranked ${ranked.length} posts. Avg engagement: ${avgScore.toFixed(1)}. Promoted ${promoted.length}, retired ${retired.length}.`,
  };

  await appendToCollection("learning_updates", update);

  logger.info("Daily learning complete", {
    ranked: ranked.length,
    avgScore,
    promoted: promoted.length,
    retired: retired.length,
  });

  return update;
}

// ---------------------------------------------------------------------------
// Weekly learning cycle — refresh sources, promote winners to templates
// ---------------------------------------------------------------------------

export async function runWeeklyLearning(
  accountType: AccountType,
): Promise<LearningUpdate> {
  logger.info("Running weekly learning cycle", { accountType });

  // First run the daily cycle to get latest rankings
  const dailyUpdate = await runDailyLearning(accountType);

  const hooks = await loadCollection<HookPattern>("hook_patterns");

  // Identify stale patterns (used many times but low win rate)
  const stalePatterns = hooks.filter(
    (h) => h.status === "active" && h.useCount >= 10 && h.winRate < 0.4,
  );

  // Retire stale patterns
  const retiredIds: string[] = [
    ...dailyUpdate.retiredPatternIds,
    ...stalePatterns.map((p) => p.id),
  ];

  if (stalePatterns.length > 0) {
    const finalHooks = hooks.map((h) =>
      stalePatterns.some((s) => s.id === h.id) ? { ...h, status: "retired" as const } : h,
    );
    await saveCollection("hook_patterns", finalHooks);
  }

  const update: LearningUpdate = {
    id: crypto.randomUUID(),
    cycle: "weekly",
    ranAt: new Date().toISOString(),
    promotedPatternIds: dailyUpdate.promotedPatternIds,
    retiredPatternIds: [...new Set(retiredIds)],
    newBriefIds: [],
    summary: `Weekly refresh. ${stalePatterns.length} stale patterns retired. ${dailyUpdate.promotedPatternIds.length} patterns promoted.`,
  };

  await appendToCollection("learning_updates", update);

  logger.info("Weekly learning complete", {
    staleRetired: stalePatterns.length,
    totalRetired: retiredIds.length,
    promoted: dailyUpdate.promotedPatternIds.length,
  });

  return update;
}
