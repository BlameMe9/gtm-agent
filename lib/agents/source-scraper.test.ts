import { describe, it, expect, vi, beforeEach } from "vitest";
import { discoverSources } from "./source-scraper";

vi.mock("@/lib/integrations/tiktok-scraper", () => ({
  searchTrendingVideos: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn().mockResolvedValue([]),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
}));

import { searchTrendingVideos } from "@/lib/integrations/tiktok-scraper";
import { loadCollection } from "@/lib/store";

const mockSearch = vi.mocked(searchTrendingVideos);
const mockLoad = vi.mocked(loadCollection);

function makeVideo(overrides: Record<string, unknown> = {}) {
  return {
    id: "vid-1",
    platformId: "tiktok-123",
    platform: "tiktok" as const,
    url: "https://tiktok.com/@user/video/123",
    authorHandle: "user",
    caption: "test video",
    viewCount: 50_000,
    likeCount: 5_000,
    shareCount: 500,
    durationSeconds: 15,
    localPath: null,
    fingerprint: null,
    scrapedAt: new Date().toISOString(),
    metadata: {},
    ...overrides,
  };
}

describe("discoverSources", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLoad.mockResolvedValue([]);
  });

  it("returns new videos that pass filters", async () => {
    mockSearch.mockResolvedValue([makeVideo()]);

    const result = await discoverSources({ keywords: ["brainrot"] });

    expect(result).toHaveLength(1);
    expect(result[0].platformId).toBe("tiktok-123");
  });

  it("filters out videos below minimum views", async () => {
    mockSearch.mockResolvedValue([makeVideo({ viewCount: 100 })]);

    const result = await discoverSources({ keywords: ["test"], minViews: 10_000 });

    expect(result).toHaveLength(0);
  });

  it("filters out videos outside duration range", async () => {
    mockSearch.mockResolvedValue([makeVideo({ durationSeconds: 120 })]);

    const result = await discoverSources({
      keywords: ["test"],
      maxDurationSeconds: 60,
    });

    expect(result).toHaveLength(0);
  });

  it("skips duplicate platform IDs", async () => {
    mockLoad.mockResolvedValue([makeVideo({ platformId: "tiktok-123" })]);
    mockSearch.mockResolvedValue([makeVideo({ platformId: "tiktok-123" })]);

    const result = await discoverSources({ keywords: ["test"] });

    expect(result).toHaveLength(0);
  });

  it("passes through multiple new videos", async () => {
    mockSearch.mockResolvedValue([
      makeVideo({ platformId: "a", viewCount: 20_000 }),
      makeVideo({ platformId: "b", viewCount: 30_000 }),
    ]);

    const result = await discoverSources({ keywords: ["test"] });

    expect(result).toHaveLength(2);
  });
});
