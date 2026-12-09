import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

export const metadata: Metadata = { title: "Perfis e permissões" };

/** Matriz de permissões (somente leitura) — reflete exatamente o que o banco aplica via RLS. */
export default async function RolesPage() {
  await requireSession();
  const supabase = await createClient();
  const [{ data: roles }, { data: perms }, { data: rp }] = await Promise.all([
    supabase.from("roles").select("*").order("sort_order"),
    supabase.from("permissions").select("*").order("module").order("code"),
    supabase.from("role_permissions").select("*"),
  ]);
  const set = new Set((rp ?? []).map((r) => `${r.role_code}:${r.permission_code}`));
  const farmRoles = (roles ?? []).filter((r) => r.scope !== "platform");
  return (
    <>
      <PageHeader title="Perfis e permissões" description="Matriz inicial de permissões por perfil. As regras são aplicadas no banco de dados (Row Level Security)." />
      <Alert variant="info" className="mb-6">
        <div>A matriz é uma premissa inicial para validação com o proprietário (ver ASSUMPTIONS.md). O Administrador da plataforma gerencia empresas e não acessa dados de rebanho.</div>
      </Alert>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(roles ?? []).map((r) => (
          <Card key={r.code} className="p-4"><p className="font-semibold">{r.name}</p><p className="mt-1 text-sm text-muted-foreground">{r.description}</p></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Matriz de permissões</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead><TR><TH>Módulo</TH><TH>Permissão</TH>{farmRoles.map((r) => <TH key={r.code} className="text-center">{r.name}</TH>)}</TR></THead>
            <TBody>
              {(perms ?? []).map((p) => (
                <TR key={p.code}>
                  <TD className="text-muted-foreground">{p.module}</TD><TD>{p.description}</TD>
                  {farmRoles.map((r) => (
                    <TD key={r.code} className="text-center">{set.has(`${r.code}:${p.code}`) ? <Check className="mx-auto size-4 text-success" /> : <Minus className="mx-auto size-4 text-muted-foreground/50" />}</TD>
                  ))}
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
