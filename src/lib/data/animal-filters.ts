import "server-only";
import { likeTerm, sp, UUID_RE } from "@/lib/data/lookups";

export const ANIMAL_STATUS_FILTERS = ["ativo", "vendido", "morto", "transferido", "inativo", "todos"] as const;

export interface AnimalFilters {
  q?: string; lote?: string; categoria?: string; sexo?: string; confinado?: string; situacao?: string; socio?: string;
}

export function readAnimalFilters(params: Record<string, string | string[] | undefined>): AnimalFilters {
  const situacao = sp(params, "situacao");
  return {
    q: sp(params, "q"), lote: sp(params, "lote"), categoria: sp(params, "categoria"), sexo: sp(params, "sexo"),
    confinado: sp(params, "confinado"),
    socio: sp(params, "socio") && UUID_RE.test(sp(params, "socio")!) ? sp(params, "socio") : undefined,
    situacao: situacao && (ANIMAL_STATUS_FILTERS as readonly string[]).includes(situacao) && situacao !== "ativo" ? situacao : undefined,
  };
}

/** Encadeamento mínimo usado pelos filtros (o builder do supabase-js satisfaz esta forma). */
interface Chain {
  eq(column: string, value: unknown): Chain;
  or(filters: string): Chain;
  not(column: string, operator: string, value: unknown): Chain;
  contains(column: string, value: unknown): Chain;
}

/**
 * Aplica os filtros da listagem de animais (US-007) a uma consulta em v_animals.
 * Reutilizado pela tela e pela exportação para garantirem o mesmo resultado.
 */
export function applyAnimalFilters<Q>(query: Q, f: AnimalFilters): Q {
  let q = query as unknown as Chain;
  if (f.situacao !== "todos") q = q.eq("status", f.situacao ?? "ativo");
  if (f.q) {
    const t = likeTerm(f.q);
    q = q.or(`ear_tag.ilike.%${t}%,rfid.ilike.%${t}%,name.ilike.%${t}%`);
  }
  if (f.lote) q = q.eq("lot_id", f.lote);
  if (f.categoria) q = q.eq("category_id", f.categoria);
  if (f.sexo === "M" || f.sexo === "F") q = q.eq("sex", f.sexo);
  if (f.confinado === "sim") q = q.not("active_feedlot_lot_id", "is", null);
  if (f.socio) q = q.contains("owner_ids", [f.socio]); // EXT-05: sócios efetivos (próprios ou da fazenda)
  return q as unknown as Q;
}
