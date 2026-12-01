import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { en } from "../i18n/en";
import {
  analyzeNativeEvidence,
  getNativeAuditEvents,
  getNativeCustodyVerification,
  getNativeDeliverablePreview,
  getNativeStatus,
  getNativeTimeline,
  importNativeEvidence,
  listNativeEvidence,
  listNativeIncidentEvidence,
  listNativeIncidents,
  markEvidenceAnalyzed,
  nativeErrorMessage,
  nativeEvidenceToItem,
  nativeSeverity,
  nativeTimelineToEvents,
  type NativeAnalysis,
  type NativeEvidence,
  type NativeTimelinePage,
} from "./native";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const invokeMock = vi.mocked(invoke);

const evidence: NativeEvidence = {
  id: "ev-real",
  original_filename: "fixture.evtx",
  storage_reference: "evidence/ev-real.evtx",
  format: "evtx",
  size_bytes: 69632,
  blake3: "blake3-real",
  sha256: "05fc4e1cf2a55b2b0c1623e4404e42f281dc68e0f024503527d19f3c065d39ac",
  imported_at: "2026-11-28T12:23:04Z",
  status: "FORENSIC",
  source: "Repository fixture",
  provided_by: "Local validation",
  collection_method: "Imported by service",
  collection_tool: "Lume Workbench Tauri",
  collection_tool_version: "0.1.0",
  collected_at: null,
  authorization_reference: "local-test",
  contains_personal_data: false,
  incident_id: null,
};

const page: NativeTimelinePage = {
  job: {
    job_id: "job-real",
    request_id: "request-real",
    evidence_id: "ev-real",
    status: "COMPLETED",
    kind: "EVTX_TIMELINE",
    message_count: 4,
    item_count: 1,
    output_reference: "staging/analysis/job-real/output/results.jsonl",
    error_code: null,
    error_message: null,
    created_at: "2026-11-28T12:27:22Z",
    started_at: null,
    finished_at: null,
    warning_count: 0,
    warnings: [],
    cancellation_requested_at: null,
  },
  offset: 0,
  total: 1,
  events: [
    {
      id: "evidence/ev-real.evtx:record:2",
      timestamp: "2020-03-08T22:11:34.3405849Z",
      title: "Event ID 4663",
      description: "Object access",
      category: "EVTX",
      severity: "0",
      event_id: "4663",
      provider: "Microsoft-Windows-Security-Auditing",
      channel: "Security",
      evidence_id: "evidence/ev-real.evtx",
      raw_reference: "record:2",
      record_id: "2",
      host: "MSEDGEWIN10",
      user: "IEUser",
      src_ip: null,
      dst_ip: null,
      process: null,
      action: null,
      outcome: "success",
      source_type: "EVTX",
    },
  ],
};

describe("native IPC contracts", () => {
  beforeEach(() => invokeMock.mockReset());

  it("keeps timeline request fields bounded and snake_case", async () => {
    invokeMock.mockResolvedValue(page);
    await expect(getNativeTimeline("job-real", 400, 200, "event:4624")).resolves.toBe(page);
    expect(invokeMock).toHaveBeenCalledWith(
      "timeline_page",
      {
        request: { job_id: "job-real", offset: 400, limit: 200, filter: "event:4624" },
      },
      undefined,
    );
  });

  it("uses generated status, evidence and analysis commands", async () => {
    invokeMock.mockResolvedValue({ contract: "lume.workbench.v1", backend_available: true, mode: "real" });
    await getNativeStatus();
    expect(invokeMock).toHaveBeenCalledWith("workbench_status", undefined, undefined);

    invokeMock.mockResolvedValue([]);
    await listNativeEvidence();
    expect(invokeMock).toHaveBeenCalledWith("list_evidence", undefined, undefined);

    const analysis: NativeAnalysis = {
      request_id: "request-real",
      job_id: "job-real",
      evidence_id: "ev-real",
      status: "COMPLETED",
      analysis_kind: "EVTX_TIMELINE",
      output_reference: null,
      message_count: 4,
      item_count: 1,
      warnings: [],
    };
    invokeMock.mockResolvedValue(analysis);
    await expect(analyzeNativeEvidence("ev-real", "EVTX_TIMELINE")).resolves.toBe(analysis);
    expect(invokeMock).toHaveBeenCalledWith(
      "analyze_evidence",
      {
        request: {
          evidence_id: "ev-real",
          kind: "EVTX_TIMELINE",
          max_output_bytes: 268_435_456,
          max_items: 100_000,
        },
      },
      undefined,
    );
  });

  it("keeps incident listing and evidence selection explicit", async () => {
    invokeMock.mockResolvedValue([]);
    await listNativeIncidents();
    expect(invokeMock).toHaveBeenCalledWith("list_incidents", undefined, undefined);

    await listNativeIncidentEvidence("incident-real");
    expect(invokeMock).toHaveBeenCalledWith(
      "incident_evidence",
      { request: { incident_id: "incident-real" } },
      undefined,
    );
  });

  it("keeps deliverable preview requests explicit and typed", async () => {
    invokeMock.mockResolvedValue({ blocks: [] });
    await getNativeDeliverablePreview("incident-real", "E5");
    expect(invokeMock).toHaveBeenCalledWith(
      "deliverable_preview",
      { request: { incident_id: "incident-real", document: "E5" } },
      undefined,
    );
  });

  it("maps provenance without flattening optional values", async () => {
    invokeMock.mockResolvedValue(evidence);
    await importNativeEvidence({
      path: "/tmp/fixture.evtx",
      source: "workstation --not-a-flag",
      containsPersonalData: true,
    });
    expect(invokeMock).toHaveBeenCalledWith(
      "import_evidence",
      {
        request: {
          path: "/tmp/fixture.evtx",
          source: "workstation --not-a-flag",
          provided_by: null,
          collection_method: null,
          collected_at: null,
          authorization_reference: null,
          contains_personal_data: true,
        },
      },
      undefined,
    );
  });

  it("keeps custody and audit requests explicit and bounded", async () => {
    invokeMock.mockResolvedValue({ evidence_id: "ev-real", intact: true, entries: [] });
    await getNativeCustodyVerification("ev-real");
    expect(invokeMock).toHaveBeenCalledWith(
      "custody_verification",
      {
        request: { evidence_id: "ev-real" },
      },
      undefined,
    );

    invokeMock.mockResolvedValue([]);
    await getNativeAuditEvents(undefined, 200);
    expect(invokeMock).toHaveBeenCalledWith(
      "audit_events",
      {
        request: { incident_id: null, limit: 200 },
      },
      undefined,
    );
    await getNativeAuditEvents("incident-real", 1000);
    expect(invokeMock).toHaveBeenCalledWith(
      "audit_events",
      {
        request: { incident_id: "incident-real", limit: 1000 },
      },
      undefined,
    );
  });
});

describe("native mappers", () => {
  it("preserves raw references and uses the job evidence UUID", () => {
    const [event] = nativeTimelineToEvents(page);
    expect(event).toBeDefined();
    if (!event) throw new Error("A página deve conter o evento da fixture");
    expect(event.recordId).toBe(2);
    expect(event.eventId).toBe(4663);
    expect(event.rawReference).toBe("record:2");
    expect(event.evidenceId).toBe("ev-real");
    expect(event.fields["Referência da evidência"]).toBe("evidence/ev-real.evtx");
    expect(event.severity).toBe("INFO");
    expect(event.candidateIds).toEqual([]);
    expect(event.parser).toBe("dfir-engine / índice SQLite");
  });

  it("maps display labels and fallbacks with the active English dictionary", () => {
    const [first] = page.events;
    if (!first) throw new Error("A página deve conter o evento da fixture");
    const englishPage = {
      ...page,
      events: [{ ...first, provider: null, host: null, user: null }],
    };
    const [event] = nativeTimelineToEvents(englishPage, en);
    expect(event).toBeDefined();
    if (!event) throw new Error("O mapper deve preservar o evento da fixture");
    expect(event.provider).toBe(en.inspector.notRecordedProcess);
    expect(event.account).toBe(en.inspector.notRecorded);
    expect(event.parser).toBe("dfir-engine / SQLite index");
    expect(event.fields["Evidence reference"]).toBe("evidence/ev-real.evtx");
    expect(nativeEvidenceToItem({ ...evidence, provided_by: null }, en).providedBy).toBe(en.notInformed);
    expect(nativeErrorMessage({ stderr: "private" }, en)).toBe(en.nativeErrorFallback);
    expect(event.severity).toBe("INFO");
    expect(event.rawReference).toBe("record:2");
  });

  it("does not turn unknown severity into INFO", () => {
    expect(nativeSeverity("unexpected")).toBe("UNKNOWN");
    expect(nativeSeverity("1")).toBe("HIGH");
    expect(nativeSeverity("3")).toBe("MEDIUM");
    expect(nativeSeverity("5")).toBe("LOW");
  });

  it("marks custody as recorded, not verified, and updates analysis counts", () => {
    const item = nativeEvidenceToItem(evidence);
    expect(item.status).toBe("IMPORTED");
    expect(item.custody).toBe("RECORDED");
    const analysis: NativeAnalysis = {
      request_id: "request-real",
      job_id: "job-real",
      evidence_id: "ev-real",
      status: "COMPLETED",
      analysis_kind: "EVTX_TIMELINE",
      output_reference: null,
      message_count: 4,
      item_count: 20000,
      warnings: [{ code: "WARNING", count: 1, sample: "line 2" }],
    };
    expect(markEvidenceAnalyzed(item, analysis)).toMatchObject({
      status: "ANALYZED",
      eventCount: 20000,
      warningCount: 1,
      custody: "RECORDED",
    });
  });

  it("uses only sanitized command errors", () => {
    expect(nativeErrorMessage({ message: "local service exceeded its time limit" })).toBe(
      "local service exceeded its time limit",
    );
    expect(nativeErrorMessage({ stderr: "/private/event.evtx" })).not.toContain("/private");
  });
});
