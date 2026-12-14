import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2, Beef, Sprout, Layers, Weight, TrendingUp, HeartPulse, Warehouse, Boxes, Gauge, CalendarDays, Wheat, Syringe, Info, CalendarClock,
} from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { StatCard } from "@/components/app/stat-card";
import { WeightEvolutionChart, DonutChart, SimpleBarChart } from "@/components/charts/charts";
import { addDaysISO, formatGmd, formatHa, formatKg, formatNumber, formatPct, formatDate, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

interface Summary {
  period: { start: string; end: string };
  total_farms: number; total_area_ha: number; planted_area_ha: number; total_animals: number; total_lots: number;
  avg_weight_kg: number | null; weighed_animals: number; gmd_kg: number | null; gmd_sample: number;
  mortality: { available: boolean; reason?: string; deaths?: number; base?: number; rate_pct?: number | null };
  exits_by_type?: Record<string, number>;
  confined_animals: number; active_feedlot_lots: number; pen_capacity: number; pen_occupied: number; pen_occupancy_pct: number | null;
  avg_days_on_feed: number | null; avg_consumption_kg_head_day: number | null;
  weight_evolution: { month: string; avg_weight_kg: number; weighings: number }[];
  by_category: { name: string; total: number }[]; by_farm: { name: string; total: number }[]; upcoming_doses: number;
}

/** Dashboard principal (US-004 consolidado, US-021 rebanho, US-022 confinamento). Fórmulas em docs/INDICADORES.md. */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const farmParam = sp(params, "fazenda");
  const farm = farmParam === "todas" ? null : farmParam && session.farms.some((f) => f.id === farmParam) ? farmParam : session.activeFarmId;
  const de = sp(params, "de") ?? addDaysISO(todayISO(), -365);
  const ate = sp(params, "ate") ?? todayISO();
  const lot = sp(params, "lote"), cat = sp(params, "categoria");
  const scope = farm ? [farm] : session.farms.map((f) => f.id);
  const [{ data: summary, error }, lots, categories, { data: feedlots }, { data: lotPerf }, { data: dist }, { data: agenda }] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_farm_id: farm as string, p_start: de, p_end: ate, p_lot_id: lot as string, p_category_id: cat as string }),
    getLots(supabase, scope, false),
    getCategories(supabase),
    supabase.from("v_feedlot_lot_indicators").select("id, code, farm_name, pen_code, active_heads, avg_current_weight_kg, gmd_kg, avg_days_on_feed, avg_consumption_kg_head_day").in("farm_id", scope).eq("status", "ativo").order("code"),
    supabase.rpc("weighing_lot_indicators", { p_farm_id: farm as string, p_start: de, p_end: ate, p_lot_id: lot as string, p_category_id: cat as string }),
    supabase.rpc("weight_distribution", { p_farm_id: farm as string, p_lot_id: lot as string, p_category_id: cat as string }),
    supabase.rpc("health_agenda", { p_farm_id: farm as string, p_days: 30, p_overdue_days: 30 }),
  ]);
  const canHealth = can(session, "health.write");
  // próximas aplicações primeiro (data mais próxima), depois as atrasadas (mais recentes primeiro)
  const agendaRows = [...(agenda ?? []).filter((r) => !r.overdue), ...(agenda ?? []).filter((r) => r.overdue).reverse()];
  const overdueAnimals = new Set((agenda ?? []).filter((r) => r.overdue).flatMap((r) => r.animal_ids ?? [])).size;
  if (error) console.error(error);
  const s = (summary ?? {}) as unknown as Summary;
  const farmName = farm ? session.farms.find((f) => f.id === farm)?.name : "Todas as fazendas";
  const hasFilters = Boolean(farmParam || sp(params, "de") || sp(params, "ate") || lot || cat);

  return (
    <>
      <PageHeader title="Dashboard" description={<>Visão de <strong className="text-foreground">{farmName}</strong> · período {formatDate(de)} a {formatDate(ate)}</>} />
      <Card className="mb-6">
        <FilterBar basePath="/dashboard" hasFilters={hasFilters}>
          <FilterField label="Fazenda" className="sm:w-56">
            <NativeSelect name="fazenda" defaultValue={farm ?? "todas"}>
              <option value="todas">Todas (consolidado)</option>
              {session.farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
          <FilterField label="Lote" className="sm:w-44">
            <NativeSelect name="lote" defaultValue={lot ?? ""}><option value="">Todos</option>{lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}</NativeSelect>
          </FilterField>
          <FilterField label="Categoria" className="sm:w-40">
            <NativeSelect name="categoria" defaultValue={cat ?? ""}><option value="">Todas</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
          </FilterField>
        </FilterBar>
      </Card>

      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Fazendas" value={formatNumber(s.total_farms)} icon={Building2} hint={`${formatHa(s.total_area_ha)} de área total`} />
        <StatCard label="Total de animais" value={formatNumber(s.total_animals)} icon={Beef} tone="green" hint="ativos, conforme filtros" />
        <StatCard label="Área plantada" value={formatHa(s.planted_area_ha)} icon={Sprout} tone="green" hint="informada no cadastro das fazendas" />
        <StatCard label="Lotes de manejo" value={formatNumber(s.total_lots)} icon={Layers} tone="blue" hint="lotes ativos" />
        <StatCard label="Peso médio do rebanho" value={formatKg(s.avg_weight_kg)} icon={Weight} hint={`último peso de ${formatNumber(s.weighed_animals)} animais`} />
        <StatCard label="Ganho médio diário" value={formatGmd(s.gmd_kg)} icon={TrendingUp} tone="green" hint={`${formatNumber(s.gmd_sample)} animais com 2+ pesagens no período`} />
        <StatCard label="Mortalidade no período" value={formatPct(s.mortality?.rate_pct ?? 0, 2)} icon={HeartPulse} tone="amber"
          hint={<Link href="/pecuaria/saidas?tipo=morte" className="underline">{formatNumber(s.mortality?.deaths ?? 0)} morte(s) de {formatNumber(s.mortality?.base ?? 0)} animais</Link>} />
        <StatCard label="Próximas doses (30 dias)" value={formatNumber(s.upcoming_doses)} icon={Syringe} tone="amber" hint={<Link href="/sanidade/vacinacao?proximas=sim" className="underline">ver vacinações</Link>} />
        <StatCard label="Animais confinados" value={formatNumber(s.confined_animals)} icon={Warehouse} tone="blue" />
        <StatCard label="Lotes de confinamento ativos" value={formatNumber(s.active_feedlot_lots)} icon={Boxes} tone="blue" />
        <StatCard label="Ocupação dos currais" value={formatPct(s.pen_occupancy_pct)} icon={Gauge} tone="amber" hint={`${formatNumber(s.pen_occupied)} de ${formatNumber(s.pen_capacity)} vagas`} />
        <StatCard label="Dias médios de cocho" value={s.avg_days_on_feed != null ? `${formatNumber(s.avg_days_on_feed, 0, 1)} dias` : "—"} icon={CalendarDays} tone="muted" hint="animais atualmente confinados" />
      </section>

      <Tabs defaultValue={sp(params, "aba") ?? "geral"}>
        <TabsList>
          <TabsTrigger value="geral">Visão geral</TabsTrigger>
          <TabsTrigger value="rebanho">Rebanho</TabsTrigger>
          <TabsTrigger value="confinamento">Confinamento</TabsTrigger>
        </TabsList>
        <TabsContent value="geral" className="grid gap-6 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2"><CalendarClock className="size-5" /> Agenda sanitária</CardTitle>
                <CardDescription>Próximas aplicações de vacinas e vermífugos (30 dias) e as atrasadas nos últimos 30 dias que ainda não foram feitas</CardDescription>
              </div>
              {overdueAnimals > 0 && <Badge variant="destructive">{formatNumber(overdueAnimals)} animal(is) com aplicação atrasada</Badge>}
            </CardHeader>
            {!agendaRows.length ? (
              <CardContent><p className="text-sm text-muted-foreground">Nenhuma aplicação prevista para os próximos 30 dias. As previsões vêm do campo “próxima aplicação” dos registros de vacinação e vermifugação.</p></CardContent>
            ) : (
              <Table>
                <THead><TR><TH>Previsto para</TH><TH>Tipo</TH><TH>Produto</TH><TH>Lote</TH>{!farm && <TH>Fazenda</TH>}<TH className="text-right">Animais</TH><TH /></TR></THead>
                <TBody>
                  {agendaRows.slice(0, 12).map((r) => {
                    const base = r.kind === "vacina" ? "/sanidade/vacinacao/nova" : "/sanidade/vermifugacao/nova";
                    const qs = new URLSearchParams({ produto: r.product_id, previsto: r.due_date, ...(r.lot_id ? { lote: r.lot_id } : {}) });
                    return (
                      <TR key={`${r.due_date}-${r.kind}-${r.product_id}-${r.farm_id}-${r.lot_id}`}>
                        <TD>{r.overdue ? <Badge variant="destructive">{formatDate(r.due_date)} · atrasada</Badge> : r.due_date === todayISO() ? <Badge variant="warning">Hoje</Badge> : formatDate(r.due_date)}</TD>
                        <TD>{r.kind === "vacina" ? "Vacina" : "Vermífugo"}</TD>
                        <TD className="font-medium">{r.product_name}</TD>
                        <TD>{r.lot_code ?? <span className="text-muted-foreground">Sem lote</span>}</TD>
                        {!farm && <TD className="text-muted-foreground">{r.farm_name}</TD>}
                        <TD className="text-right font-semibold">{formatNumber(r.animals)}</TD>
                        <TD className="text-right">{canHealth && <Link href={`${base}?${qs}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Registrar aplicação</Link>}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
            {(agenda?.length ?? 0) > 12 && <p className="border-t px-4 py-2 text-xs text-muted-foreground">Exibindo 12 de {agenda!.length} previsões. <Link href="/sanidade/vacinacao?proximas=sim" className="underline">Ver todas as vacinações previstas</Link></p>}
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Evolução do peso dos animais</CardTitle><CardDescription>Peso médio mensal das pesagens registradas no período</CardDescription></CardHeader>
            <CardContent><WeightEvolutionChart data={s.weight_evolution ?? []} height={300} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Animais por categoria</CardTitle></CardHeader>
            <CardContent><DonutChart data={s.by_category ?? []} height={300} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Animais por fazenda</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={s.by_farm ?? []} dataKey="total" horizontal height={300} /></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="rebanho" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Distribuição por faixa de peso</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={(dist ?? []).map((d) => ({ name: d.range_label, total: d.total }))} dataKey="total" color="var(--chart-2)" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>GMD médio por lote</CardTitle><CardDescription>kg/dia no período selecionado</CardDescription></CardHeader>
            <CardContent><SimpleBarChart data={(lotPerf ?? []).filter((l) => l.gmd_kg != null).map((l) => ({ name: farm ? l.lot_code : `${l.lot_code} ${l.farm_name?.split(" ").slice(-1)[0]}`, gmd: Number(l.gmd_kg) }))} dataKey="gmd" decimals={3} unit=" kg/dia" /></CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Indicadores por lote</CardTitle></CardHeader>
            <Table>
              <THead><TR><TH>Lote</TH><TH>Fazenda</TH><TH className="text-right">Cabeças</TH><TH className="text-right">Peso médio</TH><TH className="text-right">GMD</TH></TR></THead>
              <TBody>
                {(lotPerf ?? []).map((l) => (
                  <TR key={`${l.lot_id}-${l.farm_name}`}><TD className="font-medium">{l.lot_code}</TD><TD className="text-muted-foreground">{l.farm_name}</TD>
                    <TD className="text-right">{formatNumber(l.head_count)}</TD><TD className="text-right">{formatKg(l.avg_weight_kg)}</TD><TD className="text-right font-semibold">{formatGmd(l.gmd_kg)}</TD></TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </TabsContent>
        <TabsContent value="confinamento" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Consumo médio no período</CardTitle></CardHeader>
            <CardContent className="flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-lg bg-warning/20 text-warning-foreground"><Wheat className="size-6" /></div>
              <div><p className="text-3xl font-semibold">{s.avg_consumption_kg_head_day != null ? `${formatNumber(s.avg_consumption_kg_head_day, 1, 2)} kg` : "—"}</p>
                <p className="text-sm text-muted-foreground">matéria natural por cabeça/dia (tratos do período)</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>GMD por lote de confinamento ativo</CardTitle></CardHeader>
            <CardContent><SimpleBarChart data={(feedlots ?? []).map((l) => ({ name: l.code, gmd: Number(l.gmd_kg ?? 0) }))} dataKey="gmd" decimals={3} unit=" kg/dia" height={200} /></CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Confinamentos ativos</CardTitle></CardHeader>
            <Table>
              <THead><TR><TH>Lote</TH><TH>Curral</TH><TH>Fazenda</TH><TH className="text-right">Cabeças</TH><TH className="text-right">Peso médio</TH><TH className="text-right">GMD</TH><TH className="text-right">Dias de cocho</TH><TH className="text-right">Consumo</TH></TR></THead>
              <TBody>
                {(feedlots ?? []).map((l) => (
                  <TR key={l.id}>
                    <TD><Link className="font-semibold text-primary hover:underline" href={`/confinamento/lotes/${l.id}`}>{l.code}</Link></TD><TD>{l.pen_code}</TD><TD className="text-muted-foreground">{l.farm_name}</TD>
                    <TD className="text-right">{formatNumber(l.active_heads)}</TD><TD className="text-right">{formatKg(l.avg_current_weight_kg)}</TD><TD className="text-right font-semibold">{formatGmd(l.gmd_kg)}</TD>
                    <TD className="text-right">{formatNumber(l.avg_days_on_feed, 0, 1)}</TD><TD className="text-right">{l.avg_consumption_kg_head_day ? `${formatNumber(l.avg_consumption_kg_head_day, 1, 2)} kg/cab/dia` : "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
      <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground"><Info className="size-3.5" /> Indicadores calculados no banco a partir dos registros efetivos. Fórmulas documentadas em docs/INDICADORES.md.</p>
    </>
  );
}
