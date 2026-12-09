import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const error = typeof sp.erro === "string" ? sp.erro : undefined;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Acesse sua conta</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">Informe seu e-mail e senha para continuar.</p>
      {error === "link" && (
        <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Link inválido ou expirado. Solicite uma nova recuperação de senha.
        </p>
      )}
      <LoginForm next={next} />
      {process.env.NEXT_PUBLIC_SHOW_DEMO_USERS !== "false" && (
        <div className="mt-8 rounded-lg border border-dashed bg-muted/50 p-3 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Ambiente de demonstração</p>
          <p className="mt-1">Usuário: <code>proprietario@demo.agrogestao360.com.br</code></p>
          <p>Senha: <code>Demo@2026</code></p>
          <p className="mt-1">Outros perfis: admin.fazenda, gerente, veterinario, operador, consulta (mesmo domínio e senha).</p>
        </div>
      )}
    </>
  );
}
