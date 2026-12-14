import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { ImportAnimalsForm } from "./import-form";

export const metadata: Metadata = { title: "Importar animais" };

/** EXT-02: cadastro de animais em massa a partir de planilha CSV. */
export default async function ImportAnimalsPage() {
  const session = await requireSession();
  const farms = farmsWith(session, "animals.write");
  const supabase = await createClient();
  const [categories, lots] = await Promise.all([getCategories(supabase), getLots(supabase, farms.map((f) => f.id), true)]);
  const lotsByFarm: Record<string, string[]> = {};
  for (const l of lots) (lotsByFarm[l.farm_id] ??= []).push(l.code.toUpperCase());
  return (
    <>
      <PageHeader title="Importar animais por planilha" description="Cadastre o rebanho de uma vez a partir de um arquivo CSV (Excel)."
        breadcrumbs={[{ label: "Animais", href: "/pecuaria/animais" }, { label: "Importar" }]} />
      <Card><CardContent className="pt-5">
        {farms.length ? (
          <ImportAnimalsForm farms={farms} initialFarm={session.activeFarmId ?? undefined}
            categories={categories.map((c) => ({ code: c.code, name: c.name }))} lotsByFarm={lotsByFarm} />
        ) : <EmptyState title="Sem permissão" description="Seu perfil não permite cadastrar animais." />}
      </CardContent></Card>
    </>
  );
}
