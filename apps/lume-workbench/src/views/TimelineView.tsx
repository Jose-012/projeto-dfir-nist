import { Fragment, useMemo, useState } from "react";
import { Bookmark, ChevronDown, ChevronRight, Download, Layers3, Save, Search, Trash2 } from "lucide-react";
import { filterEvents, eventTime, groupEventBursts, validateFilter } from "../lib/filter";
import { usePersistentState } from "../hooks/usePersistentState";
import { Modal } from "../components/Modal";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { EventInspector } from "./EventInspector";
import { EventList } from "./EventList";
import type { Channel, DataState, DetectionCandidate, SavedView, Severity, TimelineEvent, ViewId } from "../types";

interface TimelineProps {
  events: TimelineEvent[];
  candidates: DetectionCandidate[];
  bookmarks: Set<string>;
  selectedEvent?: TimelineEvent;
  dataState: DataState;
  bookmarksOnly?: boolean;
  realMode?: boolean;
  pagination?: {
    offset: number;
    limit: number;
    total: number | null;
    busy: boolean;
    onPrevious: () => void;
    onNext: () => void;
  };
  onToggleBookmark: (id: string) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onRetry: () => void;
  onNavigate: (view: ViewId) => void;
  onNotify: (message: string) => void;
}

export function TimelineView(props: TimelineProps) {
  const { events, bookmarks, selectedEvent, bookmarksOnly = false } = props;
  const compact = useMediaQuery("(max-width: 1100px)");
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
  const [activeSavedView, setActiveSavedView] = useState("");
  const [groupBursts, setGroupBursts] = useState(false);
  const [expandedBursts, setExpandedBursts] = useState<Set<string>>(new Set());
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const visible = useMemo(() => filterEvents(bookmarksOnly ? events.filter((event) => bookmarks.has(event.id)) : events, appliedQuery, appliedSeverity, appliedChannel), [events, bookmarks, bookmarksOnly, appliedQuery, appliedSeverity, appliedChannel]);
  const displayGroups = useMemo(() => groupBursts ? groupEventBursts(visible) : visible.map((event) => [event]), [visible, groupBursts]);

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

  function selectEvent(event: TimelineEvent) {
    props.onSelectEvent(event);
    if (compact) setInspectorOpen(true);
  }

  function toggleBurst(id: string) {
    setExpandedBursts((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function deleteActiveSavedView() {
    const active = savedViews.find((item) => item.id === activeSavedView);
    if (!active) return;
    setSavedViews((current) => current.filter((item) => item.id !== active.id));
    setActiveSavedView("");
    props.onNotify(`Vista DEMO ${active.name} excluída.`);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(visible, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = props.realMode ? `lume-eventos-reais-pagina-${(props.pagination?.offset ?? 0) + 1}.json` : "lume-eventos-demo.json";
    anchor.click();
    URL.revokeObjectURL(url);
    props.onNotify(props.realMode ? `${visible.length} eventos reais desta página exportados.` : `${visible.length} eventos DEMO exportados.`);
  }

  return (
    <div className="work-area">
      <section className="workspace" aria-labelledby="timeline-title">
        <header className="view-header">
          <div>
            <h1 id="timeline-title">{bookmarksOnly ? "Bookmarks de eventos" : "Timeline de eventos"}</h1>
            <p>{props.realMode
              ? `${visible.length} eventos reais nesta página${props.pagination?.total != null ? ` de ${props.pagination.total} no job` : ""} · filtros nesta página${groupBursts ? ` · ${displayGroups.length} grupos` : ""}.`
              : `${visible.length} de ${bookmarksOnly ? bookmarks.size : events.length} eventos sintéticos, ordenados em UTC${groupBursts ? ` · ${displayGroups.length} grupos` : ""}.`}</p>
          </div>
          <div className="button-row">
            <button className="button button-secondary" type="button" aria-pressed={groupBursts} onClick={() => { setGroupBursts((current) => !current); setExpandedBursts(new Set()); }}><Layers3 size={15} aria-hidden="true" />{groupBursts ? "Desagrupar rajadas" : "Agrupar rajadas"}</button>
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
          {savedViews.length > 0 && <div className="saved-view-control"><label><span>Vistas salvas</span><select value={activeSavedView} onChange={(event) => {
            setActiveSavedView(event.target.value);
            const saved = savedViews.find((item) => item.id === event.target.value);
            if (saved) { setQuery(saved.query); setAppliedQuery(saved.query); setSeverity(saved.severity); setAppliedSeverity(saved.severity); setChannel(saved.channel); setAppliedChannel(saved.channel); setFilterError(""); }
          }}><option value="">Aplicar…</option>{savedViews.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{activeSavedView && <button type="button" className="icon-button" aria-label={`Excluir vista ${savedViews.find((item) => item.id === activeSavedView)?.name ?? "selecionada"}`} onClick={deleteActiveSavedView}><Trash2 size={15} aria-hidden="true" /></button>}</div>}
        </form>
        {filterError && <p className="notice notice-error" role="alert">{filterError} Os resultados do último filtro válido foram preservados.</p>}
        {props.dataState !== "ready" ? <DataPanel state={props.dataState} onRetry={props.onRetry} realMode={props.realMode} /> : visible.length === 0 ? (
          <div className="state-block"><h2>Nenhum evento encontrado</h2><p>{props.realMode ? "Não há eventos nesta página ou no filtro atual. Navegue entre páginas ou importe uma fonte real." : "Ajuste ou limpe o filtro para rever os eventos DEMO."}</p><button className="button button-secondary" onClick={() => { setQuery(""); setAppliedQuery(""); setSeverity("ALL"); setAppliedSeverity("ALL"); setChannel("ALL"); setAppliedChannel("ALL"); setFilterError(""); }}>Limpar filtro</button></div>
        ) : compact ? (
          <EventList groups={displayGroups} bookmarks={bookmarks} selectedId={selectedEvent?.id ?? ""} onSelect={selectEvent} onToggleBookmark={props.onToggleBookmark} />
        ) : (
          <div className="table-scroll">
            <table className="data-table event-table">
              <thead><tr><th>Horário UTC</th><th>Evento</th><th>Canal</th><th>Origem</th><th>Descrição</th><th>Estado<span className="sr-only">Filtro atual: {appliedQuery}</span></th><th><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>{displayGroups.map((group) => <Fragment key={group[0].id}>
                {group.length > 1 && <tr className="event-burst-row"><td colSpan={7}><button type="button" className="burst-button" aria-expanded={expandedBursts.has(group[0].id)} onClick={() => toggleBurst(group[0].id)}>{expandedBursts.has(group[0].id) ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}{expandedBursts.has(group[0].id) ? "Recolher" : "Expandir"} rajada de {group.length} eventos, {group[0].summary}<span>{eventTime(group[0].timestamp)}–{eventTime(group.at(-1)!.timestamp)}</span></button></td></tr>}
                {(group.length === 1 || expandedBursts.has(group[0].id)) && group.map((event) => (
                <tr key={event.id} className={selectedEvent?.id === event.id ? "is-selected" : ""} onClick={() => selectEvent(event)}>
                  <td className="mono route-cell"><span className="route-node" aria-hidden="true" />{eventTime(event.timestamp)}</td>
                  <td className="mono">{event.eventId}<span className="record-id">#{event.recordId}</span></td>
                  <td>{event.channel}</td><td>{event.host}</td>
                  <td><button className="row-select" onClick={() => selectEvent(event)}>{event.summary}</button><span className="row-meta">{event.account}{event.process ? ` · ${event.process}` : ""}</span></td>
                  <td><span className={`status-badge severity-${event.severity}`}>{event.severity}</span></td>
                  <td><button className="icon-button" aria-label={`${bookmarks.has(event.id) ? "Remover bookmark de" : "Marcar evento"} ${event.rawReference}`} onClick={(click) => { click.stopPropagation(); props.onToggleBookmark(event.id); }}><Bookmark size={16} fill={bookmarks.has(event.id) ? "currentColor" : "none"} aria-hidden="true" /></button></td>
                </tr>
                ))}
              </Fragment>)}</tbody>
            </table>
          </div>
        )}
        {props.pagination && <nav className="pagination" aria-label="Paginação da timeline real">
          <button type="button" className="button button-secondary" disabled={props.pagination.busy || props.pagination.offset === 0} onClick={props.pagination.onPrevious}>Página anterior</button>
          <span>Registros {props.pagination.offset + (events.length > 0 ? 1 : 0)}–{props.pagination.offset + events.length}{props.pagination.total != null ? ` de ${props.pagination.total}` : ""}</span>
          <button type="button" className="button button-secondary" disabled={props.pagination.busy || events.length === 0 || (props.pagination.total != null && props.pagination.offset + events.length >= props.pagination.total)} onClick={props.pagination.onNext}>Próxima página</button>
        </nav>}
      </section>

      {!compact && <aside className="inspector" aria-label="Inspetor do evento selecionado">{selectedEvent ? <EventInspector event={selectedEvent} bookmarked={bookmarks.has(selectedEvent.id)} onToggleBookmark={props.onToggleBookmark} onNavigate={props.onNavigate} onNotify={props.onNotify} /> : <div className="state-block"><h2>Nenhum evento selecionado</h2><p>Importe uma fonte ou escolha um registro da página.</p></div>}</aside>}
      {compact && inspectorOpen && selectedEvent && <Modal className="modal-inspector" title="Evento selecionado" onClose={() => setInspectorOpen(false)}><EventInspector event={selectedEvent} bookmarked={bookmarks.has(selectedEvent.id)} showHeader={false} onToggleBookmark={props.onToggleBookmark} onNavigate={props.onNavigate} onNotify={props.onNotify} /></Modal>}
      {saveOpen && <Modal title="Salvar vista filtrada" onClose={() => setSaveOpen(false)}><form className="inline-form" onSubmit={(event) => {
        event.preventDefault();
        const saved: SavedView = { id: crypto.randomUUID(), name: viewName.trim(), query: appliedQuery, severity: appliedSeverity, channel: appliedChannel };
        setSavedViews((current) => [...current, saved]);
        setViewName(""); setSaveOpen(false); props.onNotify(props.realMode ? "Vista real salva neste navegador." : "Vista DEMO salva neste navegador.");
      }}><label className="field"><span className="field-label">Nome da vista</span><input className="field-input" required autoFocus value={viewName} onChange={(event) => setViewName(event.target.value)} placeholder="Ex.: autenticação externa" /></label><p className="view-subtitle">Escopo: {appliedQuery || "todos os eventos"} · {appliedSeverity} · {appliedChannel}</p><button className="button button-primary" disabled={!viewName.trim()} type="submit">Salvar vista</button></form></Modal>}
    </div>
  );
}

function DataPanel({ state, onRetry, realMode = false }: { state: DataState; onRetry: () => void; realMode?: boolean }) {
  const heading = state === "loading" ? "Carregando eventos" : state === "error" && !realMode ? "Falha ao carregar a fonte DEMO" : state === "error" ? "Falha ao carregar a fonte" : "Nenhum dado";
  const description = state === "loading" && !realMode
    ? "Lendo a visão local sem contatar o engine."
    : state === "loading"
      ? "Lendo a visão local."
      : state === "error" && !realMode
        ? "Tente novamente para restaurar o conjunto sintético."
        : state === "error"
          ? "Tente novamente para restaurar a última fonte válida."
          : "Este estado representa uma fonte sem registros.";
  return <div className="state-block"><h2>{heading}</h2><p>{description}</p>{state !== "loading" && <button className="button button-primary" onClick={onRetry}>Tentar novamente</button>}</div>;
}
