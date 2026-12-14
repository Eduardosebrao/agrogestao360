import type { Metadata } from "next";
import Link from "next/link";
import { LogOut, Plus, Undo2 } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { StatCard } from "@/components/app/stat-card";
import { ConfirmAction } from "@/components/app/confirm-action";
import { cancelExitAction } from "./actions";
import { addDaysISO, EXIT_TYPE_LABEL, formatDate, formatKg, formatNumber, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Saídas e mortes" };

const TYPE_VARIANT: Record<string, "destructive" | "warning" | "info" | "secondary"> = {
  morte: "destructive", perda: "warning", venda: "info", transferencia: "secondary", outro: "secondary",
};

/** EXT-01: consulta de saídas do rebanho (vendas, mortes, perdas) com estorno. */
export default async function ExitsPage({ searchParams }: PageProps<"/pecuaria/saidas">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const tipo = sp(params, "tipo"), brinco = sp(params, "brinco");
  const de = sp(params, "de") ?? addDaysISO(todayISO(), -365), ate = sp(params, "ate") ?? todayISO();
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);

  let q = supabase.from("v_animal_exits")
    .select("id, animal_id, ear_tag, exit_type, exit_date, cause, destination, weight_kg, lot_code, category_name, farm_id, farm_code", { count: "exact" })
    .in("farm_id", session.scopeFarmIds).gte("exit_date", de).lte("exit_date", ate);
  if (tipo) q = q.eq("exit_type", tipo);
  if (brinco) q = q.ilike("ear_tag", `%${likeTerm(brinco)}%`);
  const totals = supabase.from("v_animal_exits").select("exit_type").in("farm_id", session.scopeFarmIds)
    .gte("exit_date", de).lte("exit_date", ate).limit(1000);
  const [{ data: rows, count }, { data: all }] = await Promise.all([
    q.order("exit_date", { ascending: false }).order("ear_tag").range(from, to),
    totals,
  ]);
  const byType = (all ?? []).reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.exit_type!]: (acc[r.exit_type!] ?? 0) + 1 }), {});
  const filters = { tipo, brinco, de: sp(params, "de"), ate: sp(params, "ate") };
  const canWrite = can(session, "exits.write");
  const multiFarm = session.scopeFarmIds.length > 1;

  return (
    <>
      <PageHeader title="Saídas e mortes" description={`Vendas, mortes e perdas de ${formatDate(de)} a ${formatDate(ate)}.`}
        actions={canWrite && <Link href="/pecuaria/saidas/nova" className={buttonVariants()}><Plus /> Registrar saída</Link>} />
      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Vendas" value={formatNumber(byType.venda ?? 0)} icon={LogOut} tone="blue" hint="animais no período" />
        <StatCard label="Mortes" value={formatNumber(byType.morte ?? 0)} icon={LogOut} tone="amber" hint="animais no período" />
        <StatCard label="Perdas" value={formatNumber(byType.perda ?? 0)} icon={LogOut} tone="muted" hint="desaparecimento, roubo" />
        <StatCard label="Outras saídas" value={formatNumber((byType.transferencia ?? 0) + (byType.outro ?? 0))} icon={LogOut} tone="muted" hint="transferência externa e outros" />
      </section>
      <Card>
        <FilterBar basePath="/pecuaria/saidas" hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Brinco"><Input name="brinco" defaultValue={brinco} /></FilterField>
          <FilterField label="Tipo" className="sm:w-52">
            <NativeSelect name="tipo" defaultValue={tipo ?? ""}>
              <option value="">Todos</option>
              {Object.entries(EXIT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
        </FilterBar>
        {!rows?.length ? (
          <EmptyState icon={LogOut} title="Nenhuma saída no período"
            description="Registre vendas, mortes e perdas para manter o rebanho e o indicador de mortalidade corretos." />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Data</TH><TH>Brinco</TH><TH>Tipo</TH><TH>Causa / destino</TH><TH>Categoria</TH><TH>Lote</TH>
                  {multiFarm && <TH>Fazenda</TH>}<TH className="text-right">Peso</TH><TH />
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id}>
                    <TD>{formatDate(r.exit_date)}</TD>
                    <TD><Link href={`/pecuaria/animais/${r.animal_id}`} className="font-semibold text-primary hover:underline">{r.ear_tag}</Link></TD>
                    <TD><Badge variant={TYPE_VARIANT[r.exit_type ?? ""] ?? "secondary"}>{EXIT_TYPE_LABEL[r.exit_type ?? ""] ?? r.exit_type}</Badge></TD>
                    <TD className="max-w-64 truncate">{r.cause ?? r.destination ?? "—"}</TD>
                    <TD>{r.category_name}</TD>
                    <TD>{r.lot_code ?? "—"}</TD>
                    {multiFarm && <TD className="text-muted-foreground">{r.farm_code}</TD>}
                    <TD className="text-right">{formatKg(r.weight_kg)}</TD>
                    <TD className="text-right">
                      {can(session, "exits.write", r.farm_id) && (
                        <ConfirmAction title={`Estornar a saída do animal ${r.ear_tag}?`} size="sm" variant="ghost" confirmLabel="Estornar"
                          description="Use quando a saída foi lançada por engano. O animal volta a ficar ativo; o registro estornado permanece na auditoria. A permanência no confinamento não é reaberta."
                          onConfirm={cancelExitAction.bind(null, r.id!)}>
                          <Undo2 /> Estornar
                        </ConfirmAction>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/pecuaria/saidas" params={filters} />
          </>
        )}
      </Card>
    </>
  );
}
