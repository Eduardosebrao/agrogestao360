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

test("EXT-04: proprietário exclui um animal lançado por engano a partir da lista", async ({ page }) => {
  await login(page, "proprietario");
  await page.goto("/pecuaria/animais");
  const tag = (await page.locator("tbody tr").first().locator("a").first().innerText()).trim();
  await page.getByRole("button", { name: `Excluir animal ${tag}` }).click();
  await expect(page.getByRole("dialog")).toContainText("lançados por engano");
  await page.getByRole("dialog").getByRole("button", { name: "Excluir animal" }).click();
  await expect(page.getByText(/Animal excluído/).first()).toBeVisible();
  await page.goto(`/pecuaria/animais?q=${encodeURIComponent(tag)}`);
  await expect(page.locator("tbody").getByRole("link", { name: tag, exact: true })).toHaveCount(0);
});

test("EXT-04: operador de campo não vê o botão de excluir", async ({ page }) => {
  await login(page, "operador");
  await page.goto("/pecuaria/animais");
  await expect(page.getByRole("button", { name: /^Excluir animal/ })).toHaveCount(0);
});
