"use client";
import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Download, FileSpreadsheet, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { parseAnimalImport, importTemplateRows, type ImportParseResult } from "@/lib/import/animals";
import { toCsv } from "@/lib/csv";
import { formatDate, formatKg, formatNumber, todayISO } from "@/lib/format";
import { importAnimalsAction } from "../actions";

function downloadTemplate() {
  const blob = new Blob([toCsv(importTemplateRows())], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "modelo-importacao-animais.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/** Lê o arquivo como UTF-8; se houver caracteres inválidos, tenta Windows-1252 (CSV salvo pelo Excel antigo). */
async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buf);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(buf) : utf8;
}

export function ImportAnimalsForm({
  farms, initialFarm, categories, lotsByFarm,
}: {
  farms: { id: string; name: string }[]; initialFarm?: string;
  categories: { code: string; name: string }[]; lotsByFarm: Record<string, string[]>;
}) {
  const [farmId, setFarmId] = React.useState(initialFarm ?? (farms.length === 1 ? farms[0].id : ""));
  const [fileName, setFileName] = React.useState("");
  const [result, setResult] = React.useState<ImportParseResult | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const lots = lotsByFarm[farmId] ?? [];
  const unknownLots = result ? [...new Set(result.rows.map((r) => r.lote).filter((l): l is string => Boolean(l) && !lots.includes(l!.toUpperCase())))] : [];
  const catKeys = new Set(categories.flatMap((c) => [c.code.toUpperCase(), c.name.toUpperCase()]));
  const unknownCats = result ? [...new Set(result.rows.map((r) => r.categoria).filter((c) => !catKeys.has(c.toUpperCase())))] : [];
  const blocking = !result || !farmId || result.missingColumns.length > 0 || result.errors.length > 0 || !result.rows.length
    || unknownLots.length > 0 || unknownCats.length > 0;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(parseAnimalImport(await readText(file), todayISO()));
  }

  function submit() {
    if (!result) return;
    start(async () => {
      const r = await importAnimalsAction(farmId, result.rows);
      if (r.ok) {
        toast.success(r.message);
        router.push(r.redirectTo ?? "/pecuaria/animais");
      } else toast.error(r.message ?? "Não foi possível importar.");
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="farm">Fazenda de destino <span className="text-destructive">*</span></Label>
          <NativeSelect id="farm" value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="file">Arquivo CSV <span className="text-destructive">*</span></Label>
          <Input id="file" type="file" accept=".csv,text/csv" onChange={onFile} />
          <p className="text-xs text-muted-foreground">No Excel: Arquivo › Salvar como › CSV (separado por ponto e vírgula). Até 2.000 animais por arquivo.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-4 py-3 text-sm">
        <FileSpreadsheet className="size-5 text-muted-foreground" />
        <span className="flex-1 text-muted-foreground">
          Colunas obrigatórias: <strong className="text-foreground">brinco, sexo (M/F), categoria</strong>. Opcionais: rfid, nome, lote, raca,
          pelagem, nascimento e entrada (DD/MM/AAAA), origem, peso (kg) e observacoes. O peso informado vira a primeira pesagem do animal.
        </span>
        <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}><Download /> Baixar modelo</Button>
      </div>

      {result && (
        <div className="space-y-4">
          <p className="text-sm">
            <strong>{fileName}</strong>: {formatNumber(result.total)} linha(s) lida(s), <strong className="text-[oklch(0.42_0.12_150)]">{formatNumber(result.rows.length)} válida(s)</strong>
            {result.errors.length > 0 && <>, <strong className="text-destructive">{formatNumber(result.errors.length)} com erro</strong></>}.
          </p>
          {result.missingColumns.length > 0 && (
            <Problem title="Colunas obrigatórias ausentes">{result.missingColumns.join(", ")}. Baixe o modelo para ver o formato esperado.</Problem>
          )}
          {result.unknownColumns.length > 0 && (
            <p className="text-xs text-muted-foreground">Colunas ignoradas: {result.unknownColumns.join(", ")}.</p>
          )}
          {result.errors.length > 0 && (
            <Problem title="Corrija as linhas abaixo e selecione o arquivo novamente">
              <ul className="mt-1 max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5">
                {result.errors.slice(0, 100).map((e) => <li key={e.linha}>Linha {e.linha}: {e.message}</li>)}
              </ul>
              {result.errors.length > 100 && <p className="mt-1">… e mais {result.errors.length - 100} linha(s).</p>}
            </Problem>
          )}
          {farmId && unknownLots.length > 0 && (
            <Problem title="Lotes que não existem nesta fazenda">{unknownLots.join(", ")}. Cadastre os lotes antes ou deixe a coluna em branco.</Problem>
          )}
          {unknownCats.length > 0 && (
            <Problem title="Categorias não reconhecidas">{unknownCats.join(", ")}. Use: {categories.map((c) => c.name).join(", ")}.</Problem>
          )}
          {result.rows.length > 0 && (
            <div className="rounded-lg border">
              <p className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">Prévia ({Math.min(20, result.rows.length)} de {formatNumber(result.rows.length)})</p>
              <Table>
                <THead><TR><TH>Linha</TH><TH>Brinco</TH><TH>Sexo</TH><TH>Categoria</TH><TH>RFID</TH><TH>Lote</TH><TH>Nascimento</TH><TH>Entrada</TH><TH className="text-right">Peso</TH></TR></THead>
                <TBody>
                  {result.rows.slice(0, 20).map((r) => (
                    <TR key={r.linha}>
                      <TD className="text-muted-foreground">{r.linha}</TD><TD className="font-semibold">{r.brinco}</TD><TD>{r.sexo}</TD><TD>{r.categoria}</TD>
                      <TD className="font-mono text-xs">{r.rfid ?? "—"}</TD><TD>{r.lote ?? "—"}</TD><TD>{formatDate(r.nascimento)}</TD>
                      <TD>{r.entrada ? formatDate(r.entrada) : "Hoje"}</TD><TD className="text-right">{formatKg(r.peso)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t pt-4">
        <p className="text-xs text-muted-foreground">A importação grava tudo ou nada: se o banco recusar uma linha (ex.: brinco já cadastrado), nenhum animal é criado.</p>
        <Button onClick={submit} disabled={blocking || pending} size="lg">
          <CheckCircle2 /> {pending ? "Importando..." : `Importar ${result?.rows.length ? formatNumber(result.rows.length) : ""} animal(is)`}
        </Button>
      </div>
    </div>
  );
}

function Problem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <div><p className="font-semibold">{title}</p><div>{children}</div></div>
    </div>
  );
}
