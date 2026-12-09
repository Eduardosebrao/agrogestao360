// Gera capturas de tela das principais páginas (uso: node scripts/screenshots.mjs [rota...])
import { chromium } from "@playwright/test";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "/tmp/shots";
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ["/dashboard"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ locale: "pt-BR", viewport: { width: Number(process.env.W ?? 1440), height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(`${BASE}/login`);
await page.fill('input[name="email"]', process.env.USER_EMAIL ?? "proprietario@demo.agrogestao360.com.br");
await page.fill('input[name="password"]', process.env.USER_PASS ?? "Demo@2026");
await page.click('button[type="submit"]');
await page.waitForURL(/selecionar-fazenda|dashboard/, { timeout: 30000 });
for (const r of routes) {
  const res = await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(600);
  const name = r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "root";
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log(res?.status(), r, "->", `${OUT}/${name}.png`);
}
if (errors.length) console.log("ERROS:", [...new Set(errors)].slice(0, 10).join("\n"));
await browser.close();
