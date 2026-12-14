import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState } from "@/components/app/empty-state";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { LotForm } from "../lot-form";
import { formatDate, formatKg, formatNumber, SEX_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Lote" };

export default async function LotPage({ params }: PageProps<"/pecuaria/lotes/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: lot } = await supabase.from("lots").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!lot) notFound();
  const [{ data: summary }, { data: animals }, { data: moves }, categories] = await Promise.all([
    supabase.from("v_lot_summary").select("head_count, avg_weight_kg, farm_name").eq("id", id).maybeSingle(),
    supabase.from("v_animals").select("id, ear_tag, sex, category_name, last_weight_kg, last_weighing_at").eq("lot_id", id).eq("status", "ativo").order("ear_tag").limit(500),
    supabase.from("animal_movements").select("id, movement_date, from_lot_id, to_lot_id, animal_id, reason").or(`from_lot_id.eq.${id},to_lot_id.eq.${id}`).order("movement_date", { ascending: false }).limit(20),
    getCategories(supabase),
  ]);
  const { data: lotNames } = await supabase.from("lots").select("id, code").eq("farm_id", lot.farm_id);
  const lotCode = new Map((lotNames ?? []).map((l) => [l.id, l.code]));
  const animalIds = [...new Set((moves ?? []).map((m) => m.animal_id))];
  const { data: moveAnimals } = animalIds.length ? await supabase.from("animals").select("id, ear_tag").in("id", animalIds) : { data: [] };
  const tag = new Map((moveAnimals ?? []).map((a) => [a.id, a.ear_tag]));
  const editable = can(session, "lots.write", lot.farm_id);
  const farm = session.farms.find((f) => f.id === lot.farm_id);
  return (
    <>
      <PageHeader title={`Lote ${lot.code}`} description={`${lot.name ?? ""} · ${summary?.farm_name ?? ""}`}
        breadcrumbs={[{ label: "Lotes", href: "/pecuaria/lotes" }, { label: lot.code }]}
        actions={<>
          {can(session, "records.delete", lot.farm_id) && <DeleteRecordButton entity="lot" id={lot.id} label={lot.code} redirectTo="/pecuaria/lotes" details="Só é possível excluir lotes sem animais ativos. O histórico de movimentações e pesagens já feitas continua preservado." />}
          {can(session, "movements.write", lot.farm_id) && (
            <Link href={`/pecuaria/movimentacoes/nova?origem=${lot.id}`} className={buttonVariants()}><ArrowLeftRight /> Movimentar animais deste lote</Link>
          )}
        </>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Cabeças" value={formatNumber(summary?.head_count ?? 0)} />
        <StatCard label="Peso médio (último peso)" value={formatKg(summary?.avg_weight_kg)} tone="green" />
        <StatCard label="Movimentações recentes" value={formatNumber(moves?.length ?? 0)} tone="blue" hint="últimas 20" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader><CardTitle>Dados do lote</CardTitle></CardHeader>
          <CardContent><LotForm farms={farm ? [farm] : []} categories={categories} lot={lot} readOnly={!editable} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Animais no lote</CardTitle></CardHeader>
          {!animals?.length ? <EmptyState title="Lote vazio" description="Use Movimentações para incluir animais neste lote." /> : (
            <div className="max-h-[480px] overflow-y-auto">
              <Table>
                <THead><TR><TH>Brinco</TH><TH>Sexo</TH><TH>Categoria</TH><TH className="text-right">Último peso</TH><TH>Em</TH></TR></THead>
                <TBody>
                  {animals.map((a) => (
                    <TR key={a.id}>
                      <TD><Link href={`/pecuaria/animais/${a.id}`} className="font-medium text-primary hover:underline">{a.ear_tag}</Link></TD>
                      <TD>{SEX_LABEL[a.sex ?? ""]}</TD><TD>{a.category_name}</TD>
                      <TD className="text-right">{formatKg(a.last_weight_kg)}</TD><TD className="text-muted-foreground">{formatDate(a.last_weighing_at)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>Movimentações recentes envolvendo este lote</CardTitle></CardHeader>
        {!moves?.length ? <EmptyState title="Sem movimentações" /> : (
          <Table>
            <THead><TR><TH>Data</TH><TH>Animal</TH><TH>Origem</TH><TH>Destino</TH><TH>Motivo</TH></TR></THead>
            <TBody>
              {moves.map((m) => (
                <TR key={m.id}>
                  <TD>{formatDate(m.movement_date)}</TD>
                  <TD><Link className="text-primary hover:underline" href={`/pecuaria/animais/${m.animal_id}`}>{tag.get(m.animal_id)}</Link></TD>
                  <TD>{m.from_lot_id ? lotCode.get(m.from_lot_id) : "Sem lote"}</TD>
                  <TD>{m.to_lot_id ? lotCode.get(m.to_lot_id) : "Sem lote"}</TD>
                  <TD>{m.reason ?? "—"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
