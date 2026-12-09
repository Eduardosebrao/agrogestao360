import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { FarmPicker } from "./farm-picker";

export const metadata: Metadata = { title: "Selecionar fazenda" };

/** US-003: após o login, o usuário escolhe a fazenda (somente as autorizadas, com nome e código). */
export default async function SelectFarmPage() {
  const session = await requireSession();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Olá, ${session.fullName.split(" ")[0]}!`} description="Selecione a fazenda em que deseja trabalhar. Você pode trocar a qualquer momento pelo seletor no topo da tela." />
      {session.farms.length === 0 ? (
        <EmptyState title="Nenhuma fazenda autorizada" description="Seu usuário ainda não está vinculado a nenhuma fazenda. Solicite acesso ao administrador." />
      ) : (
        <FarmPicker farms={session.farms.map((f) => ({ ...f, roleName: session.roleNames[f.role] ?? f.role }))} activeFarmId={session.activeFarmId} />
      )}
    </div>
  );
}
