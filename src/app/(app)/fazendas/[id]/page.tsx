import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FarmOwnersForm } from "../../socios/shares-forms";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Alert } from "@/components/ui/alert";
import { ClearFarmDataButton, DeleteRecordButton } from "@/components/app/delete-record-button";
import { FarmForm } from "../farm-form";

export const metadata: Metadata = { title: "Fazenda" };

export default async function FarmPage({ params }: PageProps<"/fazendas/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: farm } = await supabase.from("farms").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!farm) notFound();
  const editable = can(session, "farms.manage", farm.id);
  const canOwners = can(session, "owners.manage", farm.id);
  const [{ data: shares }, { data: owners }] = await Promise.all([
    supabase.from("farm_owners").select("owner_id, share_pct, owners(name)").eq("farm_id", farm.id).is("deleted_at", null).order("share_pct", { ascending: false }),
    supabase.from("owners").select("id, name, active").is("deleted_at", null).order("name"),
  ]);
  return (
    <>
      <PageHeader
        title={farm.name}
        description={`Código ${farm.code} · atualizado em ${formatDateTime(farm.updated_at)}`}
        breadcrumbs={[{ label: "Fazendas", href: "/fazendas" }, { label: farm.code }]}
        actions={session.tenantRole === "owner" && <>
          <ClearFarmDataButton farmId={farm.id} code={farm.code} name={farm.name} />
          <DeleteRecordButton entity="farm" id={farm.id} label={farm.name} redirectTo="/fazendas"
            details="Só é possível excluir uma fazenda sem animais, lotes ou currais. Se ela ainda tiver dados, use antes Limpar dados da fazenda. Para apenas parar de usar, prefira inativá-la." />
        </>}
      />
      {!editable && <Alert variant="info" className="mb-4">Você possui acesso somente de consulta a esta fazenda.</Alert>}
      <Card><CardContent className="pt-5"><FarmForm farm={farm} readOnly={!editable} /></CardContent></Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Sócios / proprietários</CardTitle>
          <CardDescription>
            Participação de cada sócio na fazenda (a soma deve ser 100%). Os animais seguem estes sócios, a não ser que tenham sócios próprios.{" "}
            <Link href="/socios" className="text-primary underline">Cadastro de sócios</Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canOwners ? (
            <FarmOwnersForm farmId={farm.id} owners={owners ?? []} initial={(shares ?? []).map((s) => ({ owner_id: s.owner_id, share_pct: Number(s.share_pct) }))} />
          ) : !shares?.length ? (
            <p className="text-sm text-muted-foreground">Nenhum sócio informado.</p>
          ) : (
            <ul className="divide-y text-sm">
              {shares.map((s) => (
                <li key={s.owner_id} className="flex justify-between py-2"><span>{s.owners?.name}</span><span className="font-medium">{formatNumber(s.share_pct, 0, 2)}%</span></li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
