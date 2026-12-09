"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { dewormingSchema, healthProductSchema, vaccinationSchema } from "@/lib/validation/schemas";

async function resolveAnimals(farmId: string, mode: "animal" | "lote", animalIds: string[], lotId?: string) {
  if (mode === "animal") return animalIds;
  const supabase = await createClient();
  const { data } = await supabase.from("animals").select("id").eq("farm_id", farmId).eq("lot_id", lotId!).eq("status", "ativo").is("deleted_at", null);
  return (data ?? []).map((a) => a.id);
}

function readHealthForm(formData: FormData) {
  return { ...formToObject(formData), animal_ids: formData.getAll("animal_ids").map(String) };
}

/** US-014: registro de vacinação (um animal, vários ou um lote inteiro) em uma única transação. */
export async function registerVaccinationAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = vaccinationSchema.safeParse(readHealthForm(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const ids = await resolveAnimals(d.farm_id, d.target_mode, d.animal_ids, d.lot_id);
  if (!ids.length) return { ok: false, message: "O lote selecionado não possui animais ativos." };
  const supabase = await createClient();
  const rows = ids.map((animal_id) => ({
    tenant_id: session.tenantId!, farm_id: d.farm_id, animal_id, product_id: d.product_id, applied_at: d.applied_at,
    dose: d.dose ?? null, product_batch: d.product_batch ?? null, responsible_name: d.responsible_name,
    responsible_user_id: session.userId, next_dose_date: d.next_dose_date ?? null, notes: d.notes ?? null,
  }));
  const { error } = await supabase.from("vaccinations").insert(rows);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/sanidade", "layout");
  return { ok: true, message: `Vacinação registrada para ${ids.length} animal(is).`, redirectTo: "/sanidade/vacinacao" };
}

/** US-015: registro de vermifugação. */
export async function registerDewormingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = dewormingSchema.safeParse(readHealthForm(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const ids = await resolveAnimals(d.farm_id, d.target_mode, d.animal_ids, d.lot_id);
  if (!ids.length) return { ok: false, message: "O lote selecionado não possui animais ativos." };
  const supabase = await createClient();
  const rows = ids.map((animal_id) => ({
    tenant_id: session.tenantId!, farm_id: d.farm_id, animal_id, product_id: d.product_id, applied_at: d.applied_at,
    dose: d.dose ?? null, responsible_name: d.responsible_name ?? null, responsible_user_id: session.userId,
    next_application_date: d.next_application_date ?? null, notes: d.notes ?? null,
  }));
  const { error } = await supabase.from("dewormings").insert(rows);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/sanidade", "layout");
  return { ok: true, message: `Vermifugação registrada para ${ids.length} animal(is).`, redirectTo: "/sanidade/vermifugacao" };
}

/** Cadastro auxiliar de vacinas e vermífugos. */
export async function saveHealthProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = healthProductSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { kind: d.kind, name: d.name, manufacturer: d.manufacturer ?? null, target: d.target ?? null,
    default_interval_days: d.default_interval_days ?? null, default_dose: d.default_dose ?? null, active: d.active };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("health_products").update(values).eq("id", id)
    : await supabase.from("health_products").insert({ ...values, tenant_id: session.tenantId! });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/sanidade", "layout");
  return { ok: true, message: id ? "Produto atualizado." : "Produto cadastrado.", redirectTo: "/sanidade/produtos" };
}
