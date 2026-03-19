import { describe, it, expect, vi, beforeEach } from "vitest";
import { runFullPipeline } from "./orchestrator";

// Mock all agent modules
vi.mock("./source-scraper", () => ({
  discoverSources: vi.fn(),
}));

vi.mock("./hook-extractor", () => ({
  extractHooks: vi.fn(),
}));

vi.mock("./creative-strategy", () => ({
  generateBriefs: vi.fn(),
}));

vi.mock("./video-engine", () => ({
  renderBatch: vi.fn(),
}));

vi.mock("./publisher", () => ({
  publishBatch: vi.fn(),
}));

vi.mock("./analytics-learner", () => ({
  syncPerformance: vi.fn(),
  runDailyLearning: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn().mockResolvedValue([]),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
  saveCollection: vi.fn().mockResolvedValue(undefined),
}));

import { discoverSources } from "./source-scraper";
import { extractHooks } from "./hook-extractor";
import { generateBriefs } from "./creative-strategy";
import { renderBatch } from "./video-engine";
import { publishBatch } from "./publisher";
import { syncPerformance, runDailyLearning } from "./analytics-learner";
import { loadCollection } from "@/lib/store";

const mockDiscover = vi.mocked(discoverSources);
const mockExtract = vi.mocked(extractHooks);
const mockBriefs = vi.mocked(generateBriefs);
const mockRender = vi.mocked(renderBatch);
const mockPublish = vi.mocked(publishBatch);
const mockSync = vi.mocked(syncPerformance);
const mockLearn = vi.mocked(runDailyLearning);
const mockLoad = vi.mocked(loadCollection);

describe("runFullPipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mocks for a happy-path pipeline
    mockDiscover.mockResolvedValue([{
      id: "vid-1",
      platformId: "tt-1",
      platform: "tiktok",
      url: "https://tiktok.com/@u/video/1",
      authorHandle: "u",
      caption: "test",
      viewCount: 50_000,
      likeCount: 5_000,
      shareCount: 500,
      durationSeconds: 15,
      localPath: "/tmp/vid.mp4",
      fingerprint: null,
      scrapedAt: new Date().toISOString(),
      metadata: {},
    }]);

    mockExtract.mockResolvedValue([{
      id: "seg-1",
      sourceVideoId: "vid-1",
      startSeconds: 0,
      endSeconds: 2,
      durationSeconds: 2,
      localPath: "/tmp/seg.mp4",
      stopPowerScore: 80,
      extractedAt: new Date().toISOString(),
    }]);

    mockBriefs.mockResolvedValue([{
      id: "brief-1",
      accountType: "brainrot_to_cta",
      hookPatternId: "hook-1",
      sourceSegmentId: "seg-1",
      ctaVariant: "Stop scrolling.",
      overlayStyle: "minimal_white",
      editPattern: "standard",
      scheduledPostTime: null,
      renderTemplateId: "tmpl-1",
      createdAt: new Date().toISOString(),
    }]);

    mockRender.mockResolvedValue([{
      id: "rj-1",
      briefId: "brief-1",
      templateId: "tmpl-1",
      inputBrickIds: [],
      outputPath: "/tmp/render.mp4",
      outputFingerprint: "abc",
      qualityScore: 80,
      status: "completed",
      startedAt: null,
      completedAt: null,
      error: null,
    }]);

    mockLoad.mockImplementation(async (collection: string) => {
      if (collection === "render_jobs") {
        return [{
          id: "rj-1",
          status: "completed",
          qualityScore: 80,
        }];
      }
      return [];
    });

    mockPublish.mockResolvedValue([{
      id: "pj-1",
      renderJobId: "rj-1",
      accountType: "brainrot_to_cta",
      platform: "tiktok",
      platformPostId: "tiktok-999",
      caption: "test",
      hashtags: ["getup"],
      status: "completed",
      publishedAt: new Date().toISOString(),
      error: null,
    }]);

    mockSync.mockResolvedValue([]);

    mockLearn.mockResolvedValue({
      id: "lu-1",
      cycle: "daily",
      ranAt: new Date().toISOString(),
      promotedPatternIds: [],
      retiredPatternIds: [],
      newBriefIds: [],
      summary: "No posts to learn from yet",
    });
  });

  it("runs the full pipeline in dry run mode", async () => {
    const result = await runFullPipeline({
      accountType: "brainrot_to_cta",
      keywords: ["brainrot", "satisfying"],
      dryRun: true,
    });

    expect(result.dryRun).toBe(true);
    expect(result.success).toBe(true);
    expect(result.steps.length).toBe(8);

    // Publish step should be skipped
    const publishStep = result.steps.find((s) => s.job === "publish-posts");
    expect((publishStep?.data as Record<string, unknown>)?.skipped).toBe(true);

    // Publish function should NOT have been called
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("stops early when no briefs are generated", async () => {
    mockBriefs.mockResolvedValue([]);

    const result = await runFullPipeline({
      accountType: "brainrot_to_cta",
      keywords: ["test"],
      dryRun: true,
    });

    // Should stop after generate-briefs
    expect(result.steps.length).toBe(3);
    expect(result.success).toBe(true);
  });

  it("runs publish and sync in non-dry-run mode", async () => {
    const result = await runFullPipeline({
      accountType: "brainrot_to_cta",
      keywords: ["test"],
      dryRun: false,
    });

    expect(result.dryRun).toBe(false);
    expect(mockPublish).toHaveBeenCalledOnce();
    expect(mockSync).toHaveBeenCalledOnce();
  });

  it("handles source discovery failure gracefully", async () => {
    mockDiscover.mockRejectedValue(new Error("API down"));

    const result = await runFullPipeline({
      accountType: "brainrot_to_cta",
      keywords: ["test"],
    });

    expect(result.success).toBe(false);
    expect(result.steps.length).toBe(1);
    expect(result.steps[0].error).toContain("API down");
  });
});
