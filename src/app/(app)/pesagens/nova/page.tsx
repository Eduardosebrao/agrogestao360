import type { Metadata } from "next";
import { requireSession, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLots, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/app/empty-state";
import { ManualWeighingForm } from "./manual-form";
import { WeighingSimulator } from "./simulator";

export const metadata: Metadata = { title: "Nova pesagem" };

export default async function NewWeighingPage({ searchParams }: PageProps<"/pesagens/nova">) {
  const params = await searchParams;
  const session = await requireSession();
  const farms = farmsWith(session, "weighings.write");
  const ids = farms.map((f) => f.id);
  const supabase = await createClient();
  if (!ids.length) {
    return (<><PageHeader title="Nova pesagem" /><Card><EmptyState title="Sem permissão" description="Você não possui permissão para registrar pesagens." /></Card></>);
  }
  const [{ data: animals }, lots, { data: equipment }, { data: settings }] = await Promise.all([
    supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg, last_weighing_at").in("farm_id", ids).eq("status", "ativo").order("ear_tag").limit(5000),
    getLots(supabase, ids, false),
    supabase.from("equipment").select("id, name, equipment_type, farm_id").in("farm_id", ids).eq("active", true).eq("is_simulator", true).is("deleted_at", null),
    supabase.from("tenant_settings").select("settings").maybeSingle(),
  ]);
  const s = (settings?.settings ?? {}) as Record<string, number>;
  const tab = sp(params, "modo") === "simulador" ? "simulador" : "manual";
  return (
    <>
      <PageHeader title="Nova pesagem" description="Registre o peso manualmente ou demonstre o fluxo de integração com balança e leitor RFID."
        breadcrumbs={[{ label: "Pesagens" }, { label: "Nova pesagem" }]} />
      <Tabs defaultValue={tab}>
        <TabsList>
          <TabsTrigger value="manual">Pesagem manual</TabsTrigger>
          <TabsTrigger value="simulador">Balança + RFID (simulação)</TabsTrigger>
        </TabsList>
        <TabsContent value="manual">
          <Card><CardContent className="pt-5">
            <ManualWeighingForm farms={farms} animals={(animals ?? []) as never} lots={lots} initialAnimal={sp(params, "animal")} />
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="simulador">
          <Card><CardContent className="pt-5">
            {equipment?.some((e) => e.equipment_type === "balanca") ? (
              <WeighingSimulator
                equipment={(equipment ?? []).filter((e) => !session.activeFarmId || e.farm_id === session.activeFarmId)}
                rfidPool={(animals ?? []).filter((a) => a.rfid).map((a) => ({ rfid: a.rfid!, farm_id: a.farm_id! }))}
                limits={{ minKg: Number(s.peso_minimo_kg ?? 20), maxKg: Number(s.peso_maximo_kg ?? 1500) }}
              />
            ) : (
              <EmptyState title="Nenhuma balança simulada cadastrada" description="Cadastre um equipamento do tipo balança com conexão 'Simulador' em Administração › Configurações." />
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
