import type { Metadata } from "next";
import { Scale, TrendingUp, Weight, Users } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { StatCard } from "@/components/app/stat-card";
import { WeightEvolutionChart, SimpleBarChart } from "@/components/charts/charts";
import { addDaysISO, formatGmd, formatKg, formatNumber, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Indicadores de pesagem" };

type Summary = { avg_weight_kg: number | null; gmd_kg: number | null; gmd_sample: number; weighed_animals: number; total_animals: number;
  weight_evolution: { month: string; avg_weight_kg: number; weighings: number }[] };

/** US-013: evolução, ganho de peso, GMD e médias por lote. */
export default async function WeighingIndicatorsPage({ searchParams }: PageProps<"/pesagens/indicadores">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const de = sp(params, "de") ?? addDaysISO(todayISO(), -365);
  const ate = sp(params, "ate") ?? todayISO();
  const lot = sp(params, "lote"), cat = sp(params, "categoria");
  const farmArg = session.activeFarmId as string;
  const [{ data: summary }, { data: lotRows }, { data: dist }, lots, categories] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_farm_id: farmArg, p_start: de, p_end: ate, p_lot_id: lot as string, p_category_id: cat as string }),
    supabase.rpc("weighing_lot_indicators", { p_farm_id: farmArg, p_start: de, p_end: ate, p_lot_id: lot as string, p_category_id: cat as string }),
    supabase.rpc("weight_distribution", { p_farm_id: farmArg, p_lot_id: lot as string, p_category_id: cat as string }),
    getLots(supabase, session.scopeFarmIds, false),
    getCategories(supabase),
  ]);
  const s = (summary ?? {}) as unknown as Summary;
  const histogram = (dist ?? []).map((d) => ({ name: d.range_label, total: d.total }));
  const totalWeighings = (lotRows ?? []).reduce((acc, r) => acc + (r.weighings ?? 0), 0);
  const multiFarm = session.scopeFarmIds.length > 1;
  const filters = { de, ate, lote: lot, categoria: cat };

  return (
    <>
      <PageHeader title="Indicadores de pesagem" description="Evolução de peso, ganho médio diário (GMD) e médias por lote, calculados a partir das pesagens registradas." />
      <Card className="mb-6">
        <FilterBar basePath="/pesagens/indicadores" hasFilters={Boolean(sp(params, "de") || sp(params, "ate") || lot || cat)}>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={filters.de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={filters.ate} /></FilterField>
          <FilterField label="Lote"><NativeSelect name="lote" defaultValue={lot ?? ""}><option value="">Todos</option>{lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}</NativeSelect></FilterField>
          <FilterField label="Categoria" className="sm:w-40"><NativeSelect name="categoria" defaultValue={cat ?? ""}><option value="">Todas</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></FilterField>
        </FilterBar>
      </Card>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Peso médio atual" value={formatKg(s.avg_weight_kg)} icon={Weight} hint={`${formatNumber(s.weighed_animals ?? 0)} animais com peso`} />
        <StatCard label="GMD médio no período" value={formatGmd(s.gmd_kg)} icon={TrendingUp} tone="green" hint={`${formatNumber(s.gmd_sample ?? 0)} animais com 2+ pesagens`} />
        <StatCard label="Pesagens no período" value={formatNumber(totalWeighings)} icon={Scale} tone="blue" />
        <StatCard label="Animais no filtro" value={formatNumber(s.total_animals ?? 0)} icon={Users} tone="amber" />
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Evolução do peso médio</CardTitle><CardDescription>Média mensal das pesagens registradas no período</CardDescription></CardHeader>
          <CardContent><WeightEvolutionChart data={s.weight_evolution ?? []} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Distribuição por faixa de peso</CardTitle><CardDescription>Último peso de cada animal ativo</CardDescription></CardHeader>
          <CardContent><SimpleBarChart data={histogram} dataKey="total" color="var(--chart-2)" /></CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Desempenho por lote</CardTitle><CardDescription>GMD = (último peso − primeiro peso no período) ÷ dias entre as pesagens, média dos animais com 2+ pesagens</CardDescription></CardHeader>
        <Table>
          <THead><TR><TH>Lote</TH>{multiFarm && <TH>Fazenda</TH>}<TH className="text-right">Cabeças</TH><TH className="text-right">Peso médio</TH><TH className="text-right">Ganho médio no período</TH><TH className="text-right">GMD médio</TH><TH className="text-right">Amostra GMD</TH><TH className="text-right">Pesagens</TH></TR></THead>
          <TBody>
            {(lotRows ?? []).map((l) => (
              <TR key={`${l.lot_id}-${l.farm_name}`}>
                <TD className="font-medium">{l.lot_code}</TD>
                {multiFarm && <TD className="text-muted-foreground">{l.farm_name}</TD>}
                <TD className="text-right">{formatNumber(l.head_count)}</TD>
                <TD className="text-right">{formatKg(l.avg_weight_kg)}</TD>
                <TD className="text-right">{formatKg(l.avg_gain_kg)}</TD>
                <TD className="text-right font-semibold">{formatGmd(l.gmd_kg)}</TD>
                <TD className="text-right text-muted-foreground">{formatNumber(l.gmd_sample)}</TD>
                <TD className="text-right text-muted-foreground">{formatNumber(l.weighings)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
