"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { lotSchema } from "@/lib/validation/schemas";

/** US-009: criação de lote (código único na fazenda). */
export async function saveLotAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = lotSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { code: d.code.toUpperCase(), name: d.name ?? null, category_id: d.category_id ?? null, description: d.description ?? null, active: d.active };
  const supabase = await createClient();
  if (id) {
    const { error, count } = await supabase.from("lots").update({ ...values, row_version: d.row_version }, { count: "exact" }).eq("id", id);
    if (error) return { ok: false, message: friendlyDbError(error) };
    if (!count) return { ok: false, message: "Lote não encontrado ou sem permissão." };
    revalidatePath("/pecuaria", "layout");
    return { ok: true, message: "Lote atualizado.", redirectTo: `/pecuaria/lotes/${id}` };
  }
  const { data, error } = await supabase.from("lots").insert({ ...values, farm_id: d.farm_id, tenant_id: session.tenantId! }).select("id").single();
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pecuaria", "layout");
  return { ok: true, message: `Lote ${values.code} criado.`, redirectTo: `/pecuaria/lotes/${data.id}` };
}
