import { sql } from "@/lib/db";
import type { MonitoringReport, MonitoringTotals } from "@/lib/monitoring-types";

const bounds = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 60000, 3600000];
const empty = (): MonitoringTotals => ({
  requests: 0, errors: 0, slow: 0, durationMs: 0, maxMs: 0, histogram: bounds.map(() => 0),
});
const maxSnapshots = 5000;

function add(target: MonitoringTotals, source: MonitoringTotals) {
  target.requests += source.requests;
  target.errors += source.errors;
  target.slow += source.slow;
  target.durationMs += source.durationMs;
  target.maxMs = Math.max(target.maxMs, source.maxMs);
  target.histogram = target.histogram.map((count, index) => count + (source.histogram[index] ?? 0));
}

function summarize(value: MonitoringTotals) {
  let count = 0;
  const index = value.histogram.findIndex((bucket) => (count += bucket) >= value.requests * 0.95);
  return {
    ...value,
    averageMs: value.requests ? Math.round(value.durationMs / value.requests) : 0,
    p95Ms: value.requests && index >= 0 ? Math.min(bounds[index], value.maxMs) : 0,
  };
}

type Snapshot = {
  at: number;
  payload: { totals: MonitoringTotals; endpoints: Array<{ name: string; totals: MonitoringTotals }> };
};

export async function readNextMonitoring(minutes: number): Promise<MonitoringReport> {
  const now = Date.now();
  const cutoff = new Date(Math.floor(now / 60_000) * 60_000 - (minutes - 1) * 60_000).toISOString();
  const [snapshots, [population]] = await Promise.all([
    sql`
      SELECT (EXTRACT(EPOCH FROM minute) * 1000)::double precision AS at, payload
      FROM system_monitoring_snapshots
      WHERE minute >= ${cutoff}::timestamptz AND instance_id LIKE 'next:%'
      ORDER BY minute DESC LIMIT ${maxSnapshots + 1}
    ` as unknown as Promise<Snapshot[]>,
    sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE p.seen_at >= NOW() - INTERVAL '3 minutes')::int AS connected,
        COUNT(*) FILTER (WHERE p.seen_at >= NOW() - INTERVAL '3 minutes'
          AND p.active_at >= NOW() - INTERVAL '5 minutes')::int AS active
      FROM users u LEFT JOIN system_monitoring_presence p ON p.user_id = u.id
      WHERE u.is_active = TRUE
    `,
  ]);

  const all = empty();
  const endpoints = new Map<string, MonitoringTotals>();
  const series = new Map<number, MonitoringTotals>();
  for (const { at, payload } of snapshots.slice(0, maxSnapshots)) {
    add(all, payload.totals);
    const bucket = series.get(at) ?? empty();
    add(bucket, payload.totals);
    series.set(at, bucket);
    for (const { name, totals } of payload.endpoints) {
      const endpoint = endpoints.get(name) ?? empty();
      add(endpoint, totals);
      endpoints.set(name, endpoint);
    }
  }

  const points = [...series].sort(([a], [b]) => a - b);
  return {
    source: "next",
    enabled: true,
    generatedAt: new Date(now).toISOString(),
    retentionHours: 24,
    coverage: {
      startedAt: new Date(points[0]?.[0] ?? now).toISOString(),
      partial: snapshots.length > maxSnapshots,
    },
    storage: { shared: true, failures: 0 },
    summary: {
      ...summarize(all),
      totalUsers: Number(population.total),
      connectedUsers: Number(population.connected),
      activeUsers: Number(population.active),
    },
    series: points.map(([at, value]) => ({ at, ...summarize(value) })),
    endpoints: [...endpoints].map(([name, value]) => ({ name, ...summarize(value) }))
      .sort((a, b) => b.durationMs - a.durationMs).slice(0, 40),
    users: [],
    presence: [],
    slowQueries: [],
    resources: null,
  };
}
