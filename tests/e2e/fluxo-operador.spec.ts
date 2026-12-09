import { expect, test, type Page } from "@playwright/test";

const PASS = "Demo@2026";

async function login(page: Page, user: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', `${user}@demo.agrogestao360.com.br`);
  await page.fill('input[name="password"]', PASS);
  await page.click('button[type="submit"]');
  await page.waitForURL(/selecionar-fazenda/);
}

test("login inválido é bloqueado com mensagem genérica", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[name="email"]', "operador@demo.agrogestao360.com.br");
  await page.fill('input[name="password"]', "senha-errada-1");
  await page.click('button[type="submit"]');
  await expect(page.getByRole("alert").filter({ hasText: "E-mail ou senha inválidos." })).toBeVisible();
  await expect(page).toHaveURL(/login/);
});

test("rota protegida redireciona para o login", async ({ page }) => {
  await page.goto("/pecuaria/animais");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("operador: seleciona fazenda, cadastra animal e registra pesagem pelo simulador", async ({ page }) => {
  await login(page, "operador");
  // US-003: só a fazenda autorizada aparece
  await expect(page.getByText("Fazenda Boa Esperança")).toHaveCount(0);
  await page.getByRole("button", { name: /Fazenda Santa Helena/ }).click();
  await page.waitForURL(/dashboard/);

  // US-006: cadastro de animal
  const tag = `E2E-${Date.now().toString().slice(-7)}`;
  await page.goto("/pecuaria/animais/novo");
  await page.fill("#ear_tag", tag);
  await page.selectOption("#sex", "M");
  await page.locator("#category_id").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Cadastrar animal" }).click();
  await page.waitForURL(/\/pecuaria\/animais\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: new RegExp(tag) })).toBeVisible();

  // Brinco duplicado na mesma fazenda é recusado
  await page.goto("/pecuaria/animais/novo");
  await page.fill("#ear_tag", tag);
  await page.selectOption("#sex", "M");
  await page.locator("#category_id").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Cadastrar animal" }).click();
  await expect(page.getByText(/brinco/i).filter({ hasText: /já/i }).first()).toBeVisible();

  // US-012 (simulação): RFID → animal → peso estável → validação → registro
  await page.goto("/pesagens/nova?modo=simulador");
  await expect(page.getByText(/simula/i).first()).toBeVisible();
  await page.getByRole("button", { name: /Simular leitura de brinco RFID/ }).click();
  await page.getByRole("button", { name: /Simular leitura da balança/ }).click();
  const save = page.getByRole("button", { name: /Registrar pesagem/ });
  await expect(save).toBeEnabled({ timeout: 15_000 });
  await save.click();
  await expect(page.getByText("Pesagem simulada registrada no histórico do animal.").first()).toBeVisible();
});

test("usuário de consulta não vê ações de cadastro", async ({ page }) => {
  await login(page, "consulta");
  await page.getByRole("button", { name: /Fazenda Santa Helena/ }).click();
  await page.waitForURL(/dashboard/);
  await page.goto("/pecuaria/animais");
  await expect(page.getByRole("link", { name: /Novo animal/ })).toHaveCount(0);
});
