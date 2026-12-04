import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider, LANGUAGE_STORAGE_KEY } from "../i18n";
import { getNativeResponsePlan } from "../lib/native";
import { ResponseView } from "./ResponseView";
import type * as NativeModule from "../lib/native";

vi.mock("../lib/native", async (importOriginal) => {
  const actual = await importOriginal<typeof NativeModule>();
  return { ...actual, getNativeResponsePlan: vi.fn() };
});

const planMock = vi.mocked(getNativeResponsePlan);
type Plan = Awaited<ReturnType<typeof getNativeResponsePlan>>;

function makeItem(overrides: Partial<Plan["items"][number]> = {}): Plan["items"][number] {
  return {
    id: "pl-00000001",
    domain: "OS_HARDENING",
    domain_label: "Hardening de SO e servidores",
    priority: "P1",
    phase: "IMMEDIATE",
    effort: "S",
    cost_class: "LOW",
    support_kind: "FINDING_BACKED",
    title: "Isolar estação afetada",
    rationale: "Movimento lateral observado",
    precondition: "Acesso administrativo ao console",
    postcondition: "Estação isolada da rede produtiva",
    verification: "Confirmar que a estação não responde no segmento",
    framework_reference: "PR.IR-01",
    regulatory_reference: "Decreto 10.478/2020",
    source: "OBSERVED",
    confidence: "MEDIUM",
    finding_ids: ["finding-demo"],
    nist_subcategory_ids: ["DE.CM-01"],
    depends_on: [],
    ...overrides,
  };
}

function makePlan(items: Plan["items"] = [makeItem()]): Plan {
  return {
    incident_id: "incident-real",
    items,
    coverage: [
      { domain: "OS_HARDENING", label: "Hardening de SO e servidores", items: items.length, general_items: 0 },
      { domain: "AUTENTICACAO_ACESSO", label: "Autenticação e controle de acesso", items: 0, general_items: 0 },
    ],
  };
}

function renderView() {
  return render(
    <I18nProvider>
      <ResponseView />
    </I18nProvider>,
  );
}

describe("ResponseView real plan", () => {
  beforeEach(() => {
    planMock.mockReset();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("asks for an explicit incident and never reads one on its own", async () => {
    const user = userEvent.setup();
    planMock.mockResolvedValue(makePlan());
    renderView();
    expect(screen.getByText("Informe um ID de incidente para ler o plano de resposta real.")).toBeInTheDocument();
    expect(planMock).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("ID do incidente"), "  incident-real  ");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    expect(planMock.mock.calls).toEqual([["incident-real"]]);
  });

  it("shows loading, coverage and item detail without mutating anything", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (value: Plan) => void;
    planMock
      .mockImplementationOnce(
        () =>
          new Promise<Plan>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue(makePlan());
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Carregando o plano de resposta real");
    resolveFirst(makePlan());

    const coverage = await screen.findByRole("region", { name: "Cobertura por domínio" });
    expect(within(coverage).getByText("1 item(ns) no domínio · 0 recomendação(ões) geral(is).")).toBeInTheDocument();

    const items = screen.getByRole("region", { name: "Itens do plano" });
    const article = within(items).getByRole("article");
    expect(article).toContainElement(screen.getByText("Isolar estação afetada"));
    expect(within(article).getByText("Apoiado em achado real")).toBeInTheDocument();
    expect(within(article).getByText("Confirmar que a estação não responde no segmento")).toBeInTheDocument();
    expect(within(article).getByText("PR.IR-01 · Decreto 10.478/2020")).toBeInTheDocument();
    expect(within(article).getByText("Observado · Média")).toBeInTheDocument();
    expect(within(article).getByText("DE.CM-01")).toBeInTheDocument();

    // A vista é inerte: nenhum controle de execução, estado ou escrita.
    expect(within(article).queryAllByRole("checkbox")).toEqual([]);
    expect(within(article).queryAllByRole("button")).toEqual([]);
    expect(within(article).queryAllByRole("combobox")).toEqual([]);
    expect(within(article).queryAllByRole("textbox")).toEqual([]);
    expect(screen.queryByRole("textbox", { name: "Estado" })).not.toBeInTheDocument();
    // Nenhuma reivindicação de execução ou verificação.
    expect(items.textContent).not.toMatch(/executad|verificad|concluíd|aplicad/i);
  });

  it("shows a sanitized error, retries the same incident and keeps DEMO untouched", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    planMock
      .mockRejectedValueOnce({ message: "sanitized plan failure", stderr: "/private/evidence.evtx" })
      .mockResolvedValueOnce(makePlan());
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("sanitized plan failure");
    expect(alert).not.toHaveTextContent("/private");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("region", { name: "Itens do plano" })).toBeInTheDocument();
    expect(planMock.mock.calls.map((call) => call[0])).toEqual(["incident-real", "incident-real"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retries the latest failed incident after an earlier successful load", async () => {
    const user = userEvent.setup();
    planMock
      .mockResolvedValueOnce(makePlan())
      .mockRejectedValueOnce({ message: "second incident failed" })
      .mockResolvedValueOnce(makePlan());
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "first-incident");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    expect(await screen.findByRole("region", { name: "Itens do plano" })).toBeInTheDocument();

    await user.clear(screen.getByLabelText("ID do incidente"));
    await user.type(screen.getByLabelText("ID do incidente"), "second-incident");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("second incident failed");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("region", { name: "Itens do plano" })).toBeInTheDocument();
    expect(planMock.mock.calls.map((call) => call[0])).toEqual([
      "first-incident",
      "second-incident",
      "second-incident",
    ]);
  });

  it("keeps the latest answer when a slower earlier request finishes late", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (value: Plan) => void;
    planMock
      .mockImplementationOnce(
        () =>
          new Promise<Plan>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(makePlan([makeItem({ id: "pl-00000002", title: "Revisar contas privilegiadas" })]));
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "slow-incident");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    await user.clear(screen.getByLabelText("ID do incidente"));
    await user.type(screen.getByLabelText("ID do incidente"), "fast-incident");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    const items = await screen.findByRole("region", { name: "Itens do plano" });
    expect(within(items).getByText("Revisar contas privilegiadas")).toBeInTheDocument();
    // A resposta atrasada do pedido anterior é descartada.
    resolveFirst(makePlan([makeItem({ id: "pl-00000001", title: "Isolar estação afetada" })]));
    expect(within(items).getByText("Revisar contas privilegiadas")).toBeInTheDocument();
    expect(within(items).queryByText("Isolar estação afetada")).not.toBeInTheDocument();
  });

  it("declares missing provenance explicitly instead of inventing it", async () => {
    const user = userEvent.setup();
    planMock.mockResolvedValue(
      makePlan([
        makeItem({
          support_kind: "GENERAL_RECOMMENDATION",
          source: "RECOMMENDED",
          confidence: null,
          framework_reference: null,
          regulatory_reference: null,
          nist_subcategory_ids: [],
          finding_ids: [],
        }),
      ]),
    );
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    const items = await screen.findByRole("region", { name: "Itens do plano" });
    expect(within(items).getByText("Recomendação geral")).toBeInTheDocument();
    // Confiança ausente é declarada, nunca inventada.
    expect(within(items).getByText("RECOMMENDED · Não informado")).toBeInTheDocument();
    // Sem referência nem subcategoria declarada, a linha simplesmente não existe.
    expect(within(items).queryByText("Referências")).not.toBeInTheDocument();
    expect(within(items).queryByText("Subcategorias NIST")).not.toBeInTheDocument();
    // Nenhum identificador de achado cru atravessa a fronteira.
    expect(items.textContent).not.toContain("finding-demo");
  });

  it("reports an incident without plan items explicitly", async () => {
    const user = userEvent.setup();
    planMock.mockResolvedValue(makePlan([]));
    renderView();
    await user.type(screen.getByLabelText("ID do incidente"), "empty-incident");
    await user.click(screen.getByRole("button", { name: "Carregar plano" }));
    expect(await screen.findByText("O incidente informado não tem itens de plano vigentes.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Itens do plano" })).not.toBeInTheDocument();
    expect(planMock).toHaveBeenCalledWith("empty-incident");
  });

  it("uses the English dictionary without changing the plan vocabulary", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify("en"));
    const user = userEvent.setup();
    planMock.mockResolvedValue(makePlan());
    renderView();
    expect(screen.getByLabelText("Incident ID")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Incident ID"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Load plan" }));
    const items = await screen.findByRole("region", { name: "Plan items" });
    expect(within(items).getByText("Backed by a real finding")).toBeInTheDocument();
    expect(within(items).getByText("P1")).toBeInTheDocument();
  });
});
