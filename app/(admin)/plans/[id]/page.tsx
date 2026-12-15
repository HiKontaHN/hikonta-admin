// app/(admin)/plans/[id]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useAdminPlans, useAdminUpdatePlan,
  useAdminPlanFeatures, useAdminUpdatePlanFeatures,
  PlanFeatureRow,
} from "@/hooks/swr/use-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  ArrowLeft, Package, ShoppingCart, HardDrive, ArrowLeftRight,
  Loader2, Boxes, Users, Wallet, CalendarDays, BarChart3, Shield, Puzzle,
  LayoutGrid, Search, Settings2, SlidersHorizontal, X,
} from "lucide-react";
import { toast } from "sonner";

const PLAN_FEATURE_DESCRIPTIONS: Partial<Record<string, string>> = {
  "products.variants": "Permite crear, editar y eliminar variantes de productos.",
  "inventory.incoming": "Compras pendientes de llegada. Requiere Compras / lotes para administrarlas.",
  "inventory.supplies": "Muestra Suministros en el menú y permite usarlos en ventas. El cupo se configura en Límites de uso.",
  "finances.receivables_payables": "Acceso al módulo de cuentas por cobrar y por pagar.",
  "sales.partial_payments": "Permite ventas a crédito y registrar un abono al confirmar una venta.",
  "events.manage": "Acceso al módulo para gestionar eventos y ferias.",
  "events.inventory": "Opción reservada para el inventario asignado a eventos.",
  "reports.events": "Acceso al reporte de eventos y sus exportaciones.",
};

const CATEGORY_LABELS: Record<string, string> = {
  PRODUCTS:     "Productos",
  INVENTORY:    "Inventario",
  SALES:        "Ventas",
  CUSTOMERS:    "Clientes",
  FINANCES:     "Finanzas",
  EVENTS:       "Eventos",
  REPORTS:      "Reportes",
  INTEGRATIONS: "Integraciones",
  ADMIN:        "Administración",
};

const STATUS_FILTERS = [
  { value: "all", label: "Todas" },
  { value: "enabled", label: "Activas" },
  { value: "disabled", label: "Inactivas" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["value"];

function searchable(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  PRODUCTS:     <Package className="size-4" />,
  INVENTORY:    <Boxes className="size-4" />,
  SALES:        <ShoppingCart className="size-4" />,
  CUSTOMERS:    <Users className="size-4" />,
  FINANCES:     <Wallet className="size-4" />,
  EVENTS:       <CalendarDays className="size-4" />,
  REPORTS:      <BarChart3 className="size-4" />,
  INTEGRATIONS: <Puzzle className="size-4" />,
  ADMIN:        <Shield className="size-4" />,
};

type LimitsForm = {
  max_products: string;
  max_sales_per_month: string;
  max_transactions_per_month: string;
  max_accounts: string;
  max_supplies: string;
  max_storage_mb: string;
};

export default function AdminPlanDetailPage() {
  const { push } = useRouter();
  const params = useParams<{ id: string }>();
  const planId = Number(params.id) || null;

  const { plans, isLoading: plansLoading, mutate: mutatePlans } = useAdminPlans();
  // Neon devuelve BIGINT como string — normalizar antes de comparar
  const plan = plans.find((p) => Number(p.id) === planId) ?? null;

  const { features, isLoading: featuresLoading, error: featuresError, mutate: mutateFeatures } = useAdminPlanFeatures(planId);
  const { updatePlan, isSaving: savingLimits } = useAdminUpdatePlan();
  const { updateFeatures, isSaving: savingFeatures } = useAdminUpdatePlanFeatures(planId);

  // ── Límites ──────────────────────────────────────────────────────────
  const [limits, setLimits] = useState<LimitsForm | null>(null);

  useEffect(() => {
    if (plan && limits === null) {
      setLimits({
        max_products:               plan.max_products != null ? String(plan.max_products) : "",
        max_sales_per_month:        plan.max_sales_per_month != null ? String(plan.max_sales_per_month) : "",
        max_transactions_per_month: plan.max_transactions_per_month != null ? String(plan.max_transactions_per_month) : "",
        max_accounts:               plan.max_accounts != null ? String(plan.max_accounts) : "",
        max_supplies:               plan.max_supplies != null ? String(plan.max_supplies) : "",
        max_storage_mb:             plan.max_storage_mb != null ? String(plan.max_storage_mb) : "",
      });
    }
  }, [plan, limits]);

  const limitsDirty = useMemo(() => {
    if (!plan || !limits) return false;
    const toVal = (s: string) => (s !== "" ? Number(s) : null);
    return (
      toVal(limits.max_products)               !== plan.max_products ||
      toVal(limits.max_sales_per_month)        !== plan.max_sales_per_month ||
      toVal(limits.max_transactions_per_month) !== plan.max_transactions_per_month ||
      toVal(limits.max_accounts)               !== plan.max_accounts ||
      toVal(limits.max_supplies)               !== plan.max_supplies ||
      toVal(limits.max_storage_mb)             !== plan.max_storage_mb
    );
  }, [plan, limits]);

  const handleSaveLimits = async () => {
    if (!plan || !limits) return;
    try {
      await updatePlan(plan.id, {
        max_products:               limits.max_products !== "" ? Number(limits.max_products) : null,
        max_sales_per_month:        limits.max_sales_per_month !== "" ? Number(limits.max_sales_per_month) : null,
        max_transactions_per_month: limits.max_transactions_per_month !== "" ? Number(limits.max_transactions_per_month) : null,
        max_accounts:               limits.max_accounts !== "" ? Number(limits.max_accounts) : null,
        max_supplies:               limits.max_supplies !== "" ? Number(limits.max_supplies) : null,
        max_storage_mb:             limits.max_storage_mb !== "" ? Number(limits.max_storage_mb) : null,
      });
      toast.success("Límites actualizados");
      mutatePlans();
    } catch (e: any) {
      toast.error(e.message || "Error al guardar límites");
    }
  };

  // ── Opciones (features) ──────────────────────────────────────────────
  const [toggles, setToggles] = useState<Record<number, boolean>>({});
  const [section, setSection] = useState<"options" | "limits">("options");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (features.length > 0) {
      setToggles(Object.fromEntries(features.map((f) => [f.id, f.is_enabled])));
    }
  }, [features]);

  const changedFeatures = useMemo(
    () => features.filter((f) => toggles[f.id] !== undefined && toggles[f.id] !== f.is_enabled),
    [features, toggles]
  );

  const isEnabled = (feature: PlanFeatureRow) => toggles[feature.id] ?? feature.is_enabled;
  const enabledCount = features.filter(isEnabled).length;

  const byCategory = useMemo(() => {
    const groups: Record<string, PlanFeatureRow[]> = {};
    for (const f of features) {
      const displayCategory = f.feature_key === "reports.events" ? "EVENTS" : f.category;
      (groups[displayCategory] ??= []).push(f);
    }
    return groups;
  }, [features]);

  const categories = [
    ...Object.keys(CATEGORY_LABELS).filter((key) => byCategory[key]),
    ...Object.keys(byCategory).filter((key) => !Object.hasOwn(CATEGORY_LABELS, key)),
  ];
  const query = searchable(search.trim());
  const visibleGroups = categories
    .filter((key) => category === "all" || key === category)
    .map((key) => ({
      key,
      rows: byCategory[key].filter((feature) => {
        const matchesStatus = statusFilter === "all" || isEnabled(feature) === (statusFilter === "enabled");
        const matchesSearch = !query || searchable([
          feature.feature_name, feature.feature_key,
          CATEGORY_LABELS[key] ?? key, PLAN_FEATURE_DESCRIPTIONS[feature.feature_key] ?? "",
        ].join(" ")).includes(query);
        return matchesStatus && matchesSearch;
      }),
    }))
    .filter(({ rows }) => rows.length > 0);

  const resetFilters = () => {
    setCategory("all");
    setStatusFilter("all");
    setSearch("");
  };

  const handleSaveFeatures = async () => {
    if (!changedFeatures.length || savingFeatures) return;
    try {
      await updateFeatures(Object.fromEntries(changedFeatures.map((feature) => [feature.id, toggles[feature.id]])));
      await mutateFeatures();
      toast.success("Opciones del plan actualizadas");
    } catch (e: any) {
      toast.error(e.message || "Error al guardar opciones");
    }
  };

  const isLoading = plansLoading || featuresLoading;

  if (!planId) {
    return <p className="text-sm text-muted-foreground">Plan inválido.</p>;
  }

  return (
    <div className="@container mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-3 overflow-hidden pb-3 sm:gap-4 lg:pb-0">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-3">
        <Button variant="outline" size="icon" className="shrink-0" aria-label="Volver a planes" onClick={() => push("/plans")}>
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight" title={plan?.name}>
            {plan ? plan.name : "Plan"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {plan ? (
              <span className="font-mono">{plan.slug}</span>
            ) : isLoading ? "Cargando…" : "Plan no encontrado"}
          </p>
        </div>
        {plan && <Badge variant={plan.is_active ? "outline" : "secondary"}>{plan.is_active ? "Activo" : "Inactivo"}</Badge>}
      </div>

      {isLoading && !plan ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-hidden">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : !plan ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            No se encontró el plan solicitado.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex w-fit max-w-full shrink-0 flex-wrap gap-1 rounded-lg border bg-card p-1 @min-[56rem]:hidden" role="group" aria-label="Configuración del plan">
            <Button type="button" size="sm" variant={section === "options" ? "secondary" : "ghost"}
              aria-pressed={section === "options"} onClick={() => setSection("options")}>
              <Settings2 aria-hidden="true" /> Opciones
              {changedFeatures.length > 0 && <span aria-label="Cambios sin guardar" className="size-2 rounded-full bg-primary" />}
            </Button>
            <Button type="button" size="sm" variant={section === "limits" ? "secondary" : "ghost"}
              aria-pressed={section === "limits"} onClick={() => setSection("limits")}>
              <SlidersHorizontal aria-hidden="true" /> Límites de uso
              {limitsDirty && <span aria-label="Cambios sin guardar" className="size-2 rounded-full bg-primary" />}
            </Button>
          </div>

          <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 @min-[56rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,0.36fr)]">
            {/* ── Opciones ── */}
            <div className={cn("min-h-0 min-w-0 flex-col gap-3 @min-[56rem]:flex", section === "options" ? "flex" : "hidden")}>
              <Card className="min-h-0 flex-1 gap-0 overflow-hidden py-0">
                <CardHeader className="flex shrink-0 flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
                  <div>
                    <CardTitle className="text-lg">Opciones del plan</CardTitle>
                    <p className="mt-1.5 text-sm text-muted-foreground">Elige qué funciones incluye {plan.name}.</p>
                  </div>
                  {!featuresLoading && !featuresError && features.length > 0 && (
                    <Badge variant="outline" className="h-7 gap-2 px-3 tabular-nums">
                      <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
                      {enabledCount} de {features.length} activas
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="min-h-0 flex-1 overflow-hidden border-t p-0">
                  {featuresLoading ? (
                    <div className="space-y-3 p-5">
                      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
                    </div>
                  ) : featuresError ? (
                    <div className="space-y-3 p-6 text-sm" role="alert">
                      <p>No se pudieron cargar las opciones del plan.</p>
                      <Button variant="outline" size="sm" onClick={() => void mutateFeatures()}>Reintentar</Button>
                    </div>
                  ) : !features.length ? (
                    <p className="p-6 text-sm text-muted-foreground">El catálogo de opciones está vacío.</p>
                  ) : (
                    <div className="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] @min-[67rem]:grid-cols-[12rem_minmax(0,1fr)]">
                      <nav aria-label="Categorías de opciones" className="hidden min-h-0 overflow-y-auto overscroll-contain border-r bg-muted/25 p-3 @min-[67rem]:block">
                        <div className="space-y-1">
                          {["all", ...categories].map((key) => (
                            <Button key={key} type="button" size="sm" variant={category === key ? "secondary" : "ghost"}
                              aria-pressed={category === key} onClick={() => setCategory(key)}
                              className="w-full justify-start gap-2.5 px-2.5">
                              {key === "all" ? <LayoutGrid aria-hidden="true" /> : CATEGORY_ICONS[key]}
                              <span className="truncate">{key === "all" ? "Todas" : CATEGORY_LABELS[key] ?? key}</span>
                              <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                                {key === "all" ? enabledCount : byCategory[key].filter(isEnabled).length}
                              </span>
                            </Button>
                          ))}
                        </div>
                      </nav>

                      <div className="min-h-0 min-w-0 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-5"
                        role="region" aria-label="Opciones del plan" tabIndex={0}>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="relative min-w-44 flex-1">
                            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input type="search" aria-label="Buscar opciones" placeholder="Buscar opciones…"
                              value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
                          </div>
                          <div role="group" aria-label="Estado de las opciones" className="flex gap-0.5 rounded-lg border bg-muted/35 p-0.5">
                            {STATUS_FILTERS.map(({ value, label }) => (
                              <Button key={value} type="button" size="sm" variant={statusFilter === value ? "secondary" : "ghost"}
                                className="h-7 px-2.5" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>
                                {label}
                              </Button>
                            ))}
                          </div>
                          <div className="w-full @min-[67rem]:hidden">
                            <Select value={category} onValueChange={setCategory}>
                              <SelectTrigger className="w-full" aria-label="Categoría de opciones"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">Todas las categorías</SelectItem>
                                {categories.map((key) => <SelectItem key={key} value={key}>{CATEGORY_LABELS[key] ?? key}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {visibleGroups.length ? visibleGroups.map(({ key, rows }) => (
                          <section key={key} aria-labelledby={`options-${key}`} className="overflow-hidden rounded-lg border">
                            <div className="flex items-center gap-2.5 border-b bg-muted/35 px-3.5 py-2.5">
                              <span className="text-muted-foreground">{CATEGORY_ICONS[key]}</span>
                              <h2 id={`options-${key}`} className="text-sm font-semibold">{CATEGORY_LABELS[key] ?? key}</h2>
                              <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                                {byCategory[key].filter(isEnabled).length} de {byCategory[key].length} activas
                              </span>
                            </div>
                            <div className="divide-y">
                              {rows.map((feature) => (
                                <div key={feature.id} className="flex min-h-14 items-center justify-between gap-3 px-3.5 py-2.5">
                                  <label htmlFor={`plan-feature-${feature.id}`} className={cn("min-w-0", !savingFeatures && "cursor-pointer")}>
                                    <span className="block text-sm font-medium leading-snug">{feature.feature_name}</span>
                                    {PLAN_FEATURE_DESCRIPTIONS[feature.feature_key] && (
                                      <span className="mt-0.5 block text-xs text-muted-foreground">{PLAN_FEATURE_DESCRIPTIONS[feature.feature_key]}</span>
                                    )}
                                  </label>
                                  <Switch id={`plan-feature-${feature.id}`} checked={isEnabled(feature)} disabled={savingFeatures}
                                    onCheckedChange={(enabled) => setToggles((prev) => ({ ...prev, [feature.id]: enabled }))} />
                                </div>
                              ))}
                            </div>
                          </section>
                        )) : (
                          <div className="rounded-lg border border-dashed p-8 text-center">
                            <p className="text-sm font-medium">No hay opciones con esos filtros.</p>
                            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={resetFilters}>
                              <X aria-hidden="true" /> Limpiar filtros
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {!featuresLoading && !featuresError && features.length > 0 && (
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border bg-card px-4 py-2.5 sm:px-6">
                  <span aria-live="polite" className="text-sm text-muted-foreground">
                    {changedFeatures.length === 1 ? "1 cambio sin guardar" : changedFeatures.length ? `${changedFeatures.length} cambios sin guardar` : "Sin cambios pendientes"}
                  </span>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                    {changedFeatures.length > 0 && (
                      <Button type="button" variant="ghost" size="sm" disabled={savingFeatures}
                        onClick={() => setToggles(Object.fromEntries(features.map((feature) => [feature.id, feature.is_enabled])))}>
                        Descartar
                      </Button>
                    )}
                    <Button onClick={handleSaveFeatures} disabled={!changedFeatures.length || savingFeatures} size="sm">
                      {savingFeatures && <Loader2 className="size-4 animate-spin" />}
                      Guardar opciones
                    </Button>
                  </div>
                </footer>
              )}
            </div>

            {/* ── Límites ── */}
            <div className={cn("min-h-0 min-w-0 flex-col gap-3 @min-[56rem]:flex", section === "limits" ? "flex" : "hidden")}>
              <Card className="min-h-0 flex-1 gap-0 overflow-hidden py-0">
                <CardHeader className="shrink-0 gap-1.5 px-4 py-3 sm:px-6 sm:py-4">
                  <CardTitle className="text-base">Límites de uso</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Dejar un campo vacío = sin límite. Los límites se validan al crear cada recurso.
                  </p>
                </CardHeader>
                <CardContent className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-4 py-4 sm:px-6"
                  tabIndex={0} role="region" aria-label="Límites de uso del plan">
                  {limits && (
                    <div className="grid gap-3 sm:grid-cols-2 @min-[56rem]:grid-cols-1">
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <Package className="size-3" /> Productos
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_products}
                          onChange={(e) => setLimits({ ...limits, max_products: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <ShoppingCart className="size-3" /> Ventas/mes
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_sales_per_month}
                          onChange={(e) => setLimits({ ...limits, max_sales_per_month: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <ArrowLeftRight className="size-3" /> Transacciones/mes
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_transactions_per_month}
                          onChange={(e) => setLimits({ ...limits, max_transactions_per_month: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <Wallet className="size-3" /> Cuentas
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_accounts}
                          onChange={(e) => setLimits({ ...limits, max_accounts: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <Boxes className="size-3" /> Suministros
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_supplies}
                          onChange={(e) => setLimits({ ...limits, max_supplies: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <HardDrive className="size-3" /> Almac. (MB)
                        </Label>
                        <Input
                          type="number" min="0" placeholder="∞"
                          value={limits.max_storage_mb}
                          onChange={(e) => setLimits({ ...limits, max_storage_mb: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-2.5">
                <span aria-live="polite" className="text-sm text-muted-foreground">
                  {limitsDirty ? "Sin guardar" : "Sin cambios"}
                </span>
                <Button className="ml-auto" size="sm" onClick={handleSaveLimits} disabled={!limitsDirty || savingLimits}>
                  {savingLimits && <Loader2 className="size-4 animate-spin" />}
                  Guardar límites
                </Button>
              </footer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
