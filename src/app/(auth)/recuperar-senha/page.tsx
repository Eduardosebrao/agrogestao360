"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormShell, Field, SubmitButton } from "@/components/app/form";
import { Input } from "@/components/ui/input";
import { requestPasswordResetAction } from "../actions";

export default function RecoverPage() {
  return (
    <>
      <Link href="/login" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar ao login
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Recuperar senha</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">Enviaremos um link para você criar uma nova senha. O link expira após o período configurado.</p>
      <FormShell action={requestPasswordResetAction} resetOnSuccess>
        <Field label="E-mail" name="email" required>
          <Input type="email" autoComplete="email" placeholder="seu@email.com.br" />
        </Field>
        <SubmitButton className="w-full" size="lg" pendingText="Enviando...">Enviar link de recuperação</SubmitButton>
      </FormShell>
    </>
  );
}
