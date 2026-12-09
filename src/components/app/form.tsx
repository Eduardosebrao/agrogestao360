"use client";
import * as React from "react";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/actions";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const FieldErrorsContext = React.createContext<ActionState["fieldErrors"]>(undefined);

/**
 * Formulário padrão: executa a server action, exibe toast de sucesso/erro,
 * mostra erros por campo e redireciona quando a action indicar.
 */
export function FormShell({
  action, children, className, onSuccess, resetOnSuccess = false, ...rest
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onSuccess?: (state: ActionState) => void;
  resetOnSuccess?: boolean;
} & Omit<React.ComponentProps<"form">, "action" | "onSubmit">) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  const router = useRouter();
  const formRef = React.useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state || state.ok === undefined) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(state);
      if (state.redirectTo) router.push(state.redirectTo);
      else router.refresh();
    } else if (state.message) {
      toast.error(state.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <FieldErrorsContext.Provider value={state?.ok === false ? state.fieldErrors : undefined}>
      <form ref={formRef} action={formAction} className={cn("space-y-5", className)} noValidate {...rest}>
        {state?.ok === false && state.message && !state.fieldErrors && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {state.message}
          </div>
        )}
        {children}
      </form>
    </FieldErrorsContext.Provider>
  );
}

export function useFieldError(name: string) {
  const errors = React.useContext(FieldErrorsContext);
  return errors?.[name]?.[0];
}

export function Field({
  label, name, required, hint, children, className,
}: {
  label: string; name: string; required?: boolean; hint?: string; children: React.ReactNode; className?: string;
}) {
  const error = useFieldError(name);
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={name}>
        {label} {required && <span className="text-destructive" aria-hidden>*</span>}
      </Label>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            id: name, name, "aria-invalid": error ? true : undefined,
          })
        : children}
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function SubmitButton({ children, pendingText = "Salvando...", ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {pending ? pendingText : children}
    </Button>
  );
}

export function FormGrid({ children, cols = 2, className }: { children: React.ReactNode; cols?: 1 | 2 | 3 | 4; className?: string }) {
  const map = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" };
  return <div className={cn("grid gap-4", map[cols], className)}>{children}</div>;
}

export function FormActions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">{children}</div>;
}
