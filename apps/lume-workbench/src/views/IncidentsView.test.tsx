import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider, LANGUAGE_STORAGE_KEY } from "../i18n";
import { analyzeNativeEvidence, listNativeIncidentEvidence, listNativeIncidents } from "../lib/native";
import { IncidentsView } from "./IncidentsView";
import type * as NativeModule from "../lib/native";

vi.mock("../lib/native", async (importOriginal) => {
  const actual = await importOriginal<typeof NativeModule>();
  return {
    ...actual,
    listNativeIncidents: vi.fn(),
    listNativeIncidentEvidence: vi.fn(),
    analyzeNativeEvidence: vi.fn(),
  };
});

const incidentsMock = vi.mocked(listNativeIncidents);
const evidenceMock = vi.mocked(listNativeIncidentEvidence);
const analysisMock = vi.mocked(analyzeNativeEvidence);
type Incident = Awaited<ReturnType<typeof listNativeIncidents>>[number];
type Evidence = Awaited<ReturnType<typeof listNativeIncidentEvidence>>[number];
type Analysis = Awaited<ReturnType<typeof analyzeNativeEvidence>>;

const incident: Incident = {
  id: "incident-1",
  name: "Incidente explícito",
  state: "OPEN",
  created_at: "2026-11-30T12:00:00Z",
};

const analysis: Analysis = {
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
function makeEvidence(format = "EVTX"): Evidence {
  return {
    id: "ev-1",
    original_filename: "fixture.evtx",
    storage_reference: "evidence/ev-1.evtx",
    format,
    size_bytes: 1024,
    blake3: "blake3-fixture",
    sha256: "05fc4e1cf2a55b2b0c1623e4404e42f281dc68e0f024503527d19f3c065d39ac",
    imported_at: "2026-11-30T12:01:00Z",
    status: "FORENSIC",
    source: "Synthetic fixture",
    provided_by: null,
    collection_method: "Test setup",
    collection_tool: null,
    collection_tool_version: null,
    collected_at: null,
    authorization_reference: null,
    contains_personal_data: false,
    incident_id: "incident-1",
  };
}

function renderView() {
  return render(
    <I18nProvider>
      <IncidentsView />
    </I18nProvider>,
  );
}

describe("IncidentsView real incidents and analyses", () => {
  beforeEach(() => {
    incidentsMock.mockReset();
    evidenceMock.mockReset();
    analysisMock.mockReset();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("requires explicit incident, evidence and analysis actions", async () => {
    const user = userEvent.setup();
    let resolveIncidents!: (value: Incident[]) => void;
    let resolveEvidence!: (value: Evidence[]) => void;
    incidentsMock.mockImplementationOnce(
      () =>
        new Promise<Incident[]>((resolve) => {
          resolveIncidents = resolve;
        }),
    );
    evidenceMock.mockImplementationOnce(
      () =>
        new Promise<Evidence[]>((resolve) => {
          resolveEvidence = resolve;
        }),
    );
    analysisMock.mockResolvedValue(analysis);
    renderView();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando incidentes reais");
    expect(evidenceMock).not.toHaveBeenCalled();
    expect(analysisMock).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(incidentsMock).toHaveBeenCalledTimes(1));
    resolveIncidents([incident]);
    await user.click(await screen.findByRole("button", { name: "Selecionar incidente: incident-1" }));
    expect(screen.getByRole("status")).toHaveTextContent("Carregando evidências do incidente");
    await vi.waitFor(() => expect(evidenceMock).toHaveBeenCalledTimes(1));
    resolveEvidence([makeEvidence()]);
    await user.click(await screen.findByRole("button", { name: "Selecionar evidência: ev-1" }));
    expect(analysisMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Executar análise" }));

    expect(await screen.findByText("job-1")).toBeInTheDocument();
    expect(screen.getByText("Concluído")).toBeInTheDocument();
    expect(analysisMock).toHaveBeenCalledWith("ev-1", "EVTX_TIMELINE");
    expect(evidenceMock).toHaveBeenCalledWith("incident-1");
  });
  it("shows sanitized list errors, retries and represents an empty list", async () => {
    const user = userEvent.setup();
    incidentsMock.mockRejectedValueOnce({ message: "sanitized incident failure" }).mockResolvedValueOnce([]);
    renderView();
    expect(await screen.findByRole("alert")).toHaveTextContent("sanitized incident failure");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Nenhum incidente persistido. Esta tela não cria incidentes.")).toBeInTheDocument();
    expect(evidenceMock).not.toHaveBeenCalled();
  });

  it("retries the selected incident after an evidence error and shows empty evidence", async () => {
    const user = userEvent.setup();
    incidentsMock.mockResolvedValue([incident]);
    evidenceMock.mockRejectedValueOnce({ message: "sanitized evidence failure" }).mockResolvedValueOnce([]);
    renderView();
    await user.click(await screen.findByRole("button", { name: "Selecionar incidente: incident-1" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("sanitized evidence failure");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Nenhuma evidência vinculada a este incidente.")).toBeInTheDocument();
    expect(evidenceMock.mock.calls.map((call) => call[0])).toEqual(["incident-1", "incident-1"]);
  });
  it("retries analysis on the same explicitly selected evidence", async () => {
    const user = userEvent.setup();
    incidentsMock.mockResolvedValue([incident]);
    evidenceMock.mockResolvedValue([makeEvidence()]);
    analysisMock.mockRejectedValueOnce({ message: "sanitized analysis failure" }).mockResolvedValueOnce(analysis);
    renderView();
    await user.click(await screen.findByRole("button", { name: "Selecionar incidente: incident-1" }));
    await user.click(await screen.findByRole("button", { name: "Selecionar evidência: ev-1" }));
    await user.click(screen.getByRole("button", { name: "Executar análise" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("sanitized analysis failure");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("job-1")).toBeInTheDocument();
    expect(analysisMock.mock.calls).toEqual([
      ["ev-1", "EVTX_TIMELINE"],
      ["ev-1", "EVTX_TIMELINE"],
    ]);
  });
  it("keeps hostile text inert and fails closed on unsupported formats", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const hostile = "<img src=x onerror=alert(1)> <script>alert(1)</script>";
    incidentsMock.mockResolvedValue([{ ...incident, name: hostile }]);
    evidenceMock.mockResolvedValue([{ ...makeEvidence("OTHER"), original_filename: hostile }]);
    const { container } = renderView();
    await user.click(await screen.findByRole("button", { name: "Selecionar incidente: incident-1" }));
    await user.click(await screen.findByRole("button", { name: "Selecionar evidência: ev-1" }));
    expect(screen.getAllByText(hostile)).toHaveLength(2);
    expect(container.querySelector("script, img, iframe, a")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Executar análise" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("não possui análise suportada");
    expect(analysisMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("ignores an evidence response from an incident superseded by explicit selection", async () => {
    const user = userEvent.setup();
    const secondIncident = { ...incident, id: "incident-error", name: "Segundo incidente" };
    incidentsMock.mockResolvedValue([incident, secondIncident]);
    let resolveFirst!: (value: Evidence[]) => void;
    let resolveSecond!: (value: Evidence[]) => void;
    evidenceMock
      .mockImplementationOnce(
        () =>
          new Promise<Evidence[]>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Evidence[]>((resolve) => {
            resolveSecond = resolve;
          }),
      );
    renderView();
    await user.click(await screen.findByRole("button", { name: "Selecionar incidente: incident-1" }));
    await user.click(screen.getByRole("button", { name: "Selecionar incidente: incident-error" }));
    await vi.waitFor(() => expect(evidenceMock).toHaveBeenCalledTimes(2));

    await act(async () => {
      resolveSecond([{ ...makeEvidence(), id: "ev-2", original_filename: "second.evtx" }]);
      await Promise.resolve();
    });
    expect(await screen.findByRole("button", { name: "Selecionar evidência: ev-2" })).toBeInTheDocument();
    await act(async () => {
      resolveFirst([makeEvidence()]);
      await Promise.resolve();
    });
    expect(screen.queryByRole("button", { name: "Selecionar evidência: ev-1" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Selecionar incidente: incident-error" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(analysisMock).not.toHaveBeenCalled();
  });

  it("uses the English dictionary and preserves the JSONL analysis kind", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify("en"));
    const user = userEvent.setup();
    incidentsMock.mockResolvedValue([incident]);
    evidenceMock.mockResolvedValue([makeEvidence("JSONL")]);
    analysisMock.mockResolvedValue({ ...analysis, analysis_kind: "JSONL_TIMELINE" });
    renderView();
    expect(await screen.findByRole("heading", { name: "Real incidents and analyses" })).toBeInTheDocument();
    expect(screen.getByText("Explicitly select an incident to query its evidence.")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Select incident: incident-1" }));
    await user.click(await screen.findByRole("button", { name: "Select evidence: ev-1" }));
    await user.click(screen.getByRole("button", { name: "Run analysis" }));
    expect(await screen.findByText("job-1")).toBeInTheDocument();
    expect(analysisMock).toHaveBeenCalledWith("ev-1", "JSONL_TIMELINE");
  });
});
