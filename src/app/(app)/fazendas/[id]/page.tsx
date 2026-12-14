import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { ClearFarmDataButton, DeleteRecordButton } from "@/components/app/delete-record-button";
import { FarmForm } from "../farm-form";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Fazenda" };

export default async function FarmPage({ params }: PageProps<"/fazendas/[id]">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: farm } = await supabase.from("farms").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!farm) notFound();
  const editable = can(session, "farms.manage", farm.id);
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
    </>
  );
}
