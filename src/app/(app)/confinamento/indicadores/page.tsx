import type { Metadata } from "next";
import Link from "next/link";
import { Users, Warehouse, TrendingUp, CalendarDays, Wheat, Gauge } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { StatCard } from "@/components/app/stat-card";
import { SimpleBarChart } from "@/components/charts/charts";
import { OccupancyBar } from "../occupancy-bar";
import { formatDate, formatGmd, formatKg, formatNumber, formatPct } from "@/lib/format";

export const metadata: Metadata = { title: "Indicadores do confinamento" };

const wavg = (rows: { w: number; v: number | null }[]) => {
  const valid = rows.filter((r) => r.v !== null && r.w > 0);
  const tw = valid.reduce((a, r) => a + r.w, 0);
  return tw ? valid.reduce((a, r) => a + r.w * Number(r.v), 0) / tw : null;
};

/** US-020: GMD, dias de cocho, peso médio e consumo médio por lote de confinamento. */
export default async function FeedlotIndicatorsPage({ searchParams }: PageProps<"/confinamento/indicadores">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const status = sp(params, "status") ?? "ativo";
  let q = supabase.from("v_feedlot_lot_indicators").select("*").in("farm_id", session.scopeFarmIds);
  if (status !== "todos") q = q.eq("status", status);
  const [{ data: lots }, { data: pens }, { data: settings }] = await Promise.all([
    q.order("start_date", { ascending: false }),
    supabase.from("v_pen_occupancy").select("*").in("farm_id", session.scopeFarmIds).eq("active", true).order("code"),
    supabase.from("tenant_settings").select("settings").maybeSingle(),
  ]);
  const L = lots ?? [];
  const heads = (l: (typeof L)[number]) => (l.status === "ativo" ? l.active_heads ?? 0 : l.total_heads ?? 0);
  const totalHeads = L.reduce((a, l) => a + heads(l), 0);
  const gmd = wavg(L.map((l) => ({ w: heads(l), v: l.gmd_kg })));
  const days = wavg(L.map((l) => ({ w: heads(l), v: l.status === "ativo" ? l.avg_days_on_feed : l.lot_days })));
  const weight = wavg(L.map((l) => ({ w: heads(l), v: l.avg_current_weight_kg })));
  const cons = wavg(L.map((l) => ({ w: heads(l), v: l.avg_consumption_kg_head_day })));
  const cap = (pens ?? []).reduce((a, p) => a + (p.capacity ?? 0), 0);
  const occ = (pens ?? []).reduce((a, p) => a + (p.occupied ?? 0), 0);
  const target = Number((settings?.settings as Record<string, number> | null)?.gmd_meta_confinamento_kg ?? 0) || null;
  return (
    <>
      <PageHeader title="Indicadores do confinamento" description="Calculados a partir das entradas, pesagens e tratos registrados. Médias gerais ponderadas pelo número de cabeças de cada lote." />
      <Card className="mb-6">
        <FilterBar basePath="/confinamento/indicadores" hasFilters={status !== "ativo"}>
          <FilterField label="Lotes" className="sm:w-44"><NativeSelect name="status" defaultValue={status}><option value="ativo">Ativos</option><option value="encerrado">Encerrados</option><option value="todos">Todos</option></NativeSelect></FilterField>
        </FilterBar>
      </Card>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Animais" value={formatNumber(totalHeads)} icon={Users} hint={`${L.length} lote(s)`} />
        <StatCard label="GMD médio" value={formatGmd(gmd)} icon={TrendingUp} tone="green" hint={target ? `meta: ${formatGmd(target)}` : undefined} />
        <StatCard label="Dias de cocho" value={formatNumber(days, 0, 1)} icon={CalendarDays} tone="blue" />
        <StatCard label="Peso médio" value={formatKg(weight)} icon={Gauge} />
        <StatCard label="Consumo médio" value={cons ? `${formatNumber(cons, 1, 2)} kg` : "—"} icon={Wheat} tone="amber" hint="por cabeça/dia (MN)" />
        <StatCard label="Ocupação dos currais" value={formatPct(cap ? (occ / cap) * 100 : null)} icon={Warehouse} tone="muted" hint={`${formatNumber(occ)} de ${formatNumber(cap)} vagas`} />
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>GMD por lote</CardTitle><CardDescription>kg/dia desde a entrada</CardDescription></CardHeader>
          <CardContent><SimpleBarChart data={L.map((l) => ({ name: l.code, gmd: Number(l.gmd_kg ?? 0) }))} dataKey="gmd" decimals={3} unit=" kg/dia" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Consumo médio por lote</CardTitle><CardDescription>kg de matéria natural por cabeça/dia</CardDescription></CardHeader>
          <CardContent><SimpleBarChart data={L.map((l) => ({ name: l.code, consumo: Number(l.avg_consumption_kg_head_day ?? 0) }))} dataKey="consumo" decimals={2} unit=" kg" color="var(--chart-4)" /></CardContent></Card>
      </div>
      <Card className="mb-6">
        <CardHeader><CardTitle>Indicadores por lote</CardTitle></CardHeader>
        <Table>
          <THead><TR><TH>Lote</TH><TH>Curral</TH><TH>Início</TH><TH className="text-right">Cabeças</TH><TH className="text-right">Peso entrada</TH><TH className="text-right">Peso atual</TH><TH className="text-right">GMD</TH><TH className="text-right">Dias de cocho</TH><TH className="text-right">Consumo (kg/cab/dia)</TH><TH className="text-right">Total fornecido</TH></TR></THead>
          <TBody>
            {L.map((l) => (
              <TR key={l.id}>
                <TD><Link href={`/confinamento/lotes/${l.id}`} className="font-semibold text-primary hover:underline">{l.code}</Link></TD>
                <TD>{l.pen_code}</TD><TD>{formatDate(l.start_date)}</TD><TD className="text-right">{formatNumber(heads(l))}</TD>
                <TD className="text-right">{formatKg(l.avg_entry_weight_kg)}</TD><TD className="text-right">{formatKg(l.avg_current_weight_kg)}</TD>
                <TD className={`text-right font-semibold ${target && l.gmd_kg && Number(l.gmd_kg) < target ? "text-warning-foreground" : ""}`}>{formatGmd(l.gmd_kg)}</TD>
                <TD className="text-right">{formatNumber(l.status === "ativo" ? l.avg_days_on_feed : l.lot_days, 0, 1)}</TD>
                <TD className="text-right">{formatNumber(l.avg_consumption_kg_head_day, 1, 2)}</TD>
                <TD className="text-right">{formatNumber(Number(l.total_feed_kg) / 1000, 1, 1)} t</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
      <Card>
        <CardHeader><CardTitle>Ocupação por curral</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(pens ?? []).map((p) => (
            <div key={p.id} className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-medium">{p.code} <span className="text-xs text-muted-foreground">· {p.farm_name}{p.active_lot_code ? ` · ${p.active_lot_code}` : " · livre"}</span></p>
              <OccupancyBar occupied={p.occupied ?? 0} capacity={p.capacity ?? 0} />
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
