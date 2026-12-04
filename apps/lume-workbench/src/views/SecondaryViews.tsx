import { useState } from "react";
import { Check, Download, ShieldAlert, X } from "lucide-react";
import { formatBytes } from "../lib/filter";
import type { NativeImportInput } from "../lib/native";
import type { SecondaryViewProps } from "./props";
import { statusLabel, useDictionary } from "../i18n";
import { NativeAuditView } from "./NativeAuditView";

export function SecondaryView(
  props: SecondaryViewProps & { view: "overview" | "evidence" | "detections" | "response" | "reports" | "audit" },
) {
  if (props.dataState !== "ready") return <StateView state={props.dataState} onRetry={props.onRetry} />;
  switch (props.view) {
    case "overview":
      return <Overview {...props} />;
    case "evidence":
      return <Evidence {...props} />;
    case "detections":
      return <Detections {...props} />;
    case "response":
      return <Response {...props} />;
    case "reports":
      return <Reports {...props} />;
    case "audit":
      return <Audit {...props} />;
  }
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="view-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  );
}

function StateView({ state, onRetry }: { state: string; onRetry: () => void }) {
  const t = useDictionary();
  return (
    <div className="state-block">
      <h1>
        {state === "loading"
          ? t.dataState.loadingHeading
          : state === "error"
            ? t.dataState.errorDemoHeading
            : t.dataState.emptyHeading}
      </h1>
      <p>
        {state === "loading" ? t.dataState.loadingDemo : state === "error" ? t.dataState.errorDemo : t.dataState.empty}
      </p>
      {state !== "loading" && (
        <button className="button button-primary" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}

function Overview(props: SecondaryViewProps) {
  const t = useDictionary();
  const pending = props.candidates.filter((item) => item.status === "PENDING");
  return (
    <section className="view overview-view">
      <Header title={t.overview.title} subtitle={t.overview.subtitle} />
      <div className="metric-strip">
        <div className="metric">
          <strong>{pending.length}</strong>
          <span>{t.overview.pendingCandidates}</span>
        </div>
        <div className="metric">
          <strong>{props.events.length}</strong>
          <span>{t.overview.normalizedEvents}</span>
        </div>
        <div className="metric">
          <strong>{props.evidence.length}</strong>
          <span>{t.overview.preservedSources}</span>
        </div>
      </div>
      <div className="split-panel">
        <section className="panel">
          <div className="panel-header">
            <h2>{t.overview.reviewFirst}</h2>
            <span className="row-meta">{t.overview.reviewScope(Math.min(4, pending.length), pending.length)}</span>
          </div>
          {pending.slice(0, 4).map((candidate) => (
            <div className="list-row" key={candidate.id}>
              <span className={`status-badge severity-${candidate.severity}`}>
                {statusLabel(t, candidate.severity)}
              </span>
              <div>
                <strong>{candidate.title}</strong>
                <p>
                  {t.overview.candidateMeta(
                    candidate.ruleId,
                    candidate.techniqueId,
                    statusLabel(t, candidate.confidence),
                  )}
                </p>
              </div>
              <button className="button button-secondary" onClick={() => props.onNavigate("detections")}>
                {t.overview.review}
              </button>
            </div>
          ))}
        </section>
        <section className="panel">
          <div className="panel-header">
            <h2>{t.overview.investigationState}</h2>
          </div>
          <div className="notice notice-warning">
            <ShieldAlert size={18} aria-hidden="true" />
            <p>{t.overview.rulesWarning}</p>
          </div>
          <div className="list-row">
            <div>
              <strong>{t.overview.missingSource}</strong>
              <p>{t.overview.missingSourceNote}</p>
            </div>
          </div>
          <button className="button button-secondary" onClick={() => props.onNavigate("response")}>
            {t.overview.openResponsePlan}
          </button>
        </section>
      </div>
    </section>
  );
}

function Evidence(props: SecondaryViewProps) {
  const t = useDictionary();
  const real = props.native?.available === true;
  return (
    <section className="view evidence-view">
      <Header title={t.evidence.title} subtitle={real ? t.evidence.realSubtitle : t.evidence.demoSubtitle} />
      {real ? (
        <>
          <div className="notice">{t.evidence.realScope}</div>
          <NativeImportForm busy={props.native!.busy} error={props.native!.error} onImport={props.native!.onImport} />
        </>
      ) : (
        <div className="notice">{props.native ? t.evidence.backendMissing : t.evidence.notConnected}</div>
      )}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t.evidence.artifact}</th>
              <th>{t.evidence.format}</th>
              <th>{t.evidence.events}</th>
              <th>{t.evidence.size}</th>
              <th>
                {t.evidence.custody}
                {real ? t.evidence.custodyRecorded : t.evidence.custodyDemo}
              </th>
              <th>
                {t.evidence.sha256}
                {real ? "" : t.evidence.custodyDemo}
              </th>
              <th>{t.evidence.action}</th>
            </tr>
          </thead>
          <tbody>
            {props.evidence.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.originalFilename}</strong>
                  <span className="row-meta">
                    {item.id} · {item.source}
                  </span>
                </td>
                <td>{item.format}</td>
                <td className="mono">{item.eventCount}</td>
                <td>{formatBytes(item.sizeBytes)}</td>
                <td>
                  <span className="status-badge severity-INFO">
                    {statusLabel(t, item.custody)}
                    {real ? "" : ` / ${statusLabel(t, "DEMO")}`}
                  </span>
                </td>
                <td className="mono hash">{item.sha256.slice(0, 12)}…</td>
                <td>
                  <button
                    className="button button-secondary"
                    onClick={() =>
                      props.onDownload(
                        `${item.id}-${real ? "metadata" : "manifest-demo"}.json`,
                        JSON.stringify(item, null, 2),
                      )
                    }
                  >
                    <Download size={14} aria-hidden="true" />
                    {real ? t.evidence.metadata : t.evidence.manifest}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function NativeImportForm({
  busy,
  error,
  onImport,
}: {
  busy: boolean;
  error: string;
  onImport: (input: NativeImportInput) => Promise<boolean>;
}) {
  const [path, setPath] = useState("");
  const [source, setSource] = useState("");
  const [providedBy, setProvidedBy] = useState("");
  const [collectionMethod, setCollectionMethod] = useState("");
  const [authorizationReference, setAuthorizationReference] = useState("");
  const [containsPersonalData, setContainsPersonalData] = useState(false);
  const t = useDictionary();
  return (
    <form
      className="panel inline-form native-import-form"
      aria-label={t.evidence.importForm}
      onSubmit={(event) => {
        event.preventDefault();
        void onImport({
          path: path.trim(),
          source,
          providedBy,
          collectionMethod,
          authorizationReference,
          containsPersonalData,
        });
      }}
    >
      <div>
        <h2>{t.evidence.importTitle}</h2>
        <p>{t.evidence.importHint}</p>
      </div>
      <label className="field">
        <span className="field-label">{t.evidence.importPath}</span>
        <input
          className="field-input"
          required
          disabled={busy}
          value={path}
          onChange={(event) => setPath(event.target.value)}
          placeholder={t.evidence.importPathPlaceholder}
          autoComplete="off"
        />
      </label>
      <div className="form-grid">
        <label className="field">
          <span className="field-label">{t.evidence.declaredSource}</span>
          <input
            className="field-input"
            disabled={busy}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder={t.evidence.declaredSourcePlaceholder}
          />
        </label>
        <label className="field">
          <span className="field-label">{t.evidence.providedBy}</span>
          <input
            className="field-input"
            disabled={busy}
            value={providedBy}
            onChange={(event) => setProvidedBy(event.target.value)}
            placeholder={t.evidence.providedByPlaceholder}
          />
        </label>
      </div>
      <label className="field">
        <span className="field-label">{t.evidence.collectionMethod}</span>
        <textarea
          className="field-textarea"
          rows={2}
          disabled={busy}
          value={collectionMethod}
          onChange={(event) => setCollectionMethod(event.target.value)}
          placeholder={t.evidence.collectionMethodPlaceholder}
        />
      </label>
      <label className="field">
        <span className="field-label">{t.evidence.authorizationReference}</span>
        <input
          className="field-input"
          disabled={busy}
          value={authorizationReference}
          onChange={(event) => setAuthorizationReference(event.target.value)}
          placeholder={t.evidence.authorizationReferencePlaceholder}
        />
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          disabled={busy}
          checked={containsPersonalData}
          onChange={(event) => setContainsPersonalData(event.target.checked)}
        />
        {t.evidence.containsPersonalData}
      </label>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary" type="submit" disabled={busy || !path.trim()}>
        {busy ? t.evidence.importing : t.evidence.importAction}
      </button>
    </form>
  );
}

function Detections(props: SecondaryViewProps) {
  const [confirmationReasons, setConfirmationReasons] = useState<Record<string, string>>({});
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const visibleCandidates = props.relatedEvent
    ? props.candidates.filter((candidate) => props.relatedEvent!.candidateIds.includes(candidate.id))
    : props.candidates;
  const t = useDictionary();
  return (
    <section className="view">
      <Header title={t.detections.title} subtitle={t.detections.subtitle} />
      {props.relatedEvent && (
        <div className="notice candidate-context">
          <p>{t.detections.context(props.relatedEvent.id, props.relatedEvent.summary)}</p>
          <button type="button" className="button button-secondary" onClick={() => props.onNavigate("detections")}>
            {t.detections.clearContext}
          </button>
        </div>
      )}
      {visibleCandidates.map((candidate) => (
        <article className="panel candidate" data-candidate-id={candidate.id} key={candidate.id}>
          <div className="candidate-head">
            <div>
              <span className={`status-badge severity-${candidate.severity}`}>
                {statusLabel(t, candidate.severity)}
              </span>
              <h2>{candidate.title}</h2>
              <p className="mono">
                {candidate.ruleId} v{candidate.ruleVersion} · {candidate.techniqueId} · {candidate.tactic}
              </p>
            </div>
            <span className="tag">{statusLabel(t, candidate.status)}</span>
          </div>
          <p>{candidate.description}</p>
          <p className="notice notice-warning">
            <strong>{t.detections.limitation}:</strong> {candidate.limitations}
          </p>
          <div className="row-meta">
            {t.detections.sourceEvents(candidate.eventRefs.length)} · {candidate.firstSeen.slice(0, 10)} ·{" "}
            {t.detections.rulesVersion(candidate.ruleSetVersion)}
          </div>
          <div className="related-event-links" aria-label={t.detections.relatedRecords}>
            {candidate.eventRefs.map((reference) => {
              const related = props.events.find((event) => event.rawReference === reference);
              return related ? (
                <button
                  type="button"
                  className="event-ref-link mono"
                  key={reference}
                  aria-label={t.detections.openRecord(reference)}
                  onClick={() => props.onSelectEvent(related)}
                >
                  {reference}
                </button>
              ) : (
                <span className="mono" key={reference}>
                  {reference}
                </span>
              );
            })}
          </div>
          {candidate.status === "PENDING" ? (
            <div className="inline-form">
              <div className="decision-grid">
                <div className="decision-option">
                  <label className="field">
                    <span className="field-label">{t.detections.confirmationReason}</span>
                    <textarea
                      className="field-textarea"
                      rows={2}
                      value={confirmationReasons[candidate.id] ?? ""}
                      onChange={(event) =>
                        setConfirmationReasons((current) => ({ ...current, [candidate.id]: event.target.value }))
                      }
                      placeholder={t.detections.confirmationReasonPlaceholder}
                    />
                  </label>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={!confirmationReasons[candidate.id]?.trim()}
                    onClick={() =>
                      props.onCandidateDecision(candidate.id, "CONFIRMED", confirmationReasons[candidate.id] ?? "")
                    }
                  >
                    <Check size={15} aria-hidden="true" />
                    {t.detections.confirmCandidate}
                  </button>
                </div>
                <div className="decision-option">
                  <label className="field">
                    <span className="field-label">{t.detections.rejectionReason}</span>
                    <textarea
                      className="field-textarea"
                      rows={2}
                      value={rejectionReasons[candidate.id] ?? ""}
                      onChange={(event) =>
                        setRejectionReasons((current) => ({ ...current, [candidate.id]: event.target.value }))
                      }
                      placeholder={t.detections.rejectionReasonPlaceholder}
                    />
                  </label>
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={!rejectionReasons[candidate.id]?.trim()}
                    onClick={() =>
                      props.onCandidateDecision(candidate.id, "REJECTED", rejectionReasons[candidate.id] ?? "")
                    }
                  >
                    <X size={15} aria-hidden="true" />
                    {t.detections.rejectCandidate}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="notice">
              {t.detections.decidedRecorded(statusLabel(t, candidate.status))}{" "}
              {props.decisionReasons[candidate.id]
                ? t.detections.decisionReasonStored(props.decisionReasons[candidate.id] ?? "")
                : t.detections.decisionMissing}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

function Response(props: SecondaryViewProps) {
  const t = useDictionary();
  return (
    <section className="view">
      <Header title={t.response.title} subtitle={t.response.subtitle} />
      <div className="panel workflow-list">
        {props.responseItems.map((item) => (
          <div className="list-row" key={item.id}>
            <span className="tag">{item.priority}</span>
            <div>
              <strong>{item.action}</strong>
              <p>
                {item.domain} · {item.owner}
              </p>
              <p className="row-meta">
                {t.response.verify}: {item.verification}
              </p>
            </div>
            <label>
              {t.response.state}
              <select
                className="field-select"
                value={item.state}
                onChange={(event) => {
                  props.onResponseChange(item.id, event.target.value as typeof item.state);
                  props.onNotify(t.response.stateChanged(item.id));
                }}
              >
                <option value="NOT_VERIFIED">{statusLabel(t, "NOT_VERIFIED")}</option>
                <option value="IN_PROGRESS">{statusLabel(t, "IN_PROGRESS")}</option>
                <option value="VERIFIED">{statusLabel(t, "VERIFIED")}</option>
              </select>
            </label>
          </div>
        ))}
      </div>
    </section>
  );
}

function Reports(props: SecondaryViewProps) {
  const t = useDictionary();
  return (
    <section className="view reports-view">
      <Header title={t.reports.title} subtitle={t.reports.subtitle} />
      <div className="notice notice-warning">{t.reports.warning}</div>
      <div className="panel workflow-list">
        {props.deliverables.map((item) => (
          <div className="list-row" key={item.id}>
            <span className="tag">{item.format}</span>
            <div>
              <strong>{item.title}</strong>
              <p>
                {formatBytes(item.sizeBytes)} · {statusLabel(t, item.status)} · hash {statusLabel(t, "DEMO")}{" "}
                {item.sha256.slice(0, 10)}…
              </p>
            </div>
            <button
              className="button button-secondary"
              onClick={() =>
                props.onDownload(
                  `${item.id}-demo.txt`,
                  t.reports.downloadBody(item.title, JSON.stringify(item, null, 2)),
                )
              }
            >
              <Download size={15} aria-hidden="true" />
              {t.reports.downloadPreview}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Audit(props: SecondaryViewProps) {
  const t = useDictionary();
  if (props.native?.available)
    return <NativeAuditView evidence={props.evidence} onDownload={props.onDownload} onNotify={props.onNotify} />;
  return (
    <section className="view">
      <Header title={t.audit.title} subtitle={t.audit.subtitle} />
      <div className="button-row">
        <button className="button button-primary" onClick={() => props.onNotify(t.audit.chainVerified)}>
          {t.audit.verifyChain}
        </button>
        <button
          className="button button-secondary"
          onClick={() => props.onDownload("lume-audit-demo.json", JSON.stringify(props.auditEntries, null, 2))}
        >
          <Download size={15} aria-hidden="true" />
          {t.audit.exportTrail}
        </button>
      </div>
      <div className="panel">
        <ol className="provenance">
          {props.auditEntries.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.action}</strong>
              <span>
                {entry.timestamp} · {entry.actor}
              </span>
              <span className="mono">{entry.hash}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
