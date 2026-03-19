// Core data objects for the GetUp autonomous TikTok agent pipeline.
// Each object carries upstream lineage so the learning loop can trace
// every published video back to its source.

export type AccountType = "brainrot_to_cta" | "reaction_swap_to_cta";

export type JobStatus = "pending" | "running" | "completed" | "failed";

// ---------------------------------------------------------------------------
// Source layer
// ---------------------------------------------------------------------------

export interface SourceVideo {
  id: string;
  platformId: string;
  platform: "tiktok";
  url: string;
  authorHandle: string;
  caption: string;
  viewCount: number;
  likeCount: number;
  shareCount: number;
  durationSeconds: number;
  localPath: string | null;
  fingerprint: string | null;
  scrapedAt: string; // ISO 8601
  metadata: Record<string, unknown>;
}

export interface SourceSegment {
  id: string;
  sourceVideoId: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  localPath: string | null;
  stopPowerScore: number; // 0-100 — estimated hook strength
  extractedAt: string;
}

// ---------------------------------------------------------------------------
// Hook and strategy layer
// ---------------------------------------------------------------------------

export interface HookPattern {
  id: string;
  label: string;
  description: string;
  exampleSegmentIds: string[];
  avgRetentionRate: number;
  useCount: number;
  winRate: number; // fraction of times this pattern outperformed average
  status: "active" | "retired";
}

export interface CreativeBrief {
  id: string;
  accountType: AccountType;
  hookPatternId: string;
  sourceSegmentId: string;
  ctaVariant: string;
  overlayStyle: string;
  editPattern: string;
  scheduledPostTime: string | null;
  renderTemplateId: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Render layer
// ---------------------------------------------------------------------------

export interface ContentBrick {
  id: string;
  type: "clip" | "app_demo" | "subtitle" | "overlay" | "end_card" | "music";
  localPath: string;
  durationSeconds: number;
  metadata: Record<string, unknown>;
}

export interface RenderTemplate {
  id: string;
  name: string;
  accountType: AccountType;
  layers: RenderLayer[];
  outputWidth: number;
  outputHeight: number;
  outputFps: number;
}

export interface RenderLayer {
  brickType: ContentBrick["type"];
  zIndex: number;
  startSeconds: number;
  endSeconds: number | null;
  position: { x: number; y: number };
  size: { width: number; height: number } | "fill";
  transition: "cut" | "fade" | "slide_up" | null;
}

export interface RenderJob {
  id: string;
  briefId: string;
  templateId: string;
  inputBrickIds: string[];
  outputPath: string | null;
  outputFingerprint: string | null;
  qualityScore: number | null; // 0-100 — pre-publish score
  status: JobStatus;
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
}

// ---------------------------------------------------------------------------
// Publish layer
// ---------------------------------------------------------------------------

export interface PublishJob {
  id: string;
  renderJobId: string;
  accountType: AccountType;
  platform: "tiktok";
  platformPostId: string | null;
  caption: string;
  hashtags: string[];
  status: JobStatus;
  publishedAt: string | null;
  error: string | null;
}

// ---------------------------------------------------------------------------
// Analytics and learning layer
// ---------------------------------------------------------------------------

export interface PerformanceSnapshot {
  id: string;
  publishJobId: string;
  platformPostId: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  avgWatchTimeSeconds: number;
  retentionCurve: number[]; // percentage retained at each second
  profileVisits: number;
  linkClicks: number;
  collectedAt: string;
}

export interface LearningUpdate {
  id: string;
  cycle: "daily" | "weekly";
  ranAt: string;
  promotedPatternIds: string[];
  retiredPatternIds: string[];
  newBriefIds: string[];
  summary: string;
}

// ---------------------------------------------------------------------------
// Account strategy
// ---------------------------------------------------------------------------

export interface AccountStrategy {
  id: string;
  accountType: AccountType;
  activeHookPatternIds: string[];
  activeCTAVariants: string[];
  activeOverlayStyles: string[];
  postsPerDay: number;
  preferredPostTimes: string[]; // HH:MM format
  lastLearningUpdate: string | null;
  notes: string;
}
