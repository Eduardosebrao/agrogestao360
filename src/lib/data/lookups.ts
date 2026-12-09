import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

export async function getCategories(supabase: ServerClient) {
  const { data } = await supabase
    .from("animal_categories").select("id, code, name, sex").is("deleted_at", null).eq("active", true).order("sort_order");
  return data ?? [];
}

export async function getLots(supabase: ServerClient, farmIds: string[], onlyActive = true) {
  let q = supabase.from("lots").select("id, code, name, farm_id, active").is("deleted_at", null).in("farm_id", farmIds).order("code");
  if (onlyActive) q = q.eq("active", true);
  const { data } = await q;
  return data ?? [];
}

export async function getHealthProducts(supabase: ServerClient, kind: "vacina" | "vermifugo") {
  const { data } = await supabase
    .from("health_products").select("id, name, default_interval_days, default_dose, active")
    .eq("kind", kind).is("deleted_at", null).eq("active", true).order("name");
  return data ?? [];
}

export async function getDiets(supabase: ServerClient) {
  const { data } = await supabase.from("diets").select("id, code, name, active").is("deleted_at", null).eq("active", true).order("name");
  return data ?? [];
}

/** Lê parâmetro de busca simples (string). */
export function sp(params: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = params[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim() : undefined;
}

/** Escapa curingas para uso em filtros ilike/or do PostgREST. */
export function likeTerm(term: string) {
  return term.replace(/[%_,()*\\]/g, " ").trim();
}
