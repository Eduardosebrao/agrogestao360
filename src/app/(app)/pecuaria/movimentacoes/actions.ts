"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, zodFieldErrors, type ActionState } from "@/lib/actions";
import { movementSchema } from "@/lib/validation/schemas";

/** US-010: movimentação transacional (função move_animals grava origem, destino, data e histórico). */
export async function moveAnimalsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = movementSchema.safeParse({
    to_lot_id: formData.get("to_lot_id"),
    movement_date: formData.get("movement_date"),
    reason: formData.get("reason") ?? undefined,
    animal_ids: formData.getAll("animal_ids").map(String),
  });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("move_animals", {
    p_animal_ids: parsed.data.animal_ids, p_to_lot_id: parsed.data.to_lot_id,
    p_movement_date: parsed.data.movement_date, p_reason: parsed.data.reason ?? "",
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pecuaria", "layout");
  const n = Number(data ?? 0);
  return {
    ok: true,
    message: n === 0 ? "Os animais selecionados já estavam no lote de destino." : `${n} animal(is) movimentado(s) com sucesso.`,
    redirectTo: "/pecuaria/movimentacoes",
  };
}
