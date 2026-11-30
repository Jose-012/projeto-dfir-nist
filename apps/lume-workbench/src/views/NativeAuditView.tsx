import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useDictionary } from "../i18n";
import {
  getNativeAuditEvents,
  getNativeCustodyVerification,
  nativeErrorMessage,
  type NativeAuditEvent,
  type NativeCustodyVerification,
} from "../lib/native";
import type { DataState, EvidenceItem } from "../types";

interface NativeAuditViewProps {
  evidence: EvidenceItem[];
  onDownload: (filename: string, content: string) => void;
  onNotify: (message: string) => void;
}

export function NativeAuditView({ evidence, onDownload, onNotify }: NativeAuditViewProps) {
  const t = useDictionary();
  const [selectedEvidence, setSelectedEvidence] = useState("");
  const activeEvidence = evidence.some((item) => item.id === selectedEvidence)
    ? selectedEvidence
    : (evidence[0]?.id ?? "");

  return (
    <section className="view native-audit-view">
      <header className="view-header">
        <div>
          <h1>{t.audit.realTitle}</h1>
          <p>{t.audit.realSubtitle}</p>
        </div>
      </header>
      <div className="notice">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>{t.audit.realScope}</p>
      </div>
      <label className="field custody-selector">
        <span className="field-label">{t.audit.evidenceSelector}</span>
        <select
          className="field-select"
          value={activeEvidence}
          disabled={evidence.length === 0}
          onChange={(event) => setSelectedEvidence(event.target.value)}
        >
          {evidence.map((item) => (
            <option key={item.id} value={item.id}>
              {item.originalFilename} · {item.id}
            </option>
          ))}
        </select>
      </label>
      {activeEvidence ? (
        <NativeCustodyPanel
          key={activeEvidence}
          evidenceId={activeEvidence}
          onDownload={onDownload}
          onNotify={onNotify}
        />
      ) : (
        <section className="panel" aria-labelledby="custody-heading">
          <div className="panel-header">
            <h2 id="custody-heading">{t.audit.custodyHeading}</h2>
          </div>
          <AuditState state="empty" kind="custody" />
        </section>
      )}
      <NativeAuditPanel onDownload={onDownload} />
    </section>
  );
}

function NativeCustodyPanel({
  evidenceId,
  onDownload,
  onNotify,
}: {
  evidenceId: string;
  onDownload: NativeAuditViewProps["onDownload"];
  onNotify: NativeAuditViewProps["onNotify"];
}) {
  const t = useDictionary();
  const dictionaryRef = useRef(t);
  const requestRef = useRef(0);
  const [result, setResult] = useState<NativeCustodyVerification>();
  const [state, setState] = useState<DataState>("loading");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    dictionaryRef.current = t;
  }, [t]);

  const load = useCallback(
    async (notify: boolean) => {
      const request = ++requestRef.current;
      try {
        const verification = await getNativeCustodyVerification(evidenceId);
        if (request !== requestRef.current) return;
        setResult(verification);
        setState("ready");
        if (notify)
          onNotify(
            verification.intact
              ? dictionaryRef.current.audit.realChainVerified
              : dictionaryRef.current.audit.realChainBroken,
          );
      } catch (cause) {
        if (request !== requestRef.current) return;
        setError(nativeErrorMessage(cause, dictionaryRef.current));
        setState((current) => (current === "ready" ? current : "error"));
      } finally {
        if (request === requestRef.current) setBusy(false);
      }
    },
    [evidenceId, onNotify],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load(false);
    });
    return () => {
      active = false;
      requestRef.current += 1;
    };
  }, [load]);

  function refresh(notify: boolean) {
    setBusy(true);
    setError("");
    void load(notify);
  }

  return (
    <section className="panel audit-panel" aria-labelledby="custody-heading" aria-busy={busy}>
      <div className="panel-header audit-panel-header">
        <div>
          <h2 id="custody-heading">{t.audit.custodyHeading}</h2>
          <p className="mono">{evidenceId}</p>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="button button-secondary"
            disabled={!result}
            onClick={() => {
              if (result) onDownload(`lume-custody-${evidenceId}.json`, JSON.stringify(result, null, 2));
            }}
          >
            <Download size={15} aria-hidden="true" />
            {t.audit.exportCustody}
          </button>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => refresh(true)}>
            <RefreshCw size={15} aria-hidden="true" />
            {busy ? t.audit.verifying : t.audit.verifyRealChain}
          </button>
        </div>
      </div>
      {error && (
        <p className="notice notice-error" role="alert">
          {t.audit.custodyLoadFailed}
          {error}
        </p>
      )}
      {state !== "ready" || !result ? (
        <AuditState state={state} kind="custody" onRetry={() => refresh(false)} />
      ) : (
        <>
          <div
            className={`notice ${result.intact ? "notice-success" : "notice-error"}`}
            role={result.intact ? "status" : "alert"}
          >
            {result.intact ? (
              <ShieldCheck size={18} aria-hidden="true" />
            ) : (
              <ShieldAlert size={18} aria-hidden="true" />
            )}
            <p>{result.intact ? t.audit.custodyIntact(result.entries.length) : t.audit.custodyBroken}</p>
          </div>
          {result.entries.length === 0 ? (
            <AuditState state="empty" kind="custody" />
          ) : (
            <ol className="provenance audit-provenance">
              {result.entries.map((entry) => (
                <li key={entry.entry_id}>
                  <div className="audit-entry-heading">
                    <strong>{entry.action}</strong>
                    <span className="tag">#{entry.sequence}</span>
                  </div>
                  <span>
                    {entry.timestamp} · {entry.actor}
                  </span>
                  <p>{entry.reason}</p>
                  <details className="audit-details">
                    <summary>{t.audit.hashAndMetadata}</summary>
                    <dl className="detail-list">
                      <div>
                        <dt>{t.audit.entryHash}</dt>
                        <dd className="mono">{entry.entry_hash}</dd>
                      </div>
                      <div>
                        <dt>{t.audit.previousHash}</dt>
                        <dd className="mono">{entry.previous_entry_hash ?? t.audit.noPreviousHash}</dd>
                      </div>
                    </dl>
                    <pre className="code-block">{JSON.stringify(entry.metadata, null, 2)}</pre>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

function NativeAuditPanel({ onDownload }: { onDownload: NativeAuditViewProps["onDownload"] }) {
  const t = useDictionary();
  const dictionaryRef = useRef(t);
  const requestRef = useRef(0);
  const [events, setEvents] = useState<NativeAuditEvent[]>([]);
  const [state, setState] = useState<DataState>("loading");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    dictionaryRef.current = t;
  }, [t]);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const records = await getNativeAuditEvents(undefined, 200);
      if (request !== requestRef.current) return;
      setEvents(records);
      setState(records.length === 0 ? "empty" : "ready");
    } catch (cause) {
      if (request !== requestRef.current) return;
      setError(nativeErrorMessage(cause, dictionaryRef.current));
      setState((current) => (current === "ready" ? current : "error"));
    } finally {
      if (request === requestRef.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load();
    });
    return () => {
      active = false;
      requestRef.current += 1;
    };
  }, [load]);

  function refresh() {
    setBusy(true);
    setError("");
    void load();
  }

  return (
    <section className="panel audit-panel" aria-labelledby="audit-heading" aria-busy={busy}>
      <div className="panel-header audit-panel-header">
        <div>
          <h2 id="audit-heading">{t.audit.auditHeading}</h2>
          {state === "ready" && <p>{t.audit.auditLimit(events.length)}</p>}
        </div>
        <div className="button-row">
          <button
            type="button"
            className="button button-secondary"
            disabled={events.length === 0}
            onClick={() => onDownload("lume-audit-real.json", JSON.stringify(events, null, 2))}
          >
            <Download size={15} aria-hidden="true" />
            {t.audit.exportTrail}
          </button>
          <button type="button" className="button button-secondary" disabled={busy} onClick={refresh}>
            <RefreshCw size={15} aria-hidden="true" />
            {busy ? t.audit.refreshing : t.audit.refreshAudit}
          </button>
        </div>
      </div>
      {error && (
        <p className="notice notice-error" role="alert">
          {t.audit.auditLoadFailed}
          {error}
        </p>
      )}
      {state !== "ready" ? (
        <AuditState state={state} kind="audit" onRetry={refresh} />
      ) : (
        <ol className="provenance audit-provenance">
          {events.map((event) => (
            <li key={event.id}>
              <div className="audit-entry-heading">
                <strong>{event.action}</strong>
                <span className="tag">#{event.sequence}</span>
              </div>
              <span>
                {event.timestamp} · {event.actor_id ?? t.audit.systemActor}
              </span>
              <p className="audit-object">
                {event.object_type} · <span className="mono">{event.object_id}</span>
              </p>
              <details className="audit-details">
                <summary>{t.audit.hashAndMetadata}</summary>
                <dl className="detail-list">
                  <div>
                    <dt>{t.audit.eventHash}</dt>
                    <dd className="mono">{event.event_hash}</dd>
                  </div>
                  {event.incident_id && (
                    <div>
                      <dt>{t.audit.incident}</dt>
                      <dd className="mono">{event.incident_id}</dd>
                    </div>
                  )}
                </dl>
                <pre className="code-block">{JSON.stringify(event.metadata, null, 2)}</pre>
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function AuditState({ state, kind, onRetry }: { state: DataState; kind: "custody" | "audit"; onRetry?: () => void }) {
  const t = useDictionary();
  const copy =
    kind === "custody"
      ? {
          loading: t.audit.loadingCustody,
          empty: t.audit.emptyCustody,
          error: t.audit.errorCustody,
        }
      : {
          loading: t.audit.loadingAudit,
          empty: t.audit.emptyAudit,
          error: t.audit.errorAudit,
        };
  const message = state === "loading" ? copy.loading : state === "error" ? copy.error : copy.empty;
  return (
    <div className="state-block state-block-inline" role={state === "error" ? "alert" : "status"}>
      <p>{message}</p>
      {state !== "loading" && onRetry && (
        <button type="button" className="button button-secondary" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}
