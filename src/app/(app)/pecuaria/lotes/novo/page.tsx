import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { LotForm } from "../lot-form";

export const metadata: Metadata = { title: "Novo lote" };

export default async function NewLotPage() {
  const session = await requireSession();
  const farms = farmsWith(session, "lots.write");
  const categories = await getCategories(await createClient());
  return (
    <>
      <PageHeader title="Novo lote" breadcrumbs={[{ label: "Lotes", href: "/pecuaria/lotes" }, { label: "Novo" }]} />
      <Card><CardContent className="pt-5">
        {farms.length ? <LotForm farms={farms} categories={categories} defaultFarmId={session.activeFarmId ?? undefined} />
          : <EmptyState title="Sem permissão" description="Você não possui permissão para criar lotes nas fazendas do escopo atual." />}
      </CardContent></Card>
    </>
  );
}
