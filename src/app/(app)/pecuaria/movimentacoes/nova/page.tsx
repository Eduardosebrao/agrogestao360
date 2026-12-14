import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, idsParam, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { MovementForm } from "./movement-form";

export const metadata: Metadata = { title: "Nova movimentação" };

export default async function NewMovementPage({ searchParams }: PageProps<"/pecuaria/movimentacoes/nova">) {
  const params = await searchParams;
  const session = await requireSession();
  const farms = farmsWith(session, "movements.write");
  const farmIds = farms.map((f) => f.id);
  const supabase = await createClient();
  const [lots, { data: animals }] = await Promise.all([
    getLots(supabase, farmIds, false),
    farmIds.length
      ? supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg").in("farm_id", farmIds).eq("status", "ativo").order("ear_tag").limit(5000)
      : Promise.resolve({ data: [] }),
  ]);
  const originLot = sp(params, "origem");
  const animalParam = sp(params, "animal");
  const wanted = new Set([...idsParam(params, "animais"), ...(animalParam ? [animalParam] : [])]);
  const preselected = (animals ?? []).filter((a) => wanted.has(a.id!));
  const fromLot = lots.find((l) => l.id === originLot);
  const initialFarm = preselected[0]?.farm_id ?? fromLot?.farm_id ?? session.activeFarmId ?? undefined;
  return (
    <>
      <PageHeader title="Movimentar animais entre lotes" description="Selecione os animais e o lote de destino. A origem é registrada automaticamente."
        breadcrumbs={[{ label: "Movimentações", href: "/pecuaria/movimentacoes" }, { label: "Nova" }]} />
      <Card><CardContent className="pt-5">
        {farms.length ? (
          <MovementForm farms={farms} lots={lots} animals={(animals ?? []) as never} initialFarm={initialFarm}
            initialLot={fromLot?.id} initialAnimals={preselected.filter((a) => a.farm_id === initialFarm).map((a) => a.id!)} />
        ) : <EmptyState title="Sem permissão" description="Você não possui permissão para movimentar animais." />}
      </CardContent></Card>
    </>
  );
}
