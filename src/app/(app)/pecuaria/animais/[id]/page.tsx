import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Scale, ArrowLeftRight, Syringe, LogOut, Users } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState } from "@/components/app/empty-state";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { AnimalWeightChart } from "@/components/charts/charts";
import {
  ANIMAL_STATUS_LABEL, EXIT_TYPE_LABEL, formatDate, formatDateTime, formatGmd, formatKg, formatNumber, ORIGIN_LABEL, SEX_LABEL, WEIGHING_SOURCE_LABEL,
} from "@/lib/format";

export const metadata: Metadata = { title: "Ficha do animal" };

const FIELD_LABELS: Record<string, string> = {
  ear_tag: "Brinco", rfid: "RFID", name: "Nome", sex: "Sexo", category_id: "Categoria", lot_id: "Lote", breed: "Raça",
  coat: "Pelagem", birth_date: "Nascimento", entry_date: "Entrada", origin: "Origem", status: "Status", notes: "Observações",
};

/** US-007 (histórico) e US-008 (auditoria): ficha completa do animal. */
export default async function AnimalPage({ params }: PageProps<"/pecuaria/animais/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: a } = await supabase.from("v_animals").select("*").eq("id", id!).maybeSingle();
  if (!a) notFound();

  const [perf, weighings, movements, health, feedlot, audit, lots, cats, exit, owners] = await Promise.all([
    supabase.from("v_animal_performance").select("*").eq("animal_id", id).maybeSingle(),
    supabase.from("weighings").select("id, weight_kg, weighed_at, source, notes, lot_id").eq("animal_id", id).is("deleted_at", null).order("weighed_at"),
    supabase.from("animal_movements").select("id, movement_date, reason, from_lot_id, to_lot_id, created_at").eq("animal_id", id).is("deleted_at", null).order("movement_date", { ascending: false }),
    supabase.from("v_health_history").select("*").eq("animal_id", id).order("applied_at", { ascending: false }),
    supabase.from("feedlot_animals").select("id, entry_date, entry_weight_kg, exit_date, exit_weight_kg, feedlot_lot_id, feedlot_lots(code)").eq("animal_id", id).is("deleted_at", null).order("entry_date", { ascending: false }),
    supabase.from("audit_logs").select("id, action, changed_fields, old_data, new_data, created_at, user_id").eq("table_name", "animals").eq("record_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("lots").select("id, code").eq("farm_id", a.farm_id!),
    supabase.from("animal_categories").select("id, name"),
    supabase.from("animal_exits").select("exit_type, exit_date, cause, destination, weight_kg, notes").eq("animal_id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("v_animal_owners").select("owner_id, owner_name, share_pct, source").eq("animal_id", id).order("share_pct", { ascending: false }),
  ]);
  const ownerShares = owners.data ?? [];
  const ownSource = ownerShares.some((o) => o.source === "animal");
  const active = a.status === "ativo";
  const lotCode = new Map((lots.data ?? []).map((l) => [l.id, l.code]));
  const catName = new Map((cats.data ?? []).map((c) => [c.id, c.name]));
  const userIds = [...new Set((audit.data ?? []).map((x) => x.user_id).filter(Boolean))] as string[];
  const { data: users } = userIds.length ? await supabase.from("profiles").select("id, full_name").in("id", userIds) : { data: [] };
  const userName = new Map((users ?? []).map((u) => [u.id, u.full_name]));
  const w = weighings.data ?? [];
  const p = perf.data;
  const fmtVal = (k: string, v: unknown) => {
    if (v === null || v === undefined || v === "") return "—";
    if (k === "lot_id") return lotCode.get(String(v)) ?? "—";
    if (k === "category_id") return catName.get(String(v)) ?? "—";
    if (k === "sex") return SEX_LABEL[String(v)] ?? String(v);
    if (k.endsWith("_date")) return formatDate(String(v));
    return String(v);
  };

  return (
    <>
      <PageHeader
        title={`Animal ${a.ear_tag}`}
        description={<span className="flex flex-wrap items-center gap-2">{a.name && <span>{a.name} ·</span>} {a.category_name} · {SEX_LABEL[a.sex ?? ""]} · {a.farm_name}
          {a.active_feedlot_lot_code && <Badge variant="info">Confinado em {a.active_feedlot_lot_code}</Badge>}
          {!active && <Badge variant={a.status === "morto" ? "destructive" : "secondary"}>{ANIMAL_STATUS_LABEL[a.status ?? ""] ?? a.status}</Badge>}</span>}
        breadcrumbs={[{ label: "Animais", href: "/pecuaria/animais" }, { label: a.ear_tag ?? "" }]}
        actions={<>
          {active && can(session, "exits.write", a.farm_id) && <Link href={`/pecuaria/saidas/nova?animal=${a.id}`} className={buttonVariants({ variant: "outline" })}><LogOut /> Registrar saída</Link>}
          {active && can(session, "weighings.write", a.farm_id) && <Link href={`/pesagens/nova?animal=${a.id}`} className={buttonVariants({ variant: "outline" })}><Scale /> Pesar</Link>}
          {active && can(session, "movements.write", a.farm_id) && <Link href={`/pecuaria/movimentacoes/nova?animal=${a.id}`} className={buttonVariants({ variant: "outline" })}><ArrowLeftRight /> Movimentar</Link>}
          {can(session, "records.delete", a.farm_id) && (
            <DeleteRecordButton entity="animal" id={a.id!} label={a.ear_tag ?? ""} redirectTo="/pecuaria/animais"
              details="Pesagens, vacinações, movimentações e demais históricos deste animal também deixam de aparecer. Para venda ou morte, use Registrar saída." />
          )}
          {can(session, "animals.write", a.farm_id) && <Link href={`/pecuaria/animais/${a.id}/editar`} className={buttonVariants()}><Pencil /> Editar</Link>}
        </>}
      />
      {exit.data && (
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 font-semibold"><LogOut className="size-4" /> Saída: {EXIT_TYPE_LABEL[exit.data.exit_type] ?? exit.data.exit_type} em {formatDate(exit.data.exit_date)}</span>
          {exit.data.cause && <span>Causa: {exit.data.cause}</span>}
          {exit.data.destination && <span>Destino: {exit.data.destination}</span>}
          {exit.data.weight_kg && <span>Peso: {formatKg(exit.data.weight_kg)}</span>}
          <Link href="/pecuaria/saidas" className="ml-auto text-primary underline">ver saídas</Link>
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Último peso" value={formatKg(p?.last_weight_kg)} hint={p?.last_weighed_at ? `em ${formatDate(p.last_weighed_at)}` : "Sem pesagens"} icon={Scale} />
        <StatCard label="Ganho total" value={formatKg(p?.total_gain_kg)} hint={p?.days_between ? `em ${formatNumber(p.days_between)} dias` : "Necessárias 2 pesagens"} tone="green" />
        <StatCard label="GMD do período" value={formatGmd(p?.gmd_kg)} hint="(último − primeiro peso) ÷ dias" tone="blue" />
        <StatCard label="Pesagens" value={formatNumber(p?.weighings_count ?? 0)} hint={`Lote atual: ${a.lot_code ?? "sem lote"}`} tone="amber" />
      </div>

      <Tabs defaultValue="dados">
        <TabsList>
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="pesagens">Pesagens ({w.length})</TabsTrigger>
          <TabsTrigger value="movimentacoes">Movimentações ({movements.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="sanidade">Sanidade ({health.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="confinamento">Confinamento ({feedlot.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="auditoria">Auditoria</TabsTrigger>
        </TabsList>

        <TabsContent value="dados">
          <Card><CardContent className="grid gap-x-8 gap-y-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Identificador interno", <code key="id" className="text-xs">{a.id}</code>],
              ["Brinco", a.ear_tag], ["RFID", a.rfid ?? "—"], ["Nome", a.name ?? "—"],
              ["Sexo", SEX_LABEL[a.sex ?? ""]], ["Categoria", a.category_name], ["Lote", a.lot_code ? `${a.lot_code}${a.lot_name ? ` — ${a.lot_name}` : ""}` : "Sem lote"],
              ["Fazenda", a.farm_name], ["Raça", a.breed ?? "—"], ["Pelagem", a.coat ?? "—"],
              ["Nascimento", `${formatDate(a.birth_date)}${a.age_months != null ? ` (${a.age_months} meses)` : ""}`],
              ["Entrada", formatDate(a.entry_date)], ["Origem", ORIGIN_LABEL[a.origin ?? ""] ?? a.origin],
              ["Cadastrado em", formatDateTime(a.created_at)], ["Última atualização", `${formatDateTime(a.updated_at)} · versão ${a.row_version}`],
            ].map(([k, v]) => (
              <div key={String(k)}><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k}</p><p className="mt-0.5 text-sm">{v}</p></div>
            ))}
            {a.notes && <div className="sm:col-span-2 lg:col-span-3"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Observações</p><p className="mt-0.5 text-sm">{a.notes}</p></div>}
          </CardContent></Card>
          <Card className="mt-4">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2"><Users className="size-4" /> Proprietários</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  {!ownerShares.length ? "Nenhum sócio informado para a fazenda nem para o animal."
                    : ownSource ? "Sócios próprios deste animal." : `Segue os sócios da fazenda ${a.farm_name}.`}
                </p>
              </div>
              {can(session, "owners.manage", a.farm_id) && (
                <Link href={`/pecuaria/animais/socios?animais=${a.id}&voltar=${encodeURIComponent(`/pecuaria/animais/${a.id}`)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Users /> Alterar sócios
                </Link>
              )}
            </CardHeader>
            {ownerShares.length > 0 && (
              <CardContent>
                <ul className="divide-y text-sm">
                  {ownerShares.map((o) => (
                    <li key={o.owner_id} className="flex justify-between py-2">
                      <Link href={`/pecuaria/animais?socio=${o.owner_id}`} className="hover:underline">{o.owner_name}</Link>
                      <span className="font-medium">{formatNumber(o.share_pct, 0, 2)}%</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="pesagens" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Evolução de peso</CardTitle></CardHeader>
            <CardContent>
              <AnimalWeightChart data={w.map((x) => ({ date: x.weighed_at, label: formatDate(x.weighed_at).slice(0, 5) + "/" + formatDate(x.weighed_at).slice(8), weight: Number(x.weight_kg) }))} />
            </CardContent>
          </Card>
          <Card>
            {w.length === 0 ? <EmptyState icon={Scale} title="Nenhuma pesagem" description="Registre a primeira pesagem deste animal." /> : (
              <Table>
                <THead><TR><TH>Data</TH><TH className="text-right">Peso</TH><TH className="text-right">Ganho</TH><TH className="text-right">Dias</TH><TH className="text-right">GMD</TH><TH>Lote</TH><TH>Origem</TH></TR></THead>
                <TBody>
                  {[...w].reverse().map((x, i, arr) => {
                    const prev = arr[i + 1];
                    const days = prev ? Math.round((new Date(x.weighed_at).getTime() - new Date(prev.weighed_at).getTime()) / 86400000) : null;
                    const gain = prev ? Number(x.weight_kg) - Number(prev.weight_kg) : null;
                    return (
                      <TR key={x.id}>
                        <TD>{formatDateTime(x.weighed_at)}</TD>
                        <TD className="text-right font-medium">{formatKg(x.weight_kg)}</TD>
                        <TD className={`text-right ${gain !== null && gain < 0 ? "text-destructive" : ""}`}>{gain === null ? "—" : `${gain > 0 ? "+" : ""}${formatKg(gain)}`}</TD>
                        <TD className="text-right">{days ?? "—"}</TD>
                        <TD className="text-right">{days ? formatGmd(gain! / days) : "—"}</TD>
                        <TD>{x.lot_id ? lotCode.get(x.lot_id) : "—"}</TD>
                        <TD><Badge variant={x.source === "simulador" ? "simulation" : "secondary"}>{WEIGHING_SOURCE_LABEL[x.source] ?? x.source}</Badge></TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="movimentacoes">
          <Card>
            {!movements.data?.length ? <EmptyState icon={ArrowLeftRight} title="Nenhuma movimentação" description="O animal ainda não foi movimentado entre lotes." /> : (
              <Table>
                <THead><TR><TH>Data</TH><TH>Lote de origem</TH><TH>Lote de destino</TH><TH>Motivo</TH><TH>Registrado em</TH></TR></THead>
                <TBody>
                  {movements.data.map((m) => (
                    <TR key={m.id}>
                      <TD>{formatDate(m.movement_date)}</TD>
                      <TD>{m.from_lot_id ? lotCode.get(m.from_lot_id) : "Sem lote"}</TD>
                      <TD className="font-medium">{m.to_lot_id ? lotCode.get(m.to_lot_id) : "Sem lote"}</TD>
                      <TD>{m.reason ?? "—"}</TD>
                      <TD className="text-muted-foreground">{formatDateTime(m.created_at)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="sanidade">
          <Card>
            {!health.data?.length ? <EmptyState icon={Syringe} title="Sem registros sanitários" /> : (
              <Table>
                <THead><TR><TH>Data</TH><TH>Tipo</TH><TH>Produto</TH><TH>Dose</TH><TH>Responsável</TH><TH>Próxima aplicação</TH></TR></THead>
                <TBody>
                  {health.data.map((h) => (
                    <TR key={h.id}>
                      <TD>{formatDate(h.applied_at)}</TD>
                      <TD><Badge variant={h.kind === "vacina" ? "info" : "warning"}>{h.kind === "vacina" ? "Vacina" : "Vermífugo"}</Badge></TD>
                      <TD className="font-medium">{h.product_name}</TD>
                      <TD>{h.dose ?? "—"}</TD>
                      <TD>{h.responsible_name ?? "—"}</TD>
                      <TD>{formatDate(h.next_date)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="confinamento">
          <Card>
            {!feedlot.data?.length ? <EmptyState title="Sem passagens pelo confinamento" /> : (
              <Table>
                <THead><TR><TH>Lote</TH><TH>Entrada</TH><TH className="text-right">Peso entrada</TH><TH>Saída</TH><TH className="text-right">Peso saída</TH><TH className="text-right">Dias de cocho</TH></TR></THead>
                <TBody>
                  {feedlot.data.map((f) => {
                    const end = f.exit_date ?? new Date().toISOString().slice(0, 10);
                    const days = Math.round((new Date(end).getTime() - new Date(f.entry_date).getTime()) / 86400000);
                    return (
                      <TR key={f.id}>
                        <TD><Link className="font-medium text-primary hover:underline" href={`/confinamento/lotes/${f.feedlot_lot_id}`}>{(f.feedlot_lots as { code: string } | null)?.code}</Link></TD>
                        <TD>{formatDate(f.entry_date)}</TD>
                        <TD className="text-right">{formatKg(f.entry_weight_kg)}</TD>
                        <TD>{f.exit_date ? formatDate(f.exit_date) : <Badge variant="info">No confinamento</Badge>}</TD>
                        <TD className="text-right">{formatKg(f.exit_weight_kg)}</TD>
                        <TD className="text-right">{formatNumber(days)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="auditoria">
          <Card>
            {!audit.data?.length ? <EmptyState title="Sem registros de auditoria" /> : (
              <Table>
                <THead><TR><TH>Data/hora</TH><TH>Ação</TH><TH>Usuário</TH><TH>Alterações</TH></TR></THead>
                <TBody>
                  {audit.data.map((l) => (
                    <TR key={l.id}>
                      <TD className="whitespace-nowrap">{formatDateTime(l.created_at)}</TD>
                      <TD><Badge variant={l.action === "INSERT" ? "success" : "secondary"}>{l.action === "INSERT" ? "Cadastro" : l.action === "UPDATE" ? "Alteração" : l.action}</Badge></TD>
                      <TD>{l.user_id ? userName.get(l.user_id) ?? "Usuário" : "Sistema (carga inicial)"}</TD>
                      <TD className="text-xs">
                        {l.action === "UPDATE"
                          ? (l.changed_fields ?? []).filter((f) => FIELD_LABELS[f]).map((f) => (
                              <div key={f}><strong>{FIELD_LABELS[f]}:</strong> {fmtVal(f, (l.old_data as Record<string, unknown>)?.[f])} → {fmtVal(f, (l.new_data as Record<string, unknown>)?.[f])}</div>
                            ))
                          : "Registro criado"}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
