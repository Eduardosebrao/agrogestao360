import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { formatHa, formatNumber, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Fazendas" };

export default async function FarmsPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: farms } = await supabase
    .from("farms")
    .select("id, code, name, city, state, total_area_ha, planted_area_ha, active, created_at")
    .is("deleted_at", null)
    .order("name");
  const counts = await Promise.all(
    (farms ?? []).map((f) =>
      supabase.from("animals").select("id", { count: "exact", head: true }).eq("farm_id", f.id).eq("status", "ativo").is("deleted_at", null),
    ),
  );
  const isOwner = session.tenantRole === "owner";
  return (
    <>
      <PageHeader
        title="Fazendas"
        description="Propriedades da empresa às quais você tem acesso."
        actions={isOwner && (
          <Link href="/fazendas/nova" className={buttonVariants()}><Plus /> Nova fazenda</Link>
        )}
      />
      <Card>
        {!farms?.length ? (
          <EmptyState icon={Building2} title="Nenhuma fazenda cadastrada" description="Cadastre a primeira fazenda para começar a registrar o rebanho."
            action={isOwner && <Link href="/fazendas/nova" className={buttonVariants()}><Plus /> Cadastrar fazenda</Link>} />
        ) : (
          <Table>
            <THead><TR><TH>Código</TH><TH>Nome</TH><TH>Município/UF</TH><TH className="text-right">Área total</TH><TH className="text-right">Área plantada</TH><TH className="text-right">Animais</TH><TH>Cadastro</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {farms.map((f, i) => (
                <TR key={f.id}>
                  <TD className="font-mono text-xs font-semibold">{f.code}</TD>
                  <TD className="font-medium">{f.name}</TD>
                  <TD>{[f.city, f.state].filter(Boolean).join(" / ") || "—"}</TD>
                  <TD className="text-right">{formatHa(f.total_area_ha)}</TD>
                  <TD className="text-right">{formatHa(f.planted_area_ha)}</TD>
                  <TD className="text-right">{formatNumber(counts[i].count ?? 0)}</TD>
                  <TD>{formatDate(f.created_at)}</TD>
                  <TD><ActiveBadge active={f.active} /></TD>
                  <TD className="text-right">
                    <Link href={`/fazendas/${f.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                      {can(session, "farms.manage", f.id) ? "Editar" : "Ver"}
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
