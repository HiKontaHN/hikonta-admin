"use client";

import useSWR from "swr";
import type { MonitoringReport } from "@/lib/monitoring-types";

async function fetchMonitoring(url: string): Promise<{ data: MonitoringReport }> {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error ?? "No se pudo consultar el monitoreo");
  return body;
}

export function useMonitoring(minutes: number) {
  const result = useSWR<{ data: MonitoringReport }>(
    `/api/admin/monitoring?minutes=${minutes}`,
    fetchMonitoring,
    {
      refreshInterval: 30_000,
      revalidateOnFocus: true,
      shouldRetryOnError: false,
      dedupingInterval: 5_000,
    },
  );
  return {
    report: result.data?.data,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating && Boolean(result.data),
    error: result.error instanceof Error ? result.error.message : null,
    refresh: result.mutate,
  };
}
