import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { FarmSwitcher } from "@/components/layout/farm-switcher";
import { UserMenu } from "@/components/layout/user-menu";
import type { Permission } from "@/lib/auth/permissions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  if (!session) redirect("/login");

  const perms = new Set<Permission>();
  for (const id of session.scopeFarmIds) for (const p of session.permissionsByFarm[id] ?? []) perms.add(p);
  // Itens de administração visíveis a todos os usuários autenticados (somente leitura quando sem permissão)
  const roleLabel = session.isPlatformAdmin
    ? "Administrador da plataforma"
    : session.tenantRole === "owner"
      ? "Proprietário"
      : session.activeFarm
        ? session.roleNames[session.activeFarm.role] ?? "Usuário"
        : [...new Set(session.farms.map((f) => session.roleNames[f.role]))].join(" / ") || "Usuário";

  return (
    <AppShell
      permissions={[...perms]}
      demoBanner={session.isDemo}
      header={
        <div className="flex flex-1 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {session.farms.length > 0 ? (
              <FarmSwitcher farms={session.farms} activeFarmId={session.activeFarmId} />
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma fazenda vinculada</p>
            )}
            {session.tenantName && <p className="hidden truncate text-sm text-muted-foreground xl:block">{session.tenantName}</p>}
          </div>
          <UserMenu name={session.fullName} email={session.email} roleLabel={roleLabel} />
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
