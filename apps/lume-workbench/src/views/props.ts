import type { NativeImportInput } from "../lib/native";
import type {
  AuditEntry,
  CandidateStatus,
  DataState,
  Deliverable,
  DetectionCandidate,
  EvidenceItem,
  ResponseItem,
  TimelineEvent,
  ViewId,
} from "../types";

export interface NativeEvidenceViewProps {
  available: boolean;
  busy: boolean;
  error: string;
  onImport: (input: NativeImportInput) => Promise<boolean>;
}

export interface SecondaryViewProps {
  dataState: DataState;
  events: TimelineEvent[];
  evidence: EvidenceItem[];
  candidates: DetectionCandidate[];
  relatedEvent?: TimelineEvent | undefined;
  decisionReasons: Record<string, string>;
  responseItems: ResponseItem[];
  deliverables: Deliverable[];
  auditEntries: AuditEntry[];
  native?: NativeEvidenceViewProps | undefined;
  onRetry: () => void;
  onNavigate: (view: ViewId) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onCandidateDecision: (id: string, status: CandidateStatus, reason: string) => void;
  onResponseChange: (id: string, state: ResponseItem["state"]) => void;
  onDownload: (filename: string, content: string) => void;
  onNotify: (message: string) => void;
}
