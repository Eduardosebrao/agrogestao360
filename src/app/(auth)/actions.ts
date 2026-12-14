"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";
import { passwordSchema } from "@/lib/validation/schemas";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe a senha."),
  next: z.string().optional(),
});

/** US-001: login com e-mail e senha (Supabase Auth emite access token JWT + refresh token). */
export async function signInAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Verifique os campos.", fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    // Mensagem genérica: não revela se o e-mail existe.
    const rate = /rate|too many/i.test(error.message);
    if (rate) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos e tente novamente." };
    // Falhas de configuração/rede não são credenciais inválidas: mensagem distinta ajuda o suporte.
    const credenciais = error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message);
    if (!credenciais && (error.status === 0 || error.status === undefined || error.status >= 500 || /api key/i.test(error.message))) {
      console.error("Falha no login (configuração ou rede):", error.status, error.code, error.message);
      return { ok: false, message: "Não foi possível conectar ao serviço de autenticação. Tente novamente em instantes; se persistir, avise o administrador." };
    }
    if (/email not confirmed/i.test(error.message)) {
      return { ok: false, message: "E-mail ainda não confirmado. Verifique sua caixa de entrada." };
    }
    return { ok: false, message: "E-mail ou senha inválidos." };
  }
  const { data: access } = await supabase.rpc("register_access");
  const result = access as { ok: boolean; reason?: string } | null;
  if (!result?.ok) {
    await supabase.auth.signOut();
    return { ok: false, message: "Usuário inativo ou sem empresa vinculada. Procure o administrador." };
  }
  const next = parsed.data.next && parsed.data.next.startsWith("/") && !parsed.data.next.startsWith("//") ? parsed.data.next : null;
  return { ok: true, redirectTo: next ?? "/selecionar-fazenda" };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** US-002: envia link de recuperação (expira conforme configuração do Supabase Auth). */
export async function requestPasswordResetAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return { ok: false, message: "Informe um e-mail válido.", fieldErrors: { email: ["Informe um e-mail válido."] } };
  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${site}/auth/callback?next=/redefinir-senha`,
  });
  if (error && /rate/i.test(error.message)) {
    return { ok: false, message: "Muitas solicitações. Aguarde alguns minutos antes de tentar novamente." };
  }
  // Resposta idêntica exista ou não o e-mail (evita enumeração de usuários).
  return { ok: true, message: "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha." };
}

export async function updatePasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." });
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Verifique os campos.", fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { ok: false, message: "Link inválido ou expirado. Solicite uma nova recuperação de senha." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const same = /different from the old/i.test(error.message);
    return { ok: false, message: same ? "A nova senha deve ser diferente da anterior." : "Não foi possível alterar a senha. Solicite um novo link." };
  }
  return { ok: true, message: "Senha alterada com sucesso.", redirectTo: "/dashboard" };
}
