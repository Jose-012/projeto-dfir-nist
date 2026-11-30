export type ViewId =
  | "overview"
  | "evidence"
  | "timeline"
  | "detections"
  | "bookmarks"
  | "response"
  | "reports"
  | "audit";

export type Theme = "dark" | "light" | "golden" | "contrast";
export type Density = "compact" | "comfortable";
export type DataState = "ready" | "loading" | "empty" | "error";
export type Severity = "LOW" | "MEDIUM" | "HIGH";
export type EventSeverity = "INFO" | Severity | "UNKNOWN";
export type CandidateStatus = "PENDING" | "CONFIRMED" | "REJECTED";
export type Channel = string;

export interface TimelineEvent {
  id: string;
  recordId: number;
  rawReference: string;
  timestamp: string;
  eventId: number;
  channel: Channel;
  provider: string;
  sourceType: "EVTX" | "JSONL";
  host: string;
  account: string;
  severity: EventSeverity;
  action: string;
  outcome: "success" | "failure" | "observed";
  summary: string;
  process?: string | undefined;
  commandLine?: string | undefined;
  sourceIp?: string | undefined;
  destinationIp?: string | undefined;
  evidenceId: string;
  parser: string;
  normalizationStatus: "NORMALIZED" | "PARTIAL";
  candidateIds: string[];
  fields: Record<string, string | number | boolean | null>;
}

export interface EvidenceItem {
  id: string;
  originalFilename: string;
  format: "EVTX" | "JSONL";
  sizeBytes: number;
  sha256: string;
  importedAt: string;
  status: "DEMO" | "IMPORTED" | "ANALYZED";
  custody: "VERIFIED" | "RECORDED" | "PENDING";
  source: string;
  providedBy: string;
  collectionMethod: string;
  eventCount: number;
  warningCount: number;
}

export interface DetectionCandidate {
  id: string;
  ruleId: string;
  ruleVersion: string;
  ruleSetVersion: string;
  title: string;
  description: string;
  tactic: string;
  techniqueId: string;
  severity: Severity;
  confidence: "LOW" | "MEDIUM";
  status: CandidateStatus;
  evidenceId: string;
  eventRefs: string[];
  firstSeen: string;
  lastSeen: string;
  host: string;
  user: string;
  sourceIp?: string | undefined;
  limitations: string;
}

export interface SavedView {
  id: string;
  name: string;
  query: string;
  severity: "ALL" | Severity;
  channel: "ALL" | Channel;
}

export interface ResponseItem {
  id: string;
  domain: string;
  action: string;
  priority: "P1" | "P2" | "P3";
  state: "NOT_VERIFIED" | "IN_PROGRESS" | "VERIFIED";
  owner: string;
  verification: string;
}

export interface Deliverable {
  id: string;
  title: string;
  format: "DOCX" | "PDF" | "JSON" | "SVG";
  status: "READY" | "OUTDATED";
  sizeBytes: number;
  sha256: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  state: "VERIFIED" | "DEMO";
  hash: string;
}
