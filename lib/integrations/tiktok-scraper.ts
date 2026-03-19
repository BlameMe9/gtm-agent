import { logger } from "@/lib/logger";
import type { SourceVideo } from "@/lib/types";
import crypto from "crypto";

interface TikTokScraperConfig {
  apiBaseUrl: string;
  apiKey: string;
  maxResultsPerQuery: number;
}

interface RawTikTokVideo {
  id?: string;
  video_id?: string;
  author?: { unique_id?: string };
  desc?: string;
  stats?: {
    play_count?: number;
    digg_count?: number;
    share_count?: number;
  };
  duration?: number;
  video?: { download_addr?: string };
}

function getConfig(): TikTokScraperConfig {
  const apiBaseUrl = process.env.TIKTOK_SCRAPER_API_URL;
  const apiKey = process.env.TIKTOK_SCRAPER_API_KEY;

  if (!apiBaseUrl || !apiKey) {
    throw new Error(
      "Missing TIKTOK_SCRAPER_API_URL or TIKTOK_SCRAPER_API_KEY environment variables",
    );
  }

  return {
    apiBaseUrl,
    apiKey,
    maxResultsPerQuery: parseInt(process.env.TIKTOK_SCRAPER_MAX_RESULTS ?? "20", 10),
  };
}

function validateRawVideo(raw: unknown): raw is RawTikTokVideo {
  if (typeof raw !== "object" || raw === null) return false;
  const obj = raw as Record<string, unknown>;
  return typeof obj.id === "string" || typeof obj.video_id === "string";
}

function mapToSourceVideo(raw: RawTikTokVideo): SourceVideo {
  const platformId = raw.id ?? raw.video_id ?? crypto.randomUUID();

  return {
    id: crypto.randomUUID(),
    platformId,
    platform: "tiktok",
    url: `https://www.tiktok.com/@${raw.author?.unique_id ?? "unknown"}/video/${platformId}`,
    authorHandle: raw.author?.unique_id ?? "unknown",
    caption: raw.desc ?? "",
    viewCount: raw.stats?.play_count ?? 0,
    likeCount: raw.stats?.digg_count ?? 0,
    shareCount: raw.stats?.share_count ?? 0,
    durationSeconds: raw.duration ?? 0,
    localPath: null,
    fingerprint: null,
    scrapedAt: new Date().toISOString(),
    metadata: { raw },
  };
}

export async function searchTrendingVideos(
  keywords: string[],
): Promise<SourceVideo[]> {
  const config = getConfig();

  logger.info("Searching TikTok for trending videos", { keywords });

  const response = await fetch(`${config.apiBaseUrl}/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      keywords,
      count: config.maxResultsPerQuery,
      sort_by: "relevance",
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "unknown");
    logger.error("TikTok scraper API returned error", {
      status: response.status,
      body,
    });
    throw new Error(`TikTok scraper API error: ${response.status}`);
  }

  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    logger.error("TikTok scraper API returned non-array response", { data });
    throw new Error("Invalid response format from TikTok scraper API");
  }

  const videos: SourceVideo[] = [];

  for (const item of data) {
    if (!validateRawVideo(item)) {
      logger.warn("Skipping invalid video item from API", { item });
      continue;
    }
    videos.push(mapToSourceVideo(item));
  }

  logger.info("Fetched videos from TikTok", { count: videos.length });
  return videos;
}

export async function fetchVideoByUrl(url: string): Promise<SourceVideo | null> {
  const config = getConfig();

  logger.info("Fetching single TikTok video", { url });

  const response = await fetch(`${config.apiBaseUrl}/video`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    logger.error("Failed to fetch video by URL", { url, status: response.status });
    return null;
  }

  const raw: unknown = await response.json();

  if (!validateRawVideo(raw)) {
    logger.error("Invalid video data from API", { url });
    return null;
  }

  return mapToSourceVideo(raw);
}
