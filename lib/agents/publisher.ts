import crypto from "crypto";
import { logger } from "@/lib/logger";
import { loadCollection, appendToCollection, updateInCollection } from "@/lib/store";
import { uploadAndPublish } from "@/lib/integrations/tiktok-publisher";
import type { RenderJob, PublishJob, CreativeBrief } from "@/lib/types";

const MIN_QUALITY_SCORE = 50;

export async function publishPost(renderJobId: string): Promise<PublishJob> {
  logger.info("Starting publish", { renderJobId });

  const renderJobs = await loadCollection<RenderJob>("render_jobs");
  const renderJob = renderJobs.find((j) => j.id === renderJobId);

  if (!renderJob) {
    throw new Error(`Render job not found: ${renderJobId}`);
  }

  if (renderJob.status !== "completed") {
    throw new Error(`Render job ${renderJobId} is not completed (status: ${renderJob.status})`);
  }

  if (!renderJob.outputPath) {
    throw new Error(`Render job ${renderJobId} has no output path`);
  }

  // Quality gate: reject low-quality renders
  if (renderJob.qualityScore !== null && renderJob.qualityScore < MIN_QUALITY_SCORE) {
    logger.warn("Render quality too low for publishing", {
      renderJobId,
      qualityScore: renderJob.qualityScore,
      threshold: MIN_QUALITY_SCORE,
    });
    throw new Error(
      `Quality score ${renderJob.qualityScore} is below minimum ${MIN_QUALITY_SCORE}`,
    );
  }

  // Get brief for caption and metadata
  const briefs = await loadCollection<CreativeBrief>("creative_briefs");
  const brief = briefs.find((b) => b.id === renderJob.briefId);

  if (!brief) {
    throw new Error(`Brief not found for render job: ${renderJob.briefId}`);
  }

  const jobId = crypto.randomUUID();
  const hashtags = ["getup", "doomscrolling", "touchgrass", "phonefree", "walkmore"];
  const caption = brief.ctaVariant;

  const publishJob: PublishJob = {
    id: jobId,
    renderJobId,
    accountType: brief.accountType,
    platform: "tiktok",
    platformPostId: null,
    caption,
    hashtags,
    status: "running",
    publishedAt: null,
    error: null,
  };

  await appendToCollection("publish_jobs", publishJob);

  try {
    const result = await uploadAndPublish(renderJob.outputPath, caption, hashtags);

    const completedJob = await updateInCollection<PublishJob>(
      "publish_jobs",
      jobId,
      (j) => ({
        ...j,
        platformPostId: result.postId,
        status: "completed" as const,
        publishedAt: result.publishedAt,
      }),
    );

    logger.info("Publish complete", { jobId, postId: result.postId });
    return completedJob ?? { ...publishJob, status: "completed", platformPostId: result.postId };
  } catch (err) {
    logger.error("Publish failed", { jobId, renderJobId, error: String(err) });

    await updateInCollection<PublishJob>("publish_jobs", jobId, (j) => ({
      ...j,
      status: "failed" as const,
      error: String(err),
    }));

    return { ...publishJob, status: "failed", error: String(err) };
  }
}

export async function publishBatch(renderJobIds: string[]): Promise<PublishJob[]> {
  logger.info("Starting batch publish", { count: renderJobIds.length });

  const results: PublishJob[] = [];

  for (const renderJobId of renderJobIds) {
    const job = await publishPost(renderJobId);
    results.push(job);
  }

  const completed = results.filter((j) => j.status === "completed").length;
  const failed = results.filter((j) => j.status === "failed").length;

  logger.info("Batch publish complete", { total: renderJobIds.length, completed, failed });
  return results;
}
