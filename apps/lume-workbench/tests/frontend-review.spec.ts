import { expect, test, type Page } from "@playwright/test";

function channels(color: string) {
  const values = color.match(/[\d.]+/g)?.map(Number);
  if (!values || values.length < 3) throw new Error(`Unsupported color: ${color}`);
  return values.slice(0, 3).map((value) => value / 255);
}

function luminance(color: string) {
  const [red = 0, green = 0, blue = 0] = channels(color).map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

async function selectTheme(page: Page, name: string) {
  await page.getByRole("button", { name: "Preferências", exact: true }).click();
  await page.getByRole("dialog", { name: "Preferências da interface" }).getByRole("radio", { name }).check();
  await page.keyboard.press("Escape");
}

async function installNativeIpc(page: Page, options: { deferredStatus?: boolean; restoreSession?: boolean } = {}) {
  await page.addInitScript((fixture) => {
    const status = { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
    const evidenceId = "ev-bookmarks";
    const job = {
      request_id: "request-bookmarks",
      job_id: "job-bookmarks",
      evidence_id: evidenceId,
      status: "COMPLETED",
      analysis_kind: "EVTX_TIMELINE",
      kind: "EVTX_TIMELINE",
      output_reference: null,
      message_count: 1,
      item_count: 1,
      warning_count: 0,
      warnings: [],
      error_code: null,
      error_message: null,
      created_at: "2026-12-02T12:00:00Z",
      started_at: null,
      finished_at: null,
      cancellation_requested_at: null,
    };
    let releaseStatus: () => void = () => undefined;
    Object.assign(window, {
      __releaseNativeStatus: () => releaseStatus(),
    });
    localStorage.setItem("lume-demo-bookmarks", JSON.stringify(["evt-420"]));
    if (fixture.restoreSession) {
      localStorage.setItem("lume-native-session-v1", JSON.stringify({ jobId: "job-bookmarks", evidenceId }));
    } else {
      localStorage.removeItem("lume-native-session-v1");
    }
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        invoke: async (command: string, args: unknown) => {
          if (command === "workbench_status") {
            if (!fixture.deferredStatus) return status;
            return new Promise((resolve) => {
              releaseStatus = () => resolve(status);
            });
          }
          if (command === "list_evidence") return [];
          if (command === "timeline_page") {
            const request = (args as { request: { offset: number } }).request;
            return {
              job,
              offset: request.offset,
              total: 400,
              events: [
                {
                  id: `evidence/bookmarks.evtx:record:${request.offset + 1}`,
                  timestamp: "2026-01-01T00:00:00Z",
                  title: `Event ID 4624 · página ${request.offset}`,
                  description: "Synthetic native IPC event",
                  category: "EVTX",
                  severity: "0",
                  event_id: "4624",
                  provider: "Microsoft-Windows-Security-Auditing",
                  channel: "Security",
                  evidence_id: "evidence/bookmarks.evtx",
                  raw_reference: `record:${request.offset + 1}`,
                  record_id: String(request.offset + 1),
                  host: "WS-SYNTHETIC",
                  user: "analyst",
                  src_ip: null,
                  dst_ip: null,
                  process: null,
                  action: "logon",
                  outcome: "success",
                  source_type: "EVTX",
                },
              ],
            };
          }
          throw new Error(`unexpected command: ${command}`);
        },
      },
    });
  }, options);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("tipografia local aplica antialiasing e kerning", async ({ page }) => {
  const typography = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      smoothing: style.getPropertyValue("-webkit-font-smoothing"),
      rendering: style.textRendering,
      kerning: style.fontKerning,
    };
  });
  console.log(`typography=${JSON.stringify(typography)}`);
  expect(typography.smoothing).toBe("antialiased");
  expect(typography.rendering.toLowerCase()).toBe("optimizelegibility");
  expect(typography.kerning).toBe("normal");
});

test("status do candidato permanece um badge compacto no cabeçalho", async ({ page }) => {
  await page.getByRole("link", { name: "Detecções", exact: true }).click();
  const tag = page.locator(".candidate").first().locator(".candidate-head > .tag");
  await expect(tag).toHaveText("Pendente");
  const metrics = await tag.evaluate((element) => ({
    alignSelf: getComputedStyle(element).alignSelf,
    whiteSpace: getComputedStyle(element).whiteSpace,
    height: element.getBoundingClientRect().height,
  }));
  console.log(`candidate-badge=${JSON.stringify(metrics)}`);
  // Chromium pode serializar o mesmo alinhamento como a keyword lógica flow-start.
  expect(["flex-start", "flow-start"]).toContain(metrics.alignSelf);
  expect(metrics.whiteSpace).toBe("nowrap");
  expect(metrics.height).toBeLessThanOrEqual(32);
});

test("navegação ativa usa linha de sinal sem alterar o destino", async ({ page }) => {
  const active = page.locator(".nav-link.is-active");
  await expect(active).toHaveAttribute("aria-current", "page");
  const style = await active.evaluate((element) => ({
    boxShadow: getComputedStyle(element).boxShadow,
    backgroundColor: getComputedStyle(element).backgroundColor,
  }));
  console.log(`active-navigation=${JSON.stringify(style)}`);
  expect(style.boxShadow).toContain("inset");
  expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
});

test("métricas da Overview têm hierarquia numérica e separação", async ({ page }) => {
  await page.getByRole("link", { name: "Visão geral", exact: true }).click();
  const strip = page.locator(".metric-strip");
  const number = strip.locator(".metric strong").first();
  const metrics = await strip.evaluate((element) => ({
    gap: getComputedStyle(element).columnGap,
    numberSize: Number.parseFloat(getComputedStyle(element.querySelector(".metric strong")!).fontSize),
  }));
  console.log(`overview-metrics=${JSON.stringify(metrics)}`);
  await expect(number).toHaveText("9");
  expect(metrics.gap).toBe("12px");
  expect(metrics.numberSize).toBeGreaterThanOrEqual(26);
});

test("Timeline mantém leitura tabular sem grade sob os dados", async ({ page }) => {
  const scroll = page.locator(".table-scroll");
  const style = await scroll.evaluate((element) => ({
    backgroundImage: getComputedStyle(element).backgroundImage,
    backgroundColor: getComputedStyle(element).backgroundColor,
  }));
  console.log(`timeline-surface=${JSON.stringify(style)}`);
  await expect(page.locator(".event-table tbody tr")).toHaveCount(19);
  expect(style.backgroundImage).toBe("none");
  expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
});

test("evento selecionado conecta tabela e inspector com linha de sinal", async ({ page }) => {
  const selected = page.locator(".event-table tr.is-selected");
  await expect(selected).toHaveCount(1);
  const boxShadow = await selected
    .locator("td")
    .first()
    .evaluate((element) => getComputedStyle(element).boxShadow);
  console.log(`selected-event=${JSON.stringify({ boxShadow })}`);
  await expect(page.locator(".inspector-head .record-id")).toHaveText("evt-420");
  expect(boxShadow).toContain("inset");
});

test("inspector dá hierarquia explícita ao resumo do evento", async ({ page }) => {
  const summary = page.locator(".inspector-content h3");
  await expect(summary).toHaveText("Logon bem-sucedido após rajada de falhas");
  const style = await summary.evaluate((element) => ({
    fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
    lineHeight: getComputedStyle(element).lineHeight,
  }));
  console.log(`inspector-summary=${JSON.stringify(style)}`);
  expect(style.fontSize).toBeGreaterThanOrEqual(17);
  expect(style.lineHeight).not.toBe("normal");
});

test("Resposta organiza prioridade, ação e estado em uma grade de workflow", async ({ page }) => {
  await page.getByRole("link", { name: "Resposta", exact: true }).click();
  const row = page.locator(".list-row").first();
  const style = await row.evaluate((element) => ({
    display: getComputedStyle(element).display,
    labelDisplay: getComputedStyle(element.querySelector("label")!).display,
  }));
  console.log(`response-workflow=${JSON.stringify(style)}`);
  await expect(row.locator("select")).toHaveValue("IN_PROGRESS");
  expect(style.display).toBe("grid");
  expect(style.labelDisplay).toBe("grid");
});

test("Relatórios destacam o documento e removem a borda residual da lista", async ({ page }) => {
  await page.getByRole("link", { name: "Relatórios", exact: true }).click();
  const rows = page.locator(".list-row");
  const first = rows.first();
  const style = await first.evaluate((element) => ({
    titleSize: Number.parseFloat(getComputedStyle(element.querySelector("strong")!).fontSize),
    lastBorder: getComputedStyle(element.parentElement!.lastElementChild!).borderBottomWidth,
  }));
  console.log(`reports-workflow=${JSON.stringify(style)}`);
  await expect(first).toContainText("Entregável 1: Análise de impacto");
  expect(style.titleSize).toBeGreaterThanOrEqual(15);
  expect(style.lastBorder).toBe("0px");
});

test("Evidências usam ritmo de custódia em vez da densidade da Timeline", async ({ page }) => {
  await page.getByRole("link", { name: "Evidências", exact: true }).click();
  const table = page.locator(".data-table");
  const style = await table.evaluate((element) => ({
    rowPadding: Number.parseFloat(getComputedStyle(element.querySelector("tbody td")!).paddingTop),
    surfaceBorder: getComputedStyle(element.parentElement!).borderTopWidth,
  }));
  console.log(`evidence-workflow=${JSON.stringify(style)}`);
  await expect(table.locator("tbody tr")).toHaveCount(2);
  expect(style.rowPadding).toBeGreaterThanOrEqual(10);
  expect(style.surfaceBorder).toBe("1px");
});

test("@a11y placeholders mantêm contraste AA depois da transição nos quatro temas", async ({ page }) => {
  const themes = [
    { name: "Sinal", value: "dark", color: "rgb(170, 185, 191)" },
    { name: "Porcelana", value: "light", color: "rgb(83, 99, 91)" },
    { name: "Vento Áureo", value: "golden", color: "rgb(183, 170, 148)" },
    { name: "Alto contraste", value: "contrast", color: "rgb(255, 255, 255)" },
  ] as const;
  for (const theme of themes) {
    await selectTheme(page, theme.name);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.value);
    await page.getByRole("button", { name: "Abrir comandos" }).click();
    const input = page.getByRole("searchbox", { name: "Buscar comando" });
    await expect
      .poll(() => input.evaluate((element) => getComputedStyle(element, "::placeholder").color))
      .toBe(theme.color);
    const colors = await input.evaluate((element) => ({
      foreground: getComputedStyle(element, "::placeholder").color,
      background: getComputedStyle(element).backgroundColor,
    }));
    expect(
      contrast(colors.foreground, colors.background),
      `${theme.name}: ${JSON.stringify(colors)}`,
    ).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("Escape");
  }
});

test("deep link ausente é comunicado e reconciliado com URL e inspetor", async ({ page }) => {
  await page.goto("/#/timeline?event=not-present");
  await expect(page.getByRole("alert")).toContainText("O evento not-present não está no conjunto carregado");
  await expect(page).toHaveURL(/event=evt-420/);
  await expect(page.locator(".inspector-head")).toContainText("evt-420");
  expect(page.url()).not.toContain("not-present");
});

test("paleta informa vazio e navega por setas, Home e End", async ({ page }) => {
  await page.getByRole("button", { name: "Abrir comandos" }).click();
  const dialog = page.getByRole("dialog", { name: "Comandos do workbench" });
  const search = dialog.getByRole("searchbox", { name: "Buscar comando" });
  await search.fill("sem-comando-correspondente");
  await expect(dialog.getByRole("status")).toContainText("Nenhum comando corresponde à pesquisa");
  await expect(dialog.locator(".command-item")).toHaveCount(0);
  await search.fill("");
  await search.press("ArrowDown");
  await expect(dialog.getByRole("button", { name: "Visão geral", exact: true })).toBeFocused();
  await page.keyboard.press("End");
  await expect(dialog.getByRole("button", { name: "Alternar tema" })).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("button", { name: "Evidências", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Evidências e custódia" })).toBeVisible();
});

test("filtro mostra prévia e associa o diagnóstico ao campo", async ({ page }) => {
  const input = page.getByRole("textbox", { name: "Filtrar eventos" });
  await input.fill("event_id:4624");
  await expect(page.getByRole("status")).toContainText("Prévia:");
  await expect(page.locator(".event-table tbody tr")).toHaveCount(19);
  await input.fill("madeUpField:HIGH");
  await page.getByRole("button", { name: "Aplicar filtro" }).click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute("aria-describedby", /timeline-filter-error/);
  await expect(page.locator("#timeline-filter-error")).toContainText("Campo desconhecido");
});

test("Overview informa o recorte da fila de candidatos", async ({ page }) => {
  await page.getByRole("link", { name: "Visão geral", exact: true }).click();
  await expect(page.getByText("Exibindo 4 de 9 candidatos pendentes", { exact: true })).toBeVisible();
});

test("seleção da Timeline tem alvo de linha e operação por teclado", async ({ page }) => {
  const button = page.getByRole("button", { name: "Conta adicionada a Administrators", exact: true });
  const row = button.locator("xpath=ancestor::tr[1]");
  const box = await row.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(24);
  expect(box?.height).toBeGreaterThanOrEqual(24);
  await button.focus();
  await expect(button).toBeFocused();
  const outline = await button.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(outline).not.toBe("none");
  await button.press("Enter");
  await expect(page).toHaveURL(/event=evt-423/);
  await expect(page.locator(".inspector-head")).toContainText("evt-423");
});

test("status pendente não apresenta DEMO antes de confirmar o backend", async ({ page }) => {
  await installNativeIpc(page, { deferredStatus: true });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Verificando o backend local" })).toBeVisible();
  await expect(page.getByText("VERIFICANDO BACKEND LOCAL", { exact: true })).toBeVisible();
  await expect(page.getByText("DADOS SINTÉTICOS", { exact: true })).toHaveCount(0);
  await expect(page.locator(".event-table")).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __releaseNativeStatus: () => void }).__releaseNativeStatus());
  await expect(page.getByText("TIMELINE REAL · MODO MISTO", { exact: true })).toBeVisible();
  await expect(page.getByText("DADOS SINTÉTICOS", { exact: true })).toHaveCount(0);
});

test("favoritos REAL ficam fora do storage DEMO e preservam o total do job entre páginas", async ({ page }) => {
  await installNativeIpc(page, { restoreSession: true });
  await page.reload();
  await page.getByRole("button", { name: "Marcar evento record:1", exact: true }).click();
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect(page.getByRole("button", { name: "Marcar evento record:201", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("link", { name: "Favoritos", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Favoritos da página atual" })).toBeVisible();
  await expect(page.getByText("0 favoritos visíveis nesta página · 1 no job · 400 eventos no job.")).toBeVisible();
  await expect(
    page.getByText("Nenhum favorito nesta página. O job tem 1; navegue entre páginas para encontrá-los."),
  ).toBeVisible();
  const stored = await page.evaluate(() => ({
    demo: localStorage.getItem("lume-demo-bookmarks"),
    real: localStorage.getItem("lume-real-bookmarks"),
  }));
  expect(stored).toEqual({ demo: JSON.stringify(["evt-420"]), real: null });
  await page.getByRole("button", { name: "Página anterior" }).click();
  await expect(page.getByText("1 favoritos visíveis nesta página · 1 no job · 400 eventos no job.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remover bookmark de record:1", exact: true })).toBeVisible();
});
