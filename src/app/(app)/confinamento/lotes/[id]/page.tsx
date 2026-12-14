import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Utensils, Scale, TrendingUp, CalendarDays, Wheat, Users } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState } from "@/components/app/empty-state";
import { OccupancyBar } from "../../occupancy-bar";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { AddAnimalsForm, CloseLotButton, RemoveAnimalButton } from "./lot-actions";
import { formatDate, formatGmd, formatKg, formatNumber, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Lote de confinamento" };

/** US-018/019/020: animais do lote, tratos e indicadores do confinamento. */
export default async function FeedlotLotPage({ params }: PageProps<"/confinamento/lotes/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: lot } = await supabase.from("v_feedlot_lot_indicators").select("*").eq("id", id).maybeSingle();
  if (!lot) notFound();
  const [{ data: members }, { data: feeds }, { data: pen }] = await Promise.all([
    supabase.from("feedlot_animals").select("id, entry_date, entry_weight_kg, exit_date, exit_weight_kg, animal:animals!feedlot_animals_animal_fk(id, ear_tag, last_weight_kg, last_weighing_at, category_id)").eq("feedlot_lot_id", id).is("deleted_at", null).order("exit_date", { nullsFirst: true }).order("entry_date"),
    supabase.from("feedings").select("id, feeding_date, meal_number, quantity_kg, head_count, leftover_kg, diet:diets(name)").eq("feedlot_lot_id", id).is("deleted_at", null).order("feeding_date", { ascending: false }).order("meal_number", { ascending: false }).limit(60),
    supabase.from("v_pen_occupancy").select("occupied, capacity").eq("id", lot.pen_id!).maybeSingle(),
  ]);
  const active = lot.status === "ativo";
  const canEntry = active && can(session, "feedlot.entry", lot.farm_id);
  let candidates: unknown[] = [];
  let lots: Awaited<ReturnType<typeof getLots>> = [];
  if (canEntry) {
    const { data } = await supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg, active_feedlot_lot_id")
      .eq("farm_id", lot.farm_id!).eq("status", "ativo").is("active_feedlot_lot_id", null).order("ear_tag").limit(5000);
    candidates = data ?? [];
    lots = await getLots(supabase, [lot.farm_id!], false);
  }
  const free = Math.max(0, (pen?.capacity ?? 0) - (pen?.occupied ?? 0));
  const today = todayISO();

  return (
    <>
      <PageHeader title={`Lote de confinamento ${lot.code}`}
        description={<span className="flex flex-wrap items-center gap-2">Curral {lot.pen_code} · {lot.farm_name} · início {formatDate(lot.start_date)}
          {lot.diet_name && <> · dieta {lot.diet_name}</>}
          {active ? <Badge variant="success">Ativo</Badge> : <Badge variant="secondary">Encerrado em {formatDate(lot.end_date)}</Badge>}</span>}
        breadcrumbs={[{ label: "Lotes de confinamento", href: "/confinamento/lotes" }, { label: lot.code ?? "" }]}
        actions={<>
          {active && can(session, "feeding.write", lot.farm_id) && <Link href={`/confinamento/trato?lote=${lot.id}`} className={buttonVariants()}><Utensils /> Registrar trato</Link>}
          {active && can(session, "feedlot.manage", lot.farm_id) && <CloseLotButton id={lot.id!} code={lot.code!} startDate={lot.start_date!} heads={lot.active_heads ?? 0} />}
          {can(session, "records.delete", lot.farm_id) && (
            <DeleteRecordButton entity="feedlot_lot" id={lot.id!} label={lot.code ?? ""} redirectTo="/confinamento/lotes"
              details="Os animais incluídos neste lote e os tratos registrados também deixam de aparecer, e o curral fica livre. Os animais continuam no rebanho. Para terminar um ciclo real, use Encerrar lote." />
          )}
        </>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Animais" value={formatNumber(active ? lot.active_heads : lot.total_heads)} icon={Users} hint={active ? `${formatNumber(lot.total_heads)} no total do ciclo` : "no ciclo"} />
        <StatCard label="GMD" value={formatGmd(lot.gmd_kg)} icon={TrendingUp} tone="green" hint="desde a entrada" />
        <StatCard label="Dias de cocho (média)" value={formatNumber(active ? lot.avg_days_on_feed : lot.lot_days, 0, 1)} icon={CalendarDays} tone="blue" />
        <StatCard label="Peso médio atual" value={formatKg(lot.avg_current_weight_kg)} icon={Scale} hint={`entrada: ${formatKg(lot.avg_entry_weight_kg)}`} />
        <StatCard label="Consumo médio" value={lot.avg_consumption_kg_head_day ? `${formatNumber(lot.avg_consumption_kg_head_day, 1, 2)} kg` : "—"} icon={Wheat} tone="amber" hint="por cabeça/dia (MN)" />
        <StatCard label="Total fornecido" value={`${formatNumber(Number(lot.total_feed_kg) / 1000, 1, 1)} t`} icon={Utensils} tone="muted" hint={`${formatNumber(lot.feeding_days)} dias com trato`} />
      </div>
      {active && pen && <Card className="mb-6 p-4"><p className="mb-2 text-sm font-medium">Ocupação do curral {lot.pen_code}</p><OccupancyBar occupied={pen.occupied ?? 0} capacity={pen.capacity ?? 0} /></Card>}

      <Tabs defaultValue="animais">
        <TabsList>
          <TabsTrigger value="animais">Animais ({members?.length ?? 0})</TabsTrigger>
          {canEntry && <TabsTrigger value="entrada">Inserir animais</TabsTrigger>}
          <TabsTrigger value="trato">Tratos</TabsTrigger>
        </TabsList>
        <TabsContent value="animais">
          <Card>
            {!members?.length ? <EmptyState title="Nenhum animal no lote" description="Use a aba Inserir animais para incluir animais com o peso de entrada." /> : (
              <Table>
                <THead><TR><TH>Brinco</TH><TH>Entrada</TH><TH className="text-right">Peso entrada</TH><TH className="text-right">Peso atual</TH><TH className="text-right">Ganho</TH><TH className="text-right">Dias</TH><TH className="text-right">GMD</TH><TH>Saída</TH><TH /></TR></THead>
                <TBody>
                  {members.map((m) => {
                    const a = m.animal as unknown as { id: string; ear_tag: string; last_weight_kg: number | null };
                    const current = m.exit_weight_kg ?? a.last_weight_kg ?? m.entry_weight_kg;
                    const end = m.exit_date ?? today;
                    const days = Math.round((new Date(end).getTime() - new Date(m.entry_date).getTime()) / 86400000);
                    const gain = Number(current) - Number(m.entry_weight_kg);
                    return (
                      <TR key={m.id} className={m.exit_date ? "opacity-60" : ""}>
                        <TD><Link className="font-medium text-primary hover:underline" href={`/pecuaria/animais/${a.id}`}>{a.ear_tag}</Link></TD>
                        <TD>{formatDate(m.entry_date)}</TD>
                        <TD className="text-right">{formatKg(m.entry_weight_kg)}</TD>
                        <TD className="text-right font-medium">{formatKg(current)}</TD>
                        <TD className="text-right">{formatKg(gain)}</TD>
                        <TD className="text-right">{formatNumber(days)}</TD>
                        <TD className="text-right">{days > 0 && gain !== 0 ? formatGmd(gain / days) : "—"}</TD>
                        <TD>{m.exit_date ? formatDate(m.exit_date) : <Badge variant="info">No lote</Badge>}</TD>
                        <TD className="text-right">{!m.exit_date && canEntry && <RemoveAnimalButton id={m.id} earTag={a.ear_tag} entryDate={m.entry_date} />}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        {canEntry && (
          <TabsContent value="entrada">
            <Card>
              <CardHeader><CardTitle>Inserir animais no confinamento</CardTitle><CardDescription>Somente animais ativos da fazenda que não estejam em outro lote de confinamento.</CardDescription></CardHeader>
              <CardContent><AddAnimalsForm lotId={lot.id!} startDate={lot.start_date!} animals={candidates as never} lots={lots} freeSlots={free} /></CardContent>
            </Card>
          </TabsContent>
        )}
        <TabsContent value="trato">
          <Card>
            {!feeds?.length ? <EmptyState icon={Utensils} title="Nenhum trato registrado" /> : (
              <Table>
                <THead><TR><TH>Data</TH><TH>Trato nº</TH><TH>Dieta</TH><TH className="text-right">Quantidade</TH><TH className="text-right">Cabeças</TH><TH className="text-right">kg/cabeça</TH><TH className="text-right">Sobra</TH><TH /></TR></THead>
                <TBody>
                  {feeds.map((f) => (
                    <TR key={f.id}>
                      <TD>{formatDate(f.feeding_date)}</TD><TD>{f.meal_number}º</TD><TD>{(f.diet as unknown as { name: string } | null)?.name}</TD>
                      <TD className="text-right font-medium">{formatKg(f.quantity_kg)}</TD><TD className="text-right">{formatNumber(f.head_count)}</TD>
                      <TD className="text-right">{formatNumber(Number(f.quantity_kg) / f.head_count, 1, 2)}</TD><TD className="text-right">{formatKg(f.leftover_kg)}</TD>
                      <TD className="text-right">{can(session, "records.delete", lot.farm_id) && (
                        <DeleteRecordButton compact entity="feeding" id={f.id} label={`de ${formatDate(f.feeding_date)} (${f.meal_number}º trato)`} />
                      )}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
            <p className="border-t px-4 py-2 text-xs text-muted-foreground">Exibindo os 60 registros mais recentes.</p>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
