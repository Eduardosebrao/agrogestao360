"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, type ActionState } from "@/lib/actions";

/** US-003: grava o contexto (fazenda ativa) no perfil do usuário. null = consolidado. */
export async function setActiveFarmAction(farmId: string | null): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_active_farm", { p_farm_id: farmId as string });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}
