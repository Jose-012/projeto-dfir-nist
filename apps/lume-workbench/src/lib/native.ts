import { invoke } from "@tauri-apps/api/core";
import type { EvidenceItem, EventSeverity, TimelineEvent } from "../types";
import { ptBR, type Dictionary } from "../i18n/pt-BR";

export interface NativeStatus {
  contract: string;
  backend_available: boolean;
  mode: "real" | "demo";
}

export interface NativeEvidence {
  id: string;
  original_filename: string;
  storage_reference: string;
  format: string;
  size_bytes: number;
  blake3: string;
  sha256: string;
  imported_at: string;
  status: string;
  source: string;
  provided_by: string | null;
  collection_method: string;
  collection_tool: string | null;
  collection_tool_version: string | null;
  collected_at: string | null;
  authorization_reference: string | null;
  contains_personal_data: boolean;
  incident_id: string | null;
}

export interface NativeCustodyEntry {
  sequence: number;
  entry_id: string;
  evidence_id: string;
  action: string;
  actor: string;
  timestamp: string;
  reason: string;
  metadata: unknown;
  previous_entry_hash: string | null;
  entry_hash: string;
}

export interface NativeCustodyVerification {
  evidence_id: string;
  intact: boolean;
  entries: NativeCustodyEntry[];
}

export interface NativeAuditEvent {
  sequence: number;
  id: string;
  timestamp: string;
  actor_id: string | null;
  action: string;
  object_type: string;
  object_id: string;
  incident_id: string | null;
  metadata: unknown;
  event_hash: string;
}

export interface NativeWarning {
  code: string;
  count: number;
  sample: string;
}

export interface NativeAnalysis {
  request_id: string;
  job_id: string;
  evidence_id: string;
  status: string;
  analysis_kind: "EVTX_TIMELINE" | "JSONL_TIMELINE";
  output_reference: string | null;
  message_count: number;
  item_count: number;
  warnings: NativeWarning[];
}

export interface NativeJob {
  job_id: string;
  request_id: string;
  evidence_id: string;
  status: string;
  kind: string;
  message_count: number;
  item_count: number;
  output_reference: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  warning_count: number;
  warnings: NativeWarning[];
  cancellation_requested_at: string | null;
}

export interface NativeTimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  event_id: string | null;
  provider: string | null;
  channel: string | null;
  evidence_id: string | null;
  raw_reference: string | null;
  record_id: string | null;
  host: string | null;
  user: string | null;
  src_ip: string | null;
  dst_ip: string | null;
  process: string | null;
  action: string | null;
  outcome: string | null;
  source_type: string | null;
}

export interface NativeTimelinePage {
  job: NativeJob;
  offset: number;
  total: number | null;
  events: NativeTimelineEvent[];
}

export interface NativeImportInput {
  path: string;
  source?: string;
  providedBy?: string;
  collectionMethod?: string;
  collectedAt?: string;
  authorizationReference?: string;
  containsPersonalData: boolean;
}

export interface NativeSession {
  jobId: string;
  evidenceId: string;
}

export function isTauri() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getNativeStatus() {
  return invoke<NativeStatus>("workbench_status");
}

export async function listNativeEvidence() {
  return invoke<NativeEvidence[]>("list_evidence");
}

export async function importNativeEvidence(input: NativeImportInput) {
  return invoke<NativeEvidence>("import_evidence", {
    request: {
      path: input.path,
      source: input.source || null,
      provided_by: input.providedBy || null,
      collection_method: input.collectionMethod || null,
      collected_at: input.collectedAt || null,
      authorization_reference: input.authorizationReference || null,
      contains_personal_data: input.containsPersonalData,
    },
  });
}

export async function analyzeNativeEvidence(evidenceId: string, kind: NativeAnalysis["analysis_kind"]) {
  return invoke<NativeAnalysis>("analyze_evidence", {
    request: {
      evidence_id: evidenceId,
      kind,
      max_output_bytes: 268_435_456,
      max_items: 100_000,
    },
  });
}

export async function getNativeTimeline(jobId: string, offset = 0, limit = 200, filter?: string) {
  return invoke<NativeTimelinePage>("timeline_page", {
    request: { job_id: jobId, offset, limit, filter: filter || null },
  });
}

export async function getNativeCustodyVerification(evidenceId: string) {
  return invoke<NativeCustodyVerification>("custody_verification", {
    request: { evidence_id: evidenceId },
  });
}

export async function getNativeAuditEvents(incidentId?: string, limit = 200) {
  return invoke<NativeAuditEvent[]>("audit_events", {
    request: { incident_id: incidentId || null, limit },
  });
}

/**
 * O mapper recebe o dicionário ativo por parâmetro. PT-BR permanece como
 * default para preservar o contrato das chamadas e testes existentes.
 */

export function nativeErrorMessage(error: unknown, dictionary: Dictionary = ptBR) {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return dictionary.nativeErrorFallback;
}

export function nativeSeverity(value: string): EventSeverity {
  switch (value.trim()) {
    case "1":
    case "2":
    case "HIGH":
      return "HIGH";
    case "3":
    case "MEDIUM":
      return "MEDIUM";
    case "5":
    case "LOW":
      return "LOW";
    case "0":
    case "4":
    case "INFO":
      return "INFO";
    default:
      return "UNKNOWN";
  }
}

export function nativeEvidenceToItem(item: NativeEvidence, dictionary: Dictionary = ptBR): EvidenceItem {
  return {
    id: item.id,
    originalFilename: item.original_filename,
    format: item.format.toLowerCase() === "jsonl" ? "JSONL" : "EVTX",
    sizeBytes: item.size_bytes,
    sha256: item.sha256,
    importedAt: item.imported_at,
    status: "IMPORTED",
    custody: "RECORDED",
    source: item.source,
    providedBy: item.provided_by ?? dictionary.notInformed,
    collectionMethod: item.collection_method,
    eventCount: 0,
    warningCount: 0,
  };
}

export function markEvidenceAnalyzed(item: EvidenceItem, analysis: NativeAnalysis): EvidenceItem {
  return item.id === analysis.evidence_id
    ? { ...item, status: "ANALYZED", eventCount: analysis.item_count, warningCount: analysis.warnings.length }
    : item;
}

export function nativeTimelineToEvents(page: NativeTimelinePage, dictionary: Dictionary = ptBR): TimelineEvent[] {
  return page.events.map((event) => {
    const sourceType = event.source_type === "JSONL" ? "JSONL" : "EVTX";
    const severity = nativeSeverity(event.severity);
    return {
      id: event.id,
      recordId: Number.parseInt(event.record_id ?? "0", 10) || 0,
      rawReference: event.raw_reference ?? event.id,
      timestamp: event.timestamp,
      eventId: Number.parseInt(event.event_id ?? "0", 10) || 0,
      channel: event.channel ?? sourceType,
      provider: event.provider ?? dictionary.inspector.notRecordedProcess,
      sourceType,
      host: event.host ?? dictionary.inspector.notRecordedProcess,
      account: event.user ?? dictionary.inspector.notRecorded,
      severity,
      action: event.action ?? "observed",
      outcome: event.outcome === "success" || event.outcome === "failure" ? event.outcome : "observed",
      summary: event.title,
      process: event.process ?? undefined,
      sourceIp: event.src_ip ?? undefined,
      destinationIp: event.dst_ip ?? undefined,
      evidenceId: page.job.evidence_id,
      parser: dictionary.inspector.nativeParser,
      normalizationStatus: "NORMALIZED",
      candidateIds: [],
      fields: {
        [dictionary.inspector.fieldsLabels.description]: event.description,
        [dictionary.inspector.fieldsLabels.category]: event.category,
        [dictionary.inspector.fieldsLabels.originalSeverity]: event.severity,
        [dictionary.inspector.fieldsLabels.originalAction]: event.action,
        [dictionary.inspector.fieldsLabels.originalOutcome]: event.outcome,
        [dictionary.inspector.fieldsLabels.evidenceReference]: event.evidence_id,
        [dictionary.inspector.fieldsLabels.sourceType]: event.source_type,
      },
    };
  });
}
