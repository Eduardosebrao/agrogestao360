"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { ownerSchema } from "@/lib/validation/schemas";
import { readSharesField } from "@/lib/owners";

/** EXT-05: cadastro de sócio/proprietário (permissão owners.manage — validada também por RLS). */
export async function saveOwnerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = ownerSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { name: d.name, document: d.document ?? null, phone: d.phone ?? null, email: d.email ?? null, notes: d.notes ?? null, active: d.active };
  const supabase = await createClient();
  const { error, count } = id
    ? await supabase.from("owners").update(values, { count: "exact" }).eq("id", id)
    : await supabase.from("owners").insert({ ...values, tenant_id: session.tenantId! }, { count: "exact" });
  if (error) {
    if (/owners_tenant_name_uk/.test(error.message ?? "")) return { ok: false, message: "Já existe um sócio com este nome.", fieldErrors: { name: ["Já existe um sócio com este nome."] } };
    return { ok: false, message: friendlyDbError(error) };
  }
  if (!count) return { ok: false, message: "Você não tem permissão para alterar sócios." };
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Sócio atualizado." : "Sócio cadastrado." };
}

/** Exclusão lógica; o banco bloqueia se o sócio ainda tiver participação. */
export async function deleteOwnerAction(id: string): Promise<ActionState> {
  await requireSession();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "Sócio inválido." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("owners").update({ deleted_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Você não tem permissão para excluir sócios." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Sócio excluído." };
}

/** Define os sócios de uma fazenda (substitui o conjunto; soma 100%). */
export async function setFarmOwnersAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const farmId = String(formData.get("farm_id") ?? "");
  if (!z.string().uuid().safeParse(farmId).success) return { ok: false, message: "Fazenda inválida." };
  const parsed = readSharesField(formData.get("shares"));
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_farm_owners", { p_farm_id: farmId, p_shares: parsed.shares });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: parsed.shares.length ? "Sócios da fazenda atualizados." : "Sócios da fazenda removidos." };
}

/** Define os sócios de um ou vários animais. Lista vazia = seguir os sócios da fazenda. */
export async function setAnimalOwnersAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const ids = String(formData.get("animal_ids") ?? "").split(",").filter(Boolean);
  if (!ids.length || !ids.every((i) => z.string().uuid().safeParse(i).success)) return { ok: false, message: "Selecione ao menos um animal." };
  const useFarm = formData.get("mode") === "fazenda";
  const parsed = useFarm ? { ok: true as const, shares: [] } : readSharesField(formData.get("shares"));
  if (!parsed.ok) return { ok: false, message: parsed.message };
  if (!useFarm && !parsed.shares.length) return { ok: false, message: "Informe ao menos um sócio ou escolha seguir os sócios da fazenda." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_animal_owners", { p_animal_ids: ids, p_shares: parsed.shares });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  const n = Number(data ?? ids.length);
  const back = String(formData.get("back") ?? "");
  return {
    ok: true,
    message: useFarm ? `${n} animal(is) voltaram a seguir os sócios da fazenda.` : `Sócios definidos para ${n} animal(is).`,
    redirectTo: back.startsWith("/") ? back : "/pecuaria/animais",
  };
}
