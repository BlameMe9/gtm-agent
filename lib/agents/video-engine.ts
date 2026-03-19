import crypto from "crypto";
import path from "path";
import { logger } from "@/lib/logger";
import { loadCollection, appendToCollection, updateInCollection } from "@/lib/store";
import {
  normalizeToVertical,
  addTextOverlay,
  concatVideos,
  probeVideo,
} from "@/lib/integrations/ffmpeg";
import type {
  CreativeBrief,
  ContentBrick,
  RenderJob,
  SourceSegment,
} from "@/lib/types";

const RENDERS_DIR = path.join(process.cwd(), ".data", "renders");
const BRICKS_DIR = path.join(process.cwd(), ".data", "bricks");

// ---------------------------------------------------------------------------
// Fingerprinting — prevents near-duplicate reposts
// ---------------------------------------------------------------------------

function computeFingerprint(inputs: string[]): string {
  const hash = crypto.createHash("md5");
  for (const input of inputs.sort()) {
    hash.update(input);
  }
  return hash.digest("hex");
}

async function isDuplicate(fingerprint: string): Promise<boolean> {
  const jobs = await loadCollection<RenderJob>("render_jobs");
  return jobs.some(
    (j) => j.outputFingerprint === fingerprint && j.status === "completed",
  );
}

// ---------------------------------------------------------------------------
// Quality scoring — checks render before publish
// ---------------------------------------------------------------------------

interface QualityFactors {
  hasHookSegment: boolean;
  hasCTA: boolean;
  durationSeconds: number;
  isVertical: boolean;
  hasOverlay: boolean;
}

function scoreQuality(factors: QualityFactors): number {
  let score = 0;

  // Must-have factors
  if (factors.hasHookSegment) score += 30;
  if (factors.hasCTA) score += 30;

  // Format factors
  if (factors.isVertical) score += 15;

  // Duration sweet spot: 8-20 seconds
  if (factors.durationSeconds >= 8 && factors.durationSeconds <= 20) {
    score += 15;
  } else if (factors.durationSeconds >= 5 && factors.durationSeconds <= 30) {
    score += 8;
  }

  // Overlay adds visual interest
  if (factors.hasOverlay) score += 10;

  return Math.min(100, score);
}

// ---------------------------------------------------------------------------
// Content Brick preparation
// ---------------------------------------------------------------------------

async function prepareHookBrick(
  segment: SourceSegment,
): Promise<ContentBrick> {
  const brickId = crypto.randomUUID();
  const outputPath = path.join(BRICKS_DIR, `hook-${brickId}.mp4`);

  if (!segment.localPath) {
    throw new Error(`Segment ${segment.id} has no local path`);
  }

  // Normalize to vertical format
  await normalizeToVertical(segment.localPath, outputPath);

  return {
    id: brickId,
    type: "clip",
    localPath: outputPath,
    durationSeconds: segment.durationSeconds,
    metadata: { sourceSegmentId: segment.id, role: "hook" },
  };
}

async function prepareCTABrick(
  ctaText: string,
  durationSeconds: number = 3,
): Promise<ContentBrick> {
  const brickId = crypto.randomUUID();
  const outputPath = path.join(BRICKS_DIR, `cta-${brickId}.mp4`);

  // Create a simple black background with CTA text overlay
  // In production this would use a more sophisticated template
  const { execFile } = await import("child_process");
  const { promisify } = await import("util");
  const execFileAsync = promisify(execFile);

  const ffmpegPath = process.env.FFMPEG_PATH ?? "ffmpeg";

  // Generate black video with text
  await execFileAsync(ffmpegPath, [
    "-f", "lavfi",
    "-i", `color=c=black:s=1080x1920:d=${durationSeconds}`,
    "-vf", `drawtext=text='${ctaText.replace(/'/g, "\\'")}':fontsize=56:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2`,
    "-y",
    outputPath,
  ]);

  return {
    id: brickId,
    type: "end_card",
    localPath: outputPath,
    durationSeconds,
    metadata: { ctaText, role: "cta" },
  };
}

// ---------------------------------------------------------------------------
// Main render function
// ---------------------------------------------------------------------------

export async function renderVideo(briefId: string): Promise<RenderJob> {
  logger.info("Starting video render", { briefId });

  const briefs = await loadCollection<CreativeBrief>("creative_briefs");
  const brief = briefs.find((b) => b.id === briefId);

  if (!brief) {
    throw new Error(`Brief not found: ${briefId}`);
  }

  const segments = await loadCollection<SourceSegment>("source_segments");
  const segment = segments.find((s) => s.id === brief.sourceSegmentId);

  if (!segment) {
    throw new Error(`Source segment not found: ${brief.sourceSegmentId}`);
  }

  // Create render job
  const jobId = crypto.randomUUID();
  const outputPath = path.join(RENDERS_DIR, `${jobId}.mp4`);

  const job: RenderJob = {
    id: jobId,
    briefId,
    templateId: brief.renderTemplateId,
    inputBrickIds: [],
    outputPath: null,
    outputFingerprint: null,
    qualityScore: null,
    status: "running",
    startedAt: new Date().toISOString(),
    completedAt: null,
    error: null,
  };

  await appendToCollection("render_jobs", job);

  try {
    // Check fingerprint before rendering
    const fingerprint = computeFingerprint([
      brief.sourceSegmentId,
      brief.hookPatternId,
      brief.ctaVariant,
      brief.overlayStyle,
    ]);

    if (await isDuplicate(fingerprint)) {
      logger.warn("Skipping near-duplicate render", { briefId, fingerprint });

      await updateInCollection<RenderJob>("render_jobs", jobId, (j) => ({
        ...j,
        status: "failed",
        error: "Near-duplicate detected",
        completedAt: new Date().toISOString(),
      }));

      return { ...job, status: "failed", error: "Near-duplicate detected" };
    }

    // Prepare content bricks
    const hookBrick = await prepareHookBrick(segment);
    const ctaBrick = await prepareCTABrick(brief.ctaVariant);

    const brickIds = [hookBrick.id, ctaBrick.id];

    // Store bricks
    await appendToCollection("content_bricks", hookBrick);
    await appendToCollection("content_bricks", ctaBrick);

    // Concatenate hook + CTA into final video
    await concatVideos([hookBrick.localPath, ctaBrick.localPath], outputPath);

    // Add overlay text if specified
    if (brief.overlayStyle !== "none") {
      const overlayOutput = outputPath.replace(".mp4", "-overlay.mp4");
      await addTextOverlay(outputPath, overlayOutput, brief.ctaVariant, {
        position: "bottom",
        fontSize: 40,
      });
      // Replace original with overlaid version
      const fs = await import("fs/promises");
      await fs.rename(overlayOutput, outputPath);
    }

    // Probe final output for quality scoring
    const probe = await probeVideo(outputPath);
    const isVertical = probe.height > probe.width;

    const qualityScore = scoreQuality({
      hasHookSegment: true,
      hasCTA: true,
      durationSeconds: probe.durationSeconds,
      isVertical,
      hasOverlay: brief.overlayStyle !== "none",
    });

    // Update job with results
    const completedJob = await updateInCollection<RenderJob>(
      "render_jobs",
      jobId,
      (j) => ({
        ...j,
        inputBrickIds: brickIds,
        outputPath,
        outputFingerprint: fingerprint,
        qualityScore,
        status: "completed" as const,
        completedAt: new Date().toISOString(),
      }),
    );

    logger.info("Video render complete", {
      jobId,
      qualityScore,
      durationSeconds: probe.durationSeconds,
    });

    return completedJob ?? { ...job, status: "completed", qualityScore, outputPath };
  } catch (err) {
    logger.error("Video render failed", { jobId, briefId, error: String(err) });

    await updateInCollection<RenderJob>("render_jobs", jobId, (j) => ({
      ...j,
      status: "failed" as const,
      error: String(err),
      completedAt: new Date().toISOString(),
    }));

    return { ...job, status: "failed", error: String(err) };
  }
}

export async function renderBatch(briefIds: string[]): Promise<RenderJob[]> {
  logger.info("Starting batch render", { count: briefIds.length });

  const results: RenderJob[] = [];

  for (const briefId of briefIds) {
    const job = await renderVideo(briefId);
    results.push(job);
  }

  const completed = results.filter((j) => j.status === "completed").length;
  const failed = results.filter((j) => j.status === "failed").length;

  logger.info("Batch render complete", { total: briefIds.length, completed, failed });

  return results;
}
