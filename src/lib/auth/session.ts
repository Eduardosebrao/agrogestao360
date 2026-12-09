import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Permission } from "./permissions";

export interface FarmContext {
  id: string;
  code: string;
  name: string;
  active: boolean;
  role: string; // perfil efetivo do usuário nesta fazenda
}

export interface SessionContext {
  userId: string;
  email: string;
  fullName: string;
  tenantId: string | null;
  tenantName: string | null;
  isDemo: boolean;
  tenantRole: string | null;
  isPlatformAdmin: boolean;
  farms: FarmContext[];
  activeFarmId: string | null; // null = visão consolidada
  activeFarm: FarmContext | null;
  /** fazendas no escopo atual (ativa ou todas as autorizadas) */
  scopeFarmIds: string[];
  permissionsByFarm: Record<string, Permission[]>;
  roleNames: Record<string, string>;
}

/**
 * Carrega o contexto do usuário autenticado (uma vez por requisição).
 * Toda informação vem do banco sob RLS; o frontend apenas reflete as permissões
 * para exibir/ocultar ações — a autorização efetiva é do banco.
 */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, tenant_id, tenant_role, is_platform_admin, active, active_farm_id, deleted_at")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || !profile.active || profile.deleted_at) return null;

  const [{ data: farms }, { data: links }, { data: rolePerms }, { data: roles }, { data: tenant }] = await Promise.all([
    supabase.from("farms").select("id, code, name, active").is("deleted_at", null).order("name"),
    supabase.from("user_farms").select("farm_id, role_code").eq("user_id", userId).is("deleted_at", null),
    supabase.from("role_permissions").select("role_code, permission_code"),
    supabase.from("roles").select("code, name"),
    profile.tenant_id
      ? supabase.from("tenants").select("name, is_demo").eq("id", profile.tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const permsByRole = new Map<string, Permission[]>();
  for (const rp of rolePerms ?? []) {
    const list = permsByRole.get(rp.role_code) ?? [];
    list.push(rp.permission_code as Permission);
    permsByRole.set(rp.role_code, list);
  }
  const linkRole = new Map((links ?? []).map((l) => [l.farm_id, l.role_code]));
  const isOwner = profile.tenant_role === "owner";

  const farmCtx: FarmContext[] = (farms ?? [])
    .map((f) => ({ ...f, role: isOwner ? "owner" : (linkRole.get(f.id) ?? "") }))
    .filter((f) => f.role || profile.is_platform_admin);

  const permissionsByFarm: Record<string, Permission[]> = {};
  for (const f of farmCtx) permissionsByFarm[f.id] = permsByRole.get(f.role) ?? [];

  const activeFarm = farmCtx.find((f) => f.id === profile.active_farm_id) ?? null;
  return {
    userId,
    email: profile.email,
    fullName: profile.full_name || profile.email,
    tenantId: profile.tenant_id,
    tenantName: tenant?.name ?? null,
    isDemo: Boolean(tenant?.is_demo),
    tenantRole: profile.tenant_role,
    isPlatformAdmin: profile.is_platform_admin,
    farms: farmCtx,
    activeFarmId: activeFarm?.id ?? null,
    activeFarm,
    scopeFarmIds: activeFarm ? [activeFarm.id] : farmCtx.map((f) => f.id),
    permissionsByFarm,
    roleNames: Object.fromEntries((roles ?? []).map((r) => [r.code, r.name])),
  };
});

export async function requireSession(): Promise<SessionContext> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** Usuário possui a permissão na fazenda informada (ou em alguma fazenda do escopo, se omitida). */
export function can(session: SessionContext, permission: Permission, farmId?: string | null): boolean {
  if (farmId) return (session.permissionsByFarm[farmId] ?? []).includes(permission);
  return session.scopeFarmIds.some((id) => (session.permissionsByFarm[id] ?? []).includes(permission));
}

/** Fazendas (ativas) do escopo onde o usuário possui a permissão — usado nos formulários de cadastro. */
export function farmsWith(session: SessionContext, permission: Permission): FarmContext[] {
  return session.farms.filter(
    (f) => f.active && session.scopeFarmIds.includes(f.id) && (session.permissionsByFarm[f.id] ?? []).includes(permission),
  );
}

export function hasTenantPermission(session: SessionContext, permission: Permission): boolean {
  return session.farms.some((f) => (session.permissionsByFarm[f.id] ?? []).includes(permission));
}
