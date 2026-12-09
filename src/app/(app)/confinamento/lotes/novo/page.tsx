import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getDiets } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { FeedlotLotForm } from "./feedlot-lot-form";

export const metadata: Metadata = { title: "Novo lote de confinamento" };

export default async function NewFeedlotLotPage() {
  const session = await requireSession();
  const farms = farmsWith(session, "feedlot.manage");
  const supabase = await createClient();
  const [{ data: pens }, diets] = await Promise.all([
    supabase.from("v_pen_occupancy").select("id, code, name, farm_id, capacity, occupied, active_lot_code").in("farm_id", farms.map((f) => f.id)).eq("active", true).order("code"),
    getDiets(supabase),
  ]);
  return (
    <>
      <PageHeader title="Novo lote de confinamento" breadcrumbs={[{ label: "Lotes de confinamento", href: "/confinamento/lotes" }, { label: "Novo" }]} />
      <Card><CardContent className="pt-5">
        {!farms.length ? <EmptyState title="Sem permissão" /> : !pens?.length ? <EmptyState title="Nenhum curral ativo" description="Cadastre um curral antes de criar o lote." /> :
          <FeedlotLotForm farms={farms} pens={pens as never} diets={diets} defaultFarmId={session.activeFarmId ?? undefined} />}
      </CardContent></Card>
    </>
  );
}
