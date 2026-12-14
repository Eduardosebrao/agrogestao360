import type { Metadata } from "next";
import { requireSession, hasTenantPermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { FormDialog } from "@/components/app/form-dialog";
import { DietForm } from "../forms";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { formatBRL, formatPct } from "@/lib/format";

export const metadata: Metadata = { title: "Dietas" };

export default async function DietsPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: diets } = await supabase.from("diets").select("*").is("deleted_at", null).order("name");
  const canManage = hasTenantPermission(session, "feedlot.manage");
  const canDelete = hasTenantPermission(session, "records.delete");
  return (
    <>
      <PageHeader title="Dietas" description="Cadastro básico das dietas fornecidas no confinamento."
        actions={canManage && <FormDialog title="Nova dieta" triggerLabel="Nova dieta" wide><DietForm /></FormDialog>} />
      <Card>
        {!diets?.length ? <EmptyState title="Nenhuma dieta cadastrada" /> : (
          <Table>
            <THead><TR><TH>Código</TH><TH>Nome</TH><TH>Descrição</TH><TH className="text-right">Matéria seca</TH><TH className="text-right">Custo/kg</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {diets.map((d) => (
                <TR key={d.id}>
                  <TD className="font-semibold">{d.code}</TD><TD>{d.name}</TD><TD className="max-w-80 truncate text-muted-foreground">{d.description ?? "—"}</TD>
                  <TD className="text-right">{formatPct(d.dry_matter_pct)}</TD><TD className="text-right">{formatBRL(d.cost_per_kg)}</TD>
                  <TD><ActiveBadge active={d.active} /></TD>
                  <TD className="whitespace-nowrap text-right">{canManage && <FormDialog title={`Editar dieta ${d.code}`} edit wide><DietForm diet={d} /></FormDialog>}
                    {canDelete && <DeleteRecordButton compact entity="diet" id={d.id} label={d.code} details="Só é possível excluir dietas que ainda não foram usadas. Se já foi usada, prefira desmarcar Dieta ativa em Editar." />}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
