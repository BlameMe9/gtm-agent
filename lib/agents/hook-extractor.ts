import crypto from "crypto";
import path from "path";
import { logger } from "@/lib/logger";
import { appendToCollection } from "@/lib/store";
import { probeVideo, detectSceneChanges, extractSegment } from "@/lib/integrations/ffmpeg";
import type { SourceVideo, SourceSegment } from "@/lib/types";

const SEGMENTS_DIR = path.join(process.cwd(), ".data", "segments");

interface ExtractHooksOptions {
  maxHookDurationSeconds?: number;
  minHookDurationSeconds?: number;
  sceneChangeThreshold?: number;
  maxSegmentsPerVideo?: number;
}

function scoreSegment(
  startSeconds: number,
  durationSeconds: number,
  videoDuration: number,
  sceneChangesInWindow: number,
): number {
  // Early segments score higher — the first 3 seconds of a video
  // are the most valuable for hook extraction
  const positionScore = Math.max(0, 100 - (startSeconds / videoDuration) * 100);

  // More scene changes = more visual energy = higher stop power
  const energyScore = Math.min(100, sceneChangesInWindow * 25);

  // Ideal hook duration is 1.5-3 seconds
  const idealDuration = 2.25;
  const durationPenalty = Math.abs(durationSeconds - idealDuration) * 10;
  const durationScore = Math.max(0, 100 - durationPenalty);

  // Weighted composite
  return Math.round(positionScore * 0.4 + energyScore * 0.35 + durationScore * 0.25);
}

export async function extractHooks(
  video: SourceVideo,
  options: ExtractHooksOptions = {},
): Promise<SourceSegment[]> {
  const {
    maxHookDurationSeconds = 4,
    minHookDurationSeconds = 1,
    sceneChangeThreshold = 0.3,
    maxSegmentsPerVideo = 3,
  } = options;

  if (!video.localPath) {
    logger.error("Cannot extract hooks: video has no local path", { videoId: video.id });
    throw new Error(`Video ${video.id} has no local file path`);
  }

  logger.info("Extracting hooks from video", {
    videoId: video.id,
    localPath: video.localPath,
  });

  const probe = await probeVideo(video.localPath);
  const scenes = await detectSceneChanges(video.localPath, sceneChangeThreshold);

  // Build candidate hook windows from scene changes
  const candidates: Array<{ start: number; end: number; sceneCount: number }> = [];

  // Always consider the very start of the video (0 to first scene change or max duration)
  const firstSceneTime = scenes.length > 0 ? scenes[0].timestampSeconds : maxHookDurationSeconds;
  const firstEnd = Math.min(firstSceneTime + 0.5, maxHookDurationSeconds);
  if (firstEnd >= minHookDurationSeconds) {
    candidates.push({ start: 0, end: firstEnd, sceneCount: 1 });
  }

  // Build windows around each scene change
  for (let i = 0; i < scenes.length; i++) {
    const sceneTime = scenes[i].timestampSeconds;

    // Window starting at this scene change
    const windowEnd = Math.min(sceneTime + maxHookDurationSeconds, probe.durationSeconds);
    const windowDuration = windowEnd - sceneTime;

    if (windowDuration < minHookDurationSeconds) continue;

    // Count scene changes within this window
    const scenesInWindow = scenes.filter(
      (s) => s.timestampSeconds >= sceneTime && s.timestampSeconds < windowEnd,
    ).length;

    candidates.push({
      start: sceneTime,
      end: windowEnd,
      sceneCount: scenesInWindow,
    });
  }

  // Score and rank candidates
  const scored = candidates.map((c) => ({
    ...c,
    score: scoreSegment(c.start, c.end - c.start, probe.durationSeconds, c.sceneCount),
  }));

  scored.sort((a, b) => b.score - a.score);

  // Take top N non-overlapping segments
  const selected: typeof scored = [];
  for (const candidate of scored) {
    if (selected.length >= maxSegmentsPerVideo) break;

    const overlaps = selected.some(
      (s) => candidate.start < s.end && candidate.end > s.start,
    );
    if (overlaps) continue;

    selected.push(candidate);
  }

  // Extract each segment
  const segments: SourceSegment[] = [];

  for (const sel of selected) {
    const segmentId = crypto.randomUUID();
    const outputPath = path.join(SEGMENTS_DIR, `${segmentId}.mp4`);

    try {
      await extractSegment(video.localPath, outputPath, sel.start, sel.end - sel.start);
    } catch (err) {
      logger.error("Failed to extract segment", {
        videoId: video.id,
        start: sel.start,
        error: String(err),
      });
      continue;
    }

    const segment: SourceSegment = {
      id: segmentId,
      sourceVideoId: video.id,
      startSeconds: sel.start,
      endSeconds: sel.end,
      durationSeconds: sel.end - sel.start,
      localPath: outputPath,
      stopPowerScore: sel.score,
      extractedAt: new Date().toISOString(),
    };

    await appendToCollection("source_segments", segment);
    segments.push(segment);
  }

  logger.info("Hook extraction complete", {
    videoId: video.id,
    candidates: candidates.length,
    extracted: segments.length,
  });

  return segments;
}
