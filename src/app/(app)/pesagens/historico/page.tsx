import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Scale } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { DeleteWeighingButton } from "./delete-button";
import { formatDateTime, formatKg, WEIGHING_SOURCE_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Histórico de pesagens" };

/** US-013: histórico cronológico de pesagens. */
export default async function WeighingHistoryPage({ searchParams }: PageProps<"/pesagens/historico">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const brinco = sp(params, "brinco"), lot = sp(params, "lote"), origem = sp(params, "origem"), de = sp(params, "de"), ate = sp(params, "ate");
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);
  let animalIds: string[] | null = null;
  if (brinco) {
    const { data } = await supabase.from("animals").select("id").in("farm_id", session.scopeFarmIds).or(`ear_tag.ilike.%${likeTerm(brinco)}%,rfid.ilike.%${likeTerm(brinco)}%`).limit(200);
    animalIds = (data ?? []).map((a) => a.id);
  }
  let q = supabase.from("weighings")
    .select("id, weight_kg, weighed_at, source, notes, farm_id, animal:animals!weighings_animal_fk(id, ear_tag), lot:lots!weighings_lot_fk(code)", { count: "exact" })
    .in("farm_id", session.scopeFarmIds).is("deleted_at", null);
  if (animalIds) q = q.in("animal_id", animalIds.length ? animalIds : ["00000000-0000-0000-0000-000000000000"]);
  if (lot) q = q.eq("lot_id", lot);
  if (origem) q = q.eq("source", origem);
  if (de) q = q.gte("weighed_at", `${de}T00:00:00-03:00`);
  if (ate) q = q.lte("weighed_at", `${ate}T23:59:59-03:00`);
  const [{ data: rows, count }, lots] = await Promise.all([
    q.order("weighed_at", { ascending: false }).range(from, to),
    getLots(supabase, session.scopeFarmIds, false),
  ]);
  const filters = { brinco, lote: lot, origem, de, ate };
  const farmName = new Map(session.farms.map((f) => [f.id, f.code]));
  return (
    <>
      <PageHeader title="Histórico de pesagens" description="Todas as pesagens registradas, em ordem cronológica."
        actions={can(session, "weighings.write") && <Link href="/pesagens/nova" className={buttonVariants()}><Plus /> Nova pesagem</Link>} />
      <Card>
        <FilterBar basePath="/pesagens/historico" hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Brinco ou RFID"><Input name="brinco" defaultValue={brinco} /></FilterField>
          <FilterField label="Lote">
            <NativeSelect name="lote" defaultValue={lot ?? ""}><option value="">Todos</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Origem" className="sm:w-44">
            <NativeSelect name="origem" defaultValue={origem ?? ""}><option value="">Todas</option>
              {Object.entries(WEIGHING_SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
        </FilterBar>
        {!rows?.length ? <EmptyState icon={Scale} title="Nenhuma pesagem encontrada" /> : (
          <>
            <Table>
              <THead><TR><TH>Data/hora</TH><TH>Animal</TH><TH>Lote</TH><TH>Fazenda</TH><TH className="text-right">Peso</TH><TH>Origem</TH><TH>Observação</TH><TH /></TR></THead>
              <TBody>
                {rows.map((w) => {
                  const animal = w.animal as unknown as { id: string; ear_tag: string } | null;
                  return (
                    <TR key={w.id}>
                      <TD className="whitespace-nowrap">{formatDateTime(w.weighed_at)}</TD>
                      <TD>{animal && <Link href={`/pecuaria/animais/${animal.id}`} className="font-medium text-primary hover:underline">{animal.ear_tag}</Link>}</TD>
                      <TD>{(w.lot as unknown as { code: string } | null)?.code ?? "—"}</TD>
                      <TD className="text-muted-foreground">{farmName.get(w.farm_id)}</TD>
                      <TD className="text-right font-semibold">{formatKg(w.weight_kg)}</TD>
                      <TD><Badge variant={w.source === "simulador" ? "simulation" : "secondary"}>{WEIGHING_SOURCE_LABEL[w.source] ?? w.source}</Badge></TD>
                      <TD className="max-w-48 truncate text-muted-foreground">{w.notes ?? ""}</TD>
                      <TD className="text-right">{can(session, "weighings.delete", w.farm_id) && <DeleteWeighingButton id={w.id} label={`de ${formatKg(w.weight_kg)} (${animal?.ear_tag})`} />}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/pesagens/historico" params={filters} />
          </>
        )}
      </Card>
    </>
  );
}
