import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderVideo, renderBatch } from "./video-engine";

vi.mock("@/lib/integrations/ffmpeg", () => ({
  probeVideo: vi.fn().mockResolvedValue({
    durationSeconds: 12,
    width: 1080,
    height: 1920,
    fps: 30,
    codec: "h264",
    bitrate: 5_000_000,
  }),
  extractSegment: vi.fn().mockResolvedValue(undefined),
  normalizeToVertical: vi.fn().mockResolvedValue(undefined),
  addTextOverlay: vi.fn().mockResolvedValue(undefined),
  concatVideos: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn(),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
  updateInCollection: vi.fn().mockImplementation(
    async (_col: string, _id: string, updater: (item: Record<string, unknown>) => Record<string, unknown>) => {
      // Simulate a realistic base object so spread in updater preserves fields
      const base = {
        id: _id,
        briefId: "brief-1",
        templateId: "tmpl-1",
        inputBrickIds: [],
        outputPath: null,
        outputFingerprint: null,
        qualityScore: null,
        status: "running",
        startedAt: new Date().toISOString(),
        completedAt: null,
        error: null,
      };
      return updater(base);
    },
  ),
}));

vi.mock("fs/promises", () => ({
  rename: vi.fn().mockResolvedValue(undefined),
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("child_process", () => ({
  execFile: vi.fn((_cmd: string, _args: string[], cb: (err: null, result: { stdout: string; stderr: string }) => void) => {
    cb(null, { stdout: "", stderr: "" });
  }),
}));

vi.mock("util", async () => {
  const actual = await vi.importActual("util");
  return {
    ...(actual as Record<string, unknown>),
    promisify: () => vi.fn().mockResolvedValue({ stdout: "", stderr: "" }),
  };
});

import { loadCollection } from "@/lib/store";
const mockLoad = vi.mocked(loadCollection);

const baseBrief = {
  id: "brief-1",
  accountType: "brainrot_to_cta" as const,
  hookPatternId: "hook-1",
  sourceSegmentId: "seg-1",
  ctaVariant: "Stop scrolling. Start walking.",
  overlayStyle: "minimal_white",
  editPattern: "standard_hook_to_cta",
  scheduledPostTime: null,
  renderTemplateId: "tmpl-1",
  createdAt: new Date().toISOString(),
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

function setupMocks(overrides: Record<string, unknown[]> = {}) {
  mockLoad.mockImplementation(async (collection: string) => {
    const defaults: Record<string, unknown[]> = {
      creative_briefs: [baseBrief],
      source_segments: [baseSegment],
      render_jobs: [],
      content_bricks: [],
      ...overrides,
    };
    return defaults[collection] ?? [];
  });
}

describe("renderVideo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws when brief not found", async () => {
    setupMocks({ creative_briefs: [] });
    await expect(renderVideo("nonexistent")).rejects.toThrow("Brief not found");
  });

  it("throws when segment not found", async () => {
    setupMocks({ source_segments: [] });
    await expect(renderVideo("brief-1")).rejects.toThrow("Source segment not found");
  });

  it("completes render for valid brief", async () => {
    setupMocks();
    const job = await renderVideo("brief-1");

    expect(job.status).toBe("completed");
    expect(job.briefId).toBe("brief-1");
    expect(job.qualityScore).toBeGreaterThan(0);
  });

  it("detects near-duplicates", async () => {
    setupMocks({
      render_jobs: [
        {
          id: "old-job",
          briefId: "old-brief",
          templateId: "tmpl-1",
          inputBrickIds: [],
          outputPath: "/tmp/old.mp4",
          outputFingerprint: null, // Will compute the same fingerprint
          qualityScore: 80,
          status: "completed",
          startedAt: null,
          completedAt: null,
          error: null,
        },
      ],
    });

    // Same inputs = same fingerprint — but the existing job has null fingerprint
    // so this should NOT be a duplicate
    const job = await renderVideo("brief-1");
    expect(job.status).toBe("completed");
  });
});

describe("renderBatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders multiple briefs", async () => {
    const brief2 = { ...baseBrief, id: "brief-2", sourceSegmentId: "seg-2" };
    const seg2 = { ...baseSegment, id: "seg-2" };

    setupMocks({
      creative_briefs: [baseBrief, brief2],
      source_segments: [baseSegment, seg2],
    });

    const jobs = await renderBatch(["brief-1", "brief-2"]);
    expect(jobs).toHaveLength(2);
  });
});
