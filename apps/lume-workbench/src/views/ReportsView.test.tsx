import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider, LANGUAGE_STORAGE_KEY } from "../i18n";
import { getNativeDeliverablePreview } from "../lib/native";
import { ReportsView } from "./ReportsView";
import type * as NativeModule from "../lib/native";

vi.mock("../lib/native", async (importOriginal) => {
  const actual = await importOriginal<typeof NativeModule>();
  return { ...actual, getNativeDeliverablePreview: vi.fn() };
});

const previewMock = vi.mocked(getNativeDeliverablePreview);
type Preview = Awaited<ReturnType<typeof getNativeDeliverablePreview>>;
type DocumentId = Preview["documents"][number]["document"];
const IDS: DocumentId[] = ["E1", "E2", "E3", "E4", "E5"];

function makePreview(document: DocumentId, blocks?: Preview["blocks"]): Preview {
  return {
    incident_id: "incident-real",
    redacted: true,
    documents: IDS.map((id) => ({
      document: id,
      file_name: `${id}.md`,
      title: `Documento ${id}`,
      source_bytes: 42,
    })),
    blocks: blocks ?? [
      {
        kind: "heading",
        level: 1,
        inlines: [{ text: `Documento ${document}`, code: false, emphasis: false, strong: false }],
      },
    ],
  };
}

function renderView() {
  return render(
    <I18nProvider>
      <ReportsView />
    </I18nProvider>,
  );
}

describe("ReportsView real deliverable preview", () => {
  beforeEach(() => {
    previewMock.mockReset();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads all five documents and exposes loading without inventing an incident", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (value: Preview) => void;
    previewMock
      .mockImplementationOnce(
        () =>
          new Promise<Preview>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementation(async (_incident, document) => makePreview(document));
    renderView();
    expect(screen.getByText("Informe um incidente existente para carregar a prévia real.")).toBeInTheDocument();
    expect(previewMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("ID do incidente para a prévia"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar prévia" }));
    expect(screen.getByRole("status")).toHaveTextContent("Renderizando o entregável real");
    resolveFirst(makePreview("E1"));
    expect(await screen.findByRole("heading", { name: "Documento E1" })).toBeInTheDocument();

    for (const id of IDS.slice(1)) {
      await user.selectOptions(screen.getByLabelText("Entregável"), id);
      expect(await screen.findByRole("heading", { name: `Documento ${id}` })).toBeInTheDocument();
    }
    expect(previewMock.mock.calls.map((call) => call[1])).toEqual(IDS);
    expect(previewMock.mock.calls.every((call) => call[0] === "incident-real")).toBe(true);
  });

  it("shows a sanitized error, retries the failed incident and represents an empty document", async () => {
    const user = userEvent.setup();
    previewMock
      .mockResolvedValueOnce(makePreview("E1", []))
      .mockRejectedValueOnce({ message: "sanitized preview failure" })
      .mockResolvedValueOnce(makePreview("E1"));
    renderView();
    await user.type(screen.getByLabelText("ID do incidente para a prévia"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar prévia" }));
    expect(await screen.findByText("O documento selecionado não possui conteúdo para prévia.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("ID do incidente para a prévia"));
    await user.type(screen.getByLabelText("ID do incidente para a prévia"), "error-incident");
    await user.click(screen.getByRole("button", { name: "Carregar prévia" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("sanitized preview failure");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("heading", { name: "Documento E1" })).toBeInTheDocument();
    expect(previewMock.mock.calls.slice(1).map((call) => call[0])).toEqual(["error-incident", "error-incident"]);
  });

  it("renders hostile-looking text without active elements or network requests", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const text = "<script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror=alert(1)>";
    previewMock.mockResolvedValue(
      makePreview("E1", [
        {
          kind: "paragraph",
          inlines: [{ text, code: false, emphasis: false, strong: false }],
        },
      ]),
    );
    renderView();
    await user.type(screen.getByLabelText("ID do incidente para a prévia"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Carregar prévia" }));
    const article = await screen.findByRole("article", { name: "Prévia estruturada do entregável real" });
    expect(within(article).getByText(text)).toBeInTheDocument();
    expect(article.querySelector("script, img, iframe, a")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the English dictionary without changing the document identifiers", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify("en"));
    const user = userEvent.setup();
    previewMock.mockResolvedValue(makePreview("E1"));
    renderView();
    expect(screen.getByLabelText("Incident ID for the preview")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Incident ID for the preview"), "incident-real");
    await user.click(screen.getByRole("button", { name: "Load preview" }));
    expect(
      await screen.findByRole("article", { name: "Structured preview of the real deliverable" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Documento E1" })).toBeInTheDocument();
  });
});
