import type { Metadata } from "next";
import Link from "next/link";
import { Layers, Plus } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { formatKg, formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Lotes" };

export default async function LotsPage({ searchParams }: PageProps<"/pecuaria/lotes">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const q = sp(params, "q");
  const status = sp(params, "status") ?? "ativos";
  let query = supabase.from("v_lot_summary").select("*").in("farm_id", session.scopeFarmIds);
  if (q) query = query.or(`code.ilike.%${likeTerm(q)}%,name.ilike.%${likeTerm(q)}%`);
  if (status === "ativos") query = query.eq("active", true);
  if (status === "inativos") query = query.eq("active", false);
  const { data: lots } = await query.order("farm_name").order("code");
  const canWrite = can(session, "lots.write");
  const multiFarm = session.scopeFarmIds.length > 1;
  return (
    <>
      <PageHeader title="Lotes de manejo" description="Agrupamento de animais para facilitar o manejo."
        actions={canWrite && <Link href="/pecuaria/lotes/novo" className={buttonVariants()}><Plus /> Novo lote</Link>} />
      <Card>
        <FilterBar basePath="/pecuaria/lotes" hasFilters={Boolean(q) || status !== "ativos"}>
          <FilterField label="Código ou nome" className="sm:w-64"><Input name="q" defaultValue={q} /></FilterField>
          <FilterField label="Situação" className="sm:w-40">
            <NativeSelect name="status" defaultValue={status}>
              <option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option>
            </NativeSelect>
          </FilterField>
        </FilterBar>
        {!lots?.length ? (
          <EmptyState icon={Layers} title="Nenhum lote encontrado" description="Crie lotes para agrupar os animais por manejo."
            action={canWrite && <Link href="/pecuaria/lotes/novo" className={buttonVariants()}><Plus /> Criar lote</Link>} />
        ) : (
          <Table>
            <THead><TR><TH>Código</TH><TH>Nome</TH>{multiFarm && <TH>Fazenda</TH>}<TH>Categoria</TH><TH className="text-right">Cabeças</TH><TH className="text-right">Peso médio</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {lots.map((l) => (
                <TR key={l.id}>
                  <TD><Link href={`/pecuaria/lotes/${l.id}`} className="font-semibold text-primary hover:underline">{l.code}</Link></TD>
                  <TD>{l.name ?? "—"}</TD>
                  {multiFarm && <TD className="text-muted-foreground">{l.farm_name}</TD>}
                  <TD>{l.category_name ?? <span className="text-muted-foreground">Mista</span>}</TD>
                  <TD className="text-right font-medium">{formatNumber(l.head_count)}</TD>
                  <TD className="text-right">{formatKg(l.avg_weight_kg)}</TD>
                  <TD><ActiveBadge active={!!l.active} /></TD>
                  <TD className="whitespace-nowrap text-right"><Link href={`/pecuaria/lotes/${l.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Detalhes</Link>
                    {can(session, "records.delete", l.farm_id) && <DeleteRecordButton compact entity="lot" id={l.id!} label={l.code ?? ""} details="Só é possível excluir lotes sem animais ativos. O histórico de movimentações e pesagens já feitas continua preservado." />}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
