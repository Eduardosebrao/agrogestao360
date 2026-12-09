import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireSession, hasTenantPermission, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { EditUserForm, LinkFarmForm, UnlinkButton } from "../user-forms";
import { FARM_ROLES } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Usuário" };

export default async function UserPage({ params }: PageProps<"/administracao/usuarios/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  if (!hasTenantPermission(session, "users.manage")) redirect("/dashboard");
  const supabase = await createClient();
  const { data: user } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!user) notFound();
  const [{ data: links }, { data: roles }] = await Promise.all([
    supabase.from("user_farms").select("id, role_code, farm_id, farm:farms(name, code)").eq("user_id", id).is("deleted_at", null),
    supabase.from("roles").select("code, name").in("code", [...FARM_ROLES]).order("sort_order"),
  ]);
  const manageable = session.farms.filter((f) => can(session, "users.manage", f.id));
  return (
    <>
      <PageHeader title={user.full_name} description={`${user.email} · último acesso: ${user.last_access_at ? formatDateTime(user.last_access_at) : "nunca"}`}
        breadcrumbs={[{ label: "Usuários", href: "/administracao/usuarios" }, { label: user.full_name }]} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Dados do usuário</CardTitle></CardHeader>
          <CardContent><EditUserForm user={user} isSelf={user.id === session.userId} canSetOwner={session.tenantRole === "owner"} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Acesso às fazendas</CardTitle><CardDescription>O perfil é definido por fazenda.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {user.tenant_role === "owner" ? (
              <Alert variant="info">Proprietário: acesso total a todas as fazendas da empresa, independentemente de vínculos.</Alert>
            ) : (
              <>
                <Table>
                  <THead><TR><TH>Fazenda</TH><TH>Perfil</TH><TH /></TR></THead>
                  <TBody>
                    {(links ?? []).map((l) => {
                      const f = l.farm as unknown as { name: string; code: string };
                      return (
                        <TR key={l.id}><TD>{f?.name}</TD><TD>{session.roleNames[l.role_code]}</TD>
                          <TD className="text-right">{can(session, "users.manage", l.farm_id) && <UnlinkButton id={l.id} farm={f?.name} />}</TD></TR>
                      );
                    })}
                    {!links?.length && <TR><TD colSpan={3} className="text-center text-muted-foreground">Nenhuma fazenda vinculada.</TD></TR>}
                  </TBody>
                </Table>
                <LinkFarmForm userId={user.id} farms={manageable} roles={roles ?? []} />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
