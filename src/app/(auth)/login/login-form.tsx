"use client";
import Link from "next/link";
import { FormShell, Field, SubmitButton } from "@/components/app/form";
import { Input } from "@/components/ui/input";
import { signInAction } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  return (
    <FormShell action={signInAction}>
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" name="email" required>
        <Input type="email" autoComplete="email" placeholder="seu@email.com.br" autoFocus />
      </Field>
      <Field label="Senha" name="password" required>
        <Input type="password" autoComplete="current-password" placeholder="••••••••" />
      </Field>
      <div className="flex justify-end">
        <Link href="/recuperar-senha" className="text-sm text-primary hover:underline">Esqueci minha senha</Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Entrando...">Entrar</SubmitButton>
    </FormShell>
  );
}
