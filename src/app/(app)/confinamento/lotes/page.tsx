import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Warehouse } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state";
import { formatDate, formatGmd, formatKg, formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Lotes de confinamento" };

export default async function FeedlotLotsPage({ searchParams }: PageProps<"/confinamento/lotes">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const status = sp(params, "status") ?? "ativo";
  let q = supabase.from("v_feedlot_lot_indicators").select("*").in("farm_id", session.scopeFarmIds);
  if (status !== "todos") q = q.eq("status", status);
  const { data: lots } = await q.order("start_date", { ascending: false });
  return (
    <>
      <PageHeader title="Lotes de confinamento" description="Ciclos produtivos de engorda por curral."
        actions={can(session, "feedlot.manage") && <Link href="/confinamento/lotes/novo" className={buttonVariants()}><Plus /> Novo lote</Link>} />
      <Card>
        <FilterBar basePath="/confinamento/lotes" hasFilters={status !== "ativo"}>
          <FilterField label="Situação" className="sm:w-44">
            <NativeSelect name="status" defaultValue={status}><option value="ativo">Ativos</option><option value="encerrado">Encerrados</option><option value="todos">Todos</option></NativeSelect>
          </FilterField>
        </FilterBar>
        {!lots?.length ? <EmptyState icon={Warehouse} title="Nenhum lote de confinamento" description="Crie um lote vinculado a um curral para iniciar um ciclo." /> : (
          <Table>
            <THead><TR><TH>Lote</TH><TH>Curral</TH><TH>Fazenda</TH><TH>Início</TH><TH className="text-right">Cabeças</TH><TH className="text-right">Dias de cocho</TH><TH className="text-right">Peso médio</TH><TH className="text-right">GMD</TH><TH className="text-right">Consumo</TH><TH>Status</TH></TR></THead>
            <TBody>
              {lots.map((l) => (
                <TR key={l.id}>
                  <TD><Link href={`/confinamento/lotes/${l.id}`} className="font-semibold text-primary hover:underline">{l.code}</Link></TD>
                  <TD>{l.pen_code}</TD><TD className="text-muted-foreground">{l.farm_name}</TD><TD>{formatDate(l.start_date)}</TD>
                  <TD className="text-right">{formatNumber(l.status === "ativo" ? l.active_heads : l.total_heads)}</TD>
                  <TD className="text-right">{formatNumber(l.status === "ativo" ? l.avg_days_on_feed : l.lot_days, 0, 1)}</TD>
                  <TD className="text-right">{formatKg(l.avg_current_weight_kg)}</TD>
                  <TD className="text-right font-medium">{formatGmd(l.gmd_kg)}</TD>
                  <TD className="text-right">{l.avg_consumption_kg_head_day ? `${formatNumber(l.avg_consumption_kg_head_day, 1, 2)} kg/cab/dia` : "—"}</TD>
                  <TD>{l.status === "ativo" ? <Badge variant="success">Ativo</Badge> : <Badge variant="secondary">Encerrado em {formatDate(l.end_date)}</Badge>}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
