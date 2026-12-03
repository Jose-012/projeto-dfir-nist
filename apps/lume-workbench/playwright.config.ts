import { defineConfig, devices } from "@playwright/test";

const rawPort = process.env["PLAYWRIGHT_PORT"];
const port = rawPort === undefined ? 4173 : Number(rawPort);
if (!Number.isInteger(port) || port < 1024 || port > 65535 || (rawPort !== undefined && String(port) !== rawPort)) {
  throw new Error("PLAYWRIGHT_PORT must be an integer between 1024 and 65535");
}
const baseURL = `http://127.0.0.1:${port}`;

/**
 * Chromium somente, uma viewport fixa de 1440x960 e um único worker.
 *
 * O mockup ainda não existe: este config aponta para o servidor de preview do
 * Vite em 127.0.0.1:4173 por padrão, ou em PLAYWRIGHT_PORT quando definido, e
 * exige que o root suba essa aplicação antes de rodar `playwright test`.
 * `reuseExistingServer` é false para que um servidor antigo em outra porta ou
 * com outro build nunca polua a execução.
 *
 * Screenshots, vídeos e trace automático ficam desligados: a suite gera HTML e
 * os artefatos visuais são decididos pelo operador, não pelo runner.
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,

  reporter: [["list"]],

  use: {
    baseURL,
    browserName: "chromium",
    channel: "chromium",
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark",
    locale: "pt-BR",
    timezoneId: "UTC",
    trace: "off",
    screenshot: "off",
    video: "off",
    launchOptions: {
      args: [
        // Acessibilidade determinística: sem animações de terceiros e sem
        // interferência de recursos de acessibilidade do navegador host.
        "--force-prefers-reduced-motion",
      ],
    },
  },

  projects: [
    {
      name: "chromium-workbench",
      // `devices["Desktop Chrome"]` traz viewport 1280x720 e channel `chrome`;
      // o contrato desta suite é 1440x960 em Chromium puro, então essas duas
      // chaves são redefinidas depois do spread para vencer o merge do Playwright.
      use: {
        ...devices["Desktop Chrome"],
        channel: "chromium",
        viewport: { width: 1440, height: 960 },
      },
    },
  ],

  webServer: {
    // Standalone `pnpm test:e2e`/`test:a11y` builds in package.json. The full
    // just gate builds before invoking Playwright directly. Preview only serves
    // the selected bundle and never reuses an older server.
    command: `pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
