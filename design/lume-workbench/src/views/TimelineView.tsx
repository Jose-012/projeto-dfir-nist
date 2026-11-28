import { useMemo, useState } from "react";
import { Bookmark, Copy, Download, Save, Search } from "lucide-react";
import { filterEvents, eventTime, validateFilter } from "../lib/filter";
import { usePersistentState } from "../hooks/usePersistentState";
import { Modal } from "../components/Modal";
import type { Channel, DataState, DetectionCandidate, SavedView, Severity, TimelineEvent, ViewId } from "../types";

interface TimelineProps {
  events: TimelineEvent[];
  candidates: DetectionCandidate[];
  bookmarks: Set<string>;
  selectedEvent: TimelineEvent;
  dataState: DataState;
  bookmarksOnly?: boolean;
  onToggleBookmark: (id: string) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onRetry: () => void;
  onNavigate: (view: ViewId) => void;
  onNotify: (message: string) => void;
}

export function TimelineView(props: TimelineProps) {
  const { events, bookmarks, selectedEvent, bookmarksOnly = false } = props;
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [severity, setSeverity] = useState<"ALL" | Severity>("ALL");
  const [channel, setChannel] = useState<"ALL" | Channel>("ALL");
  const [appliedSeverity, setAppliedSeverity] = useState<"ALL" | Severity>("ALL");
  const [appliedChannel, setAppliedChannel] = useState<"ALL" | Channel>("ALL");
  const [filterError, setFilterError] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [savedViews, setSavedViews] = usePersistentState<SavedView[]>("lume-demo-saved-views", []);
  const [inspectorTab, setInspectorTab] = useState<"details" | "fields" | "provenance">("details");
  const visible = useMemo(() => filterEvents(bookmarksOnly ? events.filter((event) => bookmarks.has(event.id)) : events, appliedQuery, appliedSeverity, appliedChannel), [events, bookmarks, bookmarksOnly, appliedQuery, appliedSeverity, appliedChannel]);

  function apply() {
    const validation = validateFilter(query);
    if (validation) {
      setFilterError(validation);
      return;
    }
    setAppliedQuery(query);
    setAppliedSeverity(severity);
    setAppliedChannel(channel);
    setFilterError("");
  }

  async function copyIdentifier() {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API indisponível");
      await navigator.clipboard.writeText(selectedEvent.rawReference);
      props.onNotify("Identificador copiado.");
    } catch {
      props.onNotify("Não foi possível copiar. Selecione o identificador e copie manualmente.");
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(visible, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "lume-eventos-demo.json";
    anchor.click();
    URL.revokeObjectURL(url);
    props.onNotify(`${visible.length} eventos DEMO exportados.`);
  }

  return (
    <div className="work-area">
      <section className="workspace" aria-labelledby="timeline-title">
        <header className="view-header">
          <div>
            <h1 id="timeline-title">{bookmarksOnly ? "Bookmarks de eventos" : "Timeline de eventos"}</h1>
            <p>{visible.length} de {bookmarksOnly ? bookmarks.size : events.length} eventos sintéticos, ordenados em UTC.</p>
          </div>
          <div className="button-row">
            <button className="button button-secondary" type="button" onClick={() => setSaveOpen(true)}><Save size={15} aria-hidden="true" />Salvar vista</button>
            <button className="button button-secondary" type="button" onClick={exportJson}><Download size={15} aria-hidden="true" />Exportar JSON</button>
          </div>
        </header>
        <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); apply(); }}>
          <label className="filter-search">
            <span>Filtrar eventos</span>
            <div><Search size={15} aria-hidden="true" /><input value={query} onChange={(event) => { setQuery(event.target.value); setFilterError(""); }} placeholder="event_id:4624 ou texto livre" /></div>
          </label>
          <label><span>Gravidade</span><select value={severity} onChange={(event) => { setSeverity(event.target.value as "ALL" | Severity); setFilterError(""); }}><option value="ALL">Todas</option><option>HIGH</option><option>MEDIUM</option><option>LOW</option><option>INFO</option></select></label>
          <label><span>Canal</span><select value={channel} onChange={(event) => { setChannel(event.target.value as "ALL" | Channel); setFilterError(""); }}><option value="ALL">Todos</option><option>Security</option><option>PowerShell</option><option>JSONL</option><option>System</option><option>Sysmon</option></select></label>
          <button className="button button-primary" type="submit">Aplicar filtro</button>
          {savedViews.length > 0 && <label><span>Vistas salvas</span><select defaultValue="" onChange={(event) => {
            const saved = savedViews.find((item) => item.id === event.target.value);
            if (saved) { setQuery(saved.query); setAppliedQuery(saved.query); setSeverity(saved.severity); setAppliedSeverity(saved.severity); setChannel(saved.channel); setAppliedChannel(saved.channel); setFilterError(""); }
          }}><option value="">Aplicar…</option>{savedViews.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        </form>
        {filterError && <p className="notice notice-error" role="alert">{filterError} Os resultados do último filtro válido foram preservados.</p>}
        {props.dataState !== "ready" ? <DataPanel state={props.dataState} onRetry={props.onRetry} /> : visible.length === 0 ? (
          <div className="state-block"><h2>Nenhum evento encontrado</h2><p>Ajuste ou limpe o filtro para rever os eventos DEMO.</p><button className="button button-secondary" onClick={() => { setQuery(""); setAppliedQuery(""); setSeverity("ALL"); setAppliedSeverity("ALL"); setChannel("ALL"); setAppliedChannel("ALL"); setFilterError(""); }}>Limpar filtro</button></div>
        ) : (
          <div className="table-scroll">
            <table className="data-table event-table">
              <thead><tr><th>Horário UTC</th><th>Evento</th><th>Canal</th><th>Origem</th><th>Descrição</th><th>Estado<span className="sr-only">Filtro atual: {appliedQuery}</span></th><th><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>{visible.map((event) => (
                <tr key={event.id} className={selectedEvent.id === event.id ? "is-selected" : ""} onClick={() => props.onSelectEvent(event)}>
                  <td className="mono route-cell"><span className="route-node" aria-hidden="true" />{eventTime(event.timestamp)}</td>
                  <td className="mono">{event.eventId}<span className="record-id">#{event.recordId}</span></td>
                  <td>{event.channel}</td><td>{event.host}</td>
                  <td><button className="row-select" onClick={() => props.onSelectEvent(event)}>{event.summary}</button><span className="row-meta">{event.account}{event.process ? ` · ${event.process}` : ""}</span></td>
                  <td><span className={`status-badge severity-${event.severity}`}>{event.severity}</span></td>
                  <td><button className="icon-button" aria-label={`${bookmarks.has(event.id) ? "Remover bookmark de" : "Marcar evento"} ${event.rawReference}`} onClick={(click) => { click.stopPropagation(); props.onToggleBookmark(event.id); }}><Bookmark size={16} fill={bookmarks.has(event.id) ? "currentColor" : "none"} aria-hidden="true" /></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <aside className="inspector" aria-label="Inspetor do evento selecionado">
        <div className="inspector-head"><div><h2>Evento selecionado</h2><span className="record-id">{selectedEvent.rawReference}</span></div><button className="icon-button" aria-label="Copiar identificador do evento" onClick={() => { void copyIdentifier(); }}><Copy size={16} aria-hidden="true" /></button></div>
        <div className="inspector-route"><span>EVIDÊNCIA</span><strong>{selectedEvent.evidenceId}</strong><span>NORMALIZAÇÃO</span><strong>{selectedEvent.normalizationStatus}</strong></div>
        <div className="tabs" role="tablist" aria-label="Detalhes do evento">{[["details", "Detalhes"], ["fields", "Campos"], ["provenance", "Proveniência"]].map(([id, label]) => <button key={id} role="tab" aria-selected={inspectorTab === id} className={inspectorTab === id ? "tab is-active" : "tab"} onClick={() => setInspectorTab(id as typeof inspectorTab)}>{label}</button>)}</div>
        <div className="inspector-content">
          {inspectorTab === "details" && <><h3>{selectedEvent.summary}</h3><dl className="detail-list">{[["Timestamp", selectedEvent.timestamp], ["Event ID", selectedEvent.eventId], ["Canal", selectedEvent.channel], ["Host", selectedEvent.host], ["Conta", selectedEvent.account], ["Origem IP", selectedEvent.sourceIp ?? "Não registrada"], ["Processo", selectedEvent.process ?? "Não registrado"], ["Parser", selectedEvent.parser]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{selectedEvent.commandLine && <pre className="code-block">{selectedEvent.commandLine}</pre>}</>}
          {inspectorTab === "fields" && <dl className="detail-list">{Object.entries(selectedEvent.fields).map(([key, value]) => <div key={key}><dt>{key}</dt><dd className="mono">{String(value)}</dd></div>)}</dl>}
          {inspectorTab === "provenance" && <ol className="provenance"><li><strong>Artefato original</strong><span>{selectedEvent.evidenceId} · {selectedEvent.sourceType}</span></li><li><strong>Evento normalizado</strong><span>{selectedEvent.rawReference} · {selectedEvent.parser}</span></li><li><strong>Candidatos relacionados</strong><span>{selectedEvent.candidateIds.length} hipóteses, nenhuma conclusão automática</span></li></ol>}
        </div>
        <div className="inspector-actions">{selectedEvent.candidateIds.length > 0 && <button className="button button-primary" onClick={() => props.onNavigate("detections")}>Revisar {selectedEvent.candidateIds.length} candidato(s)</button>}<button className="button button-secondary" onClick={() => props.onToggleBookmark(selectedEvent.id)}><Bookmark size={15} aria-hidden="true" />{bookmarks.has(selectedEvent.id) ? "Remover bookmark" : "Salvar evento"}</button></div>
      </aside>
      {saveOpen && <Modal title="Salvar vista filtrada" onClose={() => setSaveOpen(false)}><form className="inline-form" onSubmit={(event) => {
        event.preventDefault();
        const saved: SavedView = { id: crypto.randomUUID(), name: viewName.trim(), query: appliedQuery, severity: appliedSeverity, channel: appliedChannel };
        setSavedViews((current) => [...current, saved]);
        setViewName(""); setSaveOpen(false); props.onNotify("Vista DEMO salva neste navegador.");
      }}><label className="field"><span className="field-label">Nome da vista</span><input className="field-input" required autoFocus value={viewName} onChange={(event) => setViewName(event.target.value)} placeholder="Ex.: autenticação externa" /></label><p className="view-subtitle">Escopo: {appliedQuery || "todos os eventos"} · {appliedSeverity} · {appliedChannel}</p><button className="button button-primary" disabled={!viewName.trim()} type="submit">Salvar vista</button></form></Modal>}
    </div>
  );
}

function DataPanel({ state, onRetry }: { state: DataState; onRetry: () => void }) {
  return <div className="state-block"><h2>{state === "loading" ? "Carregando eventos" : state === "error" ? "Falha ao carregar a fonte DEMO" : "Nenhum dado"}</h2><p>{state === "loading" ? "Lendo a visão local sem contatar o engine." : state === "error" ? "Tente novamente para restaurar o conjunto sintético." : "Este estado representa uma fonte sem registros."}</p>{state !== "loading" && <button className="button button-primary" onClick={onRetry}>Tentar novamente</button>}</div>;
}
