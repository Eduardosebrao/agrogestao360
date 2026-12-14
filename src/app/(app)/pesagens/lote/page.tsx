import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, idsParam } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { BulkWeighingForm } from "./bulk-form";

export const metadata: Metadata = { title: "Pesagem em lote" };

export default async function BulkWeighingPage({ searchParams }: PageProps<"/pesagens/lote">) {
  const params = await searchParams;
  const session = await requireSession();
  const farms = farmsWith(session, "weighings.write");
  const ids = farms.map((f) => f.id);
  const supabase = await createClient();
  const [lots, { data: animals }] = await Promise.all([
    getLots(supabase, ids, false),
    ids.length
      ? supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg").in("farm_id", ids).eq("status", "ativo").order("ear_tag").limit(5000)
      : Promise.resolve({ data: [] }),
  ]);
  const wanted = new Set(idsParam(params, "animais"));
  const pre = (animals ?? []).filter((a) => wanted.has(a.id!));
  const initialFarm = pre[0]?.farm_id ?? session.activeFarmId ?? undefined;
  return (
    <>
      <PageHeader title="Pesagem em lote" description="Registre o peso de vários animais de uma só vez, todos com a mesma data."
        breadcrumbs={[{ label: "Pesagens", href: "/pesagens/historico" }, { label: "Pesagem em lote" }]} />
      <Card><CardContent className="pt-5">
        {farms.length ? (
          <BulkWeighingForm farms={farms} lots={lots} animals={(animals ?? []) as never} initialFarm={initialFarm ?? undefined}
            initialAnimals={pre.filter((a) => a.farm_id === initialFarm).map((a) => a.id!)} />
        ) : <EmptyState title="Sem permissão" description="Você não possui permissão para registrar pesagens." />}
      </CardContent></Card>
    </>
  );
}
