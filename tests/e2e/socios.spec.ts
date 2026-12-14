import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, user: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', `${user}@demo.agrogestao360.com.br`);
  await page.fill('input[name="password"]', "Demo@2026");
  await page.click('button[type="submit"]');
  await page.waitForURL(/selecionar-fazenda/);
  await page.getByRole("button", { name: /Fazenda Santa Helena/ }).click();
  await page.waitForURL(/dashboard/);
}

test("EXT-05: proprietário cadastra sócios, divide a fazenda e define sócios de animais em lote", async ({ page }) => {
  const suffix = Date.now().toString().slice(-6);
  const pai = `Sócio Pai ${suffix}`;
  const filho = `Sócio Filho ${suffix}`;
  await login(page, "proprietario");

  // cadastro de sócios
  for (const name of [pai, filho]) {
    await page.goto("/socios");
    await page.getByRole("button", { name: "Novo sócio" }).click();
    await page.getByRole("dialog").getByLabel(/Nome/).fill(name);
    await page.getByRole("dialog").getByRole("button", { name: "Cadastrar sócio" }).click();
    await expect(page.getByText("Sócio cadastrado.").first()).toBeVisible();
    await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
  }

  // fazenda: 70% / 30% (soma errada é recusada antes)
  await page.goto("/fazendas");
  await page.getByRole("row").filter({ hasText: "Fazenda Santa Helena" }).getByRole("link", { name: "Editar" }).click();
  await page.waitForURL(/fazendas\/[0-9a-f-]{36}/);
  const rows = page.getByLabel(/^Sócio \d+$/);
  const count = await rows.count();
  for (let i = count; i > 1; i--) await page.getByRole("button", { name: `Remover sócio ${i}` }).click();
  await page.getByLabel("Sócio 1", { exact: true }).selectOption({ label: pai });
  await page.getByLabel("Percentual do sócio 1", { exact: true }).fill("70");
  await page.getByRole("button", { name: "Adicionar sócio" }).click();
  await page.getByLabel("Sócio 2", { exact: true }).selectOption({ label: filho });
  await page.getByLabel("Percentual do sócio 2", { exact: true }).fill("20");
  await expect(page.getByText("Total: 90% — a soma deve ser 100%")).toBeVisible();
  await page.getByRole("button", { name: "Salvar sócios" }).click();
  await expect(page.getByText(/soma das participações deve ser 100%/).first()).toBeVisible();
  await page.getByLabel("Percentual do sócio 2", { exact: true }).fill("30");
  await page.getByRole("button", { name: "Salvar sócios" }).click();
  await expect(page.getByText("Sócios da fazenda atualizados.").first()).toBeVisible();

  // animais: dois selecionados ficam 50% / 50%
  await page.goto("/pecuaria/animais");
  const tags = [];
  for (const i of [0, 1]) {
    const row = page.locator("tbody tr").nth(i);
    tags.push((await row.locator("a").first().innerText()).trim());
    await row.getByRole("checkbox").check();
  }
  await page.getByRole("link", { name: "Definir sócios" }).click();
  await page.waitForURL(/animais\/socios/);
  await page.getByLabel(/Definir sócios próprios/).check();
  await page.getByLabel("Sócio 1", { exact: true }).selectOption({ label: pai });
  await page.getByLabel("Percentual do sócio 1", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Adicionar sócio" }).click();
  await page.getByLabel("Sócio 2", { exact: true }).selectOption({ label: filho });
  await page.getByLabel("Percentual do sócio 2", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Aplicar a 2 animais" }).click();
  await expect(page.getByText("Sócios definidos para 2 animal(is).").first()).toBeVisible();
  await page.waitForURL(/pecuaria\/animais$/);

  // ficha do animal mostra os sócios próprios
  await page.locator("tbody").getByRole("link", { name: tags[0], exact: true }).click();
  await expect(page.getByText("Sócios próprios deste animal.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: pai })).toContainText("50%");

  // filtro por sócio: o "filho" tem participação via fazenda (30%) e nos 2 animais
  await page.goto("/socios");
  const line = page.getByRole("row").filter({ hasText: filho });
  await expect(line).toContainText("SH01 · 30%");
});

test("EXT-05: operador de campo não altera sócios", async ({ page }) => {
  await login(page, "operador");
  await page.goto("/socios");
  await expect(page.getByRole("button", { name: "Novo sócio" })).toHaveCount(0);
  await page.goto("/pecuaria/animais");
  await page.locator("tbody tr").first().getByRole("checkbox").check().catch(() => {});
  await expect(page.getByRole("link", { name: "Definir sócios" })).toHaveCount(0);
});
