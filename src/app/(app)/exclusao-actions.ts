"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, type ActionState } from "@/lib/actions";
import { DELETABLE_ENTITIES, deletionMessage, describeCounts, type DeletableEntity } from "@/lib/deletion";

const deleteInput = z.object({
  entity: z.enum(DELETABLE_ENTITIES),
  id: z.string().uuid(),
  redirectTo: z.string().startsWith("/").optional(),
});

/**
 * EXT-04: exclusão (lógica) de um registro lançado por engano. Permissão,
 * bloqueios e exclusão dos dependentes ficam na função public.delete_record.
 */
export async function deleteRecordAction(entity: DeletableEntity, id: string, redirectTo?: string): Promise<ActionState> {
  await requireSession();
  const parsed = deleteInput.safeParse({ entity, id, redirectTo });
  if (!parsed.success) return { ok: false, message: "Registro inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_record", { p_entity: parsed.data.entity, p_id: parsed.data.id });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: deletionMessage(parsed.data.entity, data as Record<string, unknown>), redirectTo: parsed.data.redirectTo };
}

/** EXT-04: limpa todos os dados de uma fazenda (somente proprietário; exige digitar o código). */
export async function clearFarmDataAction(farmId: string, confirmCode: string): Promise<ActionState> {
  await requireSession();
  if (!z.string().uuid().safeParse(farmId).success) return { ok: false, message: "Fazenda inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("clear_farm_data", { p_farm_id: farmId, p_confirm_code: confirmCode });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  const extra = describeCounts(data as Record<string, unknown>);
  return { ok: true, message: extra ? `Dados da fazenda excluídos: ${extra}.` : "A fazenda já estava sem dados." };
}

/** EXT-04: exclusão de vários registros do mesmo tipo em uma única transação (ex.: animais selecionados). */
export async function deleteRecordsAction(entity: DeletableEntity, ids: string[]): Promise<ActionState> {
  await requireSession();
  const parsed = z.object({ entity: z.enum(DELETABLE_ENTITIES), ids: z.array(z.string().uuid()).min(1).max(1000) }).safeParse({ entity, ids });
  if (!parsed.success) return { ok: false, message: "Seleção inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_records", { p_entity: parsed.data.entity, p_ids: parsed.data.ids });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/", "layout");
  const n = parsed.data.ids.length;
  const extra = describeCounts(data as Record<string, unknown>);
  return { ok: true, message: `${n.toLocaleString("pt-BR")} registro(s) excluído(s).${extra ? ` Também foram excluídos: ${extra}.` : ""}` };
}
