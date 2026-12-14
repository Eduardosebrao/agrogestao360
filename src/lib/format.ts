/**
 * Formatação pt-BR: datas DD/MM/AAAA, números com vírgula decimal,
 * peso em kg, área em hectares, moeda em reais.
 */
const TZ = "America/Sao_Paulo";

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: max });

export const EMPTY = "—";

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function formatNumber(v: unknown, decimals = 0, maxDecimals = decimals): string {
  const n = toNumber(v);
  return n === null ? EMPTY : nf(decimals, maxDecimals).format(n);
}

export function formatKg(v: unknown, decimals = 1): string {
  const n = toNumber(v);
  return n === null ? EMPTY : `${nf(0, decimals).format(n)} kg`;
}

export function formatGmd(v: unknown): string {
  const n = toNumber(v);
  return n === null ? EMPTY : `${nf(3, 3).format(n)} kg/dia`;
}

export function formatHa(v: unknown): string {
  const n = toNumber(v);
  return n === null ? EMPTY : `${nf(0, 2).format(n)} ha`;
}

export function formatPct(v: unknown, decimals = 1): string {
  const n = toNumber(v);
  return n === null ? EMPTY : `${nf(0, decimals).format(n)}%`;
}

export function formatBRL(v: unknown): string {
  const n = toNumber(v);
  return n === null ? EMPTY : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
}

/** Datas sem hora (YYYY-MM-DD) são tratadas como data civil, sem conversão de fuso. */
export function formatDate(v: string | Date | null | undefined): string {
  if (!v) return EMPTY;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-");
    return `${d}/${m}/${y}`;
  }
  const date = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(date.getTime())) return EMPTY;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

export function formatDateTime(v: string | Date | null | undefined): string {
  if (!v) return EMPTY;
  const date = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(date.getTime())) return EMPTY;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(date);
}

/** "2026-03" -> "mar/26" */
export function formatMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${names[(m ?? 1) - 1]}/${String(y).slice(2)}`;
}

/** Data de hoje (YYYY-MM-DD) no fuso de Brasília. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Converte "1.234,5" ou "1234.5" em número. */
export function parseDecimal(v: FormDataEntryValue | string | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s) return null;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export const SEX_LABEL: Record<string, string> = { M: "Macho", F: "Fêmea" };
export const ORIGIN_LABEL: Record<string, string> = {
  nascimento: "Nascimento", compra: "Compra", transferencia: "Transferência", outro: "Outro",
};
export const WEIGHING_SOURCE_LABEL: Record<string, string> = {
  manual: "Manual", simulador: "Simulador (SIMULAÇÃO)", balanca_tcp: "Balança TCP/IP",
  balanca_bluetooth: "Balança Bluetooth", entrada_confinamento: "Entrada confinamento", importacao: "Importação",
};
export const EXIT_TYPE_LABEL: Record<string, string> = {
  venda: "Venda", morte: "Morte", perda: "Perda / desaparecimento", transferencia: "Transferência externa", outro: "Outro",
};
export const ANIMAL_STATUS_LABEL: Record<string, string> = {
  ativo: "Ativo", vendido: "Vendido", morto: "Morto", transferido: "Transferido", inativo: "Inativo",
};
