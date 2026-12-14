import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight, Plus, ArrowRight } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Movimentações" };

/** US-010: histórico de movimentações com origem e destino. */
export default async function MovementsPage({ searchParams }: PageProps<"/pecuaria/movimentacoes">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const brinco = sp(params, "brinco");
  const lot = sp(params, "lote");
  const de = sp(params, "de");
  const ate = sp(params, "ate");
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);

  let animalFilter: string[] | null = null;
  if (brinco) {
    const { data } = await supabase.from("animals").select("id").in("farm_id", session.scopeFarmIds).ilike("ear_tag", `%${likeTerm(brinco)}%`).limit(200);
    animalFilter = (data ?? []).map((a) => a.id);
  }
  let query = supabase.from("animal_movements")
    .select("id, movement_date, reason, created_at, farm_id, from:lots!animal_movements_from_fk(code), to:lots!animal_movements_to_fk(code), animal:animals!animal_movements_animal_fk(id, ear_tag)", { count: "exact" })
    .in("farm_id", session.scopeFarmIds).is("deleted_at", null);
  if (animalFilter) query = query.in("animal_id", animalFilter.length ? animalFilter : ["00000000-0000-0000-0000-000000000000"]);
  if (lot) query = query.or(`from_lot_id.eq.${lot},to_lot_id.eq.${lot}`);
  if (de) query = query.gte("movement_date", de);
  if (ate) query = query.lte("movement_date", ate);
  const [{ data: rows, count, error }, lots] = await Promise.all([
    query.order("movement_date", { ascending: false }).order("created_at", { ascending: false }).range(from, to),
    getLots(supabase, session.scopeFarmIds, false),
  ]);
  if (error) console.error(error);
  const filters = { brinco, lote: lot, de, ate };
  const multiFarm = session.scopeFarmIds.length > 1;
  const farmName = new Map(session.farms.map((f) => [f.id, f.name]));
  return (
    <>
      <PageHeader title="Movimentações entre lotes" description="Histórico de transferências com lote de origem, destino e data."
        actions={can(session, "movements.write") && <Link href="/pecuaria/movimentacoes/nova" className={buttonVariants()}><Plus /> Nova movimentação</Link>} />
      <Card>
        <FilterBar basePath="/pecuaria/movimentacoes" hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Brinco"><Input name="brinco" defaultValue={brinco} /></FilterField>
          <FilterField label="Lote (origem ou destino)">
            <NativeSelect name="lote" defaultValue={lot ?? ""}>
              <option value="">Todos</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
        </FilterBar>
        {!rows?.length ? (
          <EmptyState icon={ArrowLeftRight} title="Nenhuma movimentação encontrada" />
        ) : (
          <>
            <Table>
              <THead><TR><TH>Data</TH><TH>Animal</TH><TH>Origem → Destino</TH>{multiFarm && <TH>Fazenda</TH>}<TH>Motivo</TH><TH>Registrado em</TH><TH /></TR></THead>
              <TBody>
                {rows.map((m) => {
                  const animal = m.animal as unknown as { id: string; ear_tag: string } | null;
                  return (
                    <TR key={m.id}>
                      <TD>{formatDate(m.movement_date)}</TD>
                      <TD>{animal && <Link href={`/pecuaria/animais/${animal.id}`} className="font-medium text-primary hover:underline">{animal.ear_tag}</Link>}</TD>
                      <TD>
                        <span className="inline-flex items-center gap-2">
                          <span className="text-muted-foreground">{(m.from as unknown as { code: string } | null)?.code ?? "Sem lote"}</span>
                          <ArrowRight className="size-3.5 text-muted-foreground" />
                          <span className="font-medium">{(m.to as unknown as { code: string } | null)?.code ?? "Sem lote"}</span>
                        </span>
                      </TD>
                      {multiFarm && <TD className="text-muted-foreground">{farmName.get(m.farm_id)}</TD>}
                      <TD>{m.reason ?? "—"}</TD>
                      <TD className="text-muted-foreground">{formatDateTime(m.created_at)}</TD>
                      <TD className="text-right">{can(session, "records.delete", m.farm_id) && (
                        <DeleteRecordButton compact entity="movement" id={m.id} label={`de ${formatDate(m.movement_date)} (${animal?.ear_tag ?? ""})`}
                          details="Apaga apenas este registro do histórico: o animal continua no lote em que está hoje. Para corrigir o lote, faça uma nova movimentação." />
                      )}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/pecuaria/movimentacoes" params={filters} />
          </>
        )}
      </Card>
    </>
  );
}
