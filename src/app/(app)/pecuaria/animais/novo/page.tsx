import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { AnimalForm } from "../animal-form";

export const metadata: Metadata = { title: "Novo animal" };

export default async function NewAnimalPage({ searchParams }: PageProps<"/pecuaria/animais/novo">) {
  const params = await searchParams;
  const session = await requireSession();
  const farms = farmsWith(session, "animals.write");
  if (!farms.length && session.farms.length) redirect("/pecuaria/animais");
  const supabase = await createClient();
  const [categories, lots] = await Promise.all([getCategories(supabase), getLots(supabase, farms.map((f) => f.id))]);
  const fazenda = sp(params, "fazenda");
  return (
    <>
      <PageHeader title="Novo animal" description="Campos com * são obrigatórios." breadcrumbs={[{ label: "Animais", href: "/pecuaria/animais" }, { label: "Novo" }]} />
      <Card>
        <CardContent className="pt-5">
          {farms.length ? (
            <AnimalForm key={sp(params, "ok") ?? "x"} farms={farms} categories={categories} lots={lots}
              defaultFarmId={fazenda && farms.some((f) => f.id === fazenda) ? fazenda : session.activeFarmId ?? undefined} />
          ) : (
            <EmptyState title="Nenhuma fazenda disponível" description="Você precisa de uma fazenda ativa com permissão de cadastro." />
          )}
        </CardContent>
      </Card>
    </>
  );
}
