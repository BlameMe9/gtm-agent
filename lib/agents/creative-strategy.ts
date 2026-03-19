import crypto from "crypto";
import { logger } from "@/lib/logger";
import { loadCollection, appendToCollection } from "@/lib/store";
import type {
  AccountStrategy,
  SourceSegment,
  HookPattern,
  CreativeBrief,
  RenderTemplate,
  PerformanceSnapshot,
  PublishJob,
  AccountType,
} from "@/lib/types";

interface GenerateBriefsOptions {
  accountType: AccountType;
  batchSize?: number;
}

interface ScoredCombination {
  segmentId: string;
  hookPatternId: string;
  ctaVariant: string;
  overlayStyle: string;
  templateId: string;
  score: number;
}

function pickWeightedRandom<T>(items: T[], weights: number[]): T {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = Math.random() * total;

  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }

  return items[items.length - 1];
}

function preferredPostTime(strategy: AccountStrategy, index: number): string | null {
  if (strategy.preferredPostTimes.length === 0) return null;
  return strategy.preferredPostTimes[index % strategy.preferredPostTimes.length];
}

async function getRecentPerformance(
  accountType: AccountType,
): Promise<Map<string, number>> {
  const publishJobs = await loadCollection<PublishJob>("publish_jobs");
  const snapshots = await loadCollection<PerformanceSnapshot>("performance_snapshots");

  const accountJobs = publishJobs.filter((j) => j.accountType === accountType && j.status === "completed");
  const jobIdSet = new Set(accountJobs.map((j) => j.id));

  const performanceByBrief = new Map<string, number>();

  for (const snap of snapshots) {
    const job = accountJobs.find((j) => j.id === snap.publishJobId);
    if (!job) continue;
    if (!jobIdSet.has(job.id)) continue;

    // Simple performance score: weighted combination of engagement metrics
    const engagementScore =
      snap.avgWatchTimeSeconds * 10 +
      snap.likeCount * 0.5 +
      snap.shareCount * 2 +
      snap.linkClicks * 5 +
      snap.profileVisits * 3;

    performanceByBrief.set(job.renderJobId, engagementScore);
  }

  return performanceByBrief;
}

export async function generateBriefs(
  options: GenerateBriefsOptions,
): Promise<CreativeBrief[]> {
  const { accountType, batchSize = 5 } = options;

  logger.info("Generating creative briefs", { accountType, batchSize });

  const strategies = await loadCollection<AccountStrategy>("account_strategies");
  const strategy = strategies.find((s) => s.accountType === accountType);

  if (!strategy) {
    throw new Error(`No account strategy found for ${accountType}`);
  }

  const segments = await loadCollection<SourceSegment>("source_segments");
  const hooks = await loadCollection<HookPattern>("hook_patterns");
  const templates = await loadCollection<RenderTemplate>("render_templates");
  const existingBriefs = await loadCollection<CreativeBrief>("creative_briefs");

  const activeHooks = hooks.filter(
    (h) => h.status === "active" && strategy.activeHookPatternIds.includes(h.id),
  );
  const accountTemplates = templates.filter((t) => t.accountType === accountType);

  if (segments.length === 0) {
    logger.warn("No source segments available for brief generation");
    return [];
  }

  if (activeHooks.length === 0) {
    logger.warn("No active hook patterns for this account");
    return [];
  }

  if (accountTemplates.length === 0) {
    logger.warn("No render templates for this account type");
    return [];
  }

  // Build all valid combinations
  // Performance data is available for future scoring refinement
  await getRecentPerformance(accountType);
  const usedCombos = new Set(
    existingBriefs.map((b) => `${b.sourceSegmentId}|${b.hookPatternId}|${b.ctaVariant}`),
  );

  const candidates: ScoredCombination[] = [];

  for (const segment of segments) {
    for (const hook of activeHooks) {
      for (const cta of strategy.activeCTAVariants) {
        for (const overlay of strategy.activeOverlayStyles) {
          const comboKey = `${segment.id}|${hook.id}|${cta}`;

          // Skip already-used combinations
          if (usedCombos.has(comboKey)) continue;

          const template = accountTemplates[0]; // Use primary template for now

          // Score: blend of segment stop-power, hook win rate, and exploration bonus
          const segmentScore = segment.stopPowerScore;
          const hookScore = hook.winRate * 100;
          const explorationBonus = hook.useCount < 3 ? 20 : 0;

          candidates.push({
            segmentId: segment.id,
            hookPatternId: hook.id,
            ctaVariant: cta,
            overlayStyle: overlay,
            templateId: template.id,
            score: segmentScore * 0.4 + hookScore * 0.4 + explorationBonus,
          });
        }
      }
    }
  }

  if (candidates.length === 0) {
    logger.warn("No valid combinations available for briefs");
    return [];
  }

  // Select top candidates with weighted random to balance exploit vs explore
  const selected: ScoredCombination[] = [];
  const usedInBatch = new Set<string>();

  for (let i = 0; i < Math.min(batchSize, candidates.length); i++) {
    const remaining = candidates.filter(
      (c) => !usedInBatch.has(`${c.segmentId}|${c.hookPatternId}|${c.ctaVariant}`),
    );
    if (remaining.length === 0) break;

    const remainingWeights = remaining.map((c) => Math.max(c.score, 1));
    const pick = pickWeightedRandom(remaining, remainingWeights);
    selected.push(pick);
    usedInBatch.add(`${pick.segmentId}|${pick.hookPatternId}|${pick.ctaVariant}`);
  }

  // Create briefs
  const briefs: CreativeBrief[] = [];

  for (let i = 0; i < selected.length; i++) {
    const sel = selected[i];
    const brief: CreativeBrief = {
      id: crypto.randomUUID(),
      accountType,
      hookPatternId: sel.hookPatternId,
      sourceSegmentId: sel.segmentId,
      ctaVariant: sel.ctaVariant,
      overlayStyle: sel.overlayStyle,
      editPattern: "standard_hook_to_cta",
      scheduledPostTime: preferredPostTime(strategy, i),
      renderTemplateId: sel.templateId,
      createdAt: new Date().toISOString(),
    };

    await appendToCollection("creative_briefs", brief);
    briefs.push(brief);
  }

  logger.info("Brief generation complete", {
    accountType,
    candidates: candidates.length,
    generated: briefs.length,
  });

  return briefs;
}
