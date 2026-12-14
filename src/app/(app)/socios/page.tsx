import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { requireSession, hasTenantPermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { formatNumber } from "@/lib/format";
import { DeleteOwnerButton, OwnerDialog } from "./owner-dialog";

export const metadata: Metadata = { title: "Sócios e proprietários" };

type FarmShare = { farm_id: string; code: string; name: string; share_pct: number };

/**
 * EXT-05: cadastro de sócios/proprietários com resumo de participação nas
 * fazendas do escopo atual e nos animais ativos (cabeças equivalentes).
 */
export default async function OwnersPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: owners } = await supabase.rpc("owner_summary", { p_farm_ids: session.scopeFarmIds });
  const canManage = hasTenantPermission(session, "owners.manage");
  const scope = session.activeFarm ? `na fazenda ${session.activeFarm.name}` : "em todas as fazendas";

  return (
    <>
      <PageHeader title="Sócios e proprietários"
        description={`Pessoas ou empresas donas das fazendas e dos animais. Participação e animais contados ${scope}.`}
        breadcrumbs={[{ label: "Fazendas", href: "/fazendas" }, { label: "Sócios" }]}
        actions={canManage && <OwnerDialog />} />
      <Card>
        {!owners?.length ? (
          <EmptyState icon={Users} title="Nenhum sócio cadastrado"
            description="Cadastre os proprietários e depois informe a participação (%) de cada um na página da fazenda ou nos animais." />
        ) : (
          <Table>
            <THead><TR>
              <TH>Nome</TH><TH>CPF/CNPJ</TH><TH>Contato</TH><TH>Fazendas (participação)</TH>
              <TH className="text-right">Animais ativos</TH>
              <TH className="text-right" title="Soma das participações: 2 animais a 50% = 1 cabeça">Cabeças equivalentes</TH>
              <TH>Status</TH><TH />
            </TR></THead>
            <TBody>
              {owners.map((o) => {
                const farms = (o.farms as FarmShare[] | null) ?? [];
                return (
                  <TR key={o.owner_id}>
                    <TD className="font-medium">{o.name}{o.notes && <p className="text-xs font-normal text-muted-foreground">{o.notes}</p>}</TD>
                    <TD>{o.document ?? "—"}</TD>
                    <TD className="text-sm">{[o.phone, o.email].filter(Boolean).join(" · ") || "—"}</TD>
                    <TD>
                      {farms.length ? (
                        <div className="flex flex-wrap gap-1">
                          {farms.map((f) => (
                            <Link key={f.farm_id} href={`/fazendas/${f.farm_id}`}>
                              <Badge variant="secondary" className="hover:bg-muted">{f.code} · {formatNumber(f.share_pct, 0, 2)}%</Badge>
                            </Link>
                          ))}
                        </div>
                      ) : <span className="text-sm text-muted-foreground">Nenhuma</span>}
                    </TD>
                    <TD className="text-right">
                      {o.animals ? <Link href={`/pecuaria/animais?socio=${o.owner_id}`} className="font-medium text-primary hover:underline">{formatNumber(o.animals)}</Link> : "0"}
                    </TD>
                    <TD className="text-right font-medium">{formatNumber(o.equivalent_heads, 0, 2)}</TD>
                    <TD><ActiveBadge active={o.active} /></TD>
                    <TD className="whitespace-nowrap text-right">
                      {canManage && <OwnerDialog owner={{ id: o.owner_id, name: o.name, document: o.document, phone: o.phone, email: o.email, notes: o.notes, active: o.active }} />}
                      {canManage && <DeleteOwnerButton id={o.owner_id} name={o.name} />}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
