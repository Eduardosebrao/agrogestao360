import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { requireSession, hasTenantPermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage() {
  const session = await requireSession();
  if (!hasTenantPermission(session, "users.manage")) redirect("/dashboard");
  const supabase = await createClient();
  const [{ data: users }, { data: links }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, tenant_role, active, last_access_at").eq("tenant_id", session.tenantId!).is("deleted_at", null).order("full_name"),
    supabase.from("user_farms").select("user_id, role_code, farm:farms(code)").is("deleted_at", null),
  ]);
  const byUser = new Map<string, { code: string; role: string }[]>();
  for (const l of links ?? []) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), { code: (l.farm as unknown as { code: string })?.code, role: l.role_code }]);
  return (
    <>
      <PageHeader title="Usuários" description="Gerencie quem acessa o sistema, em quais fazendas e com qual perfil."
        actions={<Link href="/administracao/usuarios/novo" className={buttonVariants()}><Plus /> Novo usuário</Link>} />
      <Card>
        {!users?.length ? <EmptyState icon={Users} title="Nenhum usuário" /> : (
          <Table>
            <THead><TR><TH>Nome</TH><TH>E-mail</TH><TH>Perfil / fazendas</TH><TH>Último acesso</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>
              {users.map((u) => (
                <TR key={u.id}>
                  <TD className="font-medium">{u.full_name}</TD>
                  <TD className="text-muted-foreground">{u.email}</TD>
                  <TD>
                    <div className="flex flex-wrap gap-1">
                      {u.tenant_role === "owner" ? <Badge>Proprietário · todas</Badge> :
                        (byUser.get(u.id) ?? []).map((l) => <Badge key={l.code} variant="secondary">{l.code}: {session.roleNames[l.role]}</Badge>)}
                      {u.tenant_role !== "owner" && !(byUser.get(u.id)?.length) && <span className="text-xs text-muted-foreground">Sem fazendas visíveis para você</span>}
                    </div>
                  </TD>
                  <TD className="text-muted-foreground">{u.last_access_at ? formatDateTime(u.last_access_at) : "Nunca acessou"}</TD>
                  <TD><ActiveBadge active={u.active} /></TD>
                  <TD className="text-right"><Link href={`/administracao/usuarios/${u.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Gerenciar</Link></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
