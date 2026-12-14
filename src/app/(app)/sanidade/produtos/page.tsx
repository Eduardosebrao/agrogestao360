import type { Metadata } from "next";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { requireSession, hasTenantPermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { ProductDialog } from "./product-dialog";

export const metadata: Metadata = { title: "Produtos sanitários" };

export default async function ProductsPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: products } = await supabase.from("health_products").select("*").is("deleted_at", null).order("kind").order("name");
  const canManage = hasTenantPermission(session, "health_products.manage");
  const canDelete = hasTenantPermission(session, "records.delete");
  return (
    <>
      <PageHeader title="Vacinas e vermífugos" description="Cadastro auxiliar de produtos sanitários utilizados nos registros."
        breadcrumbs={[{ label: "Sanidade" }, { label: "Produtos" }]} actions={canManage && <ProductDialog />} />
      <Card>
        {!products?.length ? <EmptyState title="Nenhum produto cadastrado" description="Cadastre as vacinas e vermífugos usados na fazenda." /> : (
          <Table>
            <THead><TR><TH>Tipo</TH><TH>Nome</TH><TH>Fabricante</TH><TH>Alvo / princípio ativo</TH><TH>Dose padrão</TH><TH className="text-right">Intervalo</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {products.map((p) => (
                <TR key={p.id}>
                  <TD><Badge variant={p.kind === "vacina" ? "info" : "warning"}>{p.kind === "vacina" ? "Vacina" : "Vermífugo"}</Badge></TD>
                  <TD className="font-medium">{p.name}</TD><TD>{p.manufacturer ?? "—"}</TD><TD>{p.target ?? "—"}</TD><TD>{p.default_dose ?? "—"}</TD>
                  <TD className="text-right">{p.default_interval_days ? `${p.default_interval_days} dias` : "—"}</TD>
                  <TD><ActiveBadge active={p.active} /></TD>
                  <TD className="whitespace-nowrap text-right">{canManage && <ProductDialog product={p} />}
                    {canDelete && <DeleteRecordButton compact entity="health_product" id={p.id} label={p.name} details="Só é possível excluir produtos que ainda não foram aplicados. Se já foi usado, prefira desmarcar Ativo em Editar." />}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
