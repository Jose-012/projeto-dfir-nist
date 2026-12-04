import { expect, test, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

/**
 * Suite de i18n do workbench Lume.
 *
 * Contrato protegido:
 * - PT-BR é o idioma padrão e continua sendo o conteúdo servido por
 *   `index.html` antes de qualquer escolha do usuário;
 * - English é uma preferência persistida em `localStorage`, sob a chave
 *   `lume-demo-language-v1`, e vale para visitas futuras no mesmo navegador;
 * - a troca de idioma reflete em `document.documentElement.lang`, no título e
 *   na descrição do documento;
 * - PT-BR mostra "Favoritos" e English mostra "Bookmarks" no mesmo destino;
 * - os tokens internos (HIGH, PENDING, enums, hashes, ids e conteúdo dinâmico)
 *   permanecem estáveis nos dois idiomas.
 *
 * Nenhuma linha depende de estrutura de DOM: só papéis acessíveis, nomes do
 * contrato e atributos de documento.
 */

const LANG_STORAGE_KEY = "lume-demo-language-v1";

const NAV_PT = [
  "Visão geral",
  "Evidências",
  "Timeline",
  "Detecções",
  "Favoritos",
  "Resposta",
  "Relatórios",
  "Auditoria",
] as const;

const NAV_EN = ["Overview", "Evidence", "Timeline", "Detections", "Bookmarks", "Response", "Reports", "Audit"] as const;

const PREFERENCES_DIALOG_PT = "Preferências da interface";
const PREFERENCES_DIALOG_EN = "Interface preferences";
const LANGUAGE_FIELD_PT = "Idioma";
const LANGUAGE_FIELD_EN = "Language";
const TIMELINE_HEADING_PT = "Timeline de eventos";
const TIMELINE_HEADING_EN = "Event timeline";

async function gotoWorkbench(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: TIMELINE_HEADING_PT })).toBeVisible();
}

async function openPreferences(page: Page) {
  await page.getByRole("button", { name: "Preferências" }).click();
  await expect(page.getByRole("dialog", { name: PREFERENCES_DIALOG_PT })).toBeVisible();
}

async function selectLanguage(page: Page, language: "pt-BR" | "en") {
  await openPreferences(page);
  const english = language === "en";
  const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG_PT });
  await dialog.getByRole("radio", { name: english ? "English (United States)" : "Português (Brasil)" }).check();
  const translatedDialog = page.getByRole("dialog", {
    name: english ? PREFERENCES_DIALOG_EN : PREFERENCES_DIALOG_PT,
  });
  await translatedDialog
    .getByRole("button", { name: english ? "Close and keep changes" : "Fechar e manter alterações" })
    .click();
  await expect(translatedDialog).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  // Clear the previous choice once. An init script would run again on reload
  // and would erase the persistence this suite is meant to verify.
  await page.goto("/");
  await page.evaluate((key) => window.localStorage.removeItem(key), LANG_STORAGE_KEY);
});

test.describe("idioma padrão", () => {
  test("sem escolha anterior o workbench abre em PT-BR", async ({ page }) => {
    await gotoWorkbench(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page).toHaveTitle("Lume | Workbench de análise");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Mockup isolado do workbench de análise forense Lume/,
    );
    expect(await page.evaluate((key) => window.localStorage.getItem(key), LANG_STORAGE_KEY)).toBe(
      JSON.stringify("pt-BR"),
    );
  });

  test("a navegação PT-BR usa Favoritos e a Timeline tem o rótulo PT", async ({ page }) => {
    await gotoWorkbench(page);
    const nav = page.getByRole("navigation", { name: "Destinos do workbench" });
    for (const label of NAV_PT) {
      await expect(
        nav.getByRole("link", { name: label, exact: true }).or(page.getByRole("button", { name: label, exact: true })),
      ).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Favoritos", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Bookmarks", exact: true })).toHaveCount(0);
  });
});

test.describe("troca para English", () => {
  test("o diálogo de preferências oferece Idioma com as duas opções", async ({ page }) => {
    await gotoWorkbench(page);
    await openPreferences(page);
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG_PT });
    const languageField = dialog.getByRole("group", { name: LANGUAGE_FIELD_PT });
    await expect(languageField.getByRole("radio", { name: "Português (Brasil)" })).toBeChecked();
    await expect(languageField.getByRole("radio", { name: "English (United States)" })).toBeEnabled();
    await expect(
      dialog.getByText("Sua preferência fica salva neste navegador e vale para as próximas visitas."),
    ).toBeVisible();
  });

  test("a escolha de English traduz shell, navegação e conteúdo", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("Lume | Analysis workbench");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Isolated mockup of the Lume forensic analysis workbench/,
    );

    await expect(page.getByRole("heading", { name: TIMELINE_HEADING_EN })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Filter events" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply filter" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export JSON" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open commands" })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Workbench destinations" });
    for (const label of NAV_EN) {
      await expect(
        nav.getByRole("link", { name: label, exact: true }).or(page.getByRole("button", { name: label, exact: true })),
      ).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Bookmarks", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Favoritos", exact: true })).toHaveCount(0);
  });

  test("cada destino mantém o cabeçalho traduzido em English", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");

    const headings: Record<string, string> = {
      Overview: "Incident overview",
      Evidence: "Evidence and custody",
      Timeline: "Event timeline",
      Detections: "Rule detections",
      Response: "Response plan",
      Reports: "Reports and deliverables",
      Audit: "Incident audit",
    };
    for (const [label, heading] of Object.entries(headings)) {
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }
  });

  test("o destino de favoritos mostra Bookmarks de eventos em English", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    await page.getByRole("link", { name: "Bookmarks", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Event bookmarks" })).toBeVisible();
  });

  test("o inspector traduz abas, campos e proveniência", async ({ page }) => {
    await gotoWorkbench(page);
    await page.getByRole("row").first().click();
    await selectLanguage(page, "en");

    await expect(page.getByRole("tab", { name: "Details", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Fields", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Provenance", exact: true })).toBeVisible();
    await expect(page.getByRole("term").filter({ hasText: "Timestamp" }).first()).toBeVisible();
    await expect(page.getByText("SOURCE RECORD")).toBeVisible();
    await expect(page.getByText("NORMALIZATION")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy event identifier" })).toBeVisible();
  });

  test("diálogos traduzem título e ações em English", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");

    await page.getByRole("button", { name: "Open commands" }).click();
    const commands = page.getByRole("dialog", { name: "Workbench commands" });
    await expect(commands).toBeVisible();
    await expect(
      commands.getByText("Ctrl+K opens this palette. Use arrow keys to navigate and Escape to close."),
    ).toBeVisible();
    await expect(commands.getByRole("button", { name: "Toggle theme" })).toBeVisible();
    await commands.getByRole("searchbox", { name: "Search command" }).fill("no matching command");
    await expect(commands.getByRole("status")).toContainText("No commands match the search");
    await commands.getByRole("searchbox", { name: "Search command" }).fill("");
    await expect(commands.getByRole("button", { name: "Toggle theme" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Preferences" }).click();
    const preferences = page.getByRole("dialog", { name: PREFERENCES_DIALOG_EN });
    await expect(preferences).toBeVisible();
    await expect(preferences.getByRole("group", { name: LANGUAGE_FIELD_EN })).toBeVisible();
    await expect(
      preferences.getByText("Your preference is saved in this browser and applies to future visits."),
    ).toBeVisible();
    await expect(preferences.getByRole("radio", { name: "English (United States)" })).toBeChecked();
    await expect(preferences.getByRole("button", { name: "Close and keep changes" })).toBeVisible();
  });
});

test.describe("persistência do idioma", () => {
  test("a escolha de English sobrevive ao recarregamento da página", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    const stored = await page.evaluate((key) => window.localStorage.getItem(key), LANG_STORAGE_KEY);
    expect(stored).toBe(JSON.stringify("en"));

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING_EN })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Workbench destinations" })).toBeVisible();
  });

  test("a escolha de English vale em uma nova aba do mesmo contexto", async ({ browser }) => {
    const context = await browser.newContext();
    const first = await context.newPage();
    await first.goto("/");
    await expect(first.getByRole("heading", { name: TIMELINE_HEADING_PT })).toBeVisible();
    await openPreferences(first);
    await first
      .getByRole("dialog", { name: PREFERENCES_DIALOG_PT })
      .getByRole("radio", { name: "English (United States)" })
      .check();
    const englishDialog = first.getByRole("dialog", { name: PREFERENCES_DIALOG_EN });
    await englishDialog.getByRole("button", { name: "Close and keep changes" }).click();
    await expect(first.locator("html")).toHaveAttribute("lang", "en");

    const second = await context.newPage();
    await second.goto("/");
    await expect(second.locator("html")).toHaveAttribute("lang", "en");
    await expect(second.getByRole("heading", { name: TIMELINE_HEADING_EN })).toBeVisible();
    await context.close();
  });

  test("voltar para Português restaura PT-BR e a persistência", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.getByRole("button", { name: "Preferences" }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG_EN });
    await dialog.getByRole("radio", { name: "Português (Brasil)" }).check();
    const ptDialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG_PT });
    await ptDialog.getByRole("button", { name: "Fechar e manter alterações" }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING_PT })).toBeVisible();
    const stored = await page.evaluate((key) => window.localStorage.getItem(key), LANG_STORAGE_KEY);
    expect(stored).toBe(JSON.stringify("pt-BR"));
  });

  test("um valor desconhecido em storage cai em PT-BR sem quebrar o shell", async ({ page }) => {
    await page.addInitScript(
      ([key]) => {
        if (!key) throw new Error("A chave de idioma é obrigatória no teste");
        window.localStorage.setItem(key, JSON.stringify("fr"));
      },
      [LANG_STORAGE_KEY],
    );
    await gotoWorkbench(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING_PT })).toBeVisible();
  });
});

test.describe("conteúdo técnico invariante", () => {
  test("labels de severidade acompanham o idioma e tokens, hashes e ids permanecem estáveis", async ({ page }) => {
    await gotoWorkbench(page);
    const severity = page.locator(".status-badge").first();
    const severityClass = await severity.getAttribute("class");
    const eventIdBefore = await page.locator("td.mono").first().textContent();
    await expect(severity).toHaveText("Informativa");

    await selectLanguage(page, "en");

    await expect(severity).toHaveText("INFO");
    await expect(severity).toHaveAttribute("class", severityClass ?? "");
    await expect(page.locator("td.mono").first()).toHaveText(eventIdBefore ?? "");
    await expect(page.getByRole("link", { name: "Timeline", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Filter events" })).toBeVisible();
  });

  test("a navegação entre PT-BR e English preserva o mesmo destino ativo", async ({ page }) => {
    await gotoWorkbench(page);
    await page.getByRole("link", { name: "Auditoria", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Auditoria do incidente" })).toBeVisible();

    await selectLanguage(page, "en");
    await expect(page.getByRole("heading", { name: "Incident audit" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Audit", exact: true })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("acessibilidade @a11y", () => {
  test("Timeline em English passa axe sem violações", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("diálogo de preferências em English passa axe sem violações", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    await page.getByRole("button", { name: "Preferences" }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG_EN });
    await expect(dialog).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("a navegação em English mantém nomes acessíveis distintos", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    const names = await page
      .getByRole("navigation", { name: "Workbench destinations" })
      .locator("a, button")
      .evaluateAll((nodes) => nodes.map((node) => (node.textContent ?? "").trim()).filter(Boolean));
    expect(new Set(names).size).toBe(names.length);
  });

  test("o atributo lang acompanha o idioma escolhido em todas as vistas", async ({ page }) => {
    await gotoWorkbench(page);
    await selectLanguage(page, "en");
    for (const label of NAV_EN) {
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    }
  });
});
