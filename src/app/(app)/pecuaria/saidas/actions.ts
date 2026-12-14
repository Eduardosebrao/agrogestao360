"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, zodFieldErrors, type ActionState } from "@/lib/actions";
import { exitSchema } from "@/lib/validation/schemas";
import { EXIT_TYPE_LABEL } from "@/lib/format";

function refresh() {
  revalidatePath("/pecuaria", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/confinamento", "layout");
}

/** EXT-01: registra a saída (venda, morte, perda...) de um ou vários animais em uma única transação. */
export async function registerExitsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ids = formData.getAll("animal_ids").map(String);
  const parsed = exitSchema.safeParse({
    exit_type: formData.get("exit_type") || undefined,
    exit_date: formData.get("exit_date"),
    cause: formData.get("cause") ?? undefined,
    destination: formData.get("destination") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    client_request_id: formData.get("client_request_id") ?? undefined,
    animal_ids: ids,
    weights: ids.map((id) => formData.get(`weight_${id}`) ?? ""),
  });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const hasWeights = d.weights.some((w) => w !== undefined);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_exits", {
    p_animal_ids: d.animal_ids, p_exit_type: d.exit_type, p_exit_date: d.exit_date,
    p_cause: d.cause ?? "", p_destination: d.destination ?? "", p_notes: d.notes ?? "",
    // pesos não informados seguem como nulos (o banco aceita null por posição)
    p_weights: (hasWeights ? d.weights.map((w) => w ?? null) : undefined) as number[],
    p_client_request_id: d.client_request_id ?? crypto.randomUUID(),
  });
  if (error) return { ok: false, message: friendlyDbError(error) };
  refresh();
  return {
    ok: true,
    message: `${EXIT_TYPE_LABEL[d.exit_type]}: saída registrada para ${data} animal(is).`,
    redirectTo: "/pecuaria/saidas",
  };
}

/** Estorno de saída lançada por engano: o animal volta a ficar ativo e o registro fica na auditoria. */
export async function cancelExitAction(id: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_exit", { p_exit_id: id });
  if (error) return { ok: false, message: friendlyDbError(error) };
  refresh();
  return { ok: true, message: "Saída estornada. O animal voltou a ficar ativo." };
}
