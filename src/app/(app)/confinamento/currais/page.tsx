import type { Metadata } from "next";
import { Warehouse } from "lucide-react";
import { requireSession, can, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { FormDialog } from "@/components/app/form-dialog";
import { OccupancyBar } from "../occupancy-bar";
import { PenForm } from "../forms";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { formatNumber } from "@/lib/format";
import Link from "next/link";

export const metadata: Metadata = { title: "Currais" };

/** US-016: currais com controle de capacidade e ocupação. */
export default async function PensPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: pens } = await supabase.from("v_pen_occupancy").select("*").in("farm_id", session.scopeFarmIds).order("farm_name").order("code");
  const farms = farmsWith(session, "feedlot.manage");
  const multiFarm = session.scopeFarmIds.length > 1;
  return (
    <>
      <PageHeader title="Currais" description="Cadastro de currais e acompanhamento da ocupação em tempo real."
        actions={farms.length > 0 && <FormDialog title="Novo curral" triggerLabel="Novo curral" wide><PenForm farms={farms} defaultFarmId={session.activeFarmId ?? undefined} /></FormDialog>} />
      <Card>
        {!pens?.length ? <EmptyState icon={Warehouse} title="Nenhum curral cadastrado" description="Cadastre os currais para iniciar o confinamento." /> : (
          <Table>
            <THead><TR><TH>Código</TH><TH>Nome</TH>{multiFarm && <TH>Fazenda</TH>}<TH className="text-right">Capacidade</TH><TH className="w-64">Ocupação</TH><TH>Lote ativo</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {pens.map((p) => (
                <TR key={p.id}>
                  <TD className="font-semibold">{p.code}</TD>
                  <TD>{p.name ?? "—"}</TD>
                  {multiFarm && <TD className="text-muted-foreground">{p.farm_name}</TD>}
                  <TD className="text-right">{formatNumber(p.capacity)}</TD>
                  <TD><OccupancyBar occupied={p.occupied ?? 0} capacity={p.capacity ?? 0} /></TD>
                  <TD>{p.active_lot_id ? <Link className="text-primary hover:underline" href={`/confinamento/lotes/${p.active_lot_id}`}>{p.active_lot_code}</Link> : <span className="text-muted-foreground">Livre</span>}</TD>
                  <TD><ActiveBadge active={!!p.active} /></TD>
                  <TD className="whitespace-nowrap text-right">{can(session, "feedlot.manage", p.farm_id) && (
                    <FormDialog title={`Editar curral ${p.code}`} edit wide><PenForm farms={farms} pen={p as never} /></FormDialog>
                  )}
                  {can(session, "records.delete", p.farm_id) && (
                    <DeleteRecordButton compact entity="pen" id={p.id!} label={p.code ?? ""}
                      details="Só é possível excluir currais que nunca receberam lotes de confinamento. Se o curral já foi usado, prefira inativá-lo em Editar." />
                  )}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
