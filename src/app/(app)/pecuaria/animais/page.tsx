import type { Metadata } from "next";
import Link from "next/link";
import { Beef, Plus } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots, likeTerm, sp } from "@/lib/data/lookups";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { formatDate, formatKg, formatNumber, SEX_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Animais" };

/** US-007: consulta de animais por brinco, RFID e lote, com filtros e paginação. */
export default async function AnimalsPage({ searchParams }: PageProps<"/pecuaria/animais">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const q = sp(params, "q");
  const lot = sp(params, "lote");
  const cat = sp(params, "categoria");
  const sex = sp(params, "sexo");
  const conf = sp(params, "confinado");
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);

  let query = supabase
    .from("v_animals")
    .select("id, ear_tag, rfid, name, sex, category_name, lot_code, farm_name, last_weight_kg, last_weighing_at, birth_date, age_months, status, active_feedlot_lot_code", { count: "exact" })
    .in("farm_id", session.scopeFarmIds)
    .eq("status", "ativo");
  if (q) {
    const t = likeTerm(q);
    query = query.or(`ear_tag.ilike.%${t}%,rfid.ilike.%${t}%,name.ilike.%${t}%`);
  }
  if (lot) query = query.eq("lot_id", lot);
  if (cat) query = query.eq("category_id", cat);
  if (sex === "M" || sex === "F") query = query.eq("sex", sex);
  if (conf === "sim") query = query.not("active_feedlot_lot_id", "is", null);
  const [{ data: animals, count }, categories, lots] = await Promise.all([
    query.order("ear_tag").range(from, to),
    getCategories(supabase),
    getLots(supabase, session.scopeFarmIds, false),
  ]);
  const canWrite = can(session, "animals.write");
  const multiFarm = session.scopeFarmIds.length > 1;
  const filters = { q, lote: lot, categoria: cat, sexo: sex, confinado: conf };

  return (
    <>
      <PageHeader
        title="Animais"
        description="Consulte o rebanho por brinco, RFID, lote ou categoria."
        actions={canWrite && <Link href="/pecuaria/animais/novo" className={buttonVariants()}><Plus /> Novo animal</Link>}
      />
      <Card>
        <FilterBar basePath="/pecuaria/animais" hasFilters={Object.values(filters).some(Boolean)}>
          <FilterField label="Brinco, RFID ou nome" className="sm:w-64">
            <Input name="q" defaultValue={q} placeholder="Ex.: SH-0012 ou 982000..." />
          </FilterField>
          <FilterField label="Lote">
            <NativeSelect name="lote" defaultValue={lot ?? ""}>
              <option value="">Todos</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}{multiFarm ? ` (${session.farms.find((f) => f.id === l.farm_id)?.code})` : ""}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Categoria" className="sm:w-40">
            <NativeSelect name="categoria" defaultValue={cat ?? ""}>
              <option value="">Todas</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Sexo" className="sm:w-32">
            <NativeSelect name="sexo" defaultValue={sex ?? ""}>
              <option value="">Todos</option><option value="M">Macho</option><option value="F">Fêmea</option>
            </NativeSelect>
          </FilterField>
          <FilterField label="Confinamento" className="sm:w-36">
            <NativeSelect name="confinado" defaultValue={conf ?? ""}>
              <option value="">Todos</option><option value="sim">Confinados</option>
            </NativeSelect>
          </FilterField>
        </FilterBar>
        {!animals?.length ? (
          <EmptyState icon={Beef} title={Object.values(filters).some(Boolean) ? "Nenhum animal encontrado" : "Nenhum animal cadastrado"}
            description={Object.values(filters).some(Boolean) ? "Revise os filtros ou pesquise por outro brinco/RFID." : "Cadastre os animais para começar a controlar o rebanho."}
            action={canWrite && !Object.values(filters).some(Boolean) && <Link href="/pecuaria/animais/novo" className={buttonVariants()}><Plus /> Cadastrar animal</Link>} />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Brinco</TH><TH>RFID</TH><TH>Sexo</TH><TH>Categoria</TH><TH>Lote</TH>
                  {multiFarm && <TH>Fazenda</TH>}
                  <TH className="text-right">Idade</TH><TH className="text-right">Último peso</TH><TH>Pesado em</TH><TH />
                </TR>
              </THead>
              <TBody>
                {animals.map((a) => (
                  <TR key={a.id}>
                    <TD>
                      <Link href={`/pecuaria/animais/${a.id}`} className="whitespace-nowrap font-semibold text-primary hover:underline">{a.ear_tag}</Link>
                      {a.name && <span className="ml-1.5 text-xs text-muted-foreground">{a.name}</span>}
                      {a.active_feedlot_lot_code && <Badge variant="info" className="ml-2">Confinado</Badge>}
                    </TD>
                    <TD className="font-mono text-xs text-muted-foreground">{a.rfid ?? "—"}</TD>
                    <TD>{SEX_LABEL[a.sex ?? ""] ?? "—"}</TD>
                    <TD>{a.category_name}</TD>
                    <TD>{a.lot_code ?? <span className="text-muted-foreground">Sem lote</span>}</TD>
                    {multiFarm && <TD className="text-muted-foreground">{a.farm_name}</TD>}
                    <TD className="text-right">{a.age_months != null ? `${formatNumber(a.age_months)} m` : "—"}</TD>
                    <TD className="text-right font-medium">{formatKg(a.last_weight_kg)}</TD>
                    <TD className="text-muted-foreground">{formatDate(a.last_weighing_at)}</TD>
                    <TD className="text-right">
                      <Link href={`/pecuaria/animais/${a.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Detalhes</Link>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/pecuaria/animais" params={filters} />
          </>
        )}
      </Card>
    </>
  );
}
