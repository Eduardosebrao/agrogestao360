/** Permissões espelhadas da tabela public.permissions. */
export const PERMISSIONS = [
  "dashboard.view",
  "farms.manage",
  "owners.manage",
  "animals.view",
  "animals.write",
  "lots.write",
  "movements.write",
  "exits.write",
  "weighings.write",
  "weighings.delete",
  "records.delete",
  "health.write",
  "health_products.manage",
  "feedlot.manage",
  "feedlot.entry",
  "feeding.write",
  "equipment.manage",
  "users.manage",
  "settings.manage",
  "audit.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const FARM_ROLES = ["farm_admin", "manager", "veterinarian", "field_operator", "viewer"] as const;
export type FarmRole = (typeof FARM_ROLES)[number];
