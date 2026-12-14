/**
 * EXT-05: participação (%) de sócios em fazendas e animais. Validação usada na
 * tela e nas server actions; o banco repete as mesmas regras (set_farm_owners,
 * set_animal_owners e trigger de soma 100%).
 */
import { parseDecimal } from "@/lib/format";

export type ShareInput = { owner_id: string; share_pct: number };

export type ShareRowDraft = { owner_id: string; share_pct: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Soma em centésimos para evitar erro de arredondamento (33,33 + 66,67 = 100). */
export function sumShares(values: (number | null)[]): number {
  return values.reduce<number>((acc, v) => acc + Math.round((v ?? 0) * 100), 0) / 100;
}

export type ParsedShares = { ok: true; shares: ShareInput[] } | { ok: false; message: string };

/**
 * Valida as linhas digitadas: sócio selecionado, sem repetição, percentual
 * entre 0 (exclusivo) e 100 com até 2 casas, soma 100%. Linhas totalmente em
 * branco são ignoradas. Lista vazia é válida (= sem participação definida).
 */
export function parseShares(rows: ShareRowDraft[]): ParsedShares {
  const filled = rows.filter((r) => r.owner_id || r.share_pct.trim());
  const seen = new Set<string>();
  const shares: ShareInput[] = [];
  for (const r of filled) {
    if (!r.owner_id || !UUID.test(r.owner_id)) return { ok: false, message: "Selecione o sócio em todas as linhas preenchidas." };
    if (seen.has(r.owner_id)) return { ok: false, message: "O mesmo sócio foi informado mais de uma vez." };
    const pct = parseDecimal(r.share_pct);
    if (pct === null) return { ok: false, message: "Informe o percentual de cada sócio." };
    if (pct <= 0 || pct > 100 || Math.abs(Math.round(pct * 100) - pct * 100) > 1e-6) {
      return { ok: false, message: "Cada percentual deve ser maior que 0 e no máximo 100, com até 2 casas decimais." };
    }
    seen.add(r.owner_id);
    shares.push({ owner_id: r.owner_id, share_pct: pct });
  }
  if (shares.length) {
    const total = sumShares(shares.map((s) => s.share_pct));
    if (total !== 100) {
      return { ok: false, message: `A soma das participações deve ser 100% (hoje: ${total.toLocaleString("pt-BR")}%).` };
    }
  }
  return { ok: true, shares };
}

/** Lê o campo oculto "shares" (JSON) enviado pelo editor de participações. */
export function readSharesField(raw: FormDataEntryValue | null): ParsedShares {
  try {
    const rows = JSON.parse(String(raw ?? "[]")) as unknown;
    if (!Array.isArray(rows)) throw new Error();
    return parseShares(rows.map((r) => ({ owner_id: String(r?.owner_id ?? ""), share_pct: String(r?.share_pct ?? "") })));
  } catch {
    return { ok: false, message: "Lista de participações inválida." };
  }
}

/** "Hermas Brandão 70% · Hermas Brandão Junior 30%" */
export function describeShares(shares: { owner_name: string | null; share_pct: number | null }[]): string {
  return shares.map((s) => `${s.owner_name} ${(s.share_pct ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`).join(" · ");
}
