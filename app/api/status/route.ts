import { NextResponse } from "next/server";
import { loadCollection } from "@/lib/store";
import type {
  SourceVideo,
  SourceSegment,
  CreativeBrief,
  RenderJob,
  PublishJob,
  PerformanceSnapshot,
  HookPattern,
  LearningUpdate,
} from "@/lib/types";

export async function GET(): Promise<NextResponse> {
  const [
    sourceVideos,
    segments,
    briefs,
    renderJobs,
    publishJobs,
    snapshots,
    hooks,
    updates,
  ] = await Promise.all([
    loadCollection<SourceVideo>("source_videos"),
    loadCollection<SourceSegment>("source_segments"),
    loadCollection<CreativeBrief>("creative_briefs"),
    loadCollection<RenderJob>("render_jobs"),
    loadCollection<PublishJob>("publish_jobs"),
    loadCollection<PerformanceSnapshot>("performance_snapshots"),
    loadCollection<HookPattern>("hook_patterns"),
    loadCollection<LearningUpdate>("learning_updates"),
  ]);

  const completedRenders = renderJobs.filter((j) => j.status === "completed");
  const completedPublishes = publishJobs.filter((j) => j.status === "completed");
  const activeHooks = hooks.filter((h) => h.status === "active");
  const retiredHooks = hooks.filter((h) => h.status === "retired");

  const avgQuality = completedRenders.length > 0
    ? completedRenders.reduce((sum, j) => sum + (j.qualityScore ?? 0), 0) / completedRenders.length
    : 0;

  const totalViews = snapshots.reduce((sum, s) => sum + s.viewCount, 0);
  const totalLikes = snapshots.reduce((sum, s) => sum + s.likeCount, 0);
  const totalShares = snapshots.reduce((sum, s) => sum + s.shareCount, 0);

  const lastUpdate = updates.length > 0
    ? updates.sort((a, b) => new Date(b.ranAt).getTime() - new Date(a.ranAt).getTime())[0]
    : null;

  return NextResponse.json({
    pipeline: {
      sourceVideos: sourceVideos.length,
      segments: segments.length,
      briefs: briefs.length,
      renders: { total: renderJobs.length, completed: completedRenders.length },
      published: { total: publishJobs.length, completed: completedPublishes.length },
      avgQualityScore: Math.round(avgQuality),
    },
    performance: {
      totalViews,
      totalLikes,
      totalShares,
      snapshotCount: snapshots.length,
    },
    hooks: {
      active: activeHooks.length,
      retired: retiredHooks.length,
      patterns: hooks.map((h) => ({
        label: h.label,
        status: h.status,
        winRate: h.winRate,
        useCount: h.useCount,
      })),
    },
    learning: {
      totalUpdates: updates.length,
      lastUpdate: lastUpdate
        ? { cycle: lastUpdate.cycle, ranAt: lastUpdate.ranAt, summary: lastUpdate.summary }
        : null,
    },
  });
}
