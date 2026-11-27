import { defineConfig, devices } from "@playwright/test";

/**
 * Chromium somente, uma viewport fixa de 1440x960 e um único worker.
 *
 * O mockup ainda não existe: este config aponta para o servidor de preview do
 * Vite em 127.0.0.1:4173 e exige que o root suba essa aplicação antes de rodar
 * `playwright test`. `reuseExistingServer` é false para que um servidor antigo
 * em outra porta ou com outro build nunca polua a execução.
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
    baseURL: "http://127.0.0.1:4173",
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
    // O mockup ainda não existe neste checkout. O comando constrói o bundle e
    // serve em 127.0.0.1:4173; enquanto a aplicação estiver sendo escrita o
    // start falha por `tsc --noEmit`, o que é o sinal correto de que ainda não
    // há o que testar. Para iterar sem build, o root pode trocar por
    // "pnpm exec vite --host 127.0.0.1 --port 4173 --strictPort".
    command: "pnpm run build && pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});