"use client";
import * as React from "react";
import { useTransition } from "react";
import { Trash2, Eraser } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ConfirmAction } from "@/components/app/confirm-action";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { clearFarmDataAction, deleteRecordAction } from "@/app/(app)/exclusao-actions";
import { ENTITY_LABEL, type DeletableEntity } from "@/lib/deletion";

/**
 * EXT-04: botão "Excluir" com confirmação. A exclusão é lógica: o registro
 * some das telas e dos indicadores, mas permanece na auditoria.
 * `compact` mostra só o ícone (uso em linhas de tabela).
 */
export function DeleteRecordButton({
  entity, id, label, details, redirectTo, compact = false,
}: {
  entity: DeletableEntity; id: string; label: string; details?: React.ReactNode; redirectTo?: string; compact?: boolean;
}) {
  const name = ENTITY_LABEL[entity].toLowerCase();
  return (
    <ConfirmAction
      variant={compact ? "ghost" : "outline"} size={compact ? "sm" : undefined} confirmVariant="destructive"
      confirmLabel={`Excluir ${name}`} title={`Excluir ${name} ${label}?`}
      description={<>
        {details && <span className="mb-2 block">{details}</span>}
        <span className="block">Use para apagar registros lançados por engano ou de teste. O registro deixa de aparecer nas telas e nos indicadores, mas fica guardado no histórico de auditoria.</span>
      </>}
      onConfirm={() => deleteRecordAction(entity, id, redirectTo)}>
      <Trash2 className="text-destructive" aria-label={compact ? `Excluir ${name} ${label}` : undefined} />
      {!compact && "Excluir"}
    </ConfirmAction>
  );
}

/** EXT-04: limpar todos os dados de uma fazenda (ex.: demonstração). Exige digitar o código. */
export function ClearFarmDataButton({ farmId, code, name }: { farmId: string; code: string; name: string }) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const matches = typed.trim().toUpperCase() === code.toUpperCase();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setTyped(""); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><Eraser className="text-destructive" /> Limpar dados da fazenda</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Limpar todos os dados de {name}?</DialogTitle>
          <DialogDescription>
            Exclui animais, lotes, pesagens, movimentações, saídas, vacinações, vermifugações, currais, lotes de
            confinamento e tratos desta fazenda. A fazenda, os usuários, os produtos e as dietas continuam cadastrados.
            Use para apagar dados de teste ou de demonstração antes de começar a usar com dados reais.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="confirm-code">Para confirmar, digite o código da fazenda: <strong>{code}</strong></Label>
          <Input id="confirm-code" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" placeholder={code} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancelar</Button>
          <Button variant="destructive" disabled={!matches || pending}
            onClick={() => start(async () => {
              const r = await clearFarmDataAction(farmId, typed);
              if (r.ok) { toast.success(r.message ?? "Dados excluídos."); setOpen(false); setTyped(""); router.refresh(); }
              else toast.error(r.message ?? "Não foi possível concluir.");
            })}>
            {pending ? "Excluindo..." : "Excluir todos os dados"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
