/**
 * Leitura e escrita de CSV no padrão usado pelo Excel em português:
 * separador ";" (detecta "," e tabulação), aspas duplas, UTF-8 com BOM.
 * Sem dependências: roda no navegador e no servidor.
 */

/** Detecta o separador mais provável olhando a primeira linha não vazia. */
export function detectDelimiter(text: string): string {
  const first = text.replace(/^﻿/, "").split(/\r?\n/).find((l) => l.trim()) ?? "";
  const counts = [";", ",", "\t"].map((d) => ({ d, n: first.split(d).length - 1 }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ";";
}

/** Converte o texto em linhas/colunas. Linhas totalmente vazias são descartadas. */
export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function escapeCell(v: unknown, delimiter: string): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // evita que planilhas interpretem o conteúdo como fórmula (injeção de CSV)
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /["\r\n]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Monta o CSV (com BOM para o Excel reconhecer acentos). */
export function toCsv(rows: unknown[][], delimiter = ";"): string {
  return "﻿" + rows.map((r) => r.map((c) => escapeCell(c, delimiter)).join(delimiter)).join("\r\n") + "\r\n";
}

/** Número no padrão brasileiro para planilhas (vírgula decimal, sem separador de milhar). */
export function csvDecimal(v: unknown, decimals = 2): string {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  if (!Number.isFinite(n)) return "";
  const s = n.toFixed(decimals);
  return (s.includes(".") ? s.replace(/\.?0+$/, "") : s).replace(".", ",");
}
