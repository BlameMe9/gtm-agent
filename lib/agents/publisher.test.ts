import { describe, it, expect, vi, beforeEach } from "vitest";
import { publishPost, publishBatch } from "./publisher";

vi.mock("@/lib/integrations/tiktok-publisher", () => ({
  uploadAndPublish: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  loadCollection: vi.fn(),
  appendToCollection: vi.fn().mockResolvedValue(undefined),
  updateInCollection: vi.fn().mockImplementation(
    async (_col: string, _id: string, updater: (item: Record<string, unknown>) => Record<string, unknown>) => {
      return updater({
        id: _id,
        renderJobId: "rj-1",
        accountType: "brainrot_to_cta",
        platform: "tiktok",
        platformPostId: null,
        caption: "test",
        hashtags: [],
        status: "running",
        publishedAt: null,
        error: null,
      });
    },
  ),
}));

import { uploadAndPublish } from "@/lib/integrations/tiktok-publisher";
import { loadCollection } from "@/lib/store";

const mockUpload = vi.mocked(uploadAndPublish);
const mockLoad = vi.mocked(loadCollection);

const baseRenderJob = {
  id: "rj-1",
  briefId: "brief-1",
  templateId: "tmpl-1",
  inputBrickIds: [],
  outputPath: "/tmp/render.mp4",
  outputFingerprint: "abc123",
  qualityScore: 80,
  status: "completed",
  startedAt: new Date().toISOString(),
  completedAt: new Date().toISOString(),
  error: null,
};

const baseBrief = {
  id: "brief-1",
  accountType: "brainrot_to_cta",
  hookPatternId: "hook-1",
  sourceSegmentId: "seg-1",
  ctaVariant: "Stop scrolling.",
  overlayStyle: "minimal_white",
  editPattern: "standard_hook_to_cta",
  scheduledPostTime: null,
  renderTemplateId: "tmpl-1",
  createdAt: new Date().toISOString(),
};

function setupMocks(overrides: Record<string, unknown[]> = {}) {
  mockLoad.mockImplementation(async (collection: string) => {
    const defaults: Record<string, unknown[]> = {
      render_jobs: [baseRenderJob],
      creative_briefs: [baseBrief],
      publish_jobs: [],
      ...overrides,
    };
    return defaults[collection] ?? [];
  });
}

describe("publishPost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpload.mockResolvedValue({
      postId: "tiktok-post-123",
      publishedAt: new Date().toISOString(),
    });
  });

  it("publishes a completed render job", async () => {
    setupMocks();
    const job = await publishPost("rj-1");

    expect(job.status).toBe("completed");
    expect(job.platformPostId).toBe("tiktok-post-123");
    expect(mockUpload).toHaveBeenCalledOnce();
  });

  it("throws when render job not found", async () => {
    setupMocks({ render_jobs: [] });
    await expect(publishPost("rj-1")).rejects.toThrow("Render job not found");
  });

  it("throws when render job not completed", async () => {
    setupMocks({ render_jobs: [{ ...baseRenderJob, status: "running" }] });
    await expect(publishPost("rj-1")).rejects.toThrow("not completed");
  });

  it("rejects low quality renders", async () => {
    setupMocks({ render_jobs: [{ ...baseRenderJob, qualityScore: 20 }] });
    await expect(publishPost("rj-1")).rejects.toThrow("Quality score");
  });

  it("handles upload failure gracefully", async () => {
    setupMocks();
    mockUpload.mockRejectedValue(new Error("TikTok API down"));

    const job = await publishPost("rj-1");
    expect(job.status).toBe("failed");
    expect(job.error).toContain("TikTok API down");
  });
});

describe("publishBatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpload.mockResolvedValue({
      postId: "tiktok-post-123",
      publishedAt: new Date().toISOString(),
    });
  });

  it("publishes multiple render jobs", async () => {
    const rj2 = { ...baseRenderJob, id: "rj-2", briefId: "brief-1" };
    setupMocks({ render_jobs: [baseRenderJob, rj2] });

    const jobs = await publishBatch(["rj-1", "rj-2"]);
    expect(jobs).toHaveLength(2);
    expect(jobs.filter((j) => j.status === "completed")).toHaveLength(2);
  });
});
