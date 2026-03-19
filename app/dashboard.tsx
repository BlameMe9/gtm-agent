"use client";

import { useEffect, useState } from "react";

interface StatusData {
  pipeline: {
    sourceVideos: number;
    segments: number;
    briefs: number;
    renders: { total: number; completed: number };
    published: { total: number; completed: number };
    avgQualityScore: number;
  };
  performance: {
    totalViews: number;
    totalLikes: number;
    totalShares: number;
    snapshotCount: number;
  };
  hooks: {
    active: number;
    retired: number;
    patterns: Array<{
      label: string;
      status: string;
      winRate: number;
      useCount: number;
    }>;
  };
  learning: {
    totalUpdates: number;
    lastUpdate: {
      cycle: string;
      ranAt: string;
      summary: string;
    } | null;
  };
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-neutral-900">{value}</p>
    </div>
  );
}

export function Dashboard() {
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((res) => {
        if (!res.ok) throw new Error(`Status API returned ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="mt-8 text-neutral-500">Loading status...</p>;
  }

  if (error) {
    return (
      <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Failed to load status: {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="mt-8 space-y-8">
      {/* Pipeline stats */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800">Pipeline</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard label="Source Videos" value={data.pipeline.sourceVideos} />
          <StatCard label="Segments" value={data.pipeline.segments} />
          <StatCard label="Briefs" value={data.pipeline.briefs} />
          <StatCard label="Renders" value={`${data.pipeline.renders.completed}/${data.pipeline.renders.total}`} />
          <StatCard label="Published" value={`${data.pipeline.published.completed}/${data.pipeline.published.total}`} />
          <StatCard label="Avg Quality" value={data.pipeline.avgQualityScore} />
        </div>
      </section>

      {/* Performance */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800">Performance</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Total Views" value={data.performance.totalViews.toLocaleString()} />
          <StatCard label="Total Likes" value={data.performance.totalLikes.toLocaleString()} />
          <StatCard label="Total Shares" value={data.performance.totalShares.toLocaleString()} />
          <StatCard label="Snapshots" value={data.performance.snapshotCount} />
        </div>
      </section>

      {/* Hook Patterns */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800">Hook Patterns</h2>
        <p className="mt-1 text-sm text-neutral-500">
          {data.hooks.active} active, {data.hooks.retired} retired
        </p>
        <div className="mt-3 overflow-hidden rounded-lg border border-neutral-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-100 text-xs uppercase text-neutral-600">
              <tr>
                <th className="px-4 py-2">Pattern</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Win Rate</th>
                <th className="px-4 py-2">Uses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.hooks.patterns.map((h) => (
                <tr key={h.label} className="bg-white">
                  <td className="px-4 py-2 font-medium">{h.label}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        h.status === "active"
                          ? "bg-green-100 text-green-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {h.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">{(h.winRate * 100).toFixed(0)}%</td>
                  <td className="px-4 py-2">{h.useCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Learning Loop */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800">Learning Loop</h2>
        <div className="mt-3 rounded-lg border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-600">
            Total learning updates: <strong>{data.learning.totalUpdates}</strong>
          </p>
          {data.learning.lastUpdate ? (
            <div className="mt-2 rounded border border-neutral-100 bg-neutral-50 p-3 text-sm">
              <p className="font-medium text-neutral-700">
                Last {data.learning.lastUpdate.cycle} update
              </p>
              <p className="mt-1 text-neutral-500">
                {new Date(data.learning.lastUpdate.ranAt).toLocaleString()}
              </p>
              <p className="mt-1 text-neutral-600">
                {data.learning.lastUpdate.summary}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-neutral-400">
              No learning updates yet. Run the pipeline to start.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
