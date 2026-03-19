import { logger } from "@/lib/logger";
import { loadCollection } from "@/lib/store";
import { discoverSources } from "./source-scraper";
import { extractHooks } from "./hook-extractor";
import { generateBriefs } from "./creative-strategy";
import { renderBatch } from "./video-engine";
import { publishBatch } from "./publisher";
import { syncPerformance, runDailyLearning } from "./analytics-learner";
import type {
  SourceVideo,
  SourceSegment,
  CreativeBrief,
  RenderJob,
  PublishJob,
  PerformanceSnapshot,
  LearningUpdate,
  AccountType,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Individual job runners
// ---------------------------------------------------------------------------

export interface JobResult<T> {
  job: string;
  success: boolean;
  data: T | null;
  error: string | null;
  durationMs: number;
}

async function runJob<T>(
  name: string,
  fn: () => Promise<T>,
): Promise<JobResult<T>> {
  const start = Date.now();
  logger.info(`Job started: ${name}`);

  try {
    const data = await fn();
    const durationMs = Date.now() - start;
    logger.info(`Job completed: ${name}`, { durationMs });
    return { job: name, success: true, data, error: null, durationMs };
  } catch (err) {
    const durationMs = Date.now() - start;
    const error = String(err);
    logger.error(`Job failed: ${name}`, { error, durationMs });
    return { job: name, success: false, data: null, error, durationMs };
  }
}

// ---------------------------------------------------------------------------
// Core jobs (independently callable)
// ---------------------------------------------------------------------------

export function discoverSourcesJob(keywords: string[]) {
  return runJob<SourceVideo[]>("discover-sources", () =>
    discoverSources({ keywords }),
  );
}

export async function extractHooksJob() {
  return runJob<SourceSegment[]>("extract-hooks", async () => {
    const videos = await loadCollection<SourceVideo>("source_videos");
    const unprocessed = videos.filter((v) => v.localPath !== null);

    const allSegments: SourceSegment[] = [];
    for (const video of unprocessed) {
      try {
        const segments = await extractHooks(video);
        allSegments.push(...segments);
      } catch (err) {
        logger.warn("Hook extraction failed for video", {
          videoId: video.id,
          error: String(err),
        });
      }
    }
    return allSegments;
  });
}

export function generateBriefsJob(accountType: AccountType, batchSize?: number) {
  return runJob<CreativeBrief[]>("generate-briefs", () =>
    generateBriefs({ accountType, batchSize }),
  );
}

export function renderBatchJob(briefIds: string[]) {
  return runJob<RenderJob[]>("render-batch", () => renderBatch(briefIds));
}

export function scoreRendersJob() {
  return runJob<RenderJob[]>("score-renders", async () => {
    const jobs = await loadCollection<RenderJob>("render_jobs");
    // Scoring happens during render — this job returns completed renders
    // that passed quality threshold
    return jobs.filter(
      (j) =>
        j.status === "completed" &&
        j.qualityScore !== null &&
        j.qualityScore >= 50,
    );
  });
}

export function publishPostsJob(renderJobIds: string[]) {
  return runJob<PublishJob[]>("publish-posts", () =>
    publishBatch(renderJobIds),
  );
}

export function syncPerformanceJob() {
  return runJob<PerformanceSnapshot[]>("sync-performance", () =>
    syncPerformance(),
  );
}

export function learnAndMutateJob(accountType: AccountType) {
  return runJob<LearningUpdate>("learn-and-mutate", () =>
    runDailyLearning(accountType),
  );
}

// ---------------------------------------------------------------------------
// Full pipeline orchestration
// ---------------------------------------------------------------------------

export interface PipelineOptions {
  accountType: AccountType;
  keywords: string[];
  batchSize?: number;
  dryRun?: boolean;
}

export interface PipelineResult {
  steps: JobResult<unknown>[];
  totalDurationMs: number;
  success: boolean;
  dryRun: boolean;
}

export async function runFullPipeline(
  options: PipelineOptions,
): Promise<PipelineResult> {
  const {
    accountType,
    keywords,
    batchSize = 5,
    dryRun = false,
  } = options;

  const pipelineStart = Date.now();
  const steps: JobResult<unknown>[] = [];

  logger.info("Starting full pipeline", { accountType, dryRun, keywords });

  // Step 1: Discover sources
  const discoverResult = await discoverSourcesJob(keywords);
  steps.push(discoverResult);

  if (!discoverResult.success) {
    return finalize(steps, pipelineStart, dryRun);
  }

  // Step 2: Extract hooks
  const hookResult = await extractHooksJob();
  steps.push(hookResult);

  if (!hookResult.success) {
    return finalize(steps, pipelineStart, dryRun);
  }

  // Step 3: Generate briefs
  const briefResult = await generateBriefsJob(accountType, batchSize);
  steps.push(briefResult);

  if (!briefResult.success || !briefResult.data || briefResult.data.length === 0) {
    logger.warn("No briefs generated — pipeline stopping early");
    return finalize(steps, pipelineStart, dryRun);
  }

  const briefIds = briefResult.data.map((b: CreativeBrief) => b.id);

  // Step 4: Render batch
  const renderResult = await renderBatchJob(briefIds);
  steps.push(renderResult);

  if (!renderResult.success) {
    return finalize(steps, pipelineStart, dryRun);
  }

  // Step 5: Score renders
  const scoreResult = await scoreRendersJob();
  steps.push(scoreResult);

  const publishableIds = (scoreResult.data as RenderJob[] | null)
    ?.map((j: RenderJob) => j.id) ?? [];

  if (publishableIds.length === 0) {
    logger.warn("No publishable renders — pipeline stopping early");
    return finalize(steps, pipelineStart, dryRun);
  }

  // Step 6: Publish (skip in dry run)
  if (dryRun) {
    logger.info("DRY RUN — skipping publish step", {
      wouldPublish: publishableIds.length,
    });
    steps.push({
      job: "publish-posts",
      success: true,
      data: { skipped: true, reason: "dry_run", count: publishableIds.length },
      error: null,
      durationMs: 0,
    });
  } else {
    const publishResult = await publishPostsJob(publishableIds);
    steps.push(publishResult);
  }

  // Step 7: Sync performance (skip in dry run)
  if (dryRun) {
    steps.push({
      job: "sync-performance",
      success: true,
      data: { skipped: true, reason: "dry_run" },
      error: null,
      durationMs: 0,
    });
  } else {
    const perfResult = await syncPerformanceJob();
    steps.push(perfResult);
  }

  // Step 8: Learn and mutate
  const learnResult = await learnAndMutateJob(accountType);
  steps.push(learnResult);

  return finalize(steps, pipelineStart, dryRun);
}

function finalize(
  steps: JobResult<unknown>[],
  startTime: number,
  dryRun: boolean,
): PipelineResult {
  const totalDurationMs = Date.now() - startTime;
  const allSucceeded = steps.every((s) => s.success);

  logger.info("Pipeline complete", {
    steps: steps.length,
    success: allSucceeded,
    dryRun,
    totalDurationMs,
  });

  return {
    steps,
    totalDurationMs,
    success: allSucceeded,
    dryRun,
  };
}
