"use client";

import { useState } from "react";
import {
  Activity, AlertTriangle, Clock3, Cpu, Gauge, MemoryStick, RefreshCw, Server,
  Users, Wifi, Zap,
} from "lucide-react";
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMonitoring } from "@/hooks/swr/use-monitoring";

const PERIODS = [
  { value: 15, label: "15 min" },
  { value: 60, label: "1 hora" },
  { value: 360, label: "6 horas" },
  { value: 1_440, label: "24 horas" },
];

const number = new Intl.NumberFormat("es-HN");
const time = new Intl.DateTimeFormat("es-HN", { hour: "2-digit", minute: "2-digit" });
const dateTime = new Intl.DateTimeFormat("es-HN", { dateStyle: "short", timeStyle: "short" });
const bytes = (value?: number) => {
  if (!value) return "0 MB";
  return `${(value / 1024 / 1024).toFixed(value >= 1024 ** 3 ? 0 : 1)} MB`;
};

export default function MonitoringPage() {
  const [minutes, setMinutes] = useState(60);
  const { report, isLoading, isRefreshing, error, refresh } = useMonitoring(minutes);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Activity className="size-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Monitoreo</h1>
            <p className="text-sm text-muted-foreground">
              {report?.source === "next" ? "Actividad y rendimiento de la API de Next.js" : "Actividad, rendimiento y salud del backend de HiKonta"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-card p-1">
            {PERIODS.map((period) => (
              <Button
                key={period.value}
                type="button"
                size="sm"
                variant={minutes === period.value ? "secondary" : "ghost"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setMinutes(period.value)}
              >
                {period.label}
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void refresh()} disabled={isRefreshing}>
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div><p className="font-medium">Monitoreo no disponible</p><p className="mt-0.5 text-muted-foreground">{error}</p></div>
        </div>
      )}

      {report?.coverage.partial && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>{report.source === "next"
            ? "El período alcanzó el límite de muestras. Se muestran las más recientes."
            : `La cobertura de este período es parcial. El proceso actual comenzó el ${dateTime.format(new Date(report.coverage.startedAt))}.`}</p>
        </div>
      )}

      {report && !report.storage.shared && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          <Server className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>El esquema compartido de monitoreo no está disponible. Se muestran solo datos de la instancia actual; ejecutá la migración <code>v4.39-system-monitoring.sql</code>.</p>
        </div>
      )}

      {isLoading ? <LoadingState /> : report ? <MonitoringContent report={report} /> : null}
    </div>
  );
}

function MonitoringContent({ report }: { report: NonNullable<ReturnType<typeof useMonitoring>["report"]> }) {
  const { summary, resources } = report;
  const inactive = Math.max(0, summary.connectedUsers - summary.activeUsers);
  const disconnected = Math.max(0, summary.totalUsers - summary.connectedUsers);
  const hostMemoryPercent = resources ? Math.round((1 - resources.hostFreeMemory / resources.hostTotalMemory) * 1000) / 10 : 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
        <MetricCard icon={Wifi} label="Conectados" value={number.format(summary.connectedUsers)} detail={`${summary.activeUsers} activos`} />
        <MetricCard icon={Zap} label="Solicitudes" value={number.format(summary.requests)} detail={`${summary.slow} lentas`} />
        <MetricCard icon={Gauge} label="P95 aprox." value={`${number.format(summary.p95Ms)} ms`} detail={`Promedio ${summary.averageMs} ms`} />
        <MetricCard icon={AlertTriangle} label="Errores 5xx" value={number.format(summary.errors)} detail={summary.requests ? `${((summary.errors / summary.requests) * 100).toFixed(1)} %` : "0 %"} danger={summary.errors > 0} />
        {report.source !== "next" && <>
          <MetricCard icon={Cpu} label="CPU servidor" value={resources ? `${resources.hostCpuPercent.toFixed(1)} %` : "—"} detail={resources ? `Proceso ${resources.processCpuPercent.toFixed(1)} %` : "Sin muestra"} />
          <MetricCard icon={MemoryStick} label="RAM servidor" value={resources ? `${hostMemoryPercent.toFixed(1)} %` : "—"} detail={resources ? `${bytes(resources.rss)} RSS` : "Sin muestra"} />
        </>}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Solicitudes y errores">
          <LineChart data={report.series} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="at" tickFormatter={(value) => time.format(new Date(value))} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <ChartTooltip content={<MonitoringTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="requests" name="Solicitudes" stroke="var(--chart-1)" strokeWidth={2} dot={false} connectNulls={false} />
            <Line type="monotone" dataKey="slow" name="Lentas" stroke="var(--chart-3)" strokeWidth={2} dot={false} connectNulls={false} />
            <Line type="monotone" dataKey="errors" name="Errores" stroke="var(--destructive)" strokeWidth={2} dot={false} connectNulls={false} />
          </LineChart>
        </ChartCard>

        {report.source !== "next" && <ChartCard title="CPU y memoria del servidor">
          <LineChart data={report.series} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="at" tickFormatter={(value) => time.format(new Date(value))} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <ChartTooltip content={<MonitoringTooltip suffix=" %" />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="hostCpuPercent" name="CPU" stroke="var(--chart-4)" strokeWidth={2} dot={false} connectNulls={false} />
            <Line type="monotone" dataKey="memoryPercent" name="RAM" stroke="var(--chart-2)" strokeWidth={2} dot={false} connectNulls={false} />
          </LineChart>
        </ChartCard>}

        <ChartCard title="Latencia HTTP">
          <LineChart data={report.series} margin={{ top: 8, right: 12, bottom: 0, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="at" tickFormatter={(value) => time.format(new Date(value))} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <YAxis unit="ms" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
            <ChartTooltip content={<MonitoringTooltip suffix=" ms" />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="averageMs" name="Promedio" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="p95Ms" name="P95 aprox." stroke="var(--chart-3)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartCard>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Users className="size-4 text-muted-foreground" />Presencia de usuarios</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <PresenceBar label="Activos" value={summary.activeUsers} total={summary.totalUsers} color="bg-success" />
            <PresenceBar label="Conectados inactivos" value={inactive} total={summary.totalUsers} color="bg-warning" />
            <PresenceBar label="Desconectados" value={disconnected} total={summary.totalUsers} color="bg-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">Presencia aproximada: conectado en los últimos 3 minutos; activo con interacción reciente.</p>
          </CardContent>
        </Card>
      </div>

      <DataTableCard title="Endpoints con mayor tiempo acumulado" empty="Todavía no hay solicitudes en este período.">
        <Table>
          <TableHeader><TableRow><TableHead>Endpoint</TableHead><TableHead className="text-right">Solicitudes</TableHead><TableHead className="text-right">Promedio</TableHead><TableHead className="text-right">P95</TableHead><TableHead className="text-right">Errores</TableHead></TableRow></TableHeader>
          <TableBody>{report.endpoints.map((row) => <TableRow key={row.name}><TableCell className="min-w-56 font-mono text-xs">{row.name}</TableCell><TableCell className="text-right">{number.format(row.requests)}</TableCell><TableCell className="text-right">{row.averageMs} ms</TableCell><TableCell className="text-right">{row.p95Ms} ms</TableCell><TableCell className="text-right">{row.errors ? <Badge variant="destructive">{row.errors}</Badge> : "0"}</TableCell></TableRow>)}</TableBody>
        </Table>
        {report.endpoints.length === 0 && <EmptyRow text="Todavía no hay solicitudes en este período." />}
      </DataTableCard>

      {report.source !== "next" && <div className="grid gap-4 xl:grid-cols-2">
        <DataTableCard title="Carga por usuario" empty="Sin actividad de usuarios.">
          <Table>
            <TableHeader><TableRow><TableHead>Usuario</TableHead><TableHead className="text-right">Solicitudes</TableHead><TableHead className="text-right">Promedio</TableHead><TableHead className="text-right">Errores</TableHead></TableRow></TableHeader>
            <TableBody>{report.users.slice(0, 20).map((row) => <TableRow key={row.userId}><TableCell><p className="max-w-64 truncate text-sm font-medium">{row.name}</p><p className="text-xs text-muted-foreground">Org. {row.orgId}</p></TableCell><TableCell className="text-right">{row.requests}</TableCell><TableCell className="text-right">{row.averageMs} ms</TableCell><TableCell className="text-right">{row.errors}</TableCell></TableRow>)}</TableBody>
          </Table>
          {report.users.length === 0 && <EmptyRow text="Sin actividad de usuarios." />}
        </DataTableCard>

        <DataTableCard title="SQL lentas (≥ 1 s)" empty="No se registraron consultas SQL lentas.">
          <Table>
            <TableHeader><TableRow><TableHead>Operación / tabla</TableHead><TableHead>Hora</TableHead><TableHead className="text-right">Duración</TableHead></TableRow></TableHeader>
            <TableBody>{report.slowQueries.slice(0, 20).map((row, index) => <TableRow key={`${row.at}-${index}`}><TableCell><Badge variant="outline" className="mr-2">{row.operation}</Badge><span className="font-mono text-xs">{row.table}</span></TableCell><TableCell className="text-xs text-muted-foreground">{time.format(new Date(row.at))}</TableCell><TableCell className="text-right font-medium">{number.format(row.durationMs)} ms</TableCell></TableRow>)}</TableBody>
          </Table>
          {report.slowQueries.length === 0 && <EmptyRow text="No se registraron consultas SQL lentas." />}
        </DataTableCard>
      </div>}

      {resources && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Server className="size-4 text-muted-foreground" />Proceso actual</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <Resource label="RSS" value={bytes(resources.rss)} />
            <Resource label="Heap usado" value={bytes(resources.heapUsed)} />
            <Resource label="CPU proceso" value={`${resources.processCpuPercent.toFixed(1)} %`} />
            <Resource label="Demora P95" value={`${resources.eventLoopP95Ms.toFixed(1)} ms`} />
            <Resource label="Demora máxima" value={`${resources.eventLoopMaxMs.toFixed(1)} ms`} />
            <Resource label="En curso" value={String(resources.inFlight)} />
          </CardContent>
        </Card>
      )}
    </>
  );
}

function MetricCard({ icon: Icon, label, value, detail, danger = false }: { icon: typeof Activity; label: string; value: string; detail: string; danger?: boolean }) {
  return <Card><CardContent className="p-4"><div className="mb-3 flex items-center justify-between"><div className={`flex size-8 items-center justify-center rounded-lg ${danger ? "bg-destructive/10" : "bg-primary/10"}`}><Icon className={`size-4 ${danger ? "text-destructive" : "text-primary"}`} /></div></div><p className="text-xl font-bold tracking-tight">{value}</p><p className="mt-0.5 text-xs font-medium">{label}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></CardContent></Card>;
}

function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="h-72 pt-2"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></CardContent></Card>;
}

function MonitoringTooltip({ active, payload, label, suffix = "" }: any) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-lg border bg-popover p-2.5 text-xs text-popover-foreground shadow-md"><p className="mb-1.5 font-medium">{dateTime.format(new Date(label))}</p>{payload.map((item: any) => <p key={item.dataKey} style={{ color: item.color }}>{item.name}: {item.value ?? "—"}{item.value == null ? "" : suffix}</p>)}</div>;
}

function PresenceBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const percent = total ? Math.min(100, (value / total) * 100) : 0;
  return <div><div className="mb-1.5 flex items-center justify-between text-sm"><span>{label}</span><span className="font-medium">{number.format(value)}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} /></div></div>;
}

function DataTableCard({ title, children }: { title: string; empty: string; children: React.ReactNode }) {
  return <Card className="overflow-hidden"><CardHeader className="pb-3"><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0">{children}</CardContent></Card>;
}

function EmptyRow({ text }: { text: string }) { return <p className="border-t px-6 py-8 text-center text-sm text-muted-foreground">{text}</p>; }
function Resource({ label, value }: { label: string; value: string }) { return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{value}</p></div>; }
function LoadingState() { return <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div><div className="grid gap-4 xl:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-80 rounded-xl" />)}</div></>; }
