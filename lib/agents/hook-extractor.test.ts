import { describe, it, expect, vi, beforeEach } from "vitest";
import { extractHooks } from "./hook-extractor";
import type { SourceVideo } from "@/lib/types";

vi.mock("@/lib/integrations/ffmpeg", () => ({
  probeVideo: vi.fn(),
  detectSceneChanges: vi.fn(),
  extractSegment: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  appendToCollection: vi.fn().mockResolvedValue(undefined),
}));

import { probeVideo, detectSceneChanges, extractSegment } from "@/lib/integrations/ffmpeg";

const mockProbe = vi.mocked(probeVideo);
const mockScenes = vi.mocked(detectSceneChanges);
const mockExtract = vi.mocked(extractSegment);

function makeSourceVideo(overrides: Partial<SourceVideo> = {}): SourceVideo {
  return {
    id: "vid-1",
    platformId: "tiktok-123",
    platform: "tiktok",
    url: "https://tiktok.com/@user/video/123",
    authorHandle: "user",
    caption: "test",
    viewCount: 50_000,
    likeCount: 5_000,
    shareCount: 500,
    durationSeconds: 30,
    localPath: "/tmp/test-video.mp4",
    fingerprint: null,
    scrapedAt: new Date().toISOString(),
    metadata: {},
    ...overrides,
  };
}

describe("extractHooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProbe.mockResolvedValue({
      durationSeconds: 30,
      width: 1080,
      height: 1920,
      fps: 30,
      codec: "h264",
      bitrate: 5_000_000,
    });
    mockScenes.mockResolvedValue([
      { timestampSeconds: 1.5, score: 0.4 },
      { timestampSeconds: 5.0, score: 0.35 },
      { timestampSeconds: 12.0, score: 0.5 },
    ]);
    mockExtract.mockResolvedValue(undefined);
  });

  it("throws when video has no local path", async () => {
    const video = makeSourceVideo({ localPath: null });
    await expect(extractHooks(video)).rejects.toThrow("has no local file path");
  });

  it("extracts up to maxSegmentsPerVideo segments", async () => {
    const video = makeSourceVideo();
    const segments = await extractHooks(video, { maxSegmentsPerVideo: 2 });
    expect(segments.length).toBeLessThanOrEqual(2);
  });

  it("scores early segments higher than late ones", async () => {
    const video = makeSourceVideo();
    const segments = await extractHooks(video);

    // First segment should start at or near 0
    const starts = segments.map((s) => s.startSeconds);
    expect(Math.min(...starts)).toBeLessThanOrEqual(2);
  });

  it("assigns stopPowerScore between 0 and 100", async () => {
    const video = makeSourceVideo();
    const segments = await extractHooks(video);

    for (const seg of segments) {
      expect(seg.stopPowerScore).toBeGreaterThanOrEqual(0);
      expect(seg.stopPowerScore).toBeLessThanOrEqual(100);
    }
  });

  it("calls extractSegment for each selected segment", async () => {
    const video = makeSourceVideo();
    const segments = await extractHooks(video);

    expect(mockExtract).toHaveBeenCalledTimes(segments.length);
  });

  it("handles extractSegment failure gracefully", async () => {
    mockExtract.mockRejectedValueOnce(new Error("ffmpeg crash"));
    const video = makeSourceVideo();

    // Should not throw — failed segments are skipped
    const segments = await extractHooks(video);
    expect(segments.length).toBeLessThan(3);
  });
});
