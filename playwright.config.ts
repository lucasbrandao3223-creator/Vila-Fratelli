import { defineConfig, devices } from "@playwright/test";

/**
 * Testes ponta a ponta. Usam um banco SEPARADO (E2E_DATABASE_URL), recriado a cada execução
 * com o seed essencial + dados de demonstração, e o servidor de produção na porta 3100.
 *   E2E_DATABASE_URL=postgres://... npm run test:e2e
 */
const PORT = 3100;
const DB = process.env.E2E_DATABASE_URL;
if (!DB) throw new Error("Defina E2E_DATABASE_URL (um banco vazio só para testes — ele será apagado).");

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    // aviso de cookies já visto (o teste das páginas legais limpa isso para conferir o aviso)
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: "vf_consent_v2", value: "seen" }] }] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: [/\.mobile\.spec\.ts/, /zzz-real-menu\.spec\.ts/] },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /\.mobile\.spec\.ts/ },
    // troca o cardápio de exemplo pelo real: roda depois de todos os outros
    { name: "import", use: { ...devices["Desktop Chrome"] }, testMatch: /zzz-real-menu\.spec\.ts/, dependencies: ["desktop", "mobile"] },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: DB,
      SITE_URL: `http://localhost:${PORT}`,
      APP_SECRET: "e2e-secret-0123456789abcdef0123456789abcdef",
      NODE_ENV: "production",
      // os testes fazem dezenas de logins seguidos do mesmo endereço
      LOGIN_IP_LIMIT: "500",
    },
  },
});
