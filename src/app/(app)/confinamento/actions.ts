"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { dietSchema, feedingSchema, feedlotEntrySchema, feedlotLotSchema, penSchema } from "@/lib/validation/schemas";
import { parseDecimal } from "@/lib/format";

const done = (message: string, redirectTo?: string): ActionState => {
  revalidatePath("/confinamento", "layout");
  return { ok: true, message, redirectTo };
};

/** US-016: cadastro de curral (código, capacidade e fazenda obrigatórios). */
export async function savePenAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = penSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { code: d.code.toUpperCase(), name: d.name ?? null, capacity: d.capacity, area_m2: d.area_m2 ?? null, trough_length_m: d.trough_length_m ?? null, active: d.active };
  const supabase = await createClient();
  if (id) {
    const { data: occ } = await supabase.from("v_pen_occupancy").select("occupied").eq("id", id).maybeSingle();
    if (occ && d.capacity < (occ.occupied ?? 0)) return { ok: false, message: `A capacidade não pode ser menor que a ocupação atual (${occ.occupied} animais).` };
    const { error } = await supabase.from("pens").update({ ...values, row_version: d.row_version }).eq("id", id);
    if (error) return { ok: false, message: friendlyDbError(error) };
    return done("Curral atualizado.");
  }
  const { error } = await supabase.from("pens").insert({ ...values, farm_id: d.farm_id, tenant_id: session.tenantId! });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done(`Curral ${values.code} cadastrado.`);
}

export async function saveDietAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = dietSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { code: d.code.toUpperCase(), name: d.name, description: d.description ?? null, dry_matter_pct: d.dry_matter_pct ?? null, cost_per_kg: d.cost_per_kg ?? null, active: d.active };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("diets").update(values).eq("id", id) : await supabase.from("diets").insert({ ...values, tenant_id: session.tenantId! });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done(id ? "Dieta atualizada." : "Dieta cadastrada.");
}

/** US-017: criação de lote de confinamento (curral, data de início e fazenda obrigatórios). */
export async function createFeedlotLotAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = feedlotLotSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("feedlot_lots").insert({
    tenant_id: session.tenantId!, farm_id: d.farm_id, pen_id: d.pen_id, code: d.code.toUpperCase(), start_date: d.start_date,
    expected_end_date: d.expected_end_date ?? null, diet_id: d.diet_id ?? null, target_weight_kg: d.target_weight_kg ?? null, notes: d.notes ?? null,
  }).select("id").single();
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done("Lote de confinamento criado. Agora inclua os animais.", `/confinamento/lotes/${data.id}`);
}

/** US-018: entrada de animais (peso e data de entrada; atualiza ocupação — transação no banco). */
export async function addFeedlotAnimalsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ids = formData.getAll("animal_ids").map(String);
  const entries = ids.map((id) => ({ animal_id: id, weight: formData.get(`weight_${id}`) ?? "" }));
  const parsed = feedlotEntrySchema.safeParse({
    feedlot_lot_id: formData.get("feedlot_lot_id"), entry_date: formData.get("entry_date"), entries,
  });
  if (!parsed.success) {
    const missing = entries.filter((e) => parseDecimal(String(e.weight)) === null).length;
    return { ok: false, message: missing ? `Informe o peso de entrada de ${missing} animal(is) selecionado(s).` : "Verifique os dados informados.", fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feedlot_add_animals", {
    p_feedlot_lot_id: d.feedlot_lot_id, p_entry_date: d.entry_date,
    p_animal_ids: d.entries.map((e) => e.animal_id), p_entry_weights: d.entries.map((e) => e.weight),
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done(`${data} animal(is) incluído(s) no confinamento.`);
}

export async function removeFeedlotAnimalAction(id: string, exitDate: string, exitWeight: string): Promise<ActionState> {
  const supabase = await createClient();
  const w = parseDecimal(exitWeight);
  const { error } = await supabase.rpc("feedlot_remove_animal", { p_feedlot_animal_id: id, p_exit_date: exitDate, p_exit_weight_kg: (w ?? undefined) as number });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done("Saída do animal registrada.");
}

export async function closeFeedlotLotAction(id: string, endDate: string): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feedlot_close_lot", { p_feedlot_lot_id: id, p_end_date: endDate });
  if (error) return { ok: false, message: friendlyDbError(error) };
  return done(`Lote encerrado. Saída registrada para ${data} animal(is).`);
}

/** US-019: registro de trato (dieta, quantidade e data obrigatórias). */
export async function registerFeedingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = feedingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const { data: lot } = await supabase.from("feedlot_lots").select("farm_id, status").eq("id", d.feedlot_lot_id).maybeSingle();
  if (!lot) return { ok: false, message: "Lote de confinamento não encontrado." };
  const { error } = await supabase.from("feedings").insert({
    tenant_id: session.tenantId!, farm_id: lot.farm_id, feedlot_lot_id: d.feedlot_lot_id, diet_id: d.diet_id, feeding_date: d.feeding_date,
    meal_number: d.meal_number, quantity_kg: d.quantity_kg, leftover_kg: d.leftover_kg ?? null, notes: d.notes ?? null,
    head_count: 0, client_request_id: String(formData.get("client_request_id") || crypto.randomUUID()),
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/confinamento", "layout");
  return { ok: true, message: `Trato de ${d.quantity_kg.toLocaleString("pt-BR")} kg registrado.` };
}
