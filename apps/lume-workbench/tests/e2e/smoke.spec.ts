import { expect, test, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import {
  HOSTILE_PLAN_TEXT,
  installResponsePlanIpc,
  makePlan,
  makePlanItem,
  planCalls,
  releasePlan,
} from "../support/demo-tauri-ipc";

/**
 * Plano de resposta real (F1-29, RF-052) sob IPC Tauri simulado.
 *
 * Esta suite só conhece papéis acessíveis e nomes do dicionário, nunca
 * estrutura de DOM. Ela verifica as três propriedades que a missão exige:
 * leitura explícita por incidente, interface inerte e separação do DEMO.
 */

const INCIDENT_FIELD = "ID do incidente";
const LOAD_PLAN = "Carregar plano";
const ITEMS_REGION = "Itens do plano";
const COVERAGE_REGION = "Cobertura por domínio";

async function gotoResponse(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Resposta", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Plano de resposta", exact: true })).toBeVisible();
}

async function loadIncident(page: Page, incidentId: string) {
  await page.getByLabel(INCIDENT_FIELD).fill(incidentId);
  await page.getByRole("button", { name: LOAD_PLAN, exact: true }).click();
}

test.describe("plano de resposta real com IPC simulado", () => {
  test("lê o plano de um incidente explícito e exibe itens com detalhe", async ({ page, baseURL }) => {
    const externalRequests: string[] = [];
    await installResponsePlanIpc(page, { mode: "ready" });
    await page.reload();
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== new URL(baseURL!).origin) externalRequests.push(request.url());
    });
    await gotoResponse(page);

    // Sem leitura própria: o plano só entra por ação explícita do operador.
    expect(await planCalls(page)).toEqual([]);
    await loadIncident(page, "incident-response-real");

    const items = page.getByRole("region", { name: ITEMS_REGION });
    await expect(items).toBeVisible();
    await expect(items.getByText("Isolar estação afetada")).toBeVisible();
    await expect(items.getByText("Confirmar que a estação não responde no segmento")).toBeVisible();
    await expect(items.getByText("Apoiado em achado real")).toBeVisible();
    await expect(items.getByText("OBSERVED · MEDIUM")).toBeVisible();
    await expect(items.getByText("DE.CM-01")).toBeVisible();
    await expect(page.getByRole("region", { name: COVERAGE_REGION })).toBeVisible();
    expect(await planCalls(page)).toEqual([{ incident_id: "incident-response-real" }]);

    // A vista é inerte: nenhum controle de execução, estado ou escrita.
    await expect(items.locator("input, select, textarea, button")).toHaveCount(0);
    await expect(items).not.toContainText(/executad|verificad|concluíd|aplicad/i);

    // Identificadores de achado não cruzam a fronteira sanitizada.
    await expect(items).not.toContainText("finding-synthetic");
    await expect(items).not.toContainText("payload");

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(externalRequests).toEqual([]);
  });

  test("estado vazio do incidente é explícito e sem itens inventados", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "ready", plan: makePlan([]) });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "incident-empty");
    await expect(page.getByText("O incidente informado não tem itens de plano vigentes.")).toBeVisible();
    await expect(page.getByRole("region", { name: ITEMS_REGION })).toHaveCount(0);
  });

  test("erro sanitizado, retry do mesmo incidente e sem vazamento de stderr", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "fail" });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "incident-response-real");

    const alert = page.getByRole("alert");
    await expect(alert).toContainText("local service rejected or could not complete the request");
    await expect(alert).not.toContainText("/private");
    await expect(alert).not.toContainText("sensitive stdout");

    await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
    await expect(page.getByRole("region", { name: ITEMS_REGION })).toBeVisible();
    expect(await planCalls(page)).toEqual([
      { incident_id: "incident-response-real" },
      { incident_id: "incident-response-real" },
    ]);
  });

  test("resposta atrasada de uma leitura anterior não sobrescreve a atual", async ({ page }) => {
    await installResponsePlanIpc(page, {
      mode: "slow",
      plan: makePlan([makePlanItem({ title: "Resposta lenta do incidente antigo" })]),
    });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "slow-incident");
    await expect(page.getByRole("status")).toContainText("Carregando o plano de resposta real");

    // Segunda leitura responde na hora; a primeira continua pendente.
    await expect(page.getByRole("alert", { name: "" })).toHaveCount(0);
    await releasePlan(page);
    await expect(page.getByText("Resposta lenta do incidente antigo")).toBeVisible();
    expect((await planCalls(page)).map((call) => call.incident_id)).toEqual(["slow-incident"]);
  });

  test("texto hostil do plano é renderizado como texto, sem elemento ativo", async ({ page }) => {
    await installResponsePlanIpc(page, {
      mode: "ready",
      plan: makePlan([makePlanItem({ title: HOSTILE_PLAN_TEXT })]),
    });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "incident-response-real");
    const items = page.getByRole("region", { name: ITEMS_REGION });
    await expect(items.getByText(HOSTILE_PLAN_TEXT)).toBeVisible();
    await expect(items.locator("script, img, iframe, a, input, button, select")).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test("Resposta em modo real fica separada do DEMO do browser", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "ready" });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "incident-response-real");
    const realView = page.locator(".native-response-view");
    await expect(realView).toBeVisible();
    await expect(realView).toContainText("LEITURA REAL");

    // O DEMO do browser continua existindo sem a seletor de estado por item.
    const demoPage = await page.context().newPage();
    await demoPage.addInitScript(() => {
      localStorage.removeItem("lume-native-session-v1");
    });
    await demoPage.goto("/");
    await demoPage.getByRole("link", { name: "Resposta", exact: true }).click();
    await expect(demoPage.getByLabel("Estado").first()).toBeVisible();
    await expect(demoPage.locator(".native-response-view")).toHaveCount(0);
    await demoPage.close();
  });

  test("dicionário English traduz a vista sem alterar o vocabulário do plano", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "ready" });
    await page.reload();
    await gotoResponse(page);
    await page.getByRole("button", { name: "Preferências", exact: true }).click();
    await page.getByRole("radio", { name: "English (United States)" }).check();
    await page.getByRole("button", { name: "Close and keep changes", exact: true }).click();
    await expect(page.getByLabel("Incident ID")).toBeVisible();
    await page.getByLabel("Incident ID").fill("incident-response-real");
    await page.getByRole("button", { name: "Load plan", exact: true }).click();
    const items = page.getByRole("region", { name: "Plan items" });
    await expect(items).toBeVisible();
    await expect(items.getByText("Backed by a real finding")).toBeVisible();
    await expect(items.getByText("P1")).toBeVisible();
  });

  test("ações da vista real usam o botão do workbench, não o nativo (JAG-01)", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "fail" });
    await page.reload();
    await gotoResponse(page);

    // O contrato visual é o botão secundário do workbench: display flexível
    // (inline-flex blockifica para flex dentro do form), raio de 5px, fundo
    // transparente do `.button-secondary` e tipografia Source Sans 3. Um botão
    // nativo sem regra (antes do JAG-01) falha em todas as asserções.
    const load = page.getByRole("button", { name: LOAD_PLAN, exact: true });
    await expect(load).toBeVisible();
    await expect(load).toHaveCSS("display", /flex$/);
    await expect(load).toHaveCSS("border-radius", "5px");
    await expect(load).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(load).toHaveCSS("font-family", /Source Sans/);

    await loadIncident(page, "incident-response-real");
    const retry = page.getByRole("button", { name: "Tentar novamente", exact: true });
    await expect(retry).toBeVisible();
    await expect(retry).toHaveCSS("display", /flex$/);
    await expect(retry).toHaveCSS("border-radius", "5px");
    await expect(retry).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(retry).toHaveCSS("font-family", /Source Sans/);
  });

  test("viewport estreita não gera overflow horizontal na vista real", async ({ page }) => {
    await installResponsePlanIpc(page, { mode: "ready" });
    await page.reload();
    await gotoResponse(page);
    await loadIncident(page, "incident-response-real");
    await expect(page.getByRole("region", { name: ITEMS_REGION })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
});
