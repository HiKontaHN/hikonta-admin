import { NextRequest } from "next/server";
import { createErrorResponse, isAuthSuccess, verifyAdmin } from "@/lib/auth";
import { readNextMonitoring } from "@/lib/next-monitoring";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await verifyAdmin(request);
  if (!isAuthSuccess(auth)) return createErrorResponse(auth.error, auth.status);

  const rawMinutes = Number(request.nextUrl.searchParams.get("minutes") ?? 60);
  const minutes = [15, 60, 360, 1_440].includes(rawMinutes) ? rawMinutes : 60;

  if (process.env.MONITORING_SOURCE !== "nest") {
    try {
      return Response.json({ data: await readNextMonitoring(minutes) }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "42P01") {
        return createErrorResponse("Aplicá la migración de Monitoreo en la base compartida de Yelifin Sistema.", 503);
      }
      return createErrorResponse("No se pudo consultar la telemetría de Next.js en la base compartida.", 503);
    }
  }

  const backendUrl = process.env.HIKONTA_BACKEND_URL?.replace(/\/$/, "");
  const token = process.env.MONITORING_ADMIN_TOKEN;
  if (!backendUrl || !token) {
    return createErrorResponse(
      "Monitoreo no está configurado. Definí HIKONTA_BACKEND_URL y MONITORING_ADMIN_TOKEN.",
      503,
    );
  }

  try {
    const response = await fetch(`${backendUrl}/api/monitoring/admin/telemetry?minutes=${minutes}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      return createErrorResponse(body?.message ?? body?.error ?? "El backend de monitoreo no respondió correctamente", response.status);
    }
    return Response.json({ data: await response.json() });
  } catch (error) {
    console.error("GET /api/admin/monitoring:", error);
    return createErrorResponse("No se pudo conectar con el backend de HiKonta", 502);
  }
}
