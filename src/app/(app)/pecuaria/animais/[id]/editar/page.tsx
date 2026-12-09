import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { AnimalForm } from "../../animal-form";

export const metadata: Metadata = { title: "Editar animal" };

export default async function EditAnimalPage({ params }: PageProps<"/pecuaria/animais/[id]/editar">) {
  const { id } = await params;
  const session = await requireSession();
  const supabase = await createClient();
  const { data: animal } = await supabase.from("animals").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!animal) notFound();
  if (!can(session, "animals.write", animal.farm_id)) redirect(`/pecuaria/animais/${id}`);
  const [categories, lots] = await Promise.all([getCategories(supabase), getLots(supabase, [animal.farm_id], false)]);
  const farm = session.farms.find((f) => f.id === animal.farm_id);
  return (
    <>
      <PageHeader title={`Editar animal ${animal.ear_tag}`} description="Todas as alterações ficam registradas na auditoria."
        breadcrumbs={[{ label: "Animais", href: "/pecuaria/animais" }, { label: animal.ear_tag, href: `/pecuaria/animais/${id}` }, { label: "Editar" }]} />
      <Card>
        <CardContent className="pt-5">
          <AnimalForm farms={farm ? [farm] : []} categories={categories} lots={lots} animal={animal} />
        </CardContent>
      </Card>
    </>
  );
}
