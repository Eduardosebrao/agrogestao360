"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { animalSchema } from "@/lib/validation/schemas";

function payload(d: ReturnType<typeof animalSchema.parse>) {
  return {
    ear_tag: d.ear_tag, rfid: d.rfid ?? null, name: d.name ?? null, sex: d.sex, category_id: d.category_id,
    lot_id: d.lot_id ?? null, breed: d.breed ?? null, coat: d.coat ?? null, birth_date: d.birth_date ?? null,
    entry_date: d.entry_date, origin: d.origin, notes: d.notes ?? null,
  };
}

/** US-006: cadastro de animal (brinco único por fazenda, RFID opcional e único). */
export async function createAnimalAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = animalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("animals")
    .insert({ ...payload(parsed.data), farm_id: parsed.data.farm_id, tenant_id: session.tenantId! })
    .select("id")
    .single();
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pecuaria", "layout");
  const another = formData.get("_another") === "1";
  return {
    ok: true,
    message: `Animal ${parsed.data.ear_tag.toUpperCase()} cadastrado com sucesso.`,
    redirectTo: another ? `/pecuaria/animais/novo?fazenda=${parsed.data.farm_id}&ok=${Date.now()}` : `/pecuaria/animais/${data.id}`,
  };
}

/**
 * US-008: atualização com auditoria (trigger), row_version (concorrência otimista)
 * e sync_updated_at. Mudança de lote deve ser feita via movimentação (histórico).
 */
export async function updateAnimalAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const parsed = animalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { lot_id: _ignored, ...rest } = payload(parsed.data);
  void _ignored;
  const { error, count } = await supabase
    .from("animals")
    .update({ ...rest, row_version: parsed.data.row_version }, { count: "exact" })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Animal não encontrado ou sem permissão de edição." };
  revalidatePath("/pecuaria", "layout");
  return { ok: true, message: "Dados do animal atualizados.", redirectTo: `/pecuaria/animais/${id}` };
}
