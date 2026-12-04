import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Bookmark, Copy } from "lucide-react";
import type { TimelineEvent, ViewId } from "../types";
import { statusLabel, useDictionary } from "../i18n";

const TABS = [
  ["details", "details"],
  ["fields", "fields"],
  ["provenance", "provenance"],
] as const;

type InspectorTab = (typeof TABS)[number][0];

/**
 * Chaves do inspector que nomeiam uma linha de detalhe. O tipo vem da seção
 * `inspector` do dicionário, então um label novo em PT-BR exige paridade em
 * English antes de compilar.
 */
type DetailFieldKey = "timestamp" | "eventId" | "channel" | "host" | "account" | "sourceIp" | "process" | "parser";

interface EventInspectorProps {
  event: TimelineEvent;
  bookmarked: boolean;
  showHeader?: boolean;
  onToggleBookmark: (id: string) => void;
  onNavigate: (view: ViewId) => void;
  onNotify: (message: string) => void;
}

export function EventInspector({ event, bookmarked, showHeader = true, ...props }: EventInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>("details");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const t = useDictionary();
  const tabLabels: Record<InspectorTab, string> = {
    details: t.inspector.details,
    fields: t.inspector.fields,
    provenance: t.inspector.provenance,
  };
  const detailFields: Array<[DetailFieldKey, string | number]> = [
    ["timestamp", event.timestamp],
    ["eventId", event.eventId],
    ["channel", event.channel],
    ["host", event.host],
    ["account", event.account],
    ["sourceIp", event.sourceIp ?? t.inspector.notRecorded],
    ["process", event.process ?? t.inspector.notRecordedProcess],
    ["parser", event.parser],
  ];
  const reviewLabel = event.candidateIds.length > 0 ? t.inspector.reviewCandidates(event.candidateIds.length) : null;
  const bookmarkLabel = bookmarked ? t.inspector.unbookmark : t.inspector.bookmark;

  async function copyIdentifier() {
    try {
      if (!navigator.clipboard) throw new Error(t.inspector.clipboardUnavailable);
      await navigator.clipboard.writeText(event.rawReference);
      props.onNotify(t.inspector.copied);
    } catch {
      props.onNotify(t.inspector.copyFailed);
    }
  }

  function moveTab(keyboardEvent: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (keyboardEvent.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (keyboardEvent.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (keyboardEvent.key === "Home") next = 0;
    else if (keyboardEvent.key === "End") next = TABS.length - 1;
    else return;
    keyboardEvent.preventDefault();
    const tab = TABS[next];
    if (!tab) return;
    setActiveTab(tab[0]);
    tabRefs.current[next]?.focus();
  }

  return (
    <>
      {showHeader && (
        <div className="inspector-head">
          <div>
            <h2>{t.inspector.selectedEvent}</h2>
            <span className="record-id">{event.id}</span>
          </div>
        </div>
      )}
      <div className="inspector-record">
        <div>
          <span>{t.inspector.sourceRecord}</span>
          <strong className="mono">{event.rawReference}</strong>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t.inspector.copyIdentifier}
          onClick={() => {
            void copyIdentifier();
          }}
        >
          <Copy size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="inspector-route">
        <span>{t.inspector.evidence}</span>
        <strong>{event.evidenceId}</strong>
        <span>{t.inspector.normalization}</span>
        <strong>{statusLabel(t, event.normalizationStatus)}</strong>
      </div>
      <div className="tabs" role="tablist" aria-label={t.inspector.tabsLabel}>
        {TABS.map(([tabId], index) => (
          <button
            type="button"
            key={tabId}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            id={`${id}-tab-${tabId}`}
            role="tab"
            aria-selected={activeTab === tabId}
            aria-controls={`${id}-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            className={activeTab === tabId ? "tab is-active" : "tab"}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(keyboardEvent) => moveTab(keyboardEvent, index)}
          >
            {tabLabels[tabId]}
          </button>
        ))}
      </div>
      <div
        className="inspector-content"
        role="tabpanel"
        id={`${id}-panel-${activeTab}`}
        aria-labelledby={`${id}-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "details" && (
          <>
            <h3>{event.summary}</h3>
            <dl className="detail-list">
              {detailFields.map(([key, value]) => (
                <div key={key}>
                  <dt>{t.inspector[key]}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {event.commandLine && <pre className="code-block">{event.commandLine}</pre>}
          </>
        )}
        {activeTab === "fields" && (
          <dl className="detail-list">
            {Object.entries(event.fields).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd className="mono">{String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        {activeTab === "provenance" && (
          <ol className="provenance">
            <li>
              <strong>{t.inspector.provenanceLabels.artifact}</strong>
              <span>
                {event.evidenceId} · {event.sourceType}
              </span>
            </li>
            <li>
              <strong>{t.inspector.provenanceLabels.normalized}</strong>
              <span>
                {event.rawReference} · {event.parser}
              </span>
            </li>
            <li>
              <strong>{t.inspector.provenanceLabels.candidates}</strong>
              <span>{t.inspector.provenanceCandidates(event.candidateIds.length)}</span>
            </li>
          </ol>
        )}
      </div>
      <div className="inspector-actions">
        {reviewLabel != null && (
          <button type="button" className="button button-primary" onClick={() => props.onNavigate("detections")}>
            {reviewLabel}
          </button>
        )}
        <button type="button" className="button button-secondary" onClick={() => props.onToggleBookmark(event.id)}>
          <Bookmark size={15} aria-hidden="true" />
          {bookmarkLabel}
        </button>
      </div>
    </>
  );
}
