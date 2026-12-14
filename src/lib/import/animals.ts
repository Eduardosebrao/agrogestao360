/**
 * Importação de animais por planilha (CSV): mapeamento de colunas, conversão de
 * datas DD/MM/AAAA e números com vírgula, e validação linha a linha. A validação
 * definitiva (brinco único, categoria, lote, RFID) é repetida no banco pela
 * função import_animals, que grava tudo ou nada.
 */
import { parseCsv } from "@/lib/csv";
import { parseDecimal } from "@/lib/format";

export const IMPORT_MAX_ROWS = 2000;

export const IMPORT_COLUMNS = [
  { key: "brinco", label: "brinco", required: true, example: "SH-1001" },
  { key: "sexo", label: "sexo", required: true, example: "M" },
  { key: "categoria", label: "categoria", required: true, example: "Garrote" },
  { key: "rfid", label: "rfid", required: false, example: "982000123456789" },
  { key: "nome", label: "nome", required: false, example: "" },
  { key: "lote", label: "lote", required: false, example: "L01" },
  { key: "raca", label: "raca", required: false, example: "Nelore" },
  { key: "pelagem", label: "pelagem", required: false, example: "Branca" },
  { key: "nascimento", label: "nascimento", required: false, example: "15/03/2025" },
  { key: "entrada", label: "entrada", required: false, example: "01/12/2026" },
  { key: "origem", label: "origem", required: false, example: "compra" },
  { key: "peso", label: "peso", required: false, example: "245,5" },
  { key: "observacoes", label: "observacoes", required: false, example: "" },
] as const;

export type ImportKey = (typeof IMPORT_COLUMNS)[number]["key"];

/** Nomes alternativos aceitos no cabeçalho (comparados sem acento e sem caixa). */
const ALIASES: Record<string, ImportKey> = {
  brinco: "brinco", "numero do brinco": "brinco", identificacao: "brinco",
  sexo: "sexo",
  categoria: "categoria",
  rfid: "rfid", chip: "rfid", "tag rfid": "rfid", eletronico: "rfid",
  nome: "nome",
  lote: "lote", "codigo do lote": "lote",
  raca: "raca",
  pelagem: "pelagem",
  nascimento: "nascimento", "data de nascimento": "nascimento", "data nascimento": "nascimento",
  entrada: "entrada", "data de entrada": "entrada", "data entrada": "entrada",
  origem: "origem",
  peso: "peso", "peso (kg)": "peso", "peso kg": "peso", "peso inicial": "peso",
  observacoes: "observacoes", observacao: "observacoes", obs: "observacoes",
};

export function normalizeHeader(h: string): string {
  return h.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** "15/03/2025", "15-03-2025", "2025-03-15" -> "2025-03-15". Retorna null se inválida. */
export function parseBrDate(v: string): string | null {
  const s = v.trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (match) { d = +match[1]; m = +match[2]; y = +match[3]; }
  else if ((match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) { y = +match[1]; m = +match[2]; d = +match[3]; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const ORIGINS: Record<string, string> = {
  nascimento: "nascimento", nascido: "nascimento", compra: "compra", comprado: "compra",
  transferencia: "transferencia", outro: "outro", outros: "outro",
};

export interface ImportRow {
  linha: number;
  brinco: string; sexo: "M" | "F"; categoria: string;
  rfid?: string; nome?: string; lote?: string; raca?: string; pelagem?: string;
  nascimento?: string; entrada?: string; origem?: string; peso?: number; observacoes?: string;
}

export interface ImportParseResult {
  rows: ImportRow[];
  errors: { linha: number; message: string }[];
  missingColumns: string[];
  unknownColumns: string[];
  total: number;
}

/** Lê o CSV e devolve as linhas válidas e os erros encontrados (com número da linha do arquivo). */
export function parseAnimalImport(text: string, today: string): ImportParseResult {
  const table = parseCsv(text);
  const result: ImportParseResult = { rows: [], errors: [], missingColumns: [], unknownColumns: [], total: 0 };
  if (!table.length) {
    result.errors.push({ linha: 1, message: "Arquivo vazio." });
    return result;
  }
  const header = table[0].map((h) => ALIASES[normalizeHeader(h)] ?? null);
  table[0].forEach((h, i) => { if (!header[i] && h.trim()) result.unknownColumns.push(h.trim()); });
  result.missingColumns = IMPORT_COLUMNS.filter((c) => c.required && !header.includes(c.key)).map((c) => c.label);
  if (result.missingColumns.length) return result;

  const body = table.slice(1);
  result.total = body.length;
  if (body.length > IMPORT_MAX_ROWS) {
    result.errors.push({ linha: 1, message: `O arquivo tem ${body.length} linhas; o limite é ${IMPORT_MAX_ROWS} por importação.` });
    return result;
  }
  const seenTags = new Map<string, number>();
  const seenRfid = new Map<string, number>();

  body.forEach((cells, idx) => {
    const linha = idx + 2; // linha 1 = cabeçalho
    const raw: Partial<Record<ImportKey, string>> = {};
    header.forEach((key, i) => { if (key) raw[key] = (cells[i] ?? "").trim(); });
    const errs: string[] = [];

    const brinco = (raw.brinco ?? "").toUpperCase();
    if (!brinco) errs.push("brinco é obrigatório");
    else if (brinco.length > 30 || !/^[A-Z0-9 ._/-]+$/.test(brinco)) errs.push("brinco inválido");
    else if (seenTags.has(brinco)) errs.push(`brinco repetido (também na linha ${seenTags.get(brinco)})`);
    else seenTags.set(brinco, linha);

    const sexRaw = normalizeHeader(raw.sexo ?? "");
    const sexo = sexRaw.startsWith("m") ? "M" : sexRaw.startsWith("f") ? "F" : null;
    if (!sexo) errs.push("sexo deve ser M (macho) ou F (fêmea)");

    if (!raw.categoria) errs.push("categoria é obrigatória");

    const rfid = (raw.rfid ?? "").replace(/[\s:-]/g, "").toUpperCase();
    if (rfid) {
      if (rfid.length < 4 || rfid.length > 64 || !/^[A-Z0-9]+$/.test(rfid)) errs.push("RFID inválido");
      else if (seenRfid.has(rfid)) errs.push(`RFID repetido (também na linha ${seenRfid.get(rfid)})`);
      else seenRfid.set(rfid, linha);
    }

    let nascimento: string | undefined;
    if (raw.nascimento) {
      const d = parseBrDate(raw.nascimento);
      if (!d) errs.push("data de nascimento inválida (use DD/MM/AAAA)");
      else if (d > today) errs.push("data de nascimento futura");
      else nascimento = d;
    }
    let entrada: string | undefined;
    if (raw.entrada) {
      const d = parseBrDate(raw.entrada);
      if (!d) errs.push("data de entrada inválida (use DD/MM/AAAA)");
      else if (d > today) errs.push("data de entrada futura");
      else entrada = d;
    }
    if (nascimento && entrada && entrada < nascimento) errs.push("entrada anterior ao nascimento");

    let origem: string | undefined;
    if (raw.origem) {
      origem = ORIGINS[normalizeHeader(raw.origem)];
      if (!origem) errs.push("origem deve ser nascimento, compra, transferencia ou outro");
    }

    let peso: number | undefined;
    if (raw.peso) {
      const n = parseDecimal(raw.peso);
      if (n === null || n <= 0 || n > 2000) errs.push("peso inválido (0 a 2.000 kg)");
      else peso = n;
    }

    if (errs.length) {
      result.errors.push({ linha, message: errs.join("; ") });
      return;
    }
    result.rows.push({
      linha, brinco, sexo: sexo!, categoria: raw.categoria!,
      rfid: rfid || undefined, nome: raw.nome || undefined, lote: raw.lote || undefined,
      raca: raw.raca || undefined, pelagem: raw.pelagem || undefined,
      nascimento, entrada, origem, peso, observacoes: raw.observacoes || undefined,
    });
  });
  return result;
}

/** Conteúdo do modelo de planilha para download. */
export function importTemplateRows(): string[][] {
  return [IMPORT_COLUMNS.map((c) => c.label), IMPORT_COLUMNS.map((c) => c.example)];
}
