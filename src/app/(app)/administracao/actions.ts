"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSession, can, hasTenantPermission } from "@/lib/auth/session";
import { friendlyDbError, formToObject, zodFieldErrors, type ActionState } from "@/lib/actions";
import { equipmentSchema, settingsSchema, userCreateSchema, reqText, optText, checkbox } from "@/lib/validation/schemas";
import { FARM_ROLES } from "@/lib/auth/permissions";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Criação de usuário: o Supabase Auth guarda a credencial (hash bcrypt); a
 * aplicação nunca armazena senhas. A chave service_role é usada apenas aqui,
 * no servidor, depois de validar que o chamador tem users.manage nas fazendas.
 */
export async function createUserAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = userCreateSchema.safeParse({ ...formToObject(formData), farm_ids: formData.getAll("farm_ids").map(String) });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  if (!session.tenantId) return { ok: false, message: "Usuário sem empresa." };
  const forbidden = d.farm_ids.filter((id) => !can(session, "users.manage", id));
  if (forbidden.length) return { ok: false, message: "Você não tem permissão para gerenciar usuários em uma das fazendas selecionadas." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: d.email, password: d.password, email_confirm: true,
    app_metadata: { tenant_id: session.tenantId, full_name: d.full_name },
    user_metadata: { full_name: d.full_name },
  });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    return { ok: false, message: exists ? "Já existe um usuário com este e-mail." : "Não foi possível criar o usuário: " + error.message, fieldErrors: exists ? { email: ["E-mail já cadastrado."] } : undefined };
  }
  const userId = data.user.id;
  // Vínculos criados com o cliente do usuário (RLS valida users.manage por fazenda)
  const supabase = await createClient();
  if (d.phone) await supabase.from("profiles").update({ phone: d.phone }).eq("id", userId);
  const { error: linkError } = await supabase.from("user_farms").insert(
    d.farm_ids.map((farm_id) => ({ tenant_id: session.tenantId!, user_id: userId, farm_id, role_code: d.role_code })),
  );
  if (linkError) {
    await admin.auth.admin.deleteUser(userId); // desfaz para manter consistência
    return { ok: false, message: friendlyDbError(linkError) };
  }
  revalidatePath("/administracao", "layout");
  return { ok: true, message: `Usuário ${d.full_name} criado.`, redirectTo: `/administracao/usuarios/${userId}` };
}

export async function updateUserAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const schema = z.object({ id: z.string().uuid(), full_name: reqText("Nome", 2, 120), phone: optText(30), active: checkbox, is_owner: checkbox });
  const parsed = schema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  if (!hasTenantPermission(session, "users.manage") && d.id !== session.userId) return { ok: false, message: "Sem permissão." };
  const supabase = await createClient();
  const { data: before } = await supabase.from("profiles").select("active, tenant_role").eq("id", d.id).maybeSingle();
  if (!before) return { ok: false, message: "Usuário não encontrado." };
  const values: Database["public"]["Tables"]["profiles"]["Update"] = { full_name: d.full_name, phone: d.phone ?? null };
  if (d.id !== session.userId) {
    values.active = d.active;
    if (session.tenantRole === "owner") values.tenant_role = d.is_owner ? "owner" : null;
  }
  const { error } = await supabase.from("profiles").update(values).eq("id", d.id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  // Bloqueia/desbloqueia login no Auth quando o status muda
  if ("active" in values && before.active !== d.active) {
    await createAdminClient().auth.admin.updateUserById(d.id, { ban_duration: d.active ? "none" : "876000h" });
  }
  revalidatePath("/administracao", "layout");
  return { ok: true, message: "Usuário atualizado." };
}

export async function linkUserFarmAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const schema = z.object({ user_id: z.string().uuid(), farm_id: z.string().uuid("Selecione a fazenda."), role_code: z.enum(FARM_ROLES, { error: "Selecione o perfil." }) });
  const parsed = schema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("user_farms").upsert({ ...parsed.data, tenant_id: session.tenantId! }, { onConflict: "user_id,farm_id" });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/administracao", "layout");
  return { ok: true, message: "Vínculo salvo." };
}

export async function unlinkUserFarmAction(linkId: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("user_farms").delete({ count: "exact" }).eq("id", linkId);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Sem permissão para remover este vínculo." };
  revalidatePath("/administracao", "layout");
  return { ok: true, message: "Vínculo removido." };
}

export async function sendResetLinkAction(email: string): Promise<ActionState> {
  const session = await requireSession();
  if (!hasTenantPermission(session, "users.manage")) return { ok: false, message: "Sem permissão." };
  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/redefinir-senha` });
  if (error) return { ok: false, message: /rate/i.test(error.message) ? "Aguarde alguns minutos antes de reenviar." : "Não foi possível enviar o e-mail." };
  return { ok: true, message: `Link de redefinição enviado para ${email}.` };
}

export async function saveSettingsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const parsed = settingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { data: cur } = await supabase.from("tenant_settings").select("settings").maybeSingle();
  const { error, count } = await supabase.from("tenant_settings")
    .update({ settings: { ...(cur?.settings as object), ...parsed.data }, updated_at: new Date().toISOString(), updated_by: session.userId }, { count: "exact" })
    .eq("tenant_id", session.tenantId!);
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (!count) return { ok: false, message: "Somente o proprietário pode alterar as configurações." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas." };
}

export async function saveEquipmentAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const id = String(formData.get("id") ?? "");
  const parsed = equipmentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const d = parsed.data;
  const values = { name: d.name, equipment_type: d.equipment_type, connection_type: d.connection_type, manufacturer: d.manufacturer ?? null,
    model: d.model ?? null, address: d.address ?? null, port: d.port ?? null, active: d.active, is_simulator: d.connection_type === "simulador" };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("equipment").update(values).eq("id", id)
    : await supabase.from("equipment").insert({ ...values, farm_id: d.farm_id, tenant_id: session.tenantId! });
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/administracao", "layout");
  return { ok: true, message: id ? "Equipamento atualizado." : "Equipamento cadastrado." };
}

export async function changeOwnPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { passwordSchema } = await import("@/lib/validation/schemas");
  const parsed = z.object({ password: passwordSchema, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." })
    .safeParse(formToObject(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: /different/i.test(error.message) ? "A nova senha deve ser diferente da atual." : "Não foi possível alterar a senha." };
  return { ok: true, message: "Senha alterada com sucesso." };
}
