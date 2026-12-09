import { defineConfig } from "@playwright/test";

/**
 * E2E contra o app local (npm run dev) com o Supabase local e o seed de demonstração.
 * Usa o Chrome do sistema quando CHROME_PATH estiver definido (o download de
 * navegadores do Playwright pode estar bloqueado em alguns ambientes).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] } : {},
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
