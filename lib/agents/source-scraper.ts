import { logger } from "@/lib/logger";
import { appendToCollection, loadCollection } from "@/lib/store";
import { searchTrendingVideos } from "@/lib/integrations/tiktok-scraper";
import type { SourceVideo } from "@/lib/types";

interface DiscoverSourcesOptions {
  keywords: string[];
  minViews?: number;
  minDurationSeconds?: number;
  maxDurationSeconds?: number;
}

export async function discoverSources(
  options: DiscoverSourcesOptions,
): Promise<SourceVideo[]> {
  const {
    keywords,
    minViews = 10_000,
    minDurationSeconds = 5,
    maxDurationSeconds = 60,
  } = options;

  logger.info("Starting source discovery", { keywords, minViews });

  const rawVideos = await searchTrendingVideos(keywords);
  const existing = await loadCollection<SourceVideo>("source_videos");
  const existingIds = new Set(existing.map((v) => v.platformId));

  const newVideos: SourceVideo[] = [];

  for (const video of rawVideos) {
    if (existingIds.has(video.platformId)) {
      logger.debug("Skipping duplicate source video", { platformId: video.platformId });
      continue;
    }

    if (video.viewCount < minViews) {
      logger.debug("Skipping low-view video", {
        platformId: video.platformId,
        views: video.viewCount,
      });
      continue;
    }

    if (video.durationSeconds < minDurationSeconds || video.durationSeconds > maxDurationSeconds) {
      logger.debug("Skipping video outside duration range", {
        platformId: video.platformId,
        duration: video.durationSeconds,
      });
      continue;
    }

    await appendToCollection("source_videos", video);
    newVideos.push(video);
  }

  logger.info("Source discovery complete", {
    searched: rawVideos.length,
    new: newVideos.length,
    filtered: rawVideos.length - newVideos.length,
  });

  return newVideos;
}
