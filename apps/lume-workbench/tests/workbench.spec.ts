import { expect, test, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

/**
 * Suite de navegação, filtro, bookmark, preferências, diálogos e acessibilidade
 * do workbench Lume.
 *
 * Esta suite pressupõe que o mockup existe e está servido na origem de
 * `baseURL` (ver `playwright.config.ts`; 4173 é o default). Nenhuma linha aqui
 * conhece estrutura de DOM: só papéis acessíveis e nomes do contrato de labels
 * abaixo. Se a aplicação expuser outro nome, o teste falha e o root decide se a
 * UI muda ou se o contrato muda. Os pontos incertos estão documentados em
 * `PENDING` no rodapé deste arquivo.
 *
 * Contrato de labels usado
 * ------------------------
 *   nav (role=navigation / list): Visão geral, Evidências, Timeline, Detecções,
 *     Favoritos, Resposta, Relatórios, Auditoria
 *   heading h2: Timeline de eventos
 *   campo: Filtrar eventos
 *   botões: Aplicar filtro, Salvar vista, Exportar JSON, Preferências,
 *     Abrir comandos
 *   diálogos (role=dialog): Preferências da interface, Salvar vista filtrada,
 *     Comandos do workbench
 *   opções: Claro, Escuro, Compacta, Confortável
 */

const NAV_ITEMS = [
  "Visão geral",
  "Evidências",
  "Timeline",
  "Detecções",
  "Favoritos",
  "Resposta",
  "Relatórios",
  "Auditoria",
] as const;

const DESTINATION_HEADINGS: Record<(typeof NAV_ITEMS)[number], string> = {
  "Visão geral": "Visão geral do incidente",
  Evidências: "Evidências e custódia",
  Timeline: "Timeline de eventos",
  Detecções: "Detecções por regras",
  Favoritos: "Favoritos de eventos",
  Resposta: "Plano de resposta",
  Relatórios: "Relatórios e entregáveis",
  Auditoria: "Auditoria do incidente",
};

const TIMELINE_HEADING = "Timeline de eventos";
const FILTER_FIELD = "Filtrar eventos";
const APPLY_FILTER = "Aplicar filtro";
const SAVE_VIEW = "Salvar vista";
const EXPORT_JSON = "Exportar JSON";
const PREFERENCES = "Preferências";
const CLOSE = "Fechar diálogo";
const OPEN_COMMANDS = "Abrir comandos";
const PREFERENCES_DIALOG = "Preferências da interface";
const SAVE_VIEW_DIALOG = "Salvar vista filtrada";
const COMMANDS_DIALOG = "Comandos do workbench";
const THEME_LIGHT = "Claro";
const THEME_DARK = "Escuro";
const DENSITY_COMPACT = "Compacta";
const DENSITY_COMFORTABLE = "Confortável";

/** Abre o mockup na raiz e espera o shell do workbench existir. */
async function gotoWorkbench(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: TIMELINE_HEADING })).toBeVisible();
}

/** Conta linhas de evento na tabela ativa, sem depender de colunas. */
async function eventRowCount(page: Page): Promise<number> {
  return page.locator("tbody tr").count();
}

/**
 * Exige que o destino de navegação nomeado esteja marcado como ATIVO por um
 * atributo de acessibilidade com valor não vazio. Cor sozinha não basta.
 */
async function expectActiveNavItem(page: Page, label: string): Promise<void> {
  const state = await page.evaluate((expected) => {
    const normalize = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
    const nav =
      document.querySelector("nav") ??
      document.querySelector('[role="navigation"]') ??
      document.querySelector('[role="tablist"]');
    if (!nav) return { found: false, reason: "nav ausente" };
    const controls = Array.from(nav.querySelectorAll('a, button, [role="link"], [role="button"], [role="tab"]'));
    const match = controls.find((control) => normalize(control.textContent) === expected);
    if (!match) return { found: false, reason: `controle "${expected}" ausente` };
    const markers = ["aria-current", "aria-selected", "aria-pressed", "data-active", "data-state"];
    for (const marker of markers) {
      const value = normalize(match.getAttribute(marker));
      if (value !== "" && value !== "false" && value !== "undefined") {
        return { found: true, marker, value };
      }
    }
    return { found: false, reason: "nenhum marcador de estado ativo" };
  }, label);
  expect(state.found, `estado ativo de "${label}": ${JSON.stringify(state)}`).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await gotoWorkbench(page);
});

test.describe("navegação entre os oito destinos", () => {
  test("a Timeline é o destino inicial com cabeçalho e barra de filtro", async ({ page }) => {
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING })).toBeVisible();
    await expect(page.getByRole("textbox", { name: FILTER_FIELD })).toBeVisible();
    await expect(page.getByRole("button", { name: APPLY_FILTER })).toBeVisible();

    // Navegação exposta como lista nomeada; cada item é um controle operável.
    const nav = page.getByRole("navigation");
    await expect(nav).toBeVisible();
    const items = nav.getByRole("listitem");
    await expect(items).toHaveCount(NAV_ITEMS.length);
    for (const label of NAV_ITEMS) {
      await expect(page.getByRole("link", { name: label }).or(page.getByRole("button", { name: label }))).toBeVisible();
    }
  });

  test("cada destino troca o conteúdo principal e mantém a navegação acessível", async ({ page }) => {
    for (const label of NAV_ITEMS) {
      const control = page.getByRole("link", { name: label }).or(page.getByRole("button", { name: label }));
      await control.click();
      await expect(page.getByRole("heading", { name: DESTINATION_HEADINGS[label], exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: label }).or(page.getByRole("button", { name: label }))).toBeVisible();
      // O destino ativo precisa ser distinguível sem depender de cor.
      await expectActiveNavItem(page, label);
    }
  });

  test("Voltar e Avançar mantêm URL e conteúdo na mesma rota", async ({ page }) => {
    await page.getByRole("link", { name: "Evidências", exact: true }).click();
    await page.getByRole("link", { name: "Timeline", exact: true }).click();
    await page.evaluate(() => history.back());
    await expect(page.getByRole("heading", { name: "Evidências e custódia", exact: true })).toBeVisible();
    expect(page.url()).toContain("#/evidence");
    await page.evaluate(() => history.forward());
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING, exact: true })).toBeVisible();
    expect(page.url()).toContain("#/timeline");
  });

  test("Timeline sobrevive ao retorno depois de visitar outros destinos", async ({ page }) => {
    await page
      .getByRole("link", { name: "Relatórios" })
      .or(page.getByRole("button", { name: "Relatórios" }))
      .click();
    await page
      .getByRole("link", { name: "Timeline" })
      .or(page.getByRole("button", { name: "Timeline" }))
      .click();
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING })).toBeVisible();
    expect(await eventRowCount(page)).toBeGreaterThan(0);
  });

  test("os oito controles de navegação respondem ao Enter por teclado", async ({ page }) => {
    await page.keyboard.press("Tab");
    for (let i = 0; i < 40; i += 1) {
      const isNav = await page.evaluate(
        () => document.activeElement?.closest("nav") !== null && document.activeElement?.closest("nav") !== undefined,
      );
      if (!isNav) {
        await page.keyboard.press("Tab");
        continue;
      }
      const name = await page.evaluate(() => (document.activeElement?.textContent ?? "").trim());
      if (!NAV_ITEMS.includes(name as (typeof NAV_ITEMS)[number])) {
        await page.keyboard.press("Tab");
        continue;
      }
      await page.keyboard.press("Enter");
      await expect(page.getByRole("link", { name: name }).or(page.getByRole("button", { name: name }))).toBeVisible();
      return;
    }
    throw new Error("nenhum controle de navegação recebeu foco por Tab");
  });
});

test.describe("filtro da timeline", () => {
  test("texto livre reduz a tabela ao conjunto correspondente", async ({ page }) => {
    const before = await eventRowCount(page);
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("powershell");
    await page.getByRole("button", { name: APPLY_FILTER }).click();

    const after = await eventRowCount(page);
    expect(after).toBeLessThanOrEqual(before);
    if (after > 0) {
      await expect(page.locator("tbody tr").first()).toContainText(/powershell/i);
    }
  });

  test("campo desconhecido informa o erro em vez de mostrar conjunto vazio", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("madeUpField:HIGH");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    await expect(page.getByText(/Campo desconhecido/i)).toBeVisible();
  });

  test("campo válido filtra sem quebrar a lista", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("channel:Security");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    const rows = page.locator("tbody tr");
    expect(await rows.count()).toBeGreaterThan(0);

    await page.getByLabel("Gravidade").selectOption("HIGH");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) {
      await expect(row.locator(".status-badge")).toHaveClass(/severity-HIGH/);
      await expect(row).toContainText("Alta");
    }

    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("");
    await page.getByLabel("Gravidade").selectOption("ALL");
    await page.getByLabel("Canal").selectOption("PowerShell");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) await expect(row).toContainText("PowerShell");
  });

  test("nenhum resultado mostra o estado filtrado-vazio de forma explícita", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("zzzz-nao-existe-zzzz");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    await expect(page.getByText(/nenhum|sem resultado|vazio|0 eventos/i).first()).toBeVisible();
  });

  test("limpar o filtro devolve a lista completa", async ({ page }) => {
    const before = await eventRowCount(page);
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("zzzz-nao-existe-zzzz");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    expect(await eventRowCount(page)).toBe(before);
  });

  test("query, gravidade e canal só alteram a lista ao aplicar o conjunto", async ({ page }) => {
    const before = await eventRowCount(page);
    await page.getByLabel("Canal").selectOption("PowerShell");
    expect(await eventRowCount(page)).toBe(before);
    await page.getByLabel("Gravidade").selectOption("HIGH");
    expect(await eventRowCount(page)).toBe(before);
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("powershell");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    expect(await eventRowCount(page)).toBe(0);
  });

  test("filtro inválido preserva o último conjunto válido junto do erro", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("channel:Security");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    const validCount = await eventRowCount(page);
    expect(validCount).toBeGreaterThan(0);
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("madeUpField:HIGH");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    await expect(page.getByText(/Campo desconhecido/i)).toBeVisible();
    expect(await eventRowCount(page)).toBe(validCount);
  });

  test("Exportar JSON está disponível junto do filtro sem sair da timeline", async ({ page }) => {
    await expect(page.getByRole("button", { name: EXPORT_JSON })).toBeVisible();
    await expect(page.getByRole("button", { name: EXPORT_JSON })).toBeEnabled();
  });
});

test.describe("bookmarks", () => {
  test("um evento da timeline pode ser marcado e conferido em Favoritos", async ({ page }) => {
    const firstRow = page.getByRole("row").first();
    await firstRow.click();
    const bookmarkControl = page.getByRole("button", { name: /bookmark|marcar|salvar evento/i }).first();
    await expect(bookmarkControl).toBeVisible();
    await bookmarkControl.click();

    await page
      .getByRole("link", { name: "Favoritos" })
      .or(page.getByRole("button", { name: "Favoritos" }))
      .click();
    await expect(page.getByRole("heading", { name: /favoritos/i })).toBeVisible();
    expect(await eventRowCount(page)).toBeGreaterThan(0);
  });

  test("o bookmark persiste entre navegações na mesma sessão", async ({ page }) => {
    const bookmarkControl = page.getByRole("button", { name: /bookmark|marcar|salvar evento/i }).first();
    await bookmarkControl.click();
    await page
      .getByRole("link", { name: "Visão geral" })
      .or(page.getByRole("button", { name: "Visão geral" }))
      .click();
    await page
      .getByRole("link", { name: "Favoritos" })
      .or(page.getByRole("button", { name: "Favoritos" }))
      .click();
    expect(await eventRowCount(page)).toBeGreaterThan(0);
  });
});

test.describe("preferências de interface", () => {
  test("Preferências abre o diálogo com tema e densidade", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio", { name: THEME_LIGHT })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: THEME_DARK })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: DENSITY_COMPACT })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: DENSITY_COMFORTABLE })).toBeVisible();
  });

  test("Escape fecha Preferências e restaura foco ao gatilho", async ({ page }) => {
    const trigger = page.getByRole("button", { name: PREFERENCES });
    await trigger.focus();
    await trigger.press("Enter");

    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: CLOSE, exact: true })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("tema Claro e Escuro alteram o fundo da aplicação", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });

    await dialog.getByRole("radio", { name: THEME_DARK }).check();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await page.getByRole("button", { name: PREFERENCES }).click();
    await page
      .getByRole("dialog", { name: PREFERENCES_DIALOG })
      .getByRole("radio", {
        name: THEME_LIGHT,
      })
      .check();
    await page.keyboard.press("Escape");
    const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    expect(light).not.toBe(dark);
  });

  test("densidade Compacta e Confortável alteram o ritmo vertical da tabela", async ({ page }) => {
    const rowHeight = async () => {
      const box = await page.getByRole("row").first().boundingBox();
      return box?.height ?? 0;
    };

    await page.getByRole("button", { name: PREFERENCES }).click();
    await page
      .getByRole("dialog", { name: PREFERENCES_DIALOG })
      .getByRole("radio", {
        name: DENSITY_COMFORTABLE,
      })
      .check();
    await page.keyboard.press("Escape");
    const comfortable = await rowHeight();

    await page.getByRole("button", { name: PREFERENCES }).click();
    await page
      .getByRole("dialog", { name: PREFERENCES_DIALOG })
      .getByRole("radio", {
        name: DENSITY_COMPACT,
      })
      .check();
    await page.keyboard.press("Escape");
    const compact = await rowHeight();

    expect(compact).toBeLessThan(comfortable);
  });

  test("Vento Áureo e Alto contraste são aplicáveis e persistem", async ({ page }) => {
    for (const [name, value] of [
      ["Vento Áureo", "golden"],
      ["Alto contraste", "contrast"],
    ] as const) {
      await page.getByRole("button", { name: PREFERENCES }).click();
      await page.getByRole("dialog", { name: PREFERENCES_DIALOG }).getByRole("radio", { name }).check();
      await page.keyboard.press("Escape");
      await expect(page.locator("html")).toHaveAttribute("data-theme", value);
    }
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "contrast");
    await page.getByRole("button", { name: PREFERENCES }).click();
    await expect(
      page.getByRole("dialog", { name: PREFERENCES_DIALOG }).getByRole("radio", { name: "Alto contraste" }),
    ).toBeChecked();
  });

  test("a escolha de tema persiste ao recarregar a página", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    await page
      .getByRole("dialog", { name: PREFERENCES_DIALOG })
      .getByRole("radio", {
        name: THEME_LIGHT,
      })
      .check();
    await page.keyboard.press("Escape");

    await page.reload();
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING })).toBeVisible();
    await page.getByRole("button", { name: PREFERENCES }).click();
    await expect(
      page.getByRole("dialog", { name: PREFERENCES_DIALOG }).getByRole("radio", {
        name: THEME_LIGHT,
      }),
    ).toBeChecked();
  });
});

test.describe("diálogos", () => {
  test("Salvar vista abre o diálogo nomeado e aceita um nome", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("channel:Security");
    await page.getByRole("button", { name: APPLY_FILTER }).click();

    await page.getByRole("button", { name: SAVE_VIEW }).click();
    const dialog = page.getByRole("dialog", { name: SAVE_VIEW_DIALOG });
    await expect(dialog).toBeVisible();

    const nameField = dialog.getByRole("textbox").first();
    await nameField.fill("Minha vista de segurança");
    await expect(dialog.getByRole("button", { name: /salvar|confirmar/i }).first()).toBeEnabled();
  });

  test("Comandos do workbench abre por botão e fecha por Escape", async ({ page }) => {
    await page.getByRole("button", { name: OPEN_COMMANDS }).click();
    const dialog = page.getByRole("dialog", { name: COMMANDS_DIALOG });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("diálogo aberto mantém o foco dentro dele enquanto está ativo", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });
    await expect(dialog).toBeVisible();
    const inside = await page.evaluate(() => {
      const active = document.activeElement;
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
      return dialogs.some((element) => element.contains(active));
    });
    expect(inside).toBe(true);
  });

  test("nenhum diálogo fica preso na tela depois de fechar", async ({ page }) => {
    for (const opener of [PREFERENCES, OPEN_COMMANDS, SAVE_VIEW]) {
      await page.getByRole("button", { name: opener }).click();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  });
});

test.describe("viewport e reflow", () => {
  test("não há overflow horizontal em 1440x960", async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("reduced motion elimina a transição de entrada do workspace", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const duration = await page
      .locator(".work-area")
      .evaluate((element) => parseFloat(getComputedStyle(element).animationDuration));
    expect(duration).toBeLessThanOrEqual(0.00001);
  });

  test("cada destino tem uma única entrada, que termina e respeita reduced motion dinamicamente", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const label of NAV_ITEMS) {
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { name: DESTINATION_HEADINGS[label], exact: true })).toBeVisible();
      const entrances = await page.locator(".main-content").evaluate((main) =>
        Array.from(main.querySelectorAll("*"))
          .filter((element) => getComputedStyle(element).animationName.split(",").includes("workspace-enter"))
          .map((element) => element.className),
      );
      expect(entrances, `entradas simultâneas em ${label}`).toHaveLength(1);
    }

    const activeView = page.locator(".main-content .view");
    await expect
      .poll(() => activeView.evaluate((view) => parseFloat(getComputedStyle(view).animationDuration)))
      .toBeGreaterThan(0.1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect
      .poll(() => activeView.evaluate((view) => parseFloat(getComputedStyle(view).animationDuration)))
      .toBeLessThanOrEqual(0.00001);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect
      .poll(() => activeView.evaluate((view) => parseFloat(getComputedStyle(view).animationDuration)))
      .toBeGreaterThan(0.1);
    await expect
      .poll(() =>
        page
          .locator(".main-content")
          .evaluate(
            (main) =>
              main.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running").length,
          ),
      )
      .toBe(0);
  });

  test("a coleção compacta não tem overflow interno nem inspector fora da tela", async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    const collection = page.locator(".table-scroll, .event-list").first();
    const overflow = await collection.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("complementary", { name: "Inspetor do evento selecionado" })).toHaveCount(0);
  });

  test("selecionar um evento compacto abre um sheet acessível e Escape o fecha", async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    await expect(page.getByRole("list", { name: "Eventos filtrados" })).toBeVisible();
    await page.locator(".event-list-main").first().click();
    const sheet = page.getByRole("dialog", { name: "Evento selecionado" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("tab", { name: "Detalhes" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("telefone usa destinos primários nomeados e Mais destinos para o restante", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const nav = page.getByRole("navigation", { name: "Destinos do workbench" });
    for (const label of ["Visão geral", "Timeline", "Detecções", "Resposta"]) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await nav.getByRole("button", { name: "Mais destinos" }).click();
    const dialog = page.getByRole("dialog", { name: COMMANDS_DIALOG });
    await dialog.getByRole("button", { name: "Evidências", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Evidências e custódia", exact: true })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("o reflow sobrevive a uma viewport estreita sem overflow horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    await expect(page.getByRole("heading", { name: TIMELINE_HEADING })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("acessibilidade @a11y", () => {
  test("Timeline passa axe sem violações", async ({ page }) => {
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("Timeline em tema claro passa axe sem violações", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    await page
      .getByRole("dialog", { name: PREFERENCES_DIALOG })
      .getByRole("radio", {
        name: THEME_LIGHT,
      })
      .check();
    await page.keyboard.press("Escape");

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  for (const [name, value] of [
    ["Vento Áureo", "golden"],
    ["Alto contraste", "contrast"],
  ] as const) {
    test(`${name} passa axe sem violações`, async ({ page }) => {
      await page.getByRole("button", { name: PREFERENCES }).click();
      await page.getByRole("dialog", { name: PREFERENCES_DIALOG }).getByRole("radio", { name }).check();
      await page.keyboard.press("Escape");
      await expect(page.locator("html")).toHaveAttribute("data-theme", value);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test("Diálogo de preferências passa axe sem violações", async ({ page }) => {
    await page.getByRole("button", { name: PREFERENCES }).click();
    const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });
    await expect(dialog).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("Links de navegação têm nome acessível distinto", async ({ page }) => {
    const names = await page
      .getByRole("navigation")
      .locator("a, button")
      .evaluateAll((nodes) => nodes.map((node) => (node.textContent ?? "").trim()).filter(Boolean));
    expect(new Set(names).size).toBe(names.length);
  });

  test("navegação móvel preserva os oito nomes acessíveis", async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    const nav = page.getByRole("navigation", { name: "Destinos do workbench" });
    for (const label of NAV_ITEMS) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
  });

  test("tabs do inspector seguem setas, Home e End com foco e seleção sincronizados", async ({ page }) => {
    const details = page.getByRole("tab", { name: "Detalhes", exact: true });
    const fields = page.getByRole("tab", { name: "Campos", exact: true });
    const provenance = page.getByRole("tab", { name: "Proveniência", exact: true });
    await details.focus();
    await page.keyboard.press("ArrowRight");
    await expect(fields).toHaveAttribute("aria-selected", "true");
    await expect(fields).toBeFocused();
    await page.keyboard.press("End");
    await expect(provenance).toHaveAttribute("aria-selected", "true");
    await expect(provenance).toBeFocused();
    await page.keyboard.press("Home");
    await expect(details).toHaveAttribute("aria-selected", "true");
    await expect(details).toBeFocused();
  });

  test("o campo de filtro recebe foco visível quando navegado por teclado", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).focus();
    const indicator = await page.evaluate(() => {
      const active = document.activeElement;
      if (!active) return null;
      const style = getComputedStyle(active);
      return {
        boxShadow: style.boxShadow,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(indicator).not.toBeNull();
    const hasOutline = indicator!.outlineStyle !== "none" && parseFloat(indicator!.outlineWidth) > 0;
    const hasBoxShadow = indicator!.boxShadow !== "none";
    expect(hasOutline || hasBoxShadow).toBe(true);

    const apply = page.getByRole("button", { name: APPLY_FILTER });
    const bounds = await apply.boundingBox();
    await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
    await page.mouse.down();
    const pressed = await apply.evaluate((node) => getComputedStyle(node).backgroundColor);
    const selected = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--selected").trim(),
    );
    const selectedRgb = await page.evaluate((hex) => {
      const values = hex
        .replace("#", "")
        .match(/.{2}/g)!
        .map((part) => parseInt(part, 16));
      return `rgb(${values.join(", ")})`;
    }, selected);
    expect(pressed).toBe(selectedRgb);
    await page.mouse.up();
  });

  test("as transições ficam curtas sob reduced motion", async ({ page }) => {
    // O config lança com --force-prefers-reduced-motion; o PRODUCT.md exige
    // comportamento de reduced motion. Transições acima de 0.2s passam a violar.
    const longTransitions = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll("*"));
      return nodes.filter((node) => {
        const duration = getComputedStyle(node).transitionDuration.split(",")[0]?.trim() ?? "";
        return duration !== "" && parseFloat(duration) > 0.2;
      }).length;
    });
    expect(longTransitions).toBe(0);
  });
});

test.describe("auditoria ampliada de acessibilidade", () => {
  test("todas as oito views passam axe no tema Sinal", async ({ page }) => {
    for (const label of NAV_ITEMS) {
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { name: DESTINATION_HEADINGS[label], exact: true })).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `Violações em ${label}`).toEqual([]);
    }
  });

  test("bottom navigation e inspector sheet passam axe em telefone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".event-list-main").first().click();
    await expect(page.getByRole("dialog", { name: "Evento selecionado" })).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("largura efetiva de zoom 200% não cria overflow nem esconde o filtro", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 800 });
    await expect(page.getByRole("textbox", { name: FILTER_FIELD })).toBeVisible();
    await expect(page.getByRole("button", { name: APPLY_FILTER })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("continuidade investigativa", () => {
  test("deep link de evento abre e preserva o registro após reload", async ({ page }) => {
    await page.goto("/#/timeline?event=evt-423");
    await expect(page.locator(".inspector-head")).toContainText("evt-423");
    await expect(page.getByRole("heading", { name: "Conta adicionada a Administrators", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator(".inspector-head")).toContainText("evt-423");
  });

  test("selecionar um evento atualiza a URL e permite restaurá-lo", async ({ page }) => {
    await page.getByRole("button", { name: "Conta adicionada a Administrators", exact: true }).click();
    expect(page.url()).toContain("event=evt-423");
    await page.reload();
    await expect(page.locator(".inspector-head")).toContainText("evt-423");
  });

  test("evento abre somente seu candidato e o candidato retorna ao registro", async ({ page }) => {
    await page.goto("/#/timeline?event=evt-423");
    await page.getByRole("button", { name: "Revisar 1 candidato(s)" }).click();
    await expect(page.getByRole("heading", { name: "Detecções por regras" })).toBeVisible();
    expect(page.url()).toContain("event=evt-423");
    await expect(page.locator("[data-candidate-id]")).toHaveCount(1);
    await expect(page.locator("[data-candidate-id='cand-priv-002']")).toBeVisible();
    await page.getByRole("button", { name: "Abrir registro record:423" }).click();
    await expect(page.locator(".inspector-head")).toContainText("evt-423");
  });

  test("decisão e motivo do candidato relacionado sobrevivem ao reload", async ({ page }) => {
    await page.goto("/#/detections?event=evt-423");
    await page
      .getByRole("textbox", { name: "Evidência para confirmar" })
      .fill("Privilégio incompatível com o chamado DEMO.");
    await page.getByRole("button", { name: "Confirmar candidato" }).click();
    await page.reload();
    await expect(page.locator("[data-candidate-id='cand-priv-002']")).toContainText("Confirmado");
    await expect(page.locator("[data-candidate-id='cand-priv-002']")).toContainText(
      "Privilégio incompatível com o chamado DEMO.",
    );
  });
});

test.describe("click-through complementar", () => {
  test("inspector alterna tabs, copia ID e abre o candidato relacionado", async ({ page }) => {
    const fields = page.getByRole("tab", { name: "Campos", exact: true });
    await fields.click();
    await expect(fields).toHaveAttribute("aria-selected", "true");
    expect(await page.locator(".inspector-content .detail-list > div").count()).toBeGreaterThan(0);

    await page.getByRole("tab", { name: "Proveniência", exact: true }).click();
    await expect(page.getByText("Artefato original", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Copiar identificador do evento" }).click();
    await expect(page.getByRole("status")).toContainText("Identificador copiado");
    await page.getByRole("button", { name: /Revisar 1 candidato/ }).click();
    await expect(page.getByRole("heading", { name: "Detecções por regras" })).toBeVisible();
  });

  test("saved view pode ser excluída sem alterar os eventos", async ({ page }) => {
    await page.getByRole("button", { name: SAVE_VIEW }).click();
    const dialog = page.getByRole("dialog", { name: SAVE_VIEW_DIALOG });
    await dialog.getByRole("textbox").fill("Vista temporária");
    await dialog.getByRole("button", { name: "Salvar vista" }).click();
    const select = page.getByLabel("Vistas salvas");
    await select.selectOption({ label: "Vista temporária" });
    await page.getByRole("button", { name: "Excluir vista Vista temporária" }).click();
    const confirmation = page.getByRole("dialog", { name: "Excluir vista salva" });
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(select).toBeVisible();
    await page.getByRole("button", { name: "Excluir vista Vista temporária" }).click();
    await expect(confirmation).toBeVisible();
    await expect(select).toBeVisible();
    await confirmation.getByRole("button", { name: "Excluir vista", exact: true }).click();
    await expect(select).toHaveCount(0);
    expect(await eventRowCount(page)).toBe(19);
    await page.reload();
    await expect(page.getByLabel("Vistas salvas")).toHaveCount(0);
  });

  test("agrupar rajadas é opt-in e expansão preserva todos os eventos", async ({ page }) => {
    expect(await eventRowCount(page)).toBe(19);
    await page.getByRole("button", { name: "Agrupar rajadas" }).click();
    expect(await eventRowCount(page)).toBe(10);
    await page.getByRole("button", { name: /Expandir rajada de 10 eventos/ }).click();
    expect(await eventRowCount(page)).toBe(20);
    await page.getByRole("button", { name: /Recolher rajada de 10 eventos/ }).click();
    expect(await eventRowCount(page)).toBe(10);
    await page.getByRole("button", { name: "Desagrupar rajadas" }).click();
    expect(await eventRowCount(page)).toBe(19);
  });

  test("saved view é criada e reaplicada, e Exportar JSON produz download", async ({ page }) => {
    await page.getByRole("textbox", { name: FILTER_FIELD }).fill("channel:Security");
    await page.getByRole("button", { name: APPLY_FILTER }).click();
    await page.getByRole("button", { name: SAVE_VIEW }).click();
    const dialog = page.getByRole("dialog", { name: SAVE_VIEW_DIALOG });
    await dialog.getByRole("textbox").fill("Segurança DEMO");
    await dialog.getByRole("button", { name: SAVE_VIEW, exact: true }).click();
    await expect(dialog).toHaveCount(0);

    const saved = page.getByLabel("Vistas salvas");
    await expect(saved).toBeVisible();
    await saved.selectOption({ label: "Segurança DEMO" });
    await expect(page.getByRole("textbox", { name: FILTER_FIELD })).toHaveValue("channel:Security");

    const pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: EXPORT_JSON }).click();
    const download = await pendingDownload;
    expect(download.suggestedFilename()).toBe("lume-eventos-demo.json");
  });

  test("decisão exige motivo e o motivo sobrevive à navegação", async ({ page }) => {
    await page.getByRole("link", { name: "Detecções", exact: true }).click();
    const candidate = page.locator(".candidate").first();
    const confirm = candidate.getByRole("button", { name: "Confirmar candidato" });
    await expect(confirm).toBeDisabled();
    await candidate
      .getByRole("textbox", { name: "Evidência para confirmar" })
      .fill("Correlação DEMO revisada pelo analista");
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(candidate).toContainText("Confirmado");
    await expect(candidate).toContainText("Correlação DEMO revisada pelo analista");

    const rejected = page.locator(".candidate").nth(1);
    await rejected.getByRole("textbox", { name: "Motivo para rejeitar" }).fill("Falso positivo DEMO documentado");
    await rejected.getByRole("button", { name: "Rejeitar com motivo" }).click();
    await expect(rejected).toContainText("Rejeitado");
    await expect(rejected).toContainText("Falso positivo DEMO documentado");

    await page.getByRole("link", { name: "Timeline", exact: true }).click();
    await page.getByRole("link", { name: "Detecções", exact: true }).click();
    await expect(page.locator(".candidate").first()).toContainText("Correlação DEMO revisada pelo analista");
    await expect(page.locator(".candidate").nth(1)).toContainText("Falso positivo DEMO documentado");
  });

  test("uma notificação repetida reinicia seu tempo de exibição", async ({ page }) => {
    await page.clock.install();
    await page.getByRole("link", { name: "Auditoria", exact: true }).click();
    const verify = page.getByRole("button", { name: "Verificar cadeia DEMO" });
    const status = page.getByRole("status");

    await verify.click();
    await expect(status).toContainText("não é uma verificação criptográfica real");
    await page.clock.runFor(2000);
    await verify.press("Enter");
    await page.clock.runFor(1600);

    await expect(verify).toBeFocused();
    await expect(status).toContainText("não é uma verificação criptográfica real");
    await page.clock.runFor(1900);
    await expect(status).toHaveCount(0);
  });

  test("downloads, resposta e verificação DEMO executam ações reais", async ({ page }) => {
    await page.getByRole("link", { name: "Evidências", exact: true }).click();
    let pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Manifesto" }).first().click();
    expect((await pendingDownload).suggestedFilename()).toMatch(/manifest-demo\.json$/);

    await page.getByRole("link", { name: "Resposta", exact: true }).click();
    const responseState = page.getByLabel("Estado").first();
    await responseState.selectOption("VERIFIED");
    await expect(responseState).toHaveValue("VERIFIED");

    await page.getByRole("link", { name: "Relatórios", exact: true }).click();
    pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar prévia" }).first().click();
    expect((await pendingDownload).suggestedFilename()).toMatch(/-demo\.txt$/);

    await page.getByRole("link", { name: "Auditoria", exact: true }).click();
    await page.getByRole("button", { name: "Verificar cadeia DEMO" }).click();
    await expect(page.getByRole("status")).toContainText("não é uma verificação criptográfica real");
    pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar trilha" }).click();
    expect((await pendingDownload).suggestedFilename()).toBe("lume-audit-demo.json");
  });

  test("o estado do plano de resposta sobrevive à navegação e ao reload", async ({ page }) => {
    await page.getByRole("link", { name: "Resposta", exact: true }).click();
    const responseState = page.getByLabel("Estado").first();
    await responseState.selectOption("VERIFIED");
    await page.getByRole("link", { name: "Timeline", exact: true }).click();
    await page.getByRole("link", { name: "Resposta", exact: true }).click();
    await expect(responseState).toHaveValue("VERIFIED");
    await page.reload();
    await expect(page.getByLabel("Estado").first()).toHaveValue("VERIFIED");
  });

  test("falha do clipboard informa o erro sem anunciar sucesso", async ({ page }) => {
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("denied")) },
      });
    });
    await page.getByRole("button", { name: "Copiar identificador do evento" }).click();
    await expect(page.getByRole("status")).toContainText("Não foi possível copiar");
    await expect(page.getByRole("status")).not.toContainText("Identificador copiado.");
  });

  test("visão geral, fechar diálogo e comandos por Ctrl+K levam a ações reais", async ({ page }) => {
    await page.getByRole("link", { name: "Visão geral", exact: true }).click();
    await page.getByRole("button", { name: "Revisar", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Detecções por regras" })).toBeVisible();
    await page.getByRole("link", { name: "Visão geral", exact: true }).click();
    await page.getByRole("button", { name: "Abrir plano de resposta" }).click();
    await expect(page.getByRole("heading", { name: "Plano de resposta" })).toBeVisible();

    await page.keyboard.press("Control+k");
    const commands = page.getByRole("dialog", { name: COMMANDS_DIALOG });
    await expect(commands).toBeVisible();
    await commands.getByRole("searchbox", { name: "Buscar comando" }).fill("Auditoria");
    await commands.getByRole("button", { name: "Auditoria", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Auditoria do incidente" })).toBeVisible();

    await page.getByRole("button", { name: PREFERENCES }).click();
    await page.getByRole("button", { name: "Fechar diálogo" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("todos os controles mobile têm alvo mínimo de 44px sem overflow de página", async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    // Chromium builds can round a 44px CSS target down by less than 0.001px.
    // Tolerate only 0.01px; any visible size regression still fails.
    const tooSmall = await page
      .locator("button, a[href], select, input:not([type='radio']):not([type='checkbox'])")
      .evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const rect = node.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return [];
          return rect.width >= 43.99 && rect.height >= 43.99
            ? []
            : [
                {
                  name: node.getAttribute("aria-label") || node.textContent?.trim() || node.tagName,
                  width: rect.width,
                  height: rect.height,
                },
              ];
        }),
      );
    expect(tooSmall).toEqual([]);
    await page.getByRole("button", { name: PREFERENCES }).click();
    const dialogTooSmall = await page
      .getByRole("dialog")
      .locator("button, select, input:not([type='radio']):not([type='checkbox']), label")
      .evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const rect = node.getBoundingClientRect();
          return rect.width >= 43.99 && rect.height >= 43.99
            ? []
            : [{ name: node.textContent?.trim(), width: rect.width, height: rect.height }];
        }),
      );
    expect(dialogTooSmall).toEqual([]);
    await page.keyboard.press("Escape");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("loading, empty e error têm conteúdo explícito e retry restaura a Timeline", async ({ page }) => {
    for (const [state, text] of [
      ["loading", "Carregando eventos"],
      ["empty", "Nenhum dado"],
      ["error", "Falha ao carregar a fonte DEMO"],
    ] as const) {
      await page.getByRole("button", { name: PREFERENCES }).click();
      const dialog = page.getByRole("dialog", { name: PREFERENCES_DIALOG });
      await dialog.getByLabel("Exercitar dados").selectOption(state);
      await dialog.getByRole("button", { name: "Fechar e manter alterações" }).click();
      await expect(page.getByText(text, { exact: true })).toBeVisible();
      if (state !== "loading") {
        await page.getByRole("button", { name: "Tentar novamente" }).click();
        await expect(page.locator(".event-table tbody tr").first()).toBeVisible();
      }
    }
  });
});

test.describe("modo Tauri com IPC simulado", () => {
  test("importa, apresenta timeline real e pagina sem misturar DEMO", async ({ page }) => {
    await page.addInitScript(() => {
      const evidence = {
        id: "ev-native-test",
        original_filename: "native.evtx",
        storage_reference: "evidence/ev-native-test.evtx",
        format: "evtx",
        size_bytes: 69632,
        blake3: "blake3-test",
        sha256: "a".repeat(64),
        imported_at: "2026-11-28T12:00:00Z",
        status: "FORENSIC",
        source: "Native test",
        provided_by: "Playwright",
        collection_method: "Synthetic IPC test",
        collection_tool: "Lume Workbench Tauri",
        collection_tool_version: "0.1.0",
        collected_at: null,
        authorization_reference: "test",
        contains_personal_data: false,
        incident_id: null,
      };
      const analysis = {
        request_id: "request-native",
        job_id: "job-native",
        evidence_id: evidence.id,
        status: "COMPLETED",
        analysis_kind: "EVTX_TIMELINE",
        output_reference: null,
        message_count: 1,
        item_count: 20000,
        warnings: [],
      };
      const job = {
        ...analysis,
        kind: "EVTX_TIMELINE",
        output_reference: null,
        error_code: null,
        error_message: null,
        created_at: "2026-11-28T12:00:00Z",
        started_at: null,
        finished_at: null,
        warning_count: 0,
        cancellation_requested_at: null,
      };
      const timeline = (offset: number) => ({
        job,
        offset,
        total: 20000,
        events: [
          {
            id: `evidence/ev-native-test.evtx:record:${offset + 1}`,
            timestamp: "2026-01-01T00:00:00Z",
            title: `Event ID 4624 · página ${offset}`,
            description: "Synthetic native IPC event",
            category: "EVTX",
            severity: "0",
            event_id: "4624",
            provider: "Microsoft-Windows-Security-Auditing",
            channel: "Security",
            evidence_id: evidence.storage_reference,
            raw_reference: `record:${offset + 1}`,
            record_id: String(offset + 1),
            host: "WS-NATIVE",
            user: "analyst",
            src_ip: null,
            dst_ip: null,
            process: null,
            action: "logon",
            outcome: "success",
            source_type: "EVTX",
          },
        ],
      });
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, { __nativeCalls: [] });
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args: unknown) => {
            (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.push([command, args]);
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [];
            if (command === "import_evidence") return evidence;
            if (command === "analyze_evidence") return analysis;
            if (command === "timeline_page") {
              const request = (args as { request: { offset: number; filter: string | null } }).request;
              if (request.filter === "event_id:9999") return { ...timeline(request.offset), total: 0, events: [] };
              return timeline(request.offset);
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    await page.getByRole("link", { name: "Evidências" }).click();
    await expect(page.getByRole("form", { name: "Importação real de evidência" })).toBeVisible();
    await expect(
      page.getByText(
        "Escopo REAL: importação, análise, timeline, incidentes, detecções, Resposta somente leitura, previews de entregáveis, custódia e auditoria. DEMO permanece separado.",
        { exact: true },
      ),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByLabel("Caminho absoluto do arquivo").fill("/fixtures/native.evtx");
    await page.getByLabel("Origem declarada").fill("Playwright native fixture");
    await page.getByRole("button", { name: "Importar e analisar" }).click();
    await expect(page.getByRole("heading", { name: "Event ID 4624 · página 0" })).toBeVisible();
    await expect(
      page.getByText("1 eventos reais nesta página · 20000 correspondências no índice completo.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("TIMELINE REAL · MODO MISTO", { exact: true })).toBeVisible();
    await expect(page.getByText("Custódia registrada · verificação na Auditoria", { exact: true })).toBeVisible();
    await page.getByLabel("Filtrar eventos").fill("event_id:9999");
    await page.getByRole("button", { name: "Aplicar filtro" }).click();
    await expect(
      page.getByText("0 eventos reais nesta página · 0 correspondências no índice completo.", { exact: true }),
    ).toBeVisible();
    await page.getByLabel("Filtrar eventos").fill("");
    await page.getByRole("button", { name: "Aplicar filtro" }).click();
    await expect(
      page.getByText("1 eventos reais nesta página · 20000 correspondências no índice completo.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Próxima página" }).click();
    await expect(page.getByText("Registros 201–201 de 20000", { exact: true })).toBeVisible();
    const offsets = await page.evaluate(() => {
      const calls = (window as unknown as { __nativeCalls: [string, { request: { offset: number } }][] }).__nativeCalls;
      return calls.filter(([command]) => command === "timeline_page").map(([, args]) => args.request.offset);
    });
    expect(offsets.at(-1)).toBe(200);
    const filters = await page.evaluate(() => {
      const calls = (window as unknown as { __nativeCalls: [string, { request: { filter: string | null } }][] })
        .__nativeCalls;
      return calls.filter(([command]) => command === "timeline_page").map(([, args]) => args.request.filter);
    });
    expect(filters).toContain("event_id:9999");
    const nativeCallsBeforeLanguage = await page.evaluate(
      () => (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.length,
    );
    await page.getByRole("button", { name: "Preferências", exact: true }).click();
    await page.getByRole("radio", { name: "English (United States)" }).check();
    await page.getByRole("button", { name: "Close and keep changes" }).click();
    await expect(page.getByText("Records 201–201 of 20000", { exact: true })).toBeVisible();
    await expect(
      page.getByText("1 real events on this page · 20000 matches in the full index.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Event ID 4624 · página 200" })).toBeVisible();
    await page.getByRole("tab", { name: "Fields", exact: true }).click();
    await expect(page.getByText("Evidence reference", { exact: true })).toBeVisible();
    await expect(page.getByText("Referência da evidência", { exact: true })).toHaveCount(0);
    const nativeCallsAfterLanguage = await page.evaluate(
      () => (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.length,
    );
    expect(nativeCallsAfterLanguage).toBe(nativeCallsBeforeLanguage);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("link", { name: "Evidence", exact: true }).click();
    await expect(
      page.getByText(
        "REAL scope: import, analysis, timeline, incidents, detections, read-only Response, deliverable previews, custody and audit. DEMO stays separate.",
        { exact: true },
      ),
    ).toBeVisible();
  });

  test("verifica custódia, preserva refresh e apresenta auditoria real simulada", async ({ page }) => {
    await page.addInitScript(() => {
      const evidence = {
        id: "ev-custody-test",
        original_filename: "custody.evtx",
        storage_reference: "evidence/ev-custody-test.evtx",
        format: "evtx",
        size_bytes: 69632,
        blake3: "blake3-test",
        sha256: "a".repeat(64),
        imported_at: "2026-11-29T12:00:00Z",
        status: "FORENSIC",
        source: "Native custody test",
        provided_by: "Playwright",
        collection_method: "Synthetic IPC test",
        collection_tool: "Lume Workbench Tauri",
        collection_tool_version: "0.1.0",
        collected_at: null,
        authorization_reference: "test",
        contains_personal_data: false,
        incident_id: null,
      };
      const custody = {
        evidence_id: evidence.id,
        intact: true,
        entries: [
          {
            sequence: 1,
            entry_id: "custody-entry-1",
            evidence_id: evidence.id,
            action: "IMPORTED",
            actor: "local-analyst",
            timestamp: evidence.imported_at,
            reason: "Synthetic custody verification",
            metadata: { schema: "dfir-custody-entry-v1" },
            previous_entry_hash: null,
            entry_hash: "c".repeat(64),
          },
        ],
      };
      const audit = [
        {
          sequence: 1,
          id: "audit-1",
          timestamp: evidence.imported_at,
          actor_id: "local-analyst",
          action: "EVIDENCE_IMPORTED",
          object_type: "evidence",
          object_id: evidence.id,
          incident_id: null,
          metadata: { synthetic: true },
          event_hash: "d".repeat(64),
        },
      ];
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, { __nativeCalls: [], __custodyCalls: 0, __auditCalls: 0 });
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args: unknown) => {
            (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.push([command, args]);
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [evidence];
            if (command === "custody_verification") {
              const current = window as unknown as { __custodyCalls: number };
              current.__custodyCalls += 1;
              if (current.__custodyCalls > 1) await new Promise((resolve) => setTimeout(resolve, 150));
              return custody;
            }
            if (command === "audit_events") {
              const current = window as unknown as { __auditCalls: number };
              current.__auditCalls += 1;
              if (current.__auditCalls > 1) await new Promise((resolve) => setTimeout(resolve, 150));
              return audit;
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    await page.getByRole("link", { name: "Auditoria", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Custódia e auditoria reais", exact: true })).toBeVisible();
    await expect(page.getByText("Cadeia íntegra: 1 registros e âncora verificados.", { exact: true })).toBeVisible();
    await expect(page.getByText("EVIDENCE_IMPORTED", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Verificar hashes", exact: true }).click();
    await expect(page.getByRole("button", { name: "Verificando...", exact: true })).toBeVisible();
    await expect(page.getByText("IMPORTED", { exact: true })).toBeVisible();
    await expect(page.getByText("Verificação concluída: cadeia de custódia íntegra.", { exact: true })).toBeVisible();
    const custodyCalls = await page.evaluate(() => (window as unknown as { __custodyCalls: number }).__custodyCalls);
    expect(custodyCalls).toBe(2);

    const pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar custódia", exact: true }).click();
    expect((await pendingDownload).suggestedFilename()).toBe("lume-custody-ev-custody-test.json");
    await page.locator(".audit-panel").first().getByText("Hashes e metadados", { exact: true }).click();
    await expect(page.getByText("c".repeat(64), { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Atualizar auditoria", exact: true }).click();
    await expect(page.getByRole("button", { name: "Atualizando...", exact: true })).toBeVisible();
    await expect(page.getByText("EVIDENCE_IMPORTED", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Atualizar auditoria", exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __auditCalls: number }).__auditCalls)).toBe(2);
    const pendingAuditDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar trilha", exact: true }).click();
    expect((await pendingAuditDownload).suggestedFilename()).toBe("lume-audit-real.json");
    await page.locator(".audit-panel").nth(1).getByText("Hashes e metadados", { exact: true }).first().click();
    await expect(page.getByText("d".repeat(64), { exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    for (const width of [720, 390]) {
      await page.setViewportSize({ width, height: width === 720 ? 900 : 844 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const internalOverflow = await page
        .locator(".native-audit-view, .native-audit-view .panel")
        .evaluateAll((nodes) =>
          nodes.flatMap((node) =>
            node.scrollWidth - node.clientWidth > 1
              ? [{ className: node.className, overflow: node.scrollWidth - node.clientWidth }]
              : [],
          ),
        );
      expect(internalOverflow).toEqual([]);
    }
    const undersized = await page
      .locator(".native-audit-view button, .native-audit-view select, .native-audit-view summary")
      .evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const rect = node.getBoundingClientRect();
          return rect.width >= 43.99 && rect.height >= 43.99
            ? []
            : [{ name: node.textContent?.trim(), width: rect.width, height: rect.height }];
        }),
      );
    expect(undersized).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    const nativeCallsBeforeLanguage = await page.evaluate(
      () => (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.length,
    );
    await page.getByRole("button", { name: "Preferências", exact: true }).click();
    await page.getByRole("radio", { name: "English (United States)" }).check();
    await page.getByRole("button", { name: "Close and keep changes" }).click();
    await expect(page.getByRole("heading", { name: "Real custody and audit", exact: true })).toBeVisible();
    const nativeCallsAfterLanguage = await page.evaluate(
      () => (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.length,
    );
    expect(nativeCallsAfterLanguage).toBe(nativeCallsBeforeLanguage);
  });

  test("revisa candidatos reais com motivo, incidente explícito e nova leitura", async ({ page }) => {
    await page.addInitScript(() => {
      const evidence = {
        id: "ev-detection-test",
        original_filename: "detection-fixture.evtx",
        storage_reference: "evidence/ev-detection-test.evtx",
        format: "evtx",
        size_bytes: 1024,
        blake3: "blake3-test",
        sha256: "a".repeat(64),
        imported_at: "2026-11-30T12:00:00Z",
        status: "FORENSIC",
        source: "Synthetic IPC test",
        provided_by: "Playwright",
        collection_method: "Synthetic IPC test",
        collection_tool: "Lume Workbench Tauri",
        collection_tool_version: "0.1.0",
        collected_at: null,
        authorization_reference: "test",
        contains_personal_data: false,
        incident_id: null as string | null,
      };
      const makeCandidate = (id: string, reference: string) => ({
        id,
        evidence_id: evidence.id,
        job_id: "job-detection-test",
        candidate_key: `key-${id}`,
        created_at: "2026-11-30T12:00:00Z",
        rule_id: "R-SYNTHETIC-001",
        rule_version: "1",
        rule_set_version: "synthetic-v1",
        title: `Candidato real ${id}`,
        description: "Candidato sintético transportado pelo IPC simulado",
        tactic: "Execution",
        technique_id: "T1059",
        sub_technique_id: null,
        severity: "MEDIUM",
        confidence: "MEDIUM",
        aggregation: "Synthetic aggregation",
        event_count: 1,
        first_seen: "2026-11-30T12:00:00Z",
        last_seen: "2026-11-30T12:00:00Z",
        event_refs: [reference],
        refs_truncated: false,
        host: null,
        user: null,
        src_ip: null,
        iocs: [],
        limitations: "Somente contrato IPC, sem execução do engine",
        status: "PENDING" as string,
        decided_at: null as string | null,
        decision_note: null as string | null,
        incident_id: null as string | null,
        attack_mapping_id: null as string | null,
        finding_id: null as string | null,
      });
      const candidates = [
        makeCandidate("cand-real-1", "record:1"),
        makeCandidate("cand-real-2", "record:2"),
        makeCandidate("cand-real-3", "record:3"),
      ];
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, { __nativeCalls: [] });
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args: unknown) => {
            (window as unknown as { __nativeCalls: unknown[] }).__nativeCalls.push([command, args]);
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [evidence];
            if (command === "list_candidates") return candidates.map((candidate) => ({ ...candidate }));
            if (command === "confirm_candidate" || command === "reject_candidate") {
              const request = (
                args as { request: { candidate_id: string; incident_id: string | null; reason: string } }
              ).request;
              const candidate = candidates.find((item) => item.id === request.candidate_id);
              if (!candidate) throw { code: "not_found", message: "detection candidate not found", retryable: false };
              const confirmed = command === "confirm_candidate";
              if (confirmed && candidate.id === "cand-real-3") {
                candidate.attack_mapping_id = "attack-partial-synthetic";
                throw {
                  code: "unavailable",
                  message: "local service rejected or could not complete the request",
                  retryable: true,
                };
              }
              candidate.status = confirmed ? "CONFIRMED" : "REJECTED";
              candidate.decision_note = request.reason;
              candidate.decided_at = "2026-11-30T12:05:00Z";
              candidate.incident_id = confirmed ? request.incident_id : null;
              if (confirmed) evidence.incident_id = request.incident_id;
              return confirmed
                ? {
                    candidate_id: candidate.id,
                    incident_id: request.incident_id,
                    attack_mapping_id: "attack-synthetic",
                    finding_id: "finding-synthetic",
                    ioc_ids: [],
                  }
                : { candidate_id: candidate.id, status: candidate.status };
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    await page.getByRole("link", { name: "Detecções", exact: true }).click();
    const view = page.locator(".native-detections-view");
    await expect(view).toContainText("Revisão REAL");
    await expect(view).not.toContainText("DEMO");
    await expect(view.locator(".nav-count")).toHaveCount(0);
    const first = view.locator('[data-candidate-id="cand-real-1"]');
    const second = view.locator('[data-candidate-id="cand-real-2"]');
    await expect(first).toContainText("Pendente");
    await first.getByLabel("Motivo para rejeitar").fill("x");
    await expect(first.getByRole("button", { name: "Rejeitar com motivo" })).toBeDisabled();
    await first.getByLabel("Motivo para rejeitar").fill("  Rejeição sintética revisada  ");
    await expect(first.getByRole("button", { name: "Confirmar candidato" })).toBeDisabled();
    await expect(first.getByRole("button", { name: "Rejeitar com motivo" })).toBeEnabled();
    await first.getByRole("button", { name: "Rejeitar com motivo" }).click();
    await expect(first).toContainText("Decisão REAL registrada: Rejeitado");
    await expect(first).toContainText("Motivo: Rejeição sintética revisada");

    await page.getByLabel("ID do incidente para confirmação").fill("incident-synthetic");
    await second.getByLabel("Evidência para confirmar").fill("  Confirmação sintética revisada  ");
    await second.getByRole("button", { name: "Confirmar candidato" }).click();
    await expect(second).toContainText("Decisão REAL registrada: Confirmado");
    await expect(second).toContainText("Motivo: Confirmação sintética revisada");

    const decisionCalls = await page.evaluate(() => {
      const calls = (
        window as unknown as {
          __nativeCalls: [string, { request: Record<string, unknown> }][];
        }
      ).__nativeCalls;
      return calls
        .filter(([command]) => command === "confirm_candidate" || command === "reject_candidate")
        .map(([command, args]) => ({ command, request: args.request }));
    });
    expect(decisionCalls).toEqual([
      {
        command: "reject_candidate",
        request: {
          candidate_id: "cand-real-1",
          incident_id: null,
          reason: "Rejeição sintética revisada",
        },
      },
      {
        command: "confirm_candidate",
        request: {
          candidate_id: "cand-real-2",
          incident_id: "incident-synthetic",
          reason: "Confirmação sintética revisada",
        },
      },
    ]);
    const commandsAfterConfirmation = await page.evaluate(() => {
      const calls = (window as unknown as { __nativeCalls: [string, unknown][] }).__nativeCalls;
      return calls.map(([command]) => command);
    });
    expect(commandsAfterConfirmation.lastIndexOf("list_evidence")).toBeGreaterThan(
      commandsAfterConfirmation.indexOf("confirm_candidate"),
    );

    const candidateReadsBeforeFailure = commandsAfterConfirmation.filter(
      (command) => command === "list_candidates",
    ).length;
    const third = view.locator('[data-candidate-id="cand-real-3"]');
    await third.getByLabel("Evidência para confirmar").fill("Falha retomável sintética");
    await third.getByRole("button", { name: "Confirmar candidato" }).click();
    await expect(page.getByRole("alert")).toContainText("local service rejected or could not complete the request");
    await expect(third).toContainText("Pendente");
    const commandsAfterFailure = await page.evaluate(() => {
      const calls = (window as unknown as { __nativeCalls: [string, unknown][] }).__nativeCalls;
      return calls.map(([command]) => command);
    });
    expect(commandsAfterFailure.filter((command) => command === "list_candidates")).toHaveLength(
      candidateReadsBeforeFailure + 1,
    );

    await page.getByRole("link", { name: "Timeline", exact: true }).click();
    await page.getByRole("link", { name: "Detecções", exact: true }).click();
    await expect(view.locator('[data-candidate-id="cand-real-1"]')).toContainText("Rejeitado");
    await expect(view.locator('[data-candidate-id="cand-real-2"]')).toContainText("Confirmado");
  });

  test("detecções reais expõem loading, erro sanitizado, retry e empty", async ({ page }) => {
    await page.addInitScript(() => {
      const evidence = {
        id: "ev-detection-empty",
        original_filename: "detection-empty.evtx",
        storage_reference: "evidence/ev-detection-empty.evtx",
        format: "evtx",
        size_bytes: 1024,
        blake3: "blake3-test",
        sha256: "b".repeat(64),
        imported_at: "2026-11-30T12:00:00Z",
        status: "FORENSIC",
        source: "Synthetic IPC test",
        provided_by: "Playwright",
        collection_method: "Synthetic IPC test",
        collection_tool: "Lume Workbench Tauri",
        collection_tool_version: "0.1.0",
        collected_at: null,
        authorization_reference: "test",
        contains_personal_data: false,
        incident_id: null,
      };
      let listCalls = 0;
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string) => {
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [evidence];
            if (command === "list_candidates") {
              listCalls += 1;
              if (listCalls === 1) {
                return new Promise((_, reject) => {
                  Object.assign(window, {
                    __failCandidates: () =>
                      reject({
                        code: "unavailable",
                        message: "local service rejected or could not complete the request",
                        retryable: false,
                        stderr: "/private/evidence.evtx sensitive stdout",
                      }),
                  });
                });
              }
              return [];
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    await page.getByRole("link", { name: "Detecções", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Carregando dados reais de detecção");
    await page.evaluate(() => (window as unknown as { __failCandidates: () => void }).__failCandidates());
    const error = page.getByRole("alert");
    await expect(error).toContainText("local service rejected or could not complete the request");
    await expect(error).not.toContainText("/private");
    await expect(error).not.toContainText("sensitive stdout");
    await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
    await expect(
      page.getByText("Nenhum candidato persistido para a evidência selecionada.", { exact: true }),
    ).toBeVisible();
  });
});

test.describe("prévia real de entregáveis com IPC simulado @a11y", () => {
  test("cinco documentos, estados, i18n, teclado, reflow e XSS inerte", async ({ page, baseURL }) => {
    const externalRequests: string[] = [];
    await page.addInitScript(() => {
      const ids = ["E1", "E2", "E3", "E4", "E5"];
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, { __previewCalls: [], __previewFail: true });
      const payload = (document: string, empty = false) => ({
        incident_id: "incident-real",
        redacted: true,
        documents: ids.map((id) => ({
          document: id,
          file_name: `${id}.md`,
          title: `Documento ${id}`,
          source_bytes: 42,
        })),
        blocks: empty
          ? []
          : [
              {
                kind: "heading",
                level: 1,
                inlines: [{ text: `Documento ${document}`, code: false, emphasis: false, strong: false }],
              },
              {
                kind: "paragraph",
                inlines: [
                  {
                    text: "<script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror=alert(1)>",
                    code: false,
                    emphasis: false,
                    strong: false,
                  },
                ],
              },
              {
                kind: "quote",
                blocks: [
                  {
                    kind: "paragraph",
                    inlines: [{ text: "Citação real", code: false, emphasis: false, strong: false }],
                  },
                ],
              },
              {
                kind: "list",
                ordered: false,
                start: 1,
                items: [
                  [
                    {
                      kind: "paragraph",
                      inlines: [{ text: "Item real", code: false, emphasis: false, strong: false }],
                    },
                  ],
                ],
              },
              {
                kind: "table",
                headers: [
                  [{ text: "Coluna", code: false, emphasis: false, strong: false }],
                  [{ text: "Valor", code: false, emphasis: false, strong: false }],
                ],
                rows: [
                  [
                    [{ text: "A", code: false, emphasis: false, strong: false }],
                    [{ text: "`B`", code: true, emphasis: false, strong: false }],
                  ],
                ],
              },
            ],
      });
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args: { request?: { incident_id?: string; document?: string } }) => {
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [];
            if (command === "deliverable_preview") {
              const request = args.request ?? {};
              const document = request.document ?? "E1";
              (window as unknown as { __previewCalls: unknown[] }).__previewCalls.push(request);
              if (request.incident_id === "empty-incident") return payload(document, true);
              if (request.incident_id === "error-incident") {
                const state = window as unknown as { __previewFail: boolean };
                if (state.__previewFail) {
                  state.__previewFail = false;
                  throw { code: "unavailable", message: "sanitized preview failure", retryable: false };
                }
              }
              await new Promise((resolve) => setTimeout(resolve, 50));
              return payload(document);
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== new URL(baseURL!).origin) externalRequests.push(request.url());
    });
    await page.getByRole("link", { name: "Relatórios", exact: true }).click();
    const incident = page.getByLabel("ID do incidente para a prévia");
    await incident.fill("incident-real");
    await page.getByRole("button", { name: "Carregar prévia", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Renderizando o entregável real");
    await expect(page.getByRole("heading", { name: "Documento E1", exact: true })).toBeVisible();
    const documentSelector = page.getByRole("combobox", { name: "Entregável", exact: true });
    for (const id of ["E2", "E3", "E4", "E5"]) {
      await documentSelector.selectOption(id);
      await expect(page.getByRole("heading", { name: `Documento ${id}`, exact: true })).toBeVisible();
    }
    await documentSelector.focus();
    await page.keyboard.press("Home");
    await expect(page.getByRole("heading", { name: "Documento E1", exact: true })).toBeVisible();
    const article = page.getByRole("article", { name: "Prévia estruturada do entregável real" });
    await expect(article.getByText(/<script>alert/)).toBeVisible();
    await expect(article.getByRole("columnheader", { name: "Coluna" })).toBeVisible();
    await expect(article.getByText("Item real", { exact: true })).toBeVisible();
    expect(await article.locator("script, img, iframe, a").count()).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Preferências", exact: true }).click();
    await page.getByRole("radio", { name: "English (United States)" }).check();
    await page.getByRole("button", { name: "Close and keep changes", exact: true }).click();
    await expect(page.getByLabel("Incident ID for the preview")).toBeVisible();
    await expect(page.getByRole("article", { name: "Structured preview of the real deliverable" })).toBeVisible();
    const tableScroll = page.locator(".deliverable-preview .table-scroll");
    await tableScroll.focus();
    await expect(tableScroll).toBeFocused();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.getByLabel("Incident ID for the preview").fill("empty-incident");
    await page.getByRole("button", { name: "Load preview", exact: true }).click();
    await expect(page.getByText("The selected document has no content to preview.", { exact: true })).toBeVisible();
    await page.getByLabel("Incident ID for the preview").fill("error-incident");
    await page.getByRole("button", { name: "Load preview", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("sanitized preview failure");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Documento E1", exact: true })).toBeVisible();
    expect(externalRequests).toEqual([]);

    const demoPage = await page.context().newPage();
    await demoPage.goto("/");
    await demoPage.getByRole("link", { name: "Reports", exact: true }).click();
    await expect(demoPage.getByText(/textual representation of the DEMO record/)).toBeVisible();
    await demoPage.close();
  });
});

test.describe("incidentes e análises reais com IPC simulado @a11y", () => {
  test("seleção explícita, estados, retry, i18n, reflow e DEMO preservado", async ({ page, baseURL }) => {
    const externalRequests: string[] = [];
    await page.addInitScript(() => {
      const hostile = "<img src=x onerror=alert(1)> <script>alert(1)</script>";
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, {
        __incidentCalls: [],
        __analysisCalls: [],
        __incidentListFail: true,
        __evidenceFail: true,
        __analysisFail: true,
      });
      const incidents = [
        { id: "incident-1", name: hostile, state: "OPEN", created_at: "2026-11-30T12:00:00Z" },
        { id: "incident-error", name: "Incidente vazio", state: "OPEN", created_at: "2026-11-30T12:01:00Z" },
      ];
      const evidence = {
        id: "ev-1",
        original_filename: hostile,
        format: "EVTX",
      };
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args?: { request?: Record<string, unknown> }) => {
            const request = args?.request ?? {};
            const state = window as unknown as {
              __incidentCalls: unknown[];
              __analysisCalls: unknown[];
              __incidentListFail: boolean;
              __evidenceFail: boolean;
              __analysisFail: boolean;
            };
            if (command === "workbench_status")
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            if (command === "list_evidence") return [];
            if (command === "list_incidents") {
              await new Promise((resolve) => setTimeout(resolve, 50));
              if (state.__incidentListFail) {
                state.__incidentListFail = false;
                throw { code: "unavailable", message: "sanitized incident failure", retryable: true };
              }
              return incidents;
            }
            if (command === "incident_evidence") {
              state.__incidentCalls.push(request);
              await new Promise((resolve) => setTimeout(resolve, 50));
              if (request["incident_id"] === "incident-error") {
                if (state.__evidenceFail) {
                  state.__evidenceFail = false;
                  throw { code: "unavailable", message: "sanitized evidence failure", retryable: true };
                }
                return [];
              }
              return [evidence];
            }
            if (command === "analyze_evidence") {
              state.__analysisCalls.push(request);
              await new Promise((resolve) => setTimeout(resolve, 50));
              if (state.__analysisFail) {
                state.__analysisFail = false;
                throw { code: "unavailable", message: "sanitized analysis failure", retryable: true };
              }
              return {
                request_id: "request-1",
                job_id: "job-1",
                evidence_id: "ev-1",
                status: "COMPLETED",
                analysis_kind: "EVTX_TIMELINE",
                output_reference: null,
                message_count: 3,
                item_count: 2,
                warnings: [],
              };
            }
            throw new Error(`unexpected command: ${command}`);
          },
        },
      });
    });
    await page.reload();
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== new URL(baseURL!).origin) externalRequests.push(request.url());
    });
    await page.getByRole("link", { name: "Visão geral", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Carregando incidentes reais");
    await expect(page.getByRole("alert")).toContainText("sanitized incident failure");
    await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
    await expect(page.getByRole("button", { name: "Selecionar incidente: incident-1" })).toBeVisible();
    expect(
      await page.evaluate(() => {
        const state = window as unknown as { __incidentCalls: unknown[]; __analysisCalls: unknown[] };
        return state.__incidentCalls.length + state.__analysisCalls.length;
      }),
    ).toBe(0);
    await page.getByRole("button", { name: "Selecionar incidente: incident-1" }).click();
    await expect(page.getByRole("status")).toContainText("Carregando evidências do incidente");
    await page.getByRole("button", { name: "Selecionar evidência: ev-1" }).click();
    expect(
      await page.evaluate(() => (window as unknown as { __analysisCalls: unknown[] }).__analysisCalls.length),
    ).toBe(0);
    await page.getByRole("button", { name: "Executar análise", exact: true }).click();
    const analysisPanel = page.getByRole("region", { name: "Análise da evidência" });
    await expect(analysisPanel.getByRole("alert")).toContainText("sanitized analysis failure");
    await analysisPanel.getByRole("button", { name: "Tentar novamente", exact: true }).click();
    await expect(analysisPanel.getByText("job-1", { exact: true })).toBeVisible();
    await expect(analysisPanel.getByText("Concluído", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __analysisCalls: unknown[] }).__analysisCalls)).toEqual([
      { evidence_id: "ev-1", kind: "EVTX_TIMELINE", max_output_bytes: 268435456, max_items: 100000 },
      { evidence_id: "ev-1", kind: "EVTX_TIMELINE", max_output_bytes: 268435456, max_items: 100000 },
    ]);
    const realView = page.locator(".native-incidents-view");
    const hostile = "<img src=x onerror=alert(1)> <script>alert(1)</script>";
    await expect(realView.getByText(hostile)).toHaveCount(2);
    await expect(realView.locator("script, img, iframe, a")).toHaveCount(0);

    await page.getByRole("button", { name: "Preferências", exact: true }).click();
    await page.getByRole("radio", { name: "English (United States)" }).check();
    await page.getByRole("button", { name: "Close and keep changes", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Real incidents and analyses" })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "Select incident: incident-error" }).click();
    const evidencePanel = page.getByRole("region", { name: "Incident evidence" });
    await expect(evidencePanel.getByRole("alert")).toContainText("sanitized evidence failure");
    await evidencePanel.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(evidencePanel.getByText("No evidence linked to this incident.", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() =>
        (window as unknown as { __incidentCalls: { incident_id?: string }[] }).__incidentCalls.map(
          (request) => request.incident_id,
        ),
      ),
    ).toEqual(["incident-1", "incident-error", "incident-error"]);
    expect(externalRequests).toEqual([]);

    const demoPage = await page.context().newPage();
    demoPage.on("request", (request) => {
      if (new URL(request.url()).origin !== new URL(baseURL!).origin) externalRequests.push(request.url());
    });
    await demoPage.goto("/");
    await demoPage.getByRole("link", { name: "Overview", exact: true }).click();
    await expect(demoPage.getByRole("heading", { name: "Incident overview" })).toBeVisible();
    await expect(demoPage.getByText(/next steps for the DEMO scenario/)).toBeVisible();
    await demoPage.close();
    expect(externalRequests).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// PENDING (documentados, não enfraquecidos)
//
// P1. Tipo de controle de navegação. O contrato de label não fixa se os oito
//     destinos são `link` (hash router / react-router) ou `button` (estado
//     interno). Os testes aceitam qualquer um via `link().or(button())`, mas
//     exigem aria-current/data-active/aria-selected para o destino ativo. Se a
//     app nascer com outro marcador de ATIVO, atualize o teste, não o app, para
//     não enfraquecer a asserção de estado.
//
// P2. Botão de bookmark do evento. O label exato não está no contrato de
//     labels da missão; usa-se um match /bookmark|marcar|salvar evento/i no
//     primeiro controle correspondente da linha selecionada. Assim que o nome
//     final existir, troque o regex pelo nome exato.
//
// P3. Nome do campo "Salvar vista filtrada". O contrato de labels fala do
//     diálogo `Salvar vista filtrada`; assume-se um textbox único. Se o campo
//     tiver label próprio, use getByLabel em vez de getByRole("textbox").first().
// ---------------------------------------------------------------------------
