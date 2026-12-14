export type MonitoringTotals = {
  requests: number;
  errors: number;
  slow: number;
  durationMs: number;
  maxMs: number;
  histogram: number[];
};

export type MonitoringReport = {
  source?: "next" | "nest";
  enabled: boolean;
  generatedAt: string;
  retentionHours: number;
  storage: { shared: boolean; failures: number };
  coverage: { startedAt: string; partial: boolean };
  summary: MonitoringTotals & {
    averageMs: number;
    p95Ms: number;
    connectedUsers: number;
    activeUsers: number;
    totalUsers: number;
  };
  series: Array<{
    at: number;
    requests: number;
    errors: number;
    slow: number;
    averageMs: number;
    p95Ms: number;
    hostCpuPercent?: number;
    memoryPercent?: number;
    rss?: number;
    heapUsed?: number;
    eventLoopP95Ms?: number;
  }>;
  endpoints: Array<MonitoringTotals & { name: string; averageMs: number; p95Ms: number }>;
  users: Array<MonitoringTotals & { userId: number; orgId: number; name: string; averageMs: number }>;
  presence: Array<{ userId: number; orgId: number; name: string; seenAt: number; activeAt: number; screen: string }>;
  slowQueries: Array<{ at: number; operation: string; table: string; durationMs: number }>;
  resources: null | {
    at: number;
    rss: number;
    heapUsed: number;
    heapTotal: number;
    processCpuPercent: number;
    hostCpuPercent: number;
    hostTotalMemory: number;
    hostFreeMemory: number;
    eventLoopP95Ms: number;
    eventLoopMaxMs: number;
    inFlight: number;
  };
};
