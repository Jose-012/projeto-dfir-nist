import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { statusLabel, useDictionary } from "../i18n";
import {
  analyzeNativeEvidence,
  listNativeIncidentEvidence,
  listNativeIncidents,
  nativeErrorMessage,
} from "../lib/native";

type Incident = Awaited<ReturnType<typeof listNativeIncidents>>[number];
type Evidence = Awaited<ReturnType<typeof listNativeIncidentEvidence>>[number];
type Analysis = Awaited<ReturnType<typeof analyzeNativeEvidence>>;
type AnalysisKind = Parameters<typeof analyzeNativeEvidence>[1];
type LoadState = "idle" | "loading" | "ready" | "error";

function analysisKind(format: string): AnalysisKind | null {
  switch (format.trim().toLowerCase()) {
    case "evtx":
      return "EVTX_TIMELINE";
    case "jsonl":
      return "JSONL_TIMELINE";
    default:
      return null;
  }
}

function Loading({ children }: { children: ReactNode }) {
  return (
    <div className="state-block" role="status">
      {children}
    </div>
  );
}

function Failure({ prefix, error, onRetry }: { prefix: string; error: string; onRetry: () => void }) {
  const t = useDictionary();
  return (
    <div className="state-block">
      <p className="notice notice-error" role="alert">
        {prefix}
        {error}
      </p>
      <button className="button button-secondary" type="button" onClick={onRetry}>
        {t.common.retry}
      </button>
    </div>
  );
}

export function IncidentsView() {
  const t = useDictionary();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [incidentState, setIncidentState] = useState<LoadState>("loading");
  const [incidentError, setIncidentError] = useState("");
  const [selectedIncidentId, setSelectedIncidentId] = useState("");
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [evidenceState, setEvidenceState] = useState<LoadState>("idle");
  const [evidenceError, setEvidenceError] = useState("");
  const [selectedEvidenceId, setSelectedEvidenceId] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisState, setAnalysisState] = useState<LoadState>("idle");
  const [analysisError, setAnalysisError] = useState("");
  const incidentRequest = useRef(0);
  const evidenceRequest = useRef(0);
  const analysisRequest = useRef(0);

  const loadIncidents = useCallback(async () => {
    const sequence = incidentRequest.current + 1;
    incidentRequest.current = sequence;
    setIncidentState("loading");
    setIncidentError("");
    try {
      const result = await listNativeIncidents();
      if (incidentRequest.current !== sequence) return;
      setIncidents(result);
      setIncidentState("ready");
    } catch (cause) {
      if (incidentRequest.current !== sequence) return;
      setIncidentError(nativeErrorMessage(cause, t));
      setIncidentState("error");
    }
  }, [t]);

  useEffect(() => {
    const timer = globalThis.setTimeout(() => void loadIncidents(), 0);
    return () => globalThis.clearTimeout(timer);
  }, [loadIncidents]);

  const loadEvidence = useCallback(
    async (incidentId: string) => {
      const normalized = incidentId.trim();
      if (!normalized) return;
      const sequence = evidenceRequest.current + 1;
      evidenceRequest.current = sequence;
      analysisRequest.current += 1;
      setSelectedIncidentId(normalized);
      setSelectedEvidenceId("");
      setAnalysis(null);
      setAnalysisState("idle");
      setEvidenceState("loading");
      setEvidenceError("");
      try {
        const result = await listNativeIncidentEvidence(normalized);
        if (evidenceRequest.current !== sequence) return;
        setEvidence(result);
        setEvidenceState("ready");
      } catch (cause) {
        if (evidenceRequest.current !== sequence) return;
        setEvidenceError(nativeErrorMessage(cause, t));
        setEvidenceState("error");
      }
    },
    [t],
  );
  function selectEvidence(evidenceId: string) {
    analysisRequest.current += 1;
    setSelectedEvidenceId(evidenceId);
    setAnalysis(null);
    setAnalysisError("");
    setAnalysisState("idle");
  }

  async function runAnalysis() {
    const selected = evidence.find((item) => item.id === selectedEvidenceId);
    if (!selected) return;
    const kind = analysisKind(selected.format);
    if (!kind) {
      setAnalysisError(t.overview.analysisUnsupported);
      setAnalysisState("error");
      return;
    }
    const sequence = analysisRequest.current + 1;
    analysisRequest.current = sequence;
    setAnalysisState("loading");
    setAnalysisError("");
    try {
      const result = await analyzeNativeEvidence(selected.id, kind);
      if (analysisRequest.current !== sequence) return;
      setAnalysis(result);
      setAnalysisState("ready");
    } catch (cause) {
      if (analysisRequest.current !== sequence) return;
      setAnalysisError(nativeErrorMessage(cause, t));
      setAnalysisState("error");
    }
  }

  return (
    <section className="view native-incidents-view">
      <header className="view-header">
        <div>
          <h1>{t.overview.realTitle}</h1>
          <p>{t.overview.realSubtitle}</p>
        </div>
      </header>
      <div className="notice">{t.overview.realScope}</div>
      <div className="split-panel">
        <section className="panel" aria-labelledby="real-incidents-heading">
          <div className="panel-header">
            <h2 id="real-incidents-heading">{t.overview.incidents}</h2>
          </div>
          {incidentState === "loading" ? (
            <Loading>{t.overview.loadingIncidents}</Loading>
          ) : incidentState === "error" ? (
            <Failure prefix={t.overview.incidentListError} error={incidentError} onRetry={() => void loadIncidents()} />
          ) : incidents.length === 0 ? (
            <div className="state-block">{t.overview.emptyIncidents}</div>
          ) : (
            incidents.map((incident) => (
              <div className="list-row" key={incident.id}>
                <div>
                  <strong>{incident.name}</strong>
                  <p className="row-meta">
                    <span className="mono">{incident.id}</span> · {statusLabel(t, incident.state)} ·{" "}
                    <time dateTime={incident.created_at}>{incident.created_at}</time>
                  </p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={`${t.overview.selectIncident}: ${incident.id}`}
                  aria-pressed={selectedIncidentId === incident.id}
                  onClick={() => void loadEvidence(incident.id)}
                >
                  {t.overview.selectIncident}
                </button>
              </div>
            ))
          )}
        </section>
        <section className="panel" aria-labelledby="real-incident-evidence-heading">
          <div className="panel-header">
            <h2 id="real-incident-evidence-heading">{t.overview.evidence}</h2>
          </div>
          {evidenceState === "idle" ? (
            <div className="state-block">{t.overview.chooseIncident}</div>
          ) : evidenceState === "loading" ? (
            <Loading>{t.overview.loadingEvidence}</Loading>
          ) : evidenceState === "error" ? (
            <Failure
              prefix={t.overview.incidentEvidenceError}
              error={evidenceError}
              onRetry={() => void loadEvidence(selectedIncidentId)}
            />
          ) : evidence.length === 0 ? (
            <div className="state-block">{t.overview.emptyEvidence}</div>
          ) : (
            evidence.map((item) => (
              <div className="list-row" key={item.id}>
                <div>
                  <strong>{item.original_filename}</strong>
                  <p className="row-meta">
                    <span className="mono">{item.id}</span> · {item.format}
                  </p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={`${t.overview.selectEvidence}: ${item.id}`}
                  aria-pressed={selectedEvidenceId === item.id}
                  onClick={() => selectEvidence(item.id)}
                >
                  {t.overview.selectEvidence}
                </button>
              </div>
            ))
          )}
        </section>
      </div>
      <section className="panel" aria-labelledby="real-analysis-heading">
        <div className="panel-header">
          <h2 id="real-analysis-heading">{t.overview.analysis}</h2>
        </div>
        {!selectedEvidenceId ? (
          <div className="state-block">{t.overview.chooseEvidence}</div>
        ) : analysisState === "loading" ? (
          <Loading>{t.overview.analyzing}</Loading>
        ) : analysisState === "error" ? (
          <Failure prefix={t.overview.analysisError} error={analysisError} onRetry={() => void runAnalysis()} />
        ) : (
          <>
            {analysisState === "idle" && <p>{t.overview.analysisIdle}</p>}
            {analysis && (
              <>
                <p className="row-meta">
                  {t.overview.jobId}: <span className="mono">{analysis.job_id}</span> · {analysis.analysis_kind}
                </p>
                <div className="metric-strip">
                  <div className="metric">
                    <strong>{statusLabel(t, analysis.status)}</strong>
                    <span>{t.overview.status}</span>
                  </div>
                  <div className="metric">
                    <strong>{analysis.item_count}</strong>
                    <span>{t.overview.items}</span>
                  </div>
                  <div className="metric">
                    <strong>{analysis.warnings.length}</strong>
                    <span>{t.overview.warnings}</span>
                  </div>
                </div>
              </>
            )}
            <button className="button button-primary" type="button" onClick={() => void runAnalysis()}>
              {t.overview.analyze}
            </button>
          </>
        )}
      </section>
    </section>
  );
}
