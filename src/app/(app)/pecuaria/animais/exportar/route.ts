import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { applyAnimalFilters, readAnimalFilters } from "@/lib/data/animal-filters";
import { csvDecimal, toCsv } from "@/lib/csv";
import { ANIMAL_STATUS_LABEL, formatDate, todayISO } from "@/lib/format";

const PAGE = 1000; // limite de linhas por requisição do PostgREST
const MAX_ROWS = 50_000;

/**
 * EXT-02: exporta a listagem de animais (mesmos filtros da tela) em CSV para
 * Excel. As primeiras colunas seguem o modelo de importação, permitindo reaproveitar o arquivo.
 */
export async function GET(request: Request) {
  const session = await requireSession();
  const supabase = await createClient();
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = readAnimalFilters(params);

  const header = ["brinco", "sexo", "categoria", "rfid", "nome", "lote", "raca", "pelagem", "nascimento", "entrada", "origem",
    "peso", "observacoes", "data_ultima_pesagem", "idade_meses", "situacao", "fazenda", "codigo_fazenda", "confinamento"];
  const rows: unknown[][] = [header];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await applyAnimalFilters(supabase.from("v_animals")
      .select("ear_tag, sex, category_name, rfid, name, lot_code, breed, coat, birth_date, entry_date, origin, last_weight_kg, notes, last_weighing_at, age_months, status, farm_name, farm_code, active_feedlot_lot_code")
      .in("farm_id", session.scopeFarmIds), filters)
      .order("farm_code").order("ear_tag").range(from, from + PAGE - 1);
    if (error) return new Response("Não foi possível exportar os animais.", { status: 500 });
    for (const a of data ?? []) {
      rows.push([
        a.ear_tag, a.sex, a.category_name, a.rfid, a.name, a.lot_code, a.breed, a.coat,
        a.birth_date ? formatDate(a.birth_date) : "", a.entry_date ? formatDate(a.entry_date) : "", a.origin,
        csvDecimal(a.last_weight_kg, 1), a.notes, a.last_weighing_at ? formatDate(a.last_weighing_at) : "", a.age_months,
        ANIMAL_STATUS_LABEL[a.status ?? ""] ?? a.status, a.farm_name, a.farm_code, a.active_feedlot_lot_code,
      ]);
    }
    if (!data || data.length < PAGE) break;
  }
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="animais-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
