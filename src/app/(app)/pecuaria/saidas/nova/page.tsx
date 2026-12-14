import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, idsParam, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { ExitForm } from "./exit-form";

export const metadata: Metadata = { title: "Registrar saída" };

/** EXT-01: registro de saída (venda, morte, perda...) de um ou vários animais. */
export default async function NewExitPage({ searchParams }: PageProps<"/pecuaria/saidas/nova">) {
  const params = await searchParams;
  const session = await requireSession();
  const farms = farmsWith(session, "exits.write");
  const farmIds = farms.map((f) => f.id);
  const supabase = await createClient();
  const [lots, { data: animals }] = await Promise.all([
    getLots(supabase, farmIds, false),
    farmIds.length
      ? supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg").in("farm_id", farmIds).eq("status", "ativo").order("ear_tag").limit(5000)
      : Promise.resolve({ data: [] }),
  ]);
  const wanted = new Set([...idsParam(params, "animais"), ...(sp(params, "animal") ? [sp(params, "animal")!] : [])]);
  const preselected = (animals ?? []).filter((a) => wanted.has(a.id!));
  const initialFarm = preselected[0]?.farm_id ?? session.activeFarmId ?? undefined;
  return (
    <>
      <PageHeader title="Registrar saída de animais" description="Venda, morte, perda ou transferência para fora do sistema."
        breadcrumbs={[{ label: "Saídas e mortes", href: "/pecuaria/saidas" }, { label: "Nova" }]} />
      <Card><CardContent className="pt-5">
        {farms.length ? (
          <ExitForm farms={farms} lots={lots} animals={(animals ?? []) as never} initialFarm={initialFarm ?? undefined}
            initialAnimals={preselected.filter((a) => a.farm_id === initialFarm).map((a) => a.id!)} initialType={sp(params, "tipo")} />
        ) : <EmptyState title="Sem permissão" description="Seu perfil não permite registrar saídas de animais." />}
      </CardContent></Card>
    </>
  );
}
