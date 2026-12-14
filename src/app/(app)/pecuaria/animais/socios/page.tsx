import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { idsParam, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/app/empty-state";
import { AnimalOwnersForm } from "../../../socios/shares-forms";
import { describeShares } from "@/lib/owners";

export const metadata: Metadata = { title: "Sócios dos animais" };

/**
 * EXT-05: define os sócios (%) de um ou vários animais selecionados na
 * listagem ou na ficha do animal. As regras ficam em public.set_animal_owners.
 */
export default async function AnimalOwnersPage({ searchParams }: PageProps<"/pecuaria/animais/socios">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const wanted = idsParam(params, "animais");
  const voltar = sp(params, "voltar");
  const back = voltar?.startsWith("/") ? voltar : "/pecuaria/animais";

  const [{ data: animals }, { data: owners }, { data: shares }] = await Promise.all([
    wanted.length ? supabase.from("v_animals").select("id, ear_tag, farm_id, farm_name, has_own_owners").in("id", wanted).order("ear_tag") : Promise.resolve({ data: [] }),
    supabase.from("owners").select("id, name, active").is("deleted_at", null).order("name"),
    wanted.length ? supabase.from("v_animal_owners").select("animal_id, owner_id, owner_name, share_pct, source").in("animal_id", wanted.slice(0, 200)) : Promise.resolve({ data: [] }),
  ]);
  const list = (animals ?? []).filter((a) => can(session, "owners.manage", a.farm_id));
  const blocked = (animals ?? []).length - list.length;
  const single = list.length === 1 ? list[0] : null;
  const singleShares = single ? (shares ?? []).filter((s) => s.animal_id === single.id) : [];
  const farmNames = [...new Set(list.map((a) => a.farm_name))];

  return (
    <>
      <PageHeader title={single ? `Sócios do animal ${single.ear_tag}` : "Definir sócios dos animais"}
        description="Informe quem é dono dos animais e a participação de cada um (a soma deve ser 100%)."
        breadcrumbs={[{ label: "Animais", href: "/pecuaria/animais" }, { label: "Sócios" }]} />
      {!list.length ? (
        <Card><EmptyState title="Nenhum animal selecionado"
          description={blocked ? "Seu perfil não permite definir sócios destes animais (somente proprietário ou administrador da fazenda)."
            : "Na lista de animais, marque os animais desejados e clique em Definir sócios."}
          action={<Link href="/pecuaria/animais" className={buttonVariants()}>Ir para animais</Link>} /></Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Card><CardContent className="pt-5">
            <AnimalOwnersForm animalIds={list.map((a) => a.id!)} owners={owners ?? []} back={back}
              initial={singleShares.filter((s) => s.source === "animal").map((s) => ({ owner_id: s.owner_id!, share_pct: Number(s.share_pct) }))}
              initialMode={single && !single.has_own_owners ? "fazenda" : "proprio"} />
          </CardContent></Card>
          <Card>
            <CardHeader><CardTitle>{list.length} animal(is)</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">Fazenda: {farmNames.join(", ")}</p>
              {single ? (
                <p>Hoje: {singleShares.length ? describeShares(singleShares) : "sem sócios"}{singleShares[0]?.source === "fazenda" && " (sócios da fazenda)"}</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {list.slice(0, 60).map((a) => <Badge key={a.id} variant="secondary">{a.ear_tag}</Badge>)}
                  {list.length > 60 && <span className="text-muted-foreground">e mais {list.length - 60}</span>}
                </div>
              )}
              {blocked > 0 && <p className="text-destructive">{blocked} animal(is) ignorado(s): sem permissão na fazenda.</p>}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
