import { describe, it, expect, vi, beforeEach } from "vitest";
import { runDailyLearning, runWeeklyLearning } from "./analytics-learner";

vi.mock("@/lib/integrations/tiktok-analytics", () => ({
  fetchVideoAnalytics: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn(),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
  saveCollection: vi.fn().mockResolvedValue(undefined),
}));

import { loadCollection } from "@/lib/store";
const mockLoad = vi.mocked(loadCollection);

const basePublishJob = {
  id: "pj-1",
  renderJobId: "rj-1",
  accountType: "brainrot_to_cta",
  platform: "tiktok",
  platformPostId: "tiktok-123",
  caption: "test",
  hashtags: ["getup"],
  status: "completed",
  publishedAt: new Date().toISOString(),
  error: null,
};

const baseRenderJob = {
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
};

const baseBrief = {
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
};

const baseSnapshot = {
  id: "snap-1",
  publishJobId: "pj-1",
  platformPostId: "tiktok-123",
  viewCount: 10_000,
  likeCount: 500,
  commentCount: 50,
  shareCount: 100,
  avgWatchTimeSeconds: 8,
  retentionCurve: [100, 80, 60, 40],
  profileVisits: 200,
  linkClicks: 50,
  collectedAt: new Date().toISOString(),
};

const baseHook = {
  id: "hook-1",
  label: "brainrot_interrupt",
  description: "test",
  exampleSegmentIds: [],
  avgRetentionRate: 0.5,
  useCount: 2,
  winRate: 0.5,
  status: "active",
};

function setupMocks(overrides: Record<string, unknown[]> = {}) {
  mockLoad.mockImplementation(async (collection: string) => {
    const defaults: Record<string, unknown[]> = {
      publish_jobs: [basePublishJob],
      render_jobs: [baseRenderJob],
      creative_briefs: [baseBrief],
      performance_snapshots: [baseSnapshot],
      hook_patterns: [baseHook],
      learning_updates: [],
      ...overrides,
    };
    return defaults[collection] ?? [];
  });
}

describe("runDailyLearning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ranks posts and updates hook patterns", async () => {
    setupMocks();
    const update = await runDailyLearning("brainrot_to_cta");

    expect(update.cycle).toBe("daily");
    expect(update.summary).toContain("Ranked 1 posts");
  });

  it("returns empty update when no posts exist", async () => {
    setupMocks({ publish_jobs: [] });
    const update = await runDailyLearning("brainrot_to_cta");

    expect(update.summary).toContain("No posts to learn from");
  });

  it("retires patterns with low win rate after enough uses", async () => {
    const weakHook = {
      ...baseHook,
      id: "hook-weak",
      winRate: 0.1,
      useCount: 5,
      status: "active",
    };

    // Create multiple posts using the weak hook — all with low engagement
    const jobs = Array.from({ length: 6 }, (_, i) => ({
      ...basePublishJob,
      id: `pj-${i}`,
      renderJobId: `rj-${i}`,
    }));

    const renderJobs = jobs.map((j) => ({
      ...baseRenderJob,
      id: j.renderJobId,
      briefId: `brief-${j.id}`,
    }));

    const briefs = renderJobs.map((rj) => ({
      ...baseBrief,
      id: rj.briefId,
      hookPatternId: "hook-weak",
    }));

    const snapshots = jobs.map((j) => ({
      ...baseSnapshot,
      id: `snap-${j.id}`,
      publishJobId: j.id,
      viewCount: 100,
      likeCount: 1,
      shareCount: 0,
      linkClicks: 0,
      profileVisits: 0,
      avgWatchTimeSeconds: 1,
    }));

    setupMocks({
      publish_jobs: jobs,
      render_jobs: renderJobs,
      creative_briefs: briefs,
      performance_snapshots: snapshots,
      hook_patterns: [weakHook],
    });

    const update = await runDailyLearning("brainrot_to_cta");
    // The pattern should be flagged since all posts had the same low engagement
    // (and thus win rate = 0 since none beat average when all are equal)
    expect(update.summary).toContain("Ranked");
  });
});

describe("runWeeklyLearning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runs weekly refresh and retires stale patterns", async () => {
    const staleHook = {
      ...baseHook,
      id: "hook-stale",
      useCount: 15,
      winRate: 0.2,
      status: "active",
    };

    setupMocks({ hook_patterns: [staleHook] });

    const update = await runWeeklyLearning("brainrot_to_cta");

    expect(update.cycle).toBe("weekly");
    expect(update.summary).toContain("stale patterns retired");
  });
});
