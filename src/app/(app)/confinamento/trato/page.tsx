import type { Metadata } from "next";
import Link from "next/link";
import { Utensils } from "lucide-react";
import { requireSession, farmsWith, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getDiets, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { FeedingForm } from "./feeding-form";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { formatDate, formatKg, formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Trato" };

/** US-019: registro e consulta do trato diário. */
export default async function FeedingPage({ searchParams }: PageProps<"/confinamento/trato">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const lote = sp(params, "lote"), de = sp(params, "de"), ate = sp(params, "ate");
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);
  const writeFarms = farmsWith(session, "feeding.write").map((f) => f.id);
  let q = supabase.from("feedings").select("id, farm_id, feeding_date, meal_number, quantity_kg, head_count, leftover_kg, notes, lot:feedlot_lots!feedings_lot_fk(id, code), diet:diets(name)", { count: "exact" })
    .in("farm_id", session.scopeFarmIds).is("deleted_at", null);
  if (lote) q = q.eq("feedlot_lot_id", lote);
  if (de) q = q.gte("feeding_date", de);
  if (ate) q = q.lte("feeding_date", ate);
  const [{ data: rows, count }, { data: lots }, diets] = await Promise.all([
    q.order("feeding_date", { ascending: false }).order("meal_number", { ascending: false }).range(from, to),
    supabase.from("v_feedlot_lot_indicators").select("id, code, diet_id, active_heads, start_date, farm_name, farm_id, status").in("farm_id", session.scopeFarmIds).order("code"),
    getDiets(supabase),
  ]);
  const activeLots = (lots ?? []).filter((l) => l.status === "ativo" && writeFarms.includes(l.farm_id!) && (l.active_heads ?? 0) > 0);
  const filters = { lote, de, ate };
  return (
    <>
      <PageHeader title="Trato diário" description="Registro da alimentação fornecida aos lotes de confinamento." />
      {activeLots.length > 0 && (
        <Card className="mb-6">
          <CardHeader><CardTitle>Registrar trato</CardTitle></CardHeader>
          <CardContent><FeedingForm lots={activeLots as never} diets={diets} initialLot={activeLots.some((l) => l.id === lote) ? lote : undefined} /></CardContent>
        </Card>
      )}
      <Card>
        <FilterBar basePath="/confinamento/trato" hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Lote de confinamento"><NativeSelect name="lote" defaultValue={lote ?? ""}><option value="">Todos</option>{(lots ?? []).map((l) => <option key={l.id} value={l.id!}>{l.code}</option>)}</NativeSelect></FilterField>
          <FilterField label="De" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
        </FilterBar>
        {!rows?.length ? <EmptyState icon={Utensils} title="Nenhum trato encontrado" /> : (
          <>
            <Table>
              <THead><TR><TH>Data</TH><TH>Lote</TH><TH>Trato</TH><TH>Dieta</TH><TH className="text-right">Quantidade</TH><TH className="text-right">Cabeças</TH><TH className="text-right">kg/cabeça</TH><TH className="text-right">Sobra</TH><TH /></TR></THead>
              <TBody>
                {rows.map((f) => {
                  const lot = f.lot as unknown as { id: string; code: string } | null;
                  return (
                    <TR key={f.id}>
                      <TD>{formatDate(f.feeding_date)}</TD>
                      <TD>{lot && <Link className="text-primary hover:underline" href={`/confinamento/lotes/${lot.id}`}>{lot.code}</Link>}</TD>
                      <TD>{f.meal_number}º</TD><TD>{(f.diet as unknown as { name: string } | null)?.name}</TD>
                      <TD className="text-right font-medium">{formatKg(f.quantity_kg)}</TD><TD className="text-right">{formatNumber(f.head_count)}</TD>
                      <TD className="text-right">{formatNumber(Number(f.quantity_kg) / f.head_count, 1, 2)}</TD><TD className="text-right">{formatKg(f.leftover_kg)}</TD>
                      <TD className="text-right">{can(session, "records.delete", f.farm_id) && (
                        <DeleteRecordButton compact entity="feeding" id={f.id} label={`de ${formatDate(f.feeding_date)} (${lot?.code ?? ""}, ${f.meal_number}º trato)`} />
                      )}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/confinamento/trato" params={filters} />
          </>
        )}
      </Card>
    </>
  );
}
