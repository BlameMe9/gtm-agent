import { logger } from "@/lib/logger";

interface TikTokPublishConfig {
  apiBaseUrl: string;
  accessToken: string;
}

interface TikTokPublishResult {
  postId: string;
  publishedAt: string;
}

function getConfig(): TikTokPublishConfig {
  const apiBaseUrl = process.env.TIKTOK_PUBLISH_API_URL;
  const accessToken = process.env.TIKTOK_ACCESS_TOKEN;

  if (!apiBaseUrl || !accessToken) {
    throw new Error(
      "Missing TIKTOK_PUBLISH_API_URL or TIKTOK_ACCESS_TOKEN environment variables",
    );
  }

  return { apiBaseUrl, accessToken };
}

export async function uploadAndPublish(
  videoPath: string,
  caption: string,
  hashtags: string[],
): Promise<TikTokPublishResult> {
  const config = getConfig();

  logger.info("Uploading video to TikTok", { videoPath, caption });

  // Step 1: Initialize upload
  const initResponse = await fetch(`${config.apiBaseUrl}/publish/inbox/video/init/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source_info: { source: "FILE_UPLOAD" },
    }),
  });

  if (!initResponse.ok) {
    const body = await initResponse.text().catch(() => "unknown");
    logger.error("TikTok upload init failed", { status: initResponse.status, body });
    throw new Error(`TikTok upload init failed: ${initResponse.status}`);
  }

  const initData: unknown = await initResponse.json();

  if (typeof initData !== "object" || initData === null) {
    throw new Error("Invalid init response from TikTok");
  }

  const { upload_url, publish_id } = initData as {
    upload_url?: string;
    publish_id?: string;
  };

  if (!upload_url || !publish_id) {
    throw new Error("Missing upload_url or publish_id from TikTok init");
  }

  // Step 2: Upload video file
  const fs = await import("fs");
  const videoBuffer = fs.readFileSync(videoPath);

  const uploadResponse = await fetch(upload_url, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
    },
    body: videoBuffer,
  });

  if (!uploadResponse.ok) {
    logger.error("TikTok video upload failed", { status: uploadResponse.status });
    throw new Error(`TikTok video upload failed: ${uploadResponse.status}`);
  }

  // Step 3: Publish with caption and hashtags
  const fullCaption = [caption, ...hashtags.map((h) => `#${h}`)].join(" ");

  const publishResponse = await fetch(`${config.apiBaseUrl}/publish/video/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      publish_id,
      post_info: {
        title: fullCaption,
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_comment: false,
        disable_duet: false,
        disable_stitch: false,
      },
    }),
  });

  if (!publishResponse.ok) {
    const body = await publishResponse.text().catch(() => "unknown");
    logger.error("TikTok publish failed", { status: publishResponse.status, body });
    throw new Error(`TikTok publish failed: ${publishResponse.status}`);
  }

  const publishData: unknown = await publishResponse.json();

  if (typeof publishData !== "object" || publishData === null) {
    throw new Error("Invalid publish response from TikTok");
  }

  const result = publishData as { data?: { publish_id?: string } };
  const postId = result.data?.publish_id ?? publish_id;

  logger.info("Video published to TikTok", { postId });

  return {
    postId,
    publishedAt: new Date().toISOString(),
  };
}

export async function checkPublishStatus(publishId: string): Promise<string> {
  const config = getConfig();

  const response = await fetch(
    `${config.apiBaseUrl}/publish/status/fetch/?publish_id=${publishId}`,
    {
      headers: { Authorization: `Bearer ${config.accessToken}` },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to check publish status: ${response.status}`);
  }

  const data: unknown = await response.json();
  const status = (data as { data?: { status?: string } })?.data?.status ?? "unknown";
  return status;
}
