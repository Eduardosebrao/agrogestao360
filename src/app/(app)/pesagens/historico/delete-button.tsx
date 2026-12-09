"use client";
import { Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/app/confirm-action";
import { deleteWeighingAction } from "../actions";

export function DeleteWeighingButton({ id, label }: { id: string; label: string }) {
  return (
    <ConfirmAction variant="ghost" size="sm" confirmVariant="destructive" confirmLabel="Excluir pesagem"
      title="Excluir pesagem?" description={`A pesagem ${label} será excluída logicamente e deixará de compor os indicadores. O registro permanece na auditoria.`}
      onConfirm={() => deleteWeighingAction(id)}>
      <Trash2 className="text-destructive" />
    </ConfirmAction>
  );
}
