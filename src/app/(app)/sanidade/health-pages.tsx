import Link from "next/link";
import { Plus, Syringe, AlertTriangle } from "lucide-react";
import { requireSession, can, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getHealthProducts, getLots, idsParam, likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { HealthForm } from "./health-form";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { addDaysISO, formatDate, todayISO } from "@/lib/format";

type Kind = "vacina" | "vermifugo";
const CFG = {
  vacina: { table: "vaccinations" as const, next: "next_dose_date", title: "Vacinação", path: "/sanidade/vacinacao", plural: "vacinações" },
  vermifugo: { table: "dewormings" as const, next: "next_application_date", title: "Vermifugação", path: "/sanidade/vermifugacao", plural: "vermifugações" },
};

/** Consulta de vacinações/vermifugações (US-014/US-015) com filtros e alerta de próximas aplicações. */
export async function HealthListPage({ kind, searchParams }: { kind: Kind; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const cfg = CFG[kind];
  const session = await requireSession();
  const supabase = await createClient();
  const brinco = sp(params, "brinco"), produto = sp(params, "produto"), de = sp(params, "de"), ate = sp(params, "ate"), proximas = sp(params, "proximas");
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);
  let animalIds: string[] | null = null;
  if (brinco) {
    const { data } = await supabase.from("animals").select("id").in("farm_id", session.scopeFarmIds).ilike("ear_tag", `%${likeTerm(brinco)}%`).limit(200);
    animalIds = (data ?? []).map((a) => a.id);
  }
  const { data: settings } = await supabase.from("tenant_settings").select("settings").maybeSingle();
  const alertDays = Number((settings?.settings as Record<string, number> | null)?.alerta_dias_proxima_dose ?? 15);
  let q = supabase.from(cfg.table)
    .select(`id, applied_at, dose, responsible_name, ${cfg.next}, farm_id, notes, product:health_products(name), animal:animals(id, ear_tag)`, { count: "exact" })
    .in("farm_id", session.scopeFarmIds).is("deleted_at", null);
  if (animalIds) q = q.in("animal_id", animalIds.length ? animalIds : ["00000000-0000-0000-0000-000000000000"]);
  if (produto) q = q.eq("product_id", produto);
  if (de) q = q.gte("applied_at", de);
  if (ate) q = q.lte("applied_at", ate);
  if (proximas === "sim") q = q.gte(cfg.next, todayISO()).lte(cfg.next, addDaysISO(todayISO(), alertDays));
  const [{ data: rows, count }, products, upcoming] = await Promise.all([
    q.order(proximas === "sim" ? cfg.next : "applied_at", { ascending: proximas === "sim" }).range(from, to),
    getHealthProducts(supabase, kind),
    supabase.from(cfg.table).select("id", { count: "exact", head: true }).in("farm_id", session.scopeFarmIds).is("deleted_at", null)
      .gte(cfg.next, todayISO()).lte(cfg.next, addDaysISO(todayISO(), alertDays)),
  ]);
  const filters = { brinco, produto, de, ate, proximas };
  const farmCode = new Map(session.farms.map((f) => [f.id, f.code]));
  return (
    <>
      <PageHeader title={cfg.title} description={`Consulta de ${cfg.plural} registradas e próximas aplicações.`}
        actions={<>
          <Link href="/sanidade/produtos" className={buttonVariants({ variant: "outline" })}>Produtos</Link>
          {can(session, "health.write") && <Link href={`${cfg.path}/nova`} className={buttonVariants()}><Plus /> Registrar {kind === "vacina" ? "vacinação" : "vermifugação"}</Link>}
        </>} />
      {(upcoming.count ?? 0) > 0 && proximas !== "sim" && (
        <Link href={`${cfg.path}?proximas=sim`} className="mb-4 flex items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning-foreground hover:bg-warning/15">
          <AlertTriangle className="size-5" />
          <span><strong>{upcoming.count}</strong> aplicação(ões) prevista(s) para os próximos {alertDays} dias. Clique para ver.</span>
        </Link>
      )}
      <Card>
        <FilterBar basePath={cfg.path} hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Brinco"><Input name="brinco" defaultValue={brinco} /></FilterField>
          <FilterField label="Produto" className="sm:w-56"><NativeSelect name="produto" defaultValue={produto ?? ""}><option value="">Todos</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect></FilterField>
          <FilterField label="Aplicado de" className="sm:w-40"><Input type="date" name="de" defaultValue={de} /></FilterField>
          <FilterField label="Até" className="sm:w-40"><Input type="date" name="ate" defaultValue={ate} /></FilterField>
          <FilterField label="Próximas aplicações" className="sm:w-44"><NativeSelect name="proximas" defaultValue={proximas ?? ""}><option value="">Todas</option><option value="sim">Próximos {alertDays} dias</option></NativeSelect></FilterField>
        </FilterBar>
        {!rows?.length ? <EmptyState icon={Syringe} title={`Nenhuma ${kind === "vacina" ? "vacinação" : "vermifugação"} encontrada`} /> : (
          <>
            <Table>
              <THead><TR><TH>Aplicação</TH><TH>Animal</TH><TH>Produto</TH><TH>Dose</TH><TH>Responsável</TH><TH>Fazenda</TH><TH>Próxima aplicação</TH><TH /></TR></THead>
              <TBody>
                {rows.map((r) => {
                  const row = r as unknown as Record<string, unknown> & { id: string; applied_at: string; dose: string | null; responsible_name: string | null; farm_id: string };
                  const animal = row.animal as { id: string; ear_tag: string } | null;
                  const next = row[cfg.next] as string | null;
                  const soon = next && next >= todayISO() && next <= addDaysISO(todayISO(), alertDays);
                  return (
                    <TR key={row.id}>
                      <TD>{formatDate(row.applied_at)}</TD>
                      <TD>{animal && <Link href={`/pecuaria/animais/${animal.id}`} className="font-medium text-primary hover:underline">{animal.ear_tag}</Link>}</TD>
                      <TD>{(row.product as { name: string } | null)?.name}</TD>
                      <TD>{row.dose ?? "—"}</TD>
                      <TD>{row.responsible_name ?? "—"}</TD>
                      <TD className="text-muted-foreground">{farmCode.get(row.farm_id)}</TD>
                      <TD>{next ? (soon ? <Badge variant="warning">{formatDate(next)}</Badge> : next < todayISO() ? <Badge variant="destructive">{formatDate(next)}</Badge> : formatDate(next)) : "—"}</TD>
                      <TD className="text-right">{can(session, "records.delete", row.farm_id) && (
                        <DeleteRecordButton compact entity={kind === "vacina" ? "vaccination" : "deworming"} id={row.id}
                          label={`de ${formatDate(row.applied_at)} (${animal?.ear_tag ?? ""})`} />
                      )}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath={cfg.path} params={filters} />
          </>
        )}
      </Card>
    </>
  );
}

export async function HealthNewPage({ kind, searchParams }: { kind: Kind; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const params = (await searchParams) ?? {};
  const cfg = CFG[kind];
  const session = await requireSession();
  const farms = farmsWith(session, "health.write");
  const ids = farms.map((f) => f.id);
  const supabase = await createClient();
  const [products, lots, { data: animals }] = await Promise.all([
    getHealthProducts(supabase, kind),
    getLots(supabase, ids, false),
    ids.length ? supabase.from("v_animals").select("id, ear_tag, rfid, farm_id, lot_id, lot_code, category_name, sex, last_weight_kg").in("farm_id", ids).eq("status", "ativo").order("ear_tag").limit(5000) : Promise.resolve({ data: [] }),
  ]);
  const wanted = new Set(idsParam(params, "animais"));
  // vindo da agenda sanitária: pré-seleciona os animais pendentes daquela previsão (produto + lote + data)
  const produto = sp(params, "produto"), previsto = sp(params, "previsto"), loteAgenda = sp(params, "lote");
  if (produto && previsto) {
    const { data: agenda } = await supabase.rpc("health_agenda", { p_farm_id: (session.activeFarmId ?? undefined) as string, p_days: 365, p_overdue_days: 365 });
    (agenda ?? []).filter((r) => r.product_id === produto && r.due_date === previsto && (r.lot_id ?? "") === (loteAgenda ?? ""))
      .forEach((r) => (r.animal_ids ?? []).forEach((id) => wanted.add(id)));
  }
  const pre = (animals ?? []).filter((a) => wanted.has(a.id!));
  const initialFarm = pre[0]?.farm_id ?? session.activeFarmId ?? undefined;
  return (
    <>
      <PageHeader title={`Registrar ${kind === "vacina" ? "vacinação" : "vermifugação"}`} breadcrumbs={[{ label: cfg.title, href: cfg.path }, { label: "Novo registro" }]} />
      <Card><CardContent className="pt-5">
        {!farms.length ? <EmptyState title="Sem permissão" description="Seu perfil não permite registrar eventos sanitários." /> :
          !products.length ? <EmptyState title="Nenhum produto cadastrado" description="Cadastre vacinas e vermífugos antes de registrar aplicações." action={<Link href="/sanidade/produtos" className={buttonVariants()}>Cadastrar produtos</Link>} /> : (
            <HealthForm kind={kind} farms={farms} products={products} lots={lots} animals={(animals ?? []) as never}
              defaultResponsible={session.fullName.replace(/\s*\(.*\)$/, "")} initialFarm={initialFarm ?? undefined}
              initialAnimals={pre.filter((a) => a.farm_id === initialFarm).map((a) => a.id!)} initialProduct={produto} />
          )}
      </CardContent></Card>
    </>
  );
}
