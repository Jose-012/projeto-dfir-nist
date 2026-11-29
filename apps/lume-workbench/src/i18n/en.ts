import type { Dictionary } from "./pt-BR";

/**
 * Dicionário da interface em English. Espelha o dicionário PT-BR chave por
 * chave: o tipo `Dictionary` obriga a paridade completa e o teste unitário de
 * i18n confirma a estrutura.
 *
 * Escopo invariante: enums internos (`HIGH`, `PENDING`, `NORMALIZED`, ...) e
 * conteúdo bruto de evidência (timestamp, hash, id, comando, nome técnico e
 * conteúdo DEMO dinâmico) permanecem na língua de origem.
 */
export const en: Dictionary = {
  documentTitle: "Lume | Analysis workbench",
  documentDescription:
    "Isolated mockup of the Lume forensic analysis workbench, with synthetic data.",
  htmlLang: "en",
  brandTagline: "DFIR WORKBENCH",

  nav: {
    overview: "Overview",
    evidence: "Evidence",
    timeline: "Timeline",
    detections: "Detections",
    bookmarks: "Bookmarks",
    response: "Response",
    reports: "Reports",
    audit: "Audit",
    moreDestinations: "More destinations",
    moreLabel: "More",
    destinations: "Workbench destinations",
  },

  topbar: {
    realIncident: "[REAL] Local import and timeline",
    demoIncident: "[DEMO] BEC: access and exfiltration",
    realIncidentMeta: "events in the job · mixed mode",
    realIncidentMetaCount: (total: number) => `${total} events in the job · mixed mode`,
    demoIncidentMeta: "Synthetic incident · 2 sources · DEMO custody verified",
    realLabel: "REAL TIMELINE · MIXED MODE",
    demoLabel: "SYNTHETIC DATA",
    openCommands: "Open commands",
    preferences: "Preferences",
  },

  navFoot: {
    realConnected: "Headless engine connected",
    realScope: "scope delimited",
    demoDisconnected: "Engine disconnected",
    demoMockup: "in this mockup",
  },

  statusbar: {
    realCustody: "Custody recorded · verify in Audit",
    demoCustody: "DEMO custody intact",
    local: "Local, no telemetry",
  },

  density: {
    compact: "Compact",
    comfortable: "Comfortable",
  },

  common: {
    close: "Close dialog",
    retry: "Try again",
    applyAndClose: "Apply and close",
  },

  commands: {
    title: "Workbench commands",
    search: "Search command",
    searchPlaceholder: "Type to filter",
    toggleTheme: "Toggle theme",
    hint: "Ctrl+K opens this palette. Escape closes any dialog.",
  },

  preferences: {
    title: "Interface preferences",
    theme: "Theme",
    themeDark: "Signal",
    themeDarkHint: "dark",
    themeLight: "Porcelain",
    themeLightHint: "light",
    themeGolden: "Golden Wind",
    themeGoldenHint: "warm",
    themeContrast: "High contrast",
    themeHint: "Four readings of the same system, with focus and states preserved.",
    density: "Density",
    densityCompact: "Compact",
    densityComfortable: "Comfortable",
    densityHint: "32px for scanning or 42px for spaced reading.",
    language: "Language",
    languagePtBr: "Português (Brasil)",
    languageEn: "English (United States)",
    languageHint:
      "Your preference is saved in this browser and applies to future visits.",
    mockupState: "Mockup state",
    exerciseData: "Exercise data",
    stateReady: "Ready",
    stateLoading: "Loading",
    stateEmpty: "Empty",
    stateError: "Error",
    mockupHint: "Demonstration control, does not affect a real source.",
  },

  nativeErrorFallback:
    "The local service did not complete the operation. No sensitive detail was exposed.",
  notInformed: "Not informed",

  timeline: {
    title: "Event timeline",
    bookmarksTitle: "Event bookmarks",
    realSummary: (visible: number, total: number | null, groups: number | null) =>
      `${visible} real events on this page${total != null ? ` of ${total} in the job` : ""} · filters on this page${groups != null ? ` · ${groups} groups` : ""}.`,
    demoSummary: (visible: number, total: number, groups: number | null) =>
      `${visible} of ${total} synthetic events, ordered in UTC${groups != null ? ` · ${groups} groups` : ""}.`,
    groupBursts: "Group bursts",
    ungroupBursts: "Ungroup bursts",
    saveView: "Save view",
    exportJson: "Export JSON",
    filterEvents: "Filter events",
    filterPlaceholder: "event_id:4624 or free text",
    severity: "Severity",
    severityAll: "All",
    channel: "Channel",
    channelAll: "All",
    applyFilter: "Apply filter",
    savedViews: "Saved views",
    savedViewsPlaceholder: "Apply…",
    deleteSavedView: (name: string) => `Delete view ${name || "selected"}`,
    filterErrorSuffix: "The results of the last valid filter were preserved.",
    emptyHeading: "No events found",
    emptyReal:
      "There are no events on this page or under the current filter. Move between pages or import a real source.",
    emptyDemo: "Adjust or clear the filter to review the DEMO events again.",
    clearFilter: "Clear filter",
    timeUtc: "UTC time",
    event: "Event",
    origin: "Origin",
    description: "Description",
    state: "State",
    currentFilter: (query: string) => `Current filter: ${query}`,
    actions: "Actions",
    burstOpen: "Expand",
    burstClose: "Collapse",
    burstLabel: (action: string, count: number, summary: string) =>
      `${action} burst of ${count} events, ${summary}`,
    burstButton: (count: number, summary: string) =>
      `burst of ${count} events, ${summary}`,
    burstRange: (start: string, end: string) => `${start}–${end}`,
    bookmarkEvent: (reference: string) => `Mark event ${reference}`,
    unbookmarkEvent: (reference: string) => `Remove bookmark from ${reference}`,
    paginationLabel: "Real timeline pagination",
    previousPage: "Previous page",
    nextPage: "Next page",
    pageRange: (from: number, to: number, total: number | null) =>
      `Records ${from}–${to}${total != null ? ` of ${total}` : ""}`,
    inspectorLabel: "Selected event inspector",
    inspectorEmptyHeading: "No event selected",
    inspectorEmpty: "Import a source or pick a record from the page.",
    inspectorTitle: "Selected event",
    deletedView: (name: string) => `DEMO view ${name} deleted.`,
    exportedReal: (visible: number) => `${visible} real events on this page exported.`,
    exportedDemo: (visible: number) => `${visible} DEMO events exported.`,
    savedReal: "Real view saved in this browser.",
    savedDemo: "DEMO view saved in this browser.",
    saveViewDialogTitle: "Save filtered view",
    viewName: "View name",
    viewNamePlaceholder: "E.g.: external authentication",
    scope: (query: string, severity: string, channel: string) =>
      `Scope: ${query || "all events"} · ${severity} · ${channel}`,
  },

  dataState: {
    loadingHeading: "Loading events",
    errorDemoHeading: "Failed to load the DEMO source",
    errorHeading: "Failed to load the source",
    emptyHeading: "No data",
    loadingDemo: "Reading the local view without contacting the engine.",
    loadingReal: "Reading the local view.",
    errorDemo: "Try again to restore the synthetic set.",
    errorReal: "Try again to restore the last valid source.",
    empty: "This state represents a source with no records.",
  },

  eventList: {
    label: "Filtered events",
    ariaEvent: (summary: string, time: string, channel: string, severity: string) =>
      `${summary}, ${time} UTC, ${channel}, severity ${severity}`,
    similarEvents: (count: number) => `${count} similar events`,
    idRecord: (eventId: number, recordId: number) => `ID ${eventId} · #${recordId}`,
    burstLabel: (isExpanded: boolean, count: number, summary: string) =>
      `${isExpanded ? "Collapse" : "Expand"} burst of ${count} events, ${summary}`,
    bookmarkEvent: (reference: string) => `Mark event ${reference}`,
    unbookmarkEvent: (reference: string) => `Remove bookmark from ${reference}`,
  },

  inspector: {
    details: "Details",
    fields: "Fields",
    provenance: "Provenance",
    selectedEvent: "Selected event",
    sourceRecord: "SOURCE RECORD",
    evidence: "EVIDENCE",
    normalization: "NORMALIZATION",
    copyIdentifier: "Copy event identifier",
    copied: "Identifier copied.",
    copyFailed: "Could not copy. Select the identifier and copy it manually.",
    clipboardUnavailable: "Clipboard API unavailable",
    tabsLabel: "Event details",
    timestamp: "Timestamp",
    eventId: "Event ID",
    channel: "Channel",
    host: "Host",
    account: "Account",
    sourceIp: "Source IP",
    process: "Process",
    parser: "Parser",
    nativeParser: "dfir-engine / SQLite index",
    notRecorded: "Not recorded",
    notRecordedProcess: "Not recorded",
    fieldsLabels: {
      description: "Description",
      category: "Category",
      originalSeverity: "Original severity",
      originalAction: "Original action",
      originalOutcome: "Original outcome",
      evidenceReference: "Evidence reference",
      sourceType: "Source type",
    },
    provenanceLabels: {
      artifact: "Original artifact",
      normalized: "Normalized event",
      candidates: "Related candidates",
    },
    provenanceCandidates: (count: number) =>
      `${count} hypotheses, no automatic conclusion`,
    reviewCandidates: (count: number) => `Review ${count} candidate(s)`,
    bookmark: "Save event",
    unbookmark: "Remove bookmark",
  },

  overview: {
    title: "Incident overview",
    subtitle: "Review queue and next steps for the DEMO scenario",
    pendingCandidates: "pending candidates",
    normalizedEvents: "normalized events",
    preservedSources: "preserved sources",
    reviewFirst: "Review first",
    review: "Review",
    investigationState: "Investigation state",
    rulesWarning:
      "Rules produce candidates, not conclusions. Every number and record on this screen is synthetic.",
    missingSource: "Missing source: Sysmon",
    missingSourceNote: "Period not measured. Do not read this as absence of attack.",
    openResponsePlan: "Open response plan",
    candidateMeta: (ruleId: string, techniqueId: string, confidence: string) =>
      `${ruleId} · ${techniqueId} · confidence ${confidence}`,
  },

  evidence: {
    title: "Evidence and custody",
    demoSubtitle: "Original artifacts and normalized events, all synthetic",
    realSubtitle: "Local import, provenance and analysis by the separate engine",
    artifact: "Artifact",
    format: "Format",
    events: "Events",
    size: "Size",
    custody: "Custody",
    custodyRecorded: " recorded",
    custodyDemo: " DEMO",
    sha256: "SHA-256",
    manifest: "Manifest",
    metadata: "Metadata",
    notConnected: "Real import and analysis are not connected in this mockup.",
    backendMissing:
      "Real backend not configured. The interface stays in DEMO until the documented variables are present.",
    realScope:
      "REAL scope: import, analysis, timeline and custody verification in Audit. The other views stay DEMO.",
    importTitle: "Import and analyze a local file",
    importHint:
      "Use an absolute EVTX or JSONL path. The service preserves the original, computes hashes and runs the corresponding analysis.",
    importPath: "Absolute file path",
    importPathPlaceholder: "/path/to/evidence.evtx",
    declaredSource: "Declared source",
    declaredSourcePlaceholder: "System or area",
    providedBy: "Provided by",
    providedByPlaceholder: "Person or area",
    collectionMethod: "Collection method",
    collectionMethodPlaceholder: "How the file was obtained and preserved",
    authorizationReference: "Authorization reference",
    authorizationReferencePlaceholder: "Ticket, term or procedure",
    containsPersonalData: "The evidence contains personal data",
    importAction: "Import and analyze",
    importing: "Importing and analyzing…",
    importForm: "Real evidence import",
    importFailed: "Import failed: ",
    analysisFailed: "The evidence was imported, but the analysis failed: ",
    analysisDoneNoTimeline:
      "The analysis finished, but the timeline could not be loaded. The imported evidence was preserved.",
    importAndAnalysisDone: (count: number) =>
      `Real import and analysis finished: ${count} events indexed.`,
    action: "Action",
  },

  detections: {
    title: "Rule detections",
    subtitle: "Mandatory human confirmation, no automatic conclusion",
    context: (id: string, summary: string) => `Context: ${id} · ${summary}`,
    clearContext: "Clear context",
    relatedRecords: "Related records",
    openRecord: (reference: string) => `Open record ${reference}`,
    sourceEvents: (count: number) => `${count} source events`,
    rulesVersion: (version: string) => `rules ${version}`,
    limitation: "Limitation",
    decisionReason: "Decision or rejection reason",
    decisionReasonPlaceholder: "Record the analyst interpretation",
    confirmCandidate: "Confirm candidate",
    rejectCandidate: "Reject with reason",
    decidedRecorded: (status: string) => `DEMO decision recorded: ${status}.`,
    decisionMissing: "Earlier decision with no reason in this session.",
    decisionReasonStored: (reason: string) => `Reason: ${reason}`,
  },

  response: {
    title: "Response plan",
    subtitle: "Actions, owners and explicit verification for the DEMO incident",
    verify: "Verify",
    state: "State",
    stateChanged: (id: string) =>
      `DEMO state of ${id} updated and saved in this browser.`,
  },

  reports: {
    title: "Reports and deliverables",
    subtitle: "Local preview and downloads of DEMO files",
    warning:
      "The downloaded files contain only a textual representation of the DEMO record, not real DOCX or PDF documents.",
    downloadPreview: "Download preview",
    downloadBody: (title: string, payload: string) =>
      `${title}\n\nSYNTHETIC DATA. This file is a textual preview, not a production deliverable.\n\n${payload}`,
  },

  audit: {
    title: "Incident audit",
    subtitle: "Action sequence and demonstration hashes",
    verifyChain: "Verify DEMO chain",
    chainVerified:
      "Synthetic chain intact. This is not a real cryptographic verification.",
    exportTrail: "Export trail",
    realTitle: "Real custody and audit",
    realSubtitle: "Hashes, sequence and events persisted by the local service",
    realScope: "Data from the local backend. Verification proves the integrity of the recorded chain, not the truth of its events.",
    evidenceSelector: "Evidence for custody",
    custodyHeading: "Chain of custody",
    auditHeading: "Audit events",
    verifyRealChain: "Verify hashes",
    verifying: "Verifying...",
    refreshing: "Refreshing...",
    refreshAudit: "Refresh audit",
    exportCustody: "Export custody",
    custodyIntact: (count: number) => `Chain intact: ${count} entries and anchor verified.`,
    custodyBroken: "Integrity failure: hashes, sequence or anchor do not match the recorded state.",
    realChainVerified: "Verification complete: chain of custody intact.",
    realChainBroken: "Verification complete: chain of custody not intact.",
    custodyLoadFailed: "Could not verify custody. ",
    auditLoadFailed: "Could not load audit. ",
    loadingCustody: "Verifying the chain of custody through the local service.",
    emptyCustody: "No custody entries were recorded for this evidence.",
    errorCustody: "Custody could not be verified. Try again.",
    loadingAudit: "Loading audit events from the local database.",
    emptyAudit: "No audit events were recorded.",
    errorAudit: "Audit could not be loaded. Try again.",
    hashAndMetadata: "Hashes and metadata",
    entryHash: "Entry hash",
    previousHash: "Previous hash",
    noPreviousHash: "No previous entry",
    eventHash: "Event hash",
    systemActor: "local service",
    incident: "Incident",
    auditLimit: (count: number) => `${count} most recent events, limited to 200 per query.`,
  },

  /**
   * Labels visíveis de status e severidade. Os tokens de enum internos
   * permanecem estáveis nos dados, nos filtros e nas classes CSS; aqui vive
   * apenas o texto exibido ao usuário.
   */
  status: {
    HIGH: "HIGH",
    MEDIUM: "MEDIUM",
    LOW: "LOW",
    INFO: "INFO",
    UNKNOWN: "UNKNOWN",
    PENDING: "PENDING",
    CONFIRMED: "CONFIRMED",
    REJECTED: "REJECTED",
    VERIFIED: "VERIFIED",
    RECORDED: "RECORDED",
    NORMALIZED: "NORMALIZED",
    PARTIAL: "PARTIAL",
    IMPORTED: "IMPORTED",
    ANALYZED: "ANALYZED",
    READY: "READY",
    OUTDATED: "OUTDATED",
    NOT_VERIFIED: "NOT_VERIFIED",
    IN_PROGRESS: "IN_PROGRESS",
    DEMO: "DEMO",
  },

  toast: {
    candidateConfirmed: "DEMO candidate confirmed by the analyst.",
    candidateRejected: "DEMO candidate rejected with a recorded reason.",
    fileGenerated: (filename: string) => `${filename} generated locally.`,
  },
};
