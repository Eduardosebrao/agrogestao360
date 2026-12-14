import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Verificação de saúde (sem segredos): indica se as variáveis do Supabase estão
 * configuradas e se a API de autenticação aceita a chave pública. Útil para
 * diagnosticar implantações (ex.: chave cortada ao configurar a Vercel).
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const result: Record<string, unknown> = {
    supabase_url_configurada: Boolean(url),
    supabase_host: url ? safeHost(url) : null,
    chave_publica_configurada: Boolean(anon),
    chave_publica_tamanho: anon.length,
    chave_publica_espacos: anon !== anon.trim(),
    chave_servico_configurada: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    site_url: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  };
  if (url && anon) {
    try {
      const res = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/settings`, { headers: { apikey: anon.trim() }, cache: "no-store" });
      result.auth_status = res.status;
      result.auth_ok = res.ok;
    } catch (e) {
      result.auth_ok = false;
      result.auth_erro = e instanceof Error ? e.message : String(e);
    }
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

function safeHost(u: string) {
  try {
    return new URL(u).host;
  } catch {
    return "URL inválida";
  }
}
