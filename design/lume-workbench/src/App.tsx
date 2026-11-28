import { useEffect, useMemo, useState } from "react";
import { Activity, Bookmark, ChevronRight, Command, FileClock, FileText, FolderSearch, LayoutDashboard, Menu, SearchCheck, Settings, ShieldCheck, Wrench } from "lucide-react";
import { auditEntries, deliverables, detectionCandidates, evidenceItems, responseItems, timelineEvents } from "./data/demo";
import { usePersistentState } from "./hooks/usePersistentState";
import { TimelineView } from "./views/TimelineView";
import { SecondaryView } from "./views/SecondaryViews";
import { Modal } from "./components/Modal";
import type { CandidateStatus, DataState, Density, ResponseItem, Theme, ViewId } from "./types";

const NAV = [
  ["overview", "Visão geral", LayoutDashboard],
  ["evidence", "Evidências", FolderSearch],
  ["timeline", "Timeline", FileClock],
  ["detections", "Detecções", SearchCheck],
  ["bookmarks", "Bookmarks", Bookmark],
  ["response", "Resposta", Wrench],
  ["reports", "Relatórios", FileText],
  ["audit", "Auditoria", ShieldCheck],
] as const;

function routeFromHash(): ViewId {
  const route = window.location.hash.replace(/^#\/?/, "").split("?")[0] as ViewId;
  return NAV.some(([id]) => id === route) ? route : "timeline";
}

function eventFromHash() {
  const query = window.location.hash.split("?")[1] ?? "";
  const id = new URLSearchParams(query).get("event");
  return timelineEvents.find((event) => event.id === id);
}

export default function App() {
  const [view, setView] = useState<ViewId>(routeFromHash);
  const [theme, setTheme] = usePersistentState<Theme>("lume-demo-theme", "dark");
  const [density, setDensity] = usePersistentState<Density>("lume-demo-density", "compact");
  const [dataState, setDataState] = useState<DataState>("ready");
  const [bookmarks, setBookmarks] = usePersistentState<string[]>("lume-demo-bookmarks", ["evt-420"]);
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const [selectedEvent, setSelectedEvent] = useState(() => eventFromHash() ?? timelineEvents.find((event) => event.id === "evt-420") ?? timelineEvents[0]);
  const [responsePlan, setResponsePlan] = usePersistentState<ResponseItem[]>("lume-demo-response-plan", responseItems);
  const [candidates, setCandidates] = usePersistentState("lume-demo-candidates", detectionCandidates);
  const [decisionReasons, setDecisionReasons] = usePersistentState<Record<string, string>>("lume-demo-decision-reasons", {});
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
  }, [theme, density]);

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, "", "#/timeline");
    const onHashChange = () => {
      setView(routeFromHash());
      const linkedEvent = eventFromHash();
      if (linkedEvent) setSelectedEvent(linkedEvent);
      setDataState("ready");
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function navigate(next: ViewId) {
    setView(next);
    setDataState("ready");
    const nextHash = `#/${next}`;
    if (window.location.hash !== nextHash) window.location.assign(nextHash);
  }

  function selectEvent(event: typeof timelineEvents[number], returnToTimeline = false) {
    setSelectedEvent(event);
    if (returnToTimeline) {
      setView("timeline");
      setDataState("ready");
      window.location.assign(`#/timeline?event=${event.id}`);
    } else {
      window.history.replaceState(null, "", `#/${view}?event=${event.id}`);
    }
  }

  function reviewCandidates(event: typeof timelineEvents[number]) {
    setSelectedEvent(event);
    setView("detections");
    setDataState("ready");
    window.location.assign(`#/detections?event=${event.id}`);
  }

  function toggleBookmark(id: string) {
    setBookmarks((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function decideCandidate(id: string, status: CandidateStatus, reason: string) {
    setCandidates((current) => current.map((candidate) => candidate.id === id ? { ...candidate, status } : candidate));
    setDecisionReasons((current) => ({ ...current, [id]: reason.trim() }));
    setToast(status === "CONFIRMED" ? "Candidato DEMO confirmado pelo analista." : "Candidato DEMO rejeitado com motivo registrado.");
  }

  function download(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast(`${filename} gerado localmente.`);
  }

  const relatedEvent = view === "detections" && eventFromHash()?.id === selectedEvent.id ? selectedEvent : undefined;

  const secondaryProps = {
    dataState,
    events: timelineEvents,
    evidence: evidenceItems,
    candidates,
    relatedEvent,
    decisionReasons,
    responseItems: responsePlan,
    deliverables,
    auditEntries,
    onRetry: () => setDataState("ready"),
    onNavigate: navigate,
    onSelectEvent: (event: typeof timelineEvents[number]) => selectEvent(event, true),
    onCandidateDecision: decideCandidate,
    onResponseChange: (id: string, state: ResponseItem["state"]) => {
      setResponsePlan((current) => current.map((item) => item.id === id ? { ...item, state } : item));
    },
    onDownload: download,
    onNotify: setToast,
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><svg className="brand-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 21V9l6-5 6 7 8-5v15" /><circle cx="4" cy="9" r="2" /><circle cx="10" cy="4" r="2" /><circle cx="16" cy="11" r="2" /><circle cx="24" cy="6" r="2" /></svg><span>Lume<small>DFIR WORKBENCH</small></span></div>
        <div className="incident"><strong>[DEMO] BEC: acesso e exfiltração</strong><span>Incidente sintético · 2 fontes · custódia DEMO verificada</span></div>
        <div className="topbar-spacer" />
        <span className="demo-label">DADOS SINTÉTICOS</span>
        <button className="button button-secondary" onClick={() => setCommandsOpen(true)}><Command size={15} aria-hidden="true" />Abrir comandos</button>
        <button className="icon-button" aria-label="Preferências" onClick={() => setPreferencesOpen(true)}><Settings size={18} aria-hidden="true" /></button>
      </header>
      <div className="app-body">
        <nav className="nav" aria-label="Destinos do workbench"><ul>{NAV.map(([id, label, Icon]) => (
          <li key={id} className={["overview", "timeline", "detections", "response"].includes(id) ? "nav-primary" : "nav-secondary"}><a href={`#/${id}`} aria-label={label} title={label} aria-current={view === id ? "page" : undefined} className={view === id ? "nav-link is-active" : "nav-link"} onClick={(event) => { event.preventDefault(); navigate(id); }}><Icon size={17} aria-hidden="true" /><span>{label}</span>{id === "detections" && <span className="nav-count" data-count={candidates.filter((item) => item.status === "PENDING").length} aria-hidden="true" />}</a></li>
        ))}<li className="nav-more-item"><button type="button" className="nav-link mobile-nav-more" aria-label="Mais destinos" title="Mais destinos" onClick={() => setCommandsOpen(true)}><Menu size={18} aria-hidden="true" /><span>Mais</span></button></li></ul><div className="nav-foot"><Activity size={15} aria-hidden="true" /><span>Engine desconectado<br />neste mockup</span></div></nav>
        <main className="main-content">
          {(view === "timeline" || view === "bookmarks") ? <TimelineView events={timelineEvents} candidates={candidates} bookmarks={bookmarkSet} selectedEvent={selectedEvent} dataState={dataState} bookmarksOnly={view === "bookmarks"} onToggleBookmark={toggleBookmark} onSelectEvent={(event) => selectEvent(event)} onRetry={() => setDataState("ready")} onNavigate={(next) => next === "detections" ? reviewCandidates(selectedEvent) : navigate(next)} onNotify={setToast} /> : <SecondaryView {...secondaryProps} view={view} />}
        </main>
      </div>
      <footer className="statusbar"><span><span className="status-dot" aria-hidden="true" />Custódia DEMO íntegra</span><span>Local, sem telemetria</span><span className="statusbar-right">UTC · {density === "compact" ? "Compacta" : "Confortável"} · {view}</span></footer>
      {toast && <div className="toast" role="status">{toast}</div>}

      {preferencesOpen && <Modal title="Preferências da interface" onClose={() => setPreferencesOpen(false)}><div className="preference-grid">
        <fieldset><legend>Tema</legend><div className="theme-options"><label><input type="radio" name="theme" checked={theme === "dark"} onChange={() => setTheme("dark")} />Sinal <span>escuro</span></label><label><input type="radio" name="theme" checked={theme === "light"} onChange={() => setTheme("light")} />Porcelana <span>claro</span></label><label><input type="radio" name="theme" checked={theme === "golden"} onChange={() => setTheme("golden")} />Vento Áureo <span>quente</span></label><label><input type="radio" name="theme" checked={theme === "contrast"} onChange={() => setTheme("contrast")} />Alto contraste</label></div><p>Quatro leituras do mesmo sistema, com foco e estados preservados.</p></fieldset>
        <fieldset><legend>Densidade</legend><label><input type="radio" name="density" checked={density === "compact"} onChange={() => setDensity("compact")} />Compacta</label><label><input type="radio" name="density" checked={density === "comfortable"} onChange={() => setDensity("comfortable")} />Confortável</label><p>32px para varredura ou 42px para leitura espaçada.</p></fieldset>
        <fieldset><legend>Estado do mockup</legend><label>Exercitar dados<select value={dataState} onChange={(event) => setDataState(event.target.value as DataState)}><option value="ready">Pronto</option><option value="loading">Carregando</option><option value="empty">Vazio</option><option value="error">Erro</option></select></label><p>Controle de demonstração, não afeta uma fonte real.</p></fieldset>
      </div><button className="button button-primary" onClick={() => setPreferencesOpen(false)}>Aplicar e fechar</button></Modal>}

      {commandsOpen && <Modal title="Comandos do workbench" onClose={() => setCommandsOpen(false)}><label className="field"><span className="field-label">Buscar comando</span><input className="field-input" autoFocus placeholder="Digite para filtrar" onChange={(event) => {
        const value = event.target.value.toLowerCase();
        document.querySelectorAll<HTMLButtonElement>("[data-command-label]").forEach((button) => { button.hidden = !button.dataset.commandLabel!.includes(value); });
      }} /></label><div className="command-list">{NAV.map(([id, label, Icon]) => <button key={id} data-command-label={label.toLowerCase()} className="command-item" onClick={() => { navigate(id); setCommandsOpen(false); }}><Icon size={17} aria-hidden="true" />{label}<ChevronRight size={15} aria-hidden="true" /></button>)}<button data-command-label="alternar tema" className="command-item" onClick={() => { setTheme(theme === "dark" ? "light" : theme === "light" ? "golden" : theme === "golden" ? "contrast" : "dark"); setCommandsOpen(false); }}><Settings size={17} aria-hidden="true" />Alternar tema</button></div><p className="view-subtitle">Ctrl+K abre esta paleta. Escape fecha qualquer diálogo.</p></Modal>}
    </div>
  );
}
