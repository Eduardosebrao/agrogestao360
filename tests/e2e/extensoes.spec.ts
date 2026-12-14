import { expect, test, type Page } from "@playwright/test";

const PASS = "Demo@2026";

async function loginSantaHelena(page: Page, user: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', `${user}@demo.agrogestao360.com.br`);
  await page.fill('input[name="password"]', PASS);
  await page.click('button[type="submit"]');
  await page.waitForURL(/selecionar-fazenda/);
  await page.getByRole("button", { name: /Fazenda Santa Helena/ }).click();
  await page.waitForURL(/dashboard/);
}

test("EXT-02/01: seleciona animais na lista, troca de lote em lote, registra morte e estorna", async ({ page }) => {
  await loginSantaHelena(page, "operador");
  await page.goto("/pecuaria/animais");
  const checks = page.getByRole("checkbox", { name: /^Selecionar (?!todos)/ });
  await checks.nth(0).check();
  await checks.nth(1).check();
  const bar = page.getByRole("region", { name: "Ações em lote" });
  await expect(bar).toContainText("2 animal(is) selecionado(s)");

  // trocar de lote: formulário abre com os 2 animais pré-selecionados
  await bar.getByRole("link", { name: /Trocar de lote/ }).click();
  await page.waitForURL(/movimentacoes\/nova\?animais=/);
  await expect(page.getByText("2 selecionado(s)")).toBeVisible();
  await page.locator("#to_lot_id").selectOption({ index: 1 });
  await page.getByRole("button", { name: /Movimentar|Registrar/ }).click();
  await expect(page.getByText(/movimentado\(s\) com sucesso|já estavam no lote de destino/).first()).toBeVisible();

  // registrar morte de 1 animal a partir da lista
  await page.goto("/pecuaria/animais");
  const firstTag = (await page.locator("tbody tr").first().locator("a").first().innerText()).trim();
  await page.getByRole("checkbox", { name: `Selecionar ${firstTag}` }).check();
  await page.getByRole("region", { name: "Ações em lote" }).getByRole("link", { name: /Registrar saída/ }).click();
  await page.waitForURL(/saidas\/nova\?animais=/);
  await page.locator("#exit_type").selectOption("morte");
  await page.fill("#cause", "Teste automatizado");
  await page.getByRole("button", { name: /Registrar saída de 1/ }).click();
  await page.waitForURL(/\/pecuaria\/saidas$/);
  const row = page.locator("tbody tr").filter({ hasText: firstTag });
  await expect(row).toContainText("Morte");

  // estorno: animal volta a ficar ativo
  await row.getByRole("button", { name: /Estornar/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Estornar" }).click();
  await expect(page.getByText("Saída estornada. O animal voltou a ficar ativo.").first()).toBeVisible();
});

test("EXT-02: importa animais por planilha CSV e exporta a listagem", async ({ page }) => {
  await loginSantaHelena(page, "operador");
  await page.goto("/pecuaria/animais/importar");
  const suffix = Date.now().toString().slice(-6);
  const csv = `brinco;sexo;categoria;nascimento;peso\nIMP-${suffix}-1;M;Garrote;10/01/2025;250,5\nIMP-${suffix}-2;F;Novilha;;\n`;
  await page.locator("#file").setInputFiles({ name: "animais.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  await expect(page.getByText("2 válida(s)")).toBeVisible();
  await page.getByRole("button", { name: /Importar 2 animal/ }).click();
  await expect(page.getByText("2 animal(is) importado(s) com sucesso.").first()).toBeVisible();
  await page.waitForURL(/\/pecuaria\/animais$/);

  const res = await page.request.get(`/pecuaria/animais/exportar?q=IMP-${suffix}`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const body = await res.text();
  expect(body).toContain("brinco;sexo;categoria");
  expect(body).toContain(`IMP-${suffix}-1;M;Garrote`);
  expect(body).toContain("250,5");
});

test("EXT-01/03: dashboard mostra mortalidade calculada e agenda sanitária", async ({ page }) => {
  await loginSantaHelena(page, "gerente");
  await expect(page.getByText("Mortalidade no período")).toBeVisible();
  await expect(page.getByText(/morte\(s\) de/)).toBeVisible();
  await expect(page.getByText("Agenda sanitária")).toBeVisible();
});
