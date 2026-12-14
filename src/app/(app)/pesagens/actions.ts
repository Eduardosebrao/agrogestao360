"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth/session";
import { friendlyDbError, zodFieldErrors, formToObject, type ActionState } from "@/lib/actions";
import { bulkWeighingSchema, weighingSchema } from "@/lib/validation/schemas";
import { normalizeRfid } from "@/lib/equipment/types";

/** US-011: pesagem manual (data automática = hoje; histórico preservado). */
export async function registerWeighingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = weighingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const now = new Date();
  // data informada + horário atual (permite lançar pesagem do dia anterior)
  const weighedAt = d.weighed_on === now.toISOString().slice(0, 10) ? now.toISOString() : `${d.weighed_on}T12:00:00-03:00`;
  const { error } = await supabase.rpc("register_weighing", {
    p_animal_id: d.animal_id, p_weight_kg: d.weight_kg, p_weighed_at: weighedAt, p_source: "manual",
    p_notes: d.notes ?? "", p_client_request_id: d.client_request_id ?? crypto.randomUUID(),
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pesagens", "layout");
  revalidatePath("/pecuaria", "layout");
  return { ok: true, message: `Pesagem de ${d.weight_kg.toLocaleString("pt-BR")} kg registrada.`, data: { animalId: d.animal_id } };
}

export interface AnimalLookup {
  id: string; ear_tag: string; rfid: string | null; farm_id: string; farm_name: string; category_name: string;
  lot_code: string | null; last_weight_kg: number | null; last_weighing_at: string | null; gmd_kg: number | null;
}

/** Passo 2 do fluxo de integração: localizar o animal pela etiqueta RFID lida. */
export async function lookupAnimalByRfidAction(tag: string): Promise<{ ok: boolean; message?: string; animal?: AnimalLookup }> {
  const session = await requireSession();
  const rfid = normalizeRfid(tag);
  if (rfid.length < 4) return { ok: false, message: "Etiqueta RFID inválida." };
  const supabase = await createClient();
  const { data } = await supabase.from("v_animals")
    .select("id, ear_tag, rfid, farm_id, farm_name, category_name, lot_code, last_weight_kg, last_weighing_at, status")
    .eq("rfid", rfid).in("farm_id", session.scopeFarmIds).maybeSingle();
  if (!data) return { ok: false, message: `Nenhum animal ativo encontrado com o RFID ${rfid} nas fazendas do escopo atual.` };
  if (data.status !== "ativo") return { ok: false, message: "O animal localizado não está ativo." };
  const { data: perf } = await supabase.from("v_animal_performance").select("gmd_kg").eq("animal_id", data.id!).maybeSingle();
  return { ok: true, animal: { ...(data as unknown as AnimalLookup), gmd_kg: perf?.gmd_kg ?? null } };
}

/** Passos 4–7: associa o peso ao animal, valida e registra (origem = simulador). */
export async function registerSimulatedWeighingAction(input: {
  animalId: string; weightKg: number; rfid: string; equipmentId?: string | null; clientRequestId: string;
}): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_weighing", {
    p_animal_id: input.animalId, p_weight_kg: input.weightKg, p_weighed_at: new Date().toISOString(),
    p_source: "simulador", p_equipment_id: input.equipmentId ?? (undefined as unknown as string),
    p_rfid_read: input.rfid, p_client_request_id: input.clientRequestId,
    p_notes: "Pesagem via simulador de balança/RFID (SIMULAÇÃO)",
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pesagens", "layout");
  const { data: perf } = await supabase.from("v_animal_performance").select("*").eq("animal_id", input.animalId).maybeSingle();
  return { ok: true, message: "Pesagem simulada registrada.", data: { weighingId: data, perf } };
}

/** Correção: exclusão lógica de pesagem (requer permissão weighings.delete). */
export async function deleteWeighingAction(id: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("weighings").update({ deleted_at: new Date().toISOString() }, { count: "exact" }).eq("id", id).is("deleted_at", null);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Pesagem não encontrada ou sem permissão." };
  revalidatePath("/pesagens", "layout");
  return { ok: true, message: "Pesagem excluída (exclusão lógica, mantida na auditoria)." };
}

/** EXT-02: pesagem em lote — vários animais com a mesma data, gravados em uma única transação. */
export async function registerBulkWeighingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ids = formData.getAll("animal_ids").map(String);
  const entries = ids
    .map((id) => ({ animal_id: id, weight: String(formData.get(`weight_${id}`) ?? "").trim() }))
    .filter((e) => e.weight !== "");
  const parsed = bulkWeighingSchema.safeParse({
    weighed_on: formData.get("weighed_on"), notes: formData.get("notes") ?? undefined,
    client_request_id: formData.get("client_request_id") ?? undefined, entries,
  });
  if (!parsed.success) {
    const bad = parsed.error.issues.find((i) => i.path[0] === "entries" && typeof i.path[1] === "number");
    if (bad) return { ok: false, message: `Peso inválido no ${Number(bad.path[1]) + 1}º animal informado: ${bad.message}` };
    return zodFieldErrors(parsed.error);
  }
  const d = parsed.data;
  const now = new Date();
  const weighedAt = d.weighed_on === now.toISOString().slice(0, 10) ? now.toISOString() : `${d.weighed_on}T12:00:00-03:00`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_weighings", {
    p_animal_ids: d.entries.map((e) => e.animal_id), p_weights: d.entries.map((e) => e.weight),
    p_weighed_at: weighedAt, p_client_request_id: d.client_request_id ?? crypto.randomUUID(), p_notes: d.notes ?? "",
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/pesagens", "layout");
  revalidatePath("/pecuaria", "layout");
  const skipped = ids.length - d.entries.length;
  return {
    ok: true,
    message: `${data} pesagem(ns) registrada(s).${skipped ? ` ${skipped} animal(is) sem peso informado foram ignorados.` : ""}`,
    redirectTo: "/pesagens/historico",
  };
}
