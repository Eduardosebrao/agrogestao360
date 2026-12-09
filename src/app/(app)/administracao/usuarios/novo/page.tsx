import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { NewUserForm } from "../user-forms";
import { FARM_ROLES } from "@/lib/auth/permissions";

export const metadata: Metadata = { title: "Novo usuário" };

export default async function NewUserPage() {
  const session = await requireSession();
  const farms = session.farms.filter((f) => (session.permissionsByFarm[f.id] ?? []).includes("users.manage"));
  if (!farms.length) redirect("/dashboard");
  const { data: roles } = await (await createClient()).from("roles").select("code, name").in("code", [...FARM_ROLES]).order("sort_order");
  return (
    <>
      <PageHeader title="Novo usuário" breadcrumbs={[{ label: "Usuários", href: "/administracao/usuarios" }, { label: "Novo" }]} />
      <Card><CardContent className="pt-5"><NewUserForm farms={farms} roles={roles ?? []} /></CardContent></Card>
    </>
  );
}
