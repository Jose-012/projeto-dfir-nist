import { commands } from "./bindings";
import type {
  AnalysisKind,
  AnalyzeResponseDto_Serialize,
  AuditEventDto_Serialize,
  CustodyEntryDto_Serialize,
  CustodyVerificationDto_Serialize,
  DeliverableDocumentId,
  DetectionCandidateDto_Serialize,
  EvidenceDto_Serialize,
  JobStatusDto_Serialize,
  JobWarningDto,
  ResponsePlanCoverageDto,
  ResponsePlanDto_Serialize,
  ResponsePlanItemDto_Serialize,
  TimelineEventDto_Serialize,
  TimelinePageDto_Serialize,
  WorkbenchStatusDto,
} from "./bindings";
import type { EvidenceItem, EventSeverity, TimelineEvent } from "../types";
import { ptBR, type Dictionary } from "../i18n/pt-BR";

export type NativeStatus = WorkbenchStatusDto;
export type NativeEvidence = EvidenceDto_Serialize;
export type NativeCustodyEntry = CustodyEntryDto_Serialize;
export type NativeCustodyVerification = CustodyVerificationDto_Serialize;
export type NativeAuditEvent = AuditEventDto_Serialize;
export type NativeWarning = JobWarningDto;
export type NativeAnalysis = AnalyzeResponseDto_Serialize;
export type NativeJob = JobStatusDto_Serialize;
export type NativeTimelineEvent = TimelineEventDto_Serialize;
export type NativeTimelinePage = TimelinePageDto_Serialize;
export type NativeDetectionCandidate = DetectionCandidateDto_Serialize;
export type NativeIncident = Awaited<ReturnType<typeof listNativeIncidents>>[number];

/**
 * Plano de resposta vigente (F1-29, RF-052).
 *
 * O DTO é sanitizado na fronteira Tauri (`contracts.rs`): somente chaves
 * conhecidas e limitadas, sem payload bruto, proveniência ou achados. A view
 * recebe itens e cobertura — jamais estado de execução, porque o workbench não
 * executa ações do plano.
 */
export type NativeResponsePlanItem = ResponsePlanItemDto_Serialize;
export type NativeResponsePlanCoverage = ResponsePlanCoverageDto;
export type NativeResponsePlan = ResponsePlanDto_Serialize;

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
  return commands.workbenchStatus();
}

export async function listNativeEvidence() {
  return commands.listEvidence();
}

export async function listNativeIncidents() {
  return commands.listIncidents();
}

export async function listNativeIncidentEvidence(incidentId: string) {
  return commands.incidentEvidence({ incident_id: incidentId });
}

export async function importNativeEvidence(input: NativeImportInput) {
  return commands.importEvidence({
    path: input.path,
    source: input.source || null,
    provided_by: input.providedBy || null,
    collection_method: input.collectionMethod || null,
    collected_at: input.collectedAt || null,
    authorization_reference: input.authorizationReference || null,
    contains_personal_data: input.containsPersonalData,
  });
}

export async function analyzeNativeEvidence(evidenceId: string, kind: AnalysisKind) {
  return commands.analyzeEvidence({
    evidence_id: evidenceId,
    kind,
    max_output_bytes: 268_435_456,
    max_items: 100_000,
  });
}

export async function getNativeTimeline(jobId: string, offset = 0, limit = 200, filter?: string) {
  return commands.timelinePage({ job_id: jobId, offset, limit, filter: filter || null });
}

export async function getNativeCustodyVerification(evidenceId: string) {
  return commands.custodyVerification({ evidence_id: evidenceId });
}

export async function getNativeAuditEvents(incidentId?: string, limit = 200) {
  return commands.auditEvents({ incident_id: incidentId || null, limit });
}

export async function getNativeDeliverablePreview(incidentId: string, document: DeliverableDocumentId) {
  return commands.deliverablePreview({ incident_id: incidentId, document });
}

export async function listNativeCandidates(evidenceId: string) {
  return commands.listCandidates({ evidence_id: evidenceId });
}

/**
 * Lê o plano de resposta vigente de um incidente.
 *
 * Somente leitura: nada é criado, alterado ou executado. O comando Tauri
 * (`response_plan`) delega ao subprocesso headless `plan-view` e devolve o DTO
 * sanitizado, então a WebView nunca vê o payload persistido.
 */
export async function getNativeResponsePlan(incidentId: string) {
  return commands.responsePlan({ incident_id: incidentId.trim() });
}

export async function confirmNativeCandidate(candidateId: string, incidentId: string, reason: string) {
  return commands.confirmCandidate({ candidate_id: candidateId, incident_id: incidentId, reason });
}

export async function rejectNativeCandidate(candidateId: string, reason: string) {
  return commands.rejectCandidate({ candidate_id: candidateId, incident_id: null, reason });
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
