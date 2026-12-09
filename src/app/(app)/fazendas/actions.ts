"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { farmSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/lib/auth/session";

/** US-005: cadastro de fazenda (somente proprietário — validado também por RLS). */
export async function createFarmAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = farmSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const session = await requireSession();
  if (!session.tenantId) return { ok: false, message: "Usuário sem empresa vinculada." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("farms")
    .insert({ ...parsed.data, planted_area_ha: parsed.data.planted_area_ha ?? 0, tenant_id: session.tenantId })
    .select("id")
    .single();
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Fazenda cadastrada com sucesso.", redirectTo: `/fazendas/${data.id}` };
}

export async function updateFarmAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const rowVersion = Number(formData.get("row_version"));
  const parsed = farmSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("farms")
    .update({ ...parsed.data, planted_area_ha: parsed.data.planted_area_ha ?? 0, row_version: rowVersion }, { count: "exact" })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Você não tem permissão para editar esta fazenda." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Fazenda atualizada.", redirectTo: `/fazendas/${id}` };
}
