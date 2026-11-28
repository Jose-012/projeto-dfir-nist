import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Bookmark, Copy } from "lucide-react";
import type { TimelineEvent, ViewId } from "../types";

const TABS = [
  ["details", "Detalhes"],
  ["fields", "Campos"],
  ["provenance", "Proveniência"],
] as const;

type InspectorTab = typeof TABS[number][0];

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

  async function copyIdentifier() {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API indisponível");
      await navigator.clipboard.writeText(event.rawReference);
      props.onNotify("Identificador copiado.");
    } catch {
      props.onNotify("Não foi possível copiar. Selecione o identificador e copie manualmente.");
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
    setActiveTab(TABS[next][0]);
    tabRefs.current[next]?.focus();
  }

  return <>
    {showHeader && <div className="inspector-head"><div><h2>Evento selecionado</h2><span className="record-id">{event.id}</span></div></div>}
    <div className="inspector-record">
      <div><span>REGISTRO DE ORIGEM</span><strong className="mono">{event.rawReference}</strong></div>
      <button type="button" className="icon-button" aria-label="Copiar identificador do evento" onClick={() => { void copyIdentifier(); }}><Copy size={16} aria-hidden="true" /></button>
    </div>
    <div className="inspector-route"><span>EVIDÊNCIA</span><strong>{event.evidenceId}</strong><span>NORMALIZAÇÃO</span><strong>{event.normalizationStatus}</strong></div>
    <div className="tabs" role="tablist" aria-label="Detalhes do evento">{TABS.map(([tabId, label], index) => <button
      type="button"
      key={tabId}
      ref={(element) => { tabRefs.current[index] = element; }}
      id={`${id}-tab-${tabId}`}
      role="tab"
      aria-selected={activeTab === tabId}
      aria-controls={`${id}-panel-${tabId}`}
      tabIndex={activeTab === tabId ? 0 : -1}
      className={activeTab === tabId ? "tab is-active" : "tab"}
      onClick={() => setActiveTab(tabId)}
      onKeyDown={(keyboardEvent) => moveTab(keyboardEvent, index)}
    >{label}</button>)}</div>
    <div className="inspector-content" role="tabpanel" id={`${id}-panel-${activeTab}`} aria-labelledby={`${id}-tab-${activeTab}`} tabIndex={0}>
      {activeTab === "details" && <><h3>{event.summary}</h3><dl className="detail-list">{[["Timestamp", event.timestamp], ["Event ID", event.eventId], ["Canal", event.channel], ["Host", event.host], ["Conta", event.account], ["Origem IP", event.sourceIp ?? "Não registrada"], ["Processo", event.process ?? "Não registrado"], ["Parser", event.parser]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{event.commandLine && <pre className="code-block">{event.commandLine}</pre>}</>}
      {activeTab === "fields" && <dl className="detail-list">{Object.entries(event.fields).map(([key, value]) => <div key={key}><dt>{key}</dt><dd className="mono">{String(value)}</dd></div>)}</dl>}
      {activeTab === "provenance" && <ol className="provenance"><li><strong>Artefato original</strong><span>{event.evidenceId} · {event.sourceType}</span></li><li><strong>Evento normalizado</strong><span>{event.rawReference} · {event.parser}</span></li><li><strong>Candidatos relacionados</strong><span>{event.candidateIds.length} hipóteses, nenhuma conclusão automática</span></li></ol>}
    </div>
    <div className="inspector-actions">{event.candidateIds.length > 0 && <button type="button" className="button button-primary" onClick={() => props.onNavigate("detections")}>Revisar {event.candidateIds.length} candidato(s)</button>}<button type="button" className="button button-secondary" onClick={() => props.onToggleBookmark(event.id)}><Bookmark size={15} aria-hidden="true" />{bookmarked ? "Remover bookmark" : "Salvar evento"}</button></div>
  </>;
}
