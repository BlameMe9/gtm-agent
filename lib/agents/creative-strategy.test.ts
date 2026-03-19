import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateBriefs } from "./creative-strategy";

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn(),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
}));

import { loadCollection } from "@/lib/store";
const mockLoad = vi.mocked(loadCollection);

const baseStrategy = {
  id: "strat-1",
  accountType: "brainrot_to_cta" as const,
  activeHookPatternIds: ["hook-1"],
  activeCTAVariants: ["Stop scrolling. Start walking."],
  activeOverlayStyles: ["minimal_white"],
  postsPerDay: 3,
  preferredPostTimes: ["09:00", "13:00", "19:00"],
  lastLearningUpdate: null,
  notes: "",
};

const baseSegment = {
  id: "seg-1",
  sourceVideoId: "vid-1",
  startSeconds: 0,
  endSeconds: 2,
  durationSeconds: 2,
  localPath: "/tmp/seg.mp4",
  stopPowerScore: 75,
  extractedAt: new Date().toISOString(),
};

const baseHook = {
  id: "hook-1",
  label: "brainrot_interrupt",
  description: "Start with brainrot, hard cut to CTA",
  exampleSegmentIds: [],
  avgRetentionRate: 0.6,
  useCount: 2,
  winRate: 0.5,
  status: "active" as const,
};

const baseTemplate = {
  id: "tmpl-1",
  name: "standard_brainrot",
  accountType: "brainrot_to_cta" as const,
  layers: [],
  outputWidth: 1080,
  outputHeight: 1920,
  outputFps: 30,
};

function setupMocks(overrides: Record<string, unknown[]> = {}) {
  mockLoad.mockImplementation(async (collection: string) => {
    const defaults: Record<string, unknown[]> = {
      account_strategies: [baseStrategy],
      source_segments: [baseSegment],
      hook_patterns: [baseHook],
      render_templates: [baseTemplate],
      creative_briefs: [],
      publish_jobs: [],
      performance_snapshots: [],
      ...overrides,
    };
    return defaults[collection] ?? [];
  });
}

describe("generateBriefs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates briefs for valid account strategy", async () => {
    setupMocks();
    const briefs = await generateBriefs({ accountType: "brainrot_to_cta", batchSize: 3 });

    expect(briefs.length).toBeGreaterThanOrEqual(1);
    expect(briefs[0].accountType).toBe("brainrot_to_cta");
    expect(briefs[0].hookPatternId).toBe("hook-1");
    expect(briefs[0].sourceSegmentId).toBe("seg-1");
  });

  it("throws when no account strategy exists", async () => {
    setupMocks({ account_strategies: [] });

    await expect(
      generateBriefs({ accountType: "brainrot_to_cta" }),
    ).rejects.toThrow("No account strategy found");
  });

  it("returns empty when no segments available", async () => {
    setupMocks({ source_segments: [] });
    const briefs = await generateBriefs({ accountType: "brainrot_to_cta" });
    expect(briefs).toHaveLength(0);
  });

  it("returns empty when no active hook patterns", async () => {
    setupMocks({ hook_patterns: [] });
    const briefs = await generateBriefs({ accountType: "brainrot_to_cta" });
    expect(briefs).toHaveLength(0);
  });

  it("skips already-used combinations", async () => {
    const existingBrief = {
      id: "brief-old",
      accountType: "brainrot_to_cta",
      hookPatternId: "hook-1",
      sourceSegmentId: "seg-1",
      ctaVariant: "Stop scrolling. Start walking.",
      overlayStyle: "minimal_white",
      editPattern: "standard_hook_to_cta",
      scheduledPostTime: null,
      renderTemplateId: "tmpl-1",
      createdAt: new Date().toISOString(),
    };
    setupMocks({ creative_briefs: [existingBrief] });

    const briefs = await generateBriefs({ accountType: "brainrot_to_cta" });
    expect(briefs).toHaveLength(0);
  });

  it("assigns scheduled post times from strategy", async () => {
    setupMocks({
      source_segments: [
        { ...baseSegment, id: "seg-1" },
        { ...baseSegment, id: "seg-2" },
      ],
    });

    const briefs = await generateBriefs({ accountType: "brainrot_to_cta", batchSize: 2 });

    // At least one brief should have a scheduled time
    const withTimes = briefs.filter((b) => b.scheduledPostTime !== null);
    expect(withTimes.length).toBeGreaterThanOrEqual(1);
  });
});
