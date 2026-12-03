import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { I18nProvider } from "./i18n";
import { ptBR } from "./i18n/pt-BR";
import { router } from "./router";
import {
  analyzeNativeEvidence,
  getNativeStatus,
  getNativeTimeline,
  importNativeEvidence,
  isTauri,
  listNativeEvidence,
  type NativeAnalysis,
  type NativeEvidence,
  type NativeTimelineEvent,
  type NativeTimelinePage,
} from "./lib/native";
import type * as NativeModule from "./lib/native";

vi.mock("./lib/native", async (importOriginal) => {
  const actual = await importOriginal<typeof NativeModule>();
  return {
    ...actual,
    analyzeNativeEvidence: vi.fn(),
    isTauri: vi.fn(),
    getNativeStatus: vi.fn(),
    importNativeEvidence: vi.fn(),
    listNativeEvidence: vi.fn(),
    getNativeTimeline: vi.fn(),
  };
});

const tauriMock = vi.mocked(isTauri);
const statusMock = vi.mocked(getNativeStatus);
const evidenceMock = vi.mocked(listNativeEvidence);
const importMock = vi.mocked(importNativeEvidence);
const analysisMock = vi.mocked(analyzeNativeEvidence);
const timelineMock = vi.mocked(getNativeTimeline);
const SESSION_KEY = "lume-native-session-v1";

function makeEvent(index: number, overrides: Partial<NativeTimelineEvent> = {}): NativeTimelineEvent {
  return {
    id: `event-${index}`,
    timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
    title: `ordinary-${index}`,
    description: "synthetic timeline fixture",
    category: "EVTX",
    severity: "0",
    event_id: "9999",
    provider: "Synthetic Provider",
    channel: "Security",
    evidence_id: "ev-real",
    raw_reference: `record:${index}`,
    record_id: String(index),
    host: "synthetic-host",
    user: "other-user",
    src_ip: null,
    dst_ip: null,
    process: null,
    action: null,
    outcome: "success",
    source_type: "EVTX",
    ...overrides,
  };
}

function makePage(events: NativeTimelineEvent[], offset: number, total: number): NativeTimelinePage {
  return {
    job: {
      job_id: "job-real",
      request_id: "request-real",
      evidence_id: "ev-real",
      status: "COMPLETED",
      kind: "EVTX_TIMELINE",
      message_count: total,
      item_count: total,
      output_reference: "staging/analysis/job-real/output/results.jsonl",
      error_code: null,
      error_message: null,
      created_at: "2026-12-03T00:00:00Z",
      started_at: null,
      finished_at: null,
      warning_count: 0,
      warnings: [],
      cancellation_requested_at: null,
    },
    offset,
    total,
    events,
  };
}

function installTwoHundredOneEventFixture() {
  const firstPage = Array.from({ length: 200 }, (_, index) => makeEvent(index + 1));
  const event201 = makeEvent(201, { title: "marker-only-at-offset-200" });
  timelineMock.mockImplementation(async (_jobId, offset = 0, _limit, filter?: string) => {
    if (filter) return makePage([event201], 0, 1);
    return offset >= 200 ? makePage([event201], 200, 201) : makePage(firstPage, 0, 201);
  });
}

function renderRealApp() {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ jobId: "job-real", evidenceId: "ev-real" }));
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

async function applyFilter(user: ReturnType<typeof userEvent.setup>, query: string) {
  const input = await screen.findByLabelText(ptBR.timeline.filterEvents);
  fireEvent.change(input, { target: { value: query } });
  await user.click(screen.getByRole("button", { name: ptBR.timeline.applyFilter }));
}

beforeEach(() => {
  cleanup();
  window.localStorage.clear();
  Object.defineProperty(window, "scrollTo", { configurable: true, value: vi.fn() });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  tauriMock.mockReset().mockReturnValue(true);
  statusMock.mockReset().mockResolvedValue({ contract: "lume.workbench.v1", backend_available: true, mode: "real" });
  evidenceMock.mockReset().mockResolvedValue([]);
  importMock.mockReset();
  analysisMock.mockReset();
  timelineMock.mockReset();
  router.history.replace("/timeline");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("App REAL timeline filtering", () => {
  it("finds a marker stored only in event 201 through the backend filter", async () => {
    const user = userEvent.setup();
    installTwoHundredOneEventFixture();
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });

    await applyFilter(user, "marker-only-at-offset-200");

    await vi.waitFor(() => {
      expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "marker-only-at-offset-200");
    });
    expect(await screen.findByRole("button", { name: "marker-only-at-offset-200" })).toBeInTheDocument();
    expect(screen.getByText(ptBR.timeline.pageRange(1, 1, 1))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ptBR.timeline.nextPage })).toBeDisabled();
  }, 15_000);

  it("resets a later offset when a new backend filter is applied", async () => {
    const user = userEvent.setup();
    installTwoHundredOneEventFixture();
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });
    await user.click(screen.getByRole("button", { name: ptBR.timeline.nextPage }));
    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 200, 200));

    await applyFilter(user, "marker-only-at-offset-200");

    await vi.waitFor(() => {
      expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "marker-only-at-offset-200");
    });
    expect(timelineMock.mock.calls.at(-1)).toEqual(["job-real", 0, 200, "marker-only-at-offset-200"]);
  }, 15_000);

  it.each(["event:4625", "user:admin", '"quoted marker"', "event:4624,4625"])(
    "forwards documented grammar %s without divergent local double filtering",
    async (query) => {
      const user = userEvent.setup();
      const ordinary = makeEvent(1);
      const serverMatch = makeEvent(201, {
        title: "quoted marker",
        event_id: "4625",
        user: "admin",
      });
      timelineMock.mockImplementation(async (_jobId, _offset, _limit, filter?: string) =>
        filter ? makePage([serverMatch], 0, 1) : makePage([ordinary], 0, 201),
      );
      renderRealApp();
      await screen.findByRole("button", { name: "ordinary-1" });

      await applyFilter(user, query);

      await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, query));
      expect(await screen.findByRole("button", { name: "quoted marker" })).toBeInTheDocument();
    },
  );

  it("applies the REAL severity selector through the backend instead of the loaded page", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 200 }, (_, index) => makeEvent(index + 1));
    const highAtOffset200 = makeEvent(201, { title: "high-at-offset-200", severity: "1" });
    timelineMock.mockImplementation(async (_jobId, _offset, _limit, filter?: string) => {
      if (filter === "severity:HIGH") return makePage([highAtOffset200], 0, 1);
      if (filter) return makePage([], 0, 0);
      return makePage(firstPage, 0, 201);
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });
    await user.selectOptions(screen.getByLabelText(ptBR.timeline.severity), "HIGH");

    await applyFilter(user, "");

    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "severity:HIGH"));
    expect(await screen.findByRole("button", { name: "high-at-offset-200" })).toBeInTheDocument();
  }, 15_000);

  it("combines text, REAL channel and REAL severity in one backend filter", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 200 }, (_, index) => makeEvent(index + 1));
    const combined = makeEvent(201, {
      title: "combined-at-offset-200",
      event_id: "4625",
      channel: "Sysmon",
      severity: "1",
    });
    const expectedFilter = "event:4625 channel:Sysmon severity:HIGH";
    timelineMock.mockImplementation(async (_jobId, _offset, _limit, filter?: string) => {
      if (filter === expectedFilter) return makePage([combined], 0, 1);
      if (filter) return makePage([], 0, 0);
      return makePage(firstPage, 0, 201);
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });
    await user.selectOptions(screen.getByLabelText(ptBR.timeline.channel), "Sysmon");
    await user.selectOptions(screen.getByLabelText(ptBR.timeline.severity), "HIGH");

    await applyFilter(user, "event:4625");

    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, expectedFilter));
    expect(await screen.findByRole("button", { name: "combined-at-offset-200" })).toBeInTheDocument();
  }, 15_000);

  it("keeps the newest filtered page when IPC responses arrive out of order", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (page: NativeTimelinePage) => void;
    let resolveSecond!: (page: NativeTimelinePage) => void;
    timelineMock.mockImplementation(async (_jobId, _offset, _limit, filter?: string) => {
      if (!filter) return makePage([makeEvent(1)], 0, 201);
      return new Promise<NativeTimelinePage>((resolve) => {
        if (filter === "first") resolveFirst = resolve;
        if (filter === "second") resolveSecond = resolve;
      });
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });

    await applyFilter(user, "first");
    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "first"));
    await applyFilter(user, "second");
    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "second"));

    await act(async () => {
      resolveSecond(makePage([makeEvent(202, { title: "second-result" })], 0, 1));
    });
    expect(await screen.findByRole("button", { name: "second-result" })).toBeInTheDocument();
    await act(async () => {
      resolveFirst(makePage([makeEvent(201, { title: "first-result" })], 0, 1));
    });

    expect(screen.getByRole("button", { name: "second-result" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "first-result" })).not.toBeInTheDocument();
  });

  it.each(["sanitized timeline timeout", "local service executable could not be started"])(
    "shows the sanitized timeline IPC error: %s",
    async (message) => {
      timelineMock.mockRejectedValue({
        message,
        stdout: "private-stdout",
        stderr: "/private/evidence-path",
      });
      renderRealApp();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByText(/private-stdout|private\/evidence-path/)).not.toBeInTheDocument();
    },
  );

  it("retries the failed filter rather than the last successful query", async () => {
    const user = userEvent.setup();
    let failFilter = true;
    timelineMock.mockImplementation(async (_jobId, _offset, _limit, filter?: string) => {
      if (filter === "retry-marker" && failFilter) {
        failFilter = false;
        throw { message: "sanitized retry timeout" };
      }
      if (filter === "retry-marker") {
        return makePage([makeEvent(201, { title: "retried-filter-result" })], 0, 1);
      }
      return makePage([makeEvent(1)], 0, 201);
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });
    await applyFilter(user, "retry-marker");
    await screen.findByText("sanitized retry timeout");

    await user.click(screen.getByRole("button", { name: ptBR.common.retry }));

    await vi.waitFor(() => {
      expect(timelineMock.mock.calls.at(-1)).toEqual(["job-real", 0, 200, "retry-marker"]);
    });
    expect(await screen.findByRole("button", { name: "retried-filter-result" })).toBeInTheDocument();
  });

  it("retries the failed page at its requested offset", async () => {
    const user = userEvent.setup();
    let failPage = true;
    timelineMock.mockImplementation(async (_jobId, offset = 0) => {
      if (offset === 200 && failPage) {
        failPage = false;
        throw { message: "sanitized page timeout" };
      }
      return offset === 200
        ? makePage([makeEvent(201, { title: "retried-page-result" })], 200, 201)
        : makePage([makeEvent(1)], 0, 201);
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });
    await user.click(screen.getByRole("button", { name: ptBR.timeline.nextPage }));
    await screen.findByText("sanitized page timeout");

    await user.click(screen.getByRole("button", { name: ptBR.common.retry }));

    await vi.waitFor(() => expect(timelineMock.mock.calls.at(-1)).toEqual(["job-real", 200, 200]));
    expect(await screen.findByRole("button", { name: "retried-page-result" })).toBeInTheDocument();
  });

  it("keeps a newer filter busy and error-free when an import timeline becomes stale", async () => {
    const user = userEvent.setup();
    const imported: NativeEvidence = {
      id: "ev-import",
      original_filename: "fixture.evtx",
      storage_reference: "evidence/ev-import.evtx",
      format: "evtx",
      size_bytes: 1024,
      blake3: "synthetic-blake3",
      sha256: "05fc4e1cf2a55b2b0c1623e4404e42f281dc68e0f024503527d19f3c065d39ac",
      imported_at: "2026-12-03T00:00:00Z",
      status: "FORENSIC",
      source: "Synthetic fixture",
      provided_by: "Local test",
      collection_method: "Synthetic import",
      collection_tool: "Lume test",
      collection_tool_version: "0.1.0",
      collected_at: null,
      authorization_reference: "synthetic-test",
      contains_personal_data: false,
      incident_id: null,
    };
    const analysis: NativeAnalysis = {
      request_id: "request-import",
      job_id: "job-import",
      evidence_id: "ev-import",
      status: "COMPLETED",
      analysis_kind: "EVTX_TIMELINE",
      output_reference: null,
      message_count: 1,
      item_count: 1,
      warnings: [],
    };
    importMock.mockResolvedValue(imported);
    analysisMock.mockResolvedValue(analysis);
    let resolveImport!: (page: NativeTimelinePage) => void;
    let resolveFilter!: (page: NativeTimelinePage) => void;
    timelineMock.mockImplementation(async (jobId, _offset, _limit, filter?: string) => {
      if (jobId === "job-import") {
        return new Promise<NativeTimelinePage>((resolve) => {
          resolveImport = resolve;
        });
      }
      if (filter === "newer-filter") {
        return new Promise<NativeTimelinePage>((resolve) => {
          resolveFilter = resolve;
        });
      }
      return makePage([makeEvent(1)], 0, 201);
    });
    renderRealApp();
    await screen.findByRole("button", { name: "ordinary-1" });

    await act(async () => {
      router.history.push("/evidence");
    });
    fireEvent.change(await screen.findByLabelText(ptBR.evidence.importPath), {
      target: { value: "/synthetic/fixture.evtx" },
    });
    await user.click(screen.getByRole("button", { name: ptBR.evidence.importAction }));
    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-import", 0, 200));

    await act(async () => {
      router.history.push("/timeline");
    });
    await applyFilter(user, "newer-filter");
    await vi.waitFor(() => expect(timelineMock).toHaveBeenCalledWith("job-real", 0, 200, "newer-filter"));
    expect(screen.getByRole("button", { name: ptBR.timeline.nextPage })).toBeDisabled();

    const importPage = makePage([makeEvent(300, { title: "stale-import-result" })], 0, 1);
    importPage.job = { ...importPage.job, job_id: "job-import", evidence_id: "ev-import" };
    await act(async () => {
      resolveImport(importPage);
    });
    await act(async () => {
      router.history.push("/evidence");
    });

    expect.soft(screen.queryByText(ptBR.evidence.analysisDoneNoTimeline)).not.toBeInTheDocument();
    expect.soft(await screen.findByLabelText(ptBR.evidence.importPath)).toBeDisabled();

    await act(async () => {
      resolveFilter(makePage([makeEvent(202, { title: "newer-filter-result" })], 0, 1));
    });
    await act(async () => {
      router.history.push("/timeline");
    });
    expect(await screen.findByRole("button", { name: "newer-filter-result" })).toBeInTheDocument();
    expect(screen.queryByText(ptBR.evidence.analysisDoneNoTimeline)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "stale-import-result" })).not.toBeInTheDocument();
  });
});
