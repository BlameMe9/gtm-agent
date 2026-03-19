import { logger } from "@/lib/logger";
import type { PerformanceSnapshot } from "@/lib/types";

interface TikTokAnalyticsConfig {
  apiBaseUrl: string;
  accessToken: string;
}

interface RawTikTokAnalytics {
  video_id?: string;
  stats?: {
    view_count?: number;
    like_count?: number;
    comment_count?: number;
    share_count?: number;
  };
  audience?: {
    avg_watch_time?: number;
    retention_curve?: number[];
  };
  traffic?: {
    profile_visits?: number;
    link_clicks?: number;
  };
}

function getConfig(): TikTokAnalyticsConfig {
  const apiBaseUrl = process.env.TIKTOK_ANALYTICS_API_URL;
  const accessToken = process.env.TIKTOK_ACCESS_TOKEN;

  if (!apiBaseUrl || !accessToken) {
    throw new Error(
      "Missing TIKTOK_ANALYTICS_API_URL or TIKTOK_ACCESS_TOKEN environment variables",
    );
  }

  return { apiBaseUrl, accessToken };
}

export async function fetchVideoAnalytics(
  platformPostId: string,
): Promise<Omit<PerformanceSnapshot, "id" | "publishJobId" | "collectedAt"> | null> {
  const config = getConfig();

  logger.info("Fetching analytics for video", { platformPostId });

  const response = await fetch(
    `${config.apiBaseUrl}/video/query/?video_ids=${platformPostId}`,
    {
      headers: { Authorization: `Bearer ${config.accessToken}` },
    },
  );

  if (!response.ok) {
    logger.error("TikTok analytics API failed", {
      platformPostId,
      status: response.status,
    });
    return null;
  }

  const data: unknown = await response.json();

  if (typeof data !== "object" || data === null) {
    logger.error("Invalid analytics response", { platformPostId });
    return null;
  }

  const videos = (data as { data?: { videos?: RawTikTokAnalytics[] } })?.data?.videos;

  if (!Array.isArray(videos) || videos.length === 0) {
    logger.warn("No analytics data found for video", { platformPostId });
    return null;
  }

  const video = videos[0];

  return {
    platformPostId,
    viewCount: video.stats?.view_count ?? 0,
    likeCount: video.stats?.like_count ?? 0,
    commentCount: video.stats?.comment_count ?? 0,
    shareCount: video.stats?.share_count ?? 0,
    avgWatchTimeSeconds: video.audience?.avg_watch_time ?? 0,
    retentionCurve: video.audience?.retention_curve ?? [],
    profileVisits: video.traffic?.profile_visits ?? 0,
    linkClicks: video.traffic?.link_clicks ?? 0,
  };
}

export async function fetchBatchAnalytics(
  platformPostIds: string[],
): Promise<Map<string, Omit<PerformanceSnapshot, "id" | "publishJobId" | "collectedAt">>> {
  const results = new Map<
    string,
    Omit<PerformanceSnapshot, "id" | "publishJobId" | "collectedAt">
  >();

  for (const postId of platformPostIds) {
    const analytics = await fetchVideoAnalytics(postId);
    if (analytics) {
      results.set(postId, analytics);
    }
  }

  return results;
}
