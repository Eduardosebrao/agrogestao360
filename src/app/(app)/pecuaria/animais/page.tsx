import type { Metadata } from "next";
import Link from "next/link";
import { Beef, Download, Plus, Upload } from "lucide-react";
import { requireSession, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getLots, sp } from "@/lib/data/lookups";
import { applyAnimalFilters, readAnimalFilters } from "@/lib/data/animal-filters";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { FilterBar, FilterField } from "@/components/app/filter-bar";
import { Pagination, pageRange } from "@/components/app/pagination";
import { EmptyState } from "@/components/app/empty-state";
import { ANIMAL_STATUS_LABEL, formatDate, formatKg, formatNumber, SEX_LABEL } from "@/lib/format";
import { DeleteRecordButton } from "@/components/app/delete-record-button";
import { BulkBar, PageCheck, RowCheck, SelectionProvider } from "./bulk-selection";

export const metadata: Metadata = { title: "Animais" };

/**
 * US-007: consulta de animais por brinco, RFID e lote, com filtros e paginação.
 * EXT-02: seleção para ações em lote, importação e exportação por planilha.
 * EXT-01: filtro de situação (ativos, vendidos, mortos...).
 */
export default async function AnimalsPage({ searchParams }: PageProps<"/pecuaria/animais">) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();
  const filters = readAnimalFilters(params);
  const page = Number(sp(params, "pagina") ?? 1) || 1;
  const { from, to } = pageRange(page);

  const [{ data: animals, count }, categories, lots, { data: owners }] = await Promise.all([
    applyAnimalFilters(supabase.from("v_animals")
      .select("id, ear_tag, rfid, name, sex, category_name, lot_code, farm_id, farm_name, last_weight_kg, last_weighing_at, birth_date, age_months, status, active_feedlot_lot_code", { count: "exact" })
      .in("farm_id", session.scopeFarmIds), filters)
      .order("ear_tag").range(from, to),
    getCategories(supabase),
    getLots(supabase, session.scopeFarmIds, false),
    supabase.from("owners").select("id, name").is("deleted_at", null).order("name"),
  ]);
  const canWrite = can(session, "animals.write");
  const multiFarm = session.scopeFarmIds.length > 1;
  const hasFilters = Object.values(filters).some(Boolean);
  const onlyActive = !filters.situacao;
  const perms = {
    move: can(session, "movements.write"), weigh: can(session, "weighings.write"),
    health: can(session, "health.write"), exit: can(session, "exits.write"),
    remove: can(session, "records.delete"), owners: can(session, "owners.manage"),
  };
  const selectable = onlyActive && Object.values(perms).some(Boolean);
  const exportQs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title="Animais"
        description="Consulte o rebanho por brinco, RFID, lote ou categoria. Selecione animais para ações em lote."
        actions={<>
          <a href={`/pecuaria/animais/exportar${exportQs ? `?${exportQs}` : ""}`} className={buttonVariants({ variant: "outline" })}><Download /> Exportar planilha</a>
          {canWrite && <Link href="/pecuaria/animais/importar" className={buttonVariants({ variant: "outline" })}><Upload /> Importar planilha</Link>}
          {canWrite && <Link href="/pecuaria/animais/novo" className={buttonVariants()}><Plus /> Novo animal</Link>}
        </>}
      />
      <SelectionProvider>
      <Card>
        <FilterBar basePath="/pecuaria/animais" hasFilters={hasFilters}>
          <FilterField label="Brinco, RFID ou nome" className="sm:w-64">
            <Input name="q" defaultValue={filters.q} placeholder="Ex.: SH-0012 ou 982000..." />
          </FilterField>
          <FilterField label="Lote">
            <NativeSelect name="lote" defaultValue={filters.lote ?? ""}>
              <option value="">Todos</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}{multiFarm ? ` (${session.farms.find((f) => f.id === l.farm_id)?.code})` : ""}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Categoria" className="sm:w-40">
            <NativeSelect name="categoria" defaultValue={filters.categoria ?? ""}>
              <option value="">Todas</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Sexo" className="sm:w-32">
            <NativeSelect name="sexo" defaultValue={filters.sexo ?? ""}>
              <option value="">Todos</option><option value="M">Macho</option><option value="F">Fêmea</option>
            </NativeSelect>
          </FilterField>
          <FilterField label="Confinamento" className="sm:w-36">
            <NativeSelect name="confinado" defaultValue={filters.confinado ?? ""}>
              <option value="">Todos</option><option value="sim">Confinados</option>
            </NativeSelect>
          </FilterField>
          {!!owners?.length && (
            <FilterField label="Sócio" className="sm:w-48">
              <NativeSelect name="socio" defaultValue={filters.socio ?? ""}>
                <option value="">Todos</option>
                {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </NativeSelect>
            </FilterField>
          )}
          <FilterField label="Situação" className="sm:w-36">
            <NativeSelect name="situacao" defaultValue={filters.situacao ?? ""}>
              <option value="">Ativos</option>
              <option value="vendido">Vendidos</option><option value="morto">Mortos</option>
              <option value="transferido">Transferidos</option><option value="inativo">Inativos / perdidos</option>
              <option value="todos">Todos</option>
            </NativeSelect>
          </FilterField>
        </FilterBar>
        {!animals?.length ? (
          <EmptyState icon={Beef} title={hasFilters ? "Nenhum animal encontrado" : "Nenhum animal cadastrado"}
            description={hasFilters ? "Revise os filtros ou pesquise por outro brinco/RFID." : "Cadastre os animais um a um ou importe uma planilha."}
            action={canWrite && !hasFilters && <div className="flex gap-2"><Link href="/pecuaria/animais/novo" className={buttonVariants()}><Plus /> Cadastrar animal</Link>
              <Link href="/pecuaria/animais/importar" className={buttonVariants({ variant: "outline" })}><Upload /> Importar planilha</Link></div>} />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  {selectable && <TH className="w-8"><PageCheck items={animals.map((a) => ({ id: a.id!, farmId: a.farm_id! }))} /></TH>}
                  <TH>Brinco</TH><TH>RFID</TH><TH>Sexo</TH><TH>Categoria</TH><TH>Lote</TH>
                  {multiFarm && <TH>Fazenda</TH>}
                  <TH className="text-right">Idade</TH><TH className="text-right">Último peso</TH><TH>Pesado em</TH><TH />
                </TR>
              </THead>
              <TBody>
                {animals.map((a) => (
                  <TR key={a.id}>
                    {selectable && <TD><RowCheck id={a.id!} farmId={a.farm_id!} label={a.ear_tag ?? ""} /></TD>}
                    <TD>
                      <Link href={`/pecuaria/animais/${a.id}`} className="whitespace-nowrap font-semibold text-primary hover:underline">{a.ear_tag}</Link>
                      {a.name && <span className="ml-1.5 text-xs text-muted-foreground">{a.name}</span>}
                      {a.active_feedlot_lot_code && <Badge variant="info" className="ml-2">Confinado</Badge>}
                      {a.status !== "ativo" && <Badge variant={a.status === "morto" ? "destructive" : "secondary"} className="ml-2">{ANIMAL_STATUS_LABEL[a.status ?? ""] ?? a.status}</Badge>}
                    </TD>
                    <TD className="font-mono text-xs text-muted-foreground">{a.rfid ?? "—"}</TD>
                    <TD>{SEX_LABEL[a.sex ?? ""] ?? "—"}</TD>
                    <TD>{a.category_name}</TD>
                    <TD>{a.lot_code ?? <span className="text-muted-foreground">Sem lote</span>}</TD>
                    {multiFarm && <TD className="text-muted-foreground">{a.farm_name}</TD>}
                    <TD className="text-right">{a.age_months != null ? `${formatNumber(a.age_months)} m` : "—"}</TD>
                    <TD className="text-right font-medium">{formatKg(a.last_weight_kg)}</TD>
                    <TD className="text-muted-foreground">{formatDate(a.last_weighing_at)}</TD>
                    <TD className="whitespace-nowrap text-right">
                      <Link href={`/pecuaria/animais/${a.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Detalhes</Link>
                      {can(session, "records.delete", a.farm_id) && (
                        <DeleteRecordButton compact entity="animal" id={a.id!} label={a.ear_tag ?? ""}
                          details="Pesagens, vacinações, movimentações e demais históricos deste animal também deixam de aparecer. Para venda ou morte, use Registrar saída." />
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={page} total={count ?? 0} basePath="/pecuaria/animais" params={{ ...filters }} />
          </>
        )}
      </Card>
      {selectable && <BulkBar perms={perms} />}
      </SelectionProvider>
    </>
  );
}
