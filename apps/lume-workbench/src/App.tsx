import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Bookmark, ChevronRight, Command, FileClock, FileText, FolderSearch, LayoutDashboard, Menu, SearchCheck, Settings, ShieldCheck, Wrench } from "lucide-react";
import { auditEntries, deliverables, detectionCandidates, evidenceItems, responseItems, timelineEvents } from "./data/demo";
import { usePersistentState } from "./hooks/usePersistentState";
import { TimelineView } from "./views/TimelineView";
import { SecondaryView } from "./views/SecondaryViews";
import { Modal } from "./components/Modal";
import type { CandidateStatus, DataState, Density, ResponseItem, Theme, ViewId } from "./types";
import type { TimelineEvent } from "./types";
import {
  analyzeNativeEvidence,
  getNativeStatus,
  getNativeTimeline,
  importNativeEvidence,
  isTauri,
  listNativeEvidence,
  markEvidenceAnalyzed,
  nativeErrorMessage,
  nativeEvidenceToItem,
  nativeTimelineToEvents,
  type NativeEvidence,
  type NativeImportInput,
  type NativeSession,
  type NativeStatus,
  type NativeTimelinePage,
} from "./lib/native";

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

function eventFromHash(events: TimelineEvent[]) {
  const query = window.location.hash.split("?")[1] ?? "";
  const id = new URLSearchParams(query).get("event");
  return events.find((event) => event.id === id);
}

export default function App() {
  const nativeRuntime = isTauri();
  const [view, setView] = useState<ViewId>(routeFromHash);
  const [theme, setTheme] = usePersistentState<Theme>("lume-demo-theme", "dark");
  const [density, setDensity] = usePersistentState<Density>("lume-demo-density", "compact");
  const [dataState, setDataState] = useState<DataState>("ready");
  const [bookmarks, setBookmarks] = usePersistentState<string[]>("lume-demo-bookmarks", ["evt-420"]);
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | undefined>(() => eventFromHash(timelineEvents) ?? timelineEvents.find((event) => event.id === "evt-420") ?? timelineEvents[0]);
  const [responsePlan, setResponsePlan] = usePersistentState<ResponseItem[]>("lume-demo-response-plan", responseItems);
  const [candidates, setCandidates] = usePersistentState("lume-demo-candidates", detectionCandidates);
  const [decisionReasons, setDecisionReasons] = usePersistentState<Record<string, string>>("lume-demo-decision-reasons", {});
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [nativeStatus, setNativeStatus] = useState<NativeStatus | null>(null);
  const [nativeDataState, setNativeDataState] = useState<DataState>("ready");
  const [nativeBusy, setNativeBusy] = useState(false);
  const [nativeError, setNativeError] = useState("");
  const [nativePage, setNativePage] = useState<NativeTimelinePage | null>(null);
  const [nativeSession, setNativeSession] = usePersistentState<NativeSession | null>("lume-native-session-v1", null);
  const initialNativeSession = useRef(nativeSession);
  const [events, setEvents] = useState<TimelineEvent[]>(timelineEvents);
  const [evidence, setEvidence] = useState(evidenceItems);
  const realMode = nativeRuntime && nativeStatus?.backend_available === true;

  const loadNativeTimeline = useCallback(async (jobId: string, offset = 0) => {
    setNativeBusy(true);
    setNativeDataState("loading");
    setNativeError("");
    try {
      const page = await getNativeTimeline(jobId, offset, 200);
      const mapped = nativeTimelineToEvents(page);
      setNativePage(page);
      setEvents(mapped);
      setEvidence((current) => current.map((item) => item.id === page.job.evidence_id ? {
        ...item,
        status: "ANALYZED",
        eventCount: page.job.item_count,
        warningCount: page.job.warning_count,
      } : item));
      setNativeSession({ jobId: page.job.job_id, evidenceId: page.job.evidence_id });
      setSelectedEvent((current) => eventFromHash(mapped) ?? mapped.find((event) => event.id === current?.id) ?? mapped[0]);
      if (!eventFromHash(mapped)) {
        window.history.replaceState(null, "", `#/${routeFromHash()}${mapped[0] ? `?event=${encodeURIComponent(mapped[0].id)}` : ""}`);
      }
      setNativeDataState("ready");
      return page;
    } catch (error) {
      setNativeError(nativeErrorMessage(error));
      setNativeDataState("error");
      return undefined;
    } finally {
      setNativeBusy(false);
    }
  }, [setNativeSession]);

  useEffect(() => {
    if (!nativeRuntime) return;
    let cancelled = false;
    async function bootstrapNative() {
      try {
        const status = await getNativeStatus();
        if (cancelled) return;
        setNativeStatus(status);
        if (!status.backend_available) return;
        setEvents([]);
        setEvidence([]);
        setNativePage(null);
        setSelectedEvent(undefined);
        setNativeDataState("empty");
        try {
          const items = await listNativeEvidence();
          if (!cancelled) setEvidence(items.map(nativeEvidenceToItem));
        } catch (error) {
          if (!cancelled) setNativeError(nativeErrorMessage(error));
        }
        const session = initialNativeSession.current;
        if (session && !cancelled) await loadNativeTimeline(session.jobId);
      } catch (error) {
        if (!cancelled) setNativeError(nativeErrorMessage(error));
      }
    }
    void bootstrapNative();
    return () => { cancelled = true; };
  }, [nativeRuntime, loadNativeTimeline]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
  }, [theme, density]);

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, "", "#/timeline");
    const onHashChange = () => {
      setView(routeFromHash());
      const linkedEvent = eventFromHash(events);
      if (linkedEvent) setSelectedEvent(linkedEvent);
      setDataState("ready");
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [events]);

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

  async function runNativeImport(input: NativeImportInput): Promise<boolean> {
    if (!realMode || nativeBusy) return false;
    setNativeBusy(true);
    setNativeError("");
    let imported: NativeEvidence;
    try {
      imported = await importNativeEvidence(input);
      setEvidence((current) => [nativeEvidenceToItem(imported), ...current.filter((item) => item.id !== imported.id)]);
    } catch (error) {
      setNativeError(`A importação falhou: ${nativeErrorMessage(error)}`);
      setNativeBusy(false);
      return false;
    }
    try {
      const kind = imported.format.toLowerCase() === "jsonl" ? "JSONL_TIMELINE" : "EVTX_TIMELINE";
      const analysis = await analyzeNativeEvidence(imported.id, kind);
      setEvidence((current) => current.map((item) => markEvidenceAnalyzed(item, analysis)));
      const page = await loadNativeTimeline(analysis.job_id);
      if (!page) {
        setNativeError("A análise foi concluída, mas a timeline não pôde ser carregada. A evidência importada foi preservada.");
        return false;
      }
      setToast(`Importação e análise reais concluídas: ${analysis.item_count} eventos indexados.`);
      navigate("timeline");
      return true;
    } catch (error) {
      setNativeError(`A evidência foi importada, mas a análise falhou: ${nativeErrorMessage(error)}`);
      return false;
    } finally {
      setNativeBusy(false);
    }
  }

  const relatedEvent = view === "detections" && eventFromHash(events)?.id === selectedEvent?.id ? selectedEvent : undefined;

  const secondaryProps = {
    dataState: realMode ? "ready" as const : dataState,
    events,
    evidence,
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
    ...(nativeRuntime ? { native: { available: realMode, busy: nativeBusy, error: nativeError, onImport: runNativeImport } } : {}),
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><svg className="brand-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 21V9l6-5 6 7 8-5v15" /><circle cx="4" cy="9" r="2" /><circle cx="10" cy="4" r="2" /><circle cx="16" cy="11" r="2" /><circle cx="24" cy="6" r="2" /></svg><span>Lume<small>DFIR WORKBENCH</small></span></div>
        <div className="incident"><strong>{realMode ? "[REAL] Importação e timeline local" : "[DEMO] BEC: acesso e exfiltração"}</strong><span>{realMode ? `${nativePage?.total ?? events.length} eventos no job · demais visões DEMO` : "Incidente sintético · 2 fontes · custódia DEMO verificada"}</span></div>
        <div className="topbar-spacer" />
        <span className="demo-label">{realMode ? "TIMELINE REAL · MODO MISTO" : "DADOS SINTÉTICOS"}</span>
        <button className="button button-secondary" onClick={() => setCommandsOpen(true)}><Command size={15} aria-hidden="true" />Abrir comandos</button>
        <button className="icon-button" aria-label="Preferências" onClick={() => setPreferencesOpen(true)}><Settings size={18} aria-hidden="true" /></button>
      </header>
      <div className="app-body">
        <nav className="nav" aria-label="Destinos do workbench"><ul>{NAV.map(([id, label, Icon]) => (
          <li key={id} className={["overview", "timeline", "detections", "response"].includes(id) ? "nav-primary" : "nav-secondary"}><a href={`#/${id}`} aria-label={label} title={label} aria-current={view === id ? "page" : undefined} className={view === id ? "nav-link is-active" : "nav-link"} onClick={(event) => { event.preventDefault(); navigate(id); }}><Icon size={17} aria-hidden="true" /><span>{label}</span>{id === "detections" && <span className="nav-count" data-count={candidates.filter((item) => item.status === "PENDING").length} aria-hidden="true" />}</a></li>
        ))}<li className="nav-more-item"><button type="button" className="nav-link mobile-nav-more" aria-label="Mais destinos" title="Mais destinos" onClick={() => setCommandsOpen(true)}><Menu size={18} aria-hidden="true" /><span>Mais</span></button></li></ul><div className="nav-foot"><Activity size={15} aria-hidden="true" /><span>{realMode ? <>Engine headless conectado<br />escopo delimitado</> : <>Engine desconectado<br />neste mockup</>}</span></div></nav>
        <main className="main-content">
          {(view === "timeline" || view === "bookmarks") ? <TimelineView
            events={events}
            candidates={realMode ? [] : candidates}
            bookmarks={bookmarkSet}
            selectedEvent={selectedEvent}
            dataState={realMode ? nativeDataState : dataState}
            realMode={realMode}
            pagination={realMode && nativePage ? {
              offset: nativePage.offset,
              limit: 200,
              total: nativePage.total,
              busy: nativeBusy,
              onPrevious: () => { void loadNativeTimeline(nativePage.job.job_id, Math.max(0, nativePage.offset - 200)); },
              onNext: () => { void loadNativeTimeline(nativePage.job.job_id, nativePage.offset + 200); },
            } : undefined}
            bookmarksOnly={view === "bookmarks"}
            onToggleBookmark={toggleBookmark}
            onSelectEvent={(event) => selectEvent(event)}
            onRetry={() => { if (realMode && nativePage) void loadNativeTimeline(nativePage.job.job_id, nativePage.offset); else if (realMode) navigate("evidence"); else setDataState("ready"); }}
            onNavigate={(next) => next === "detections" && selectedEvent ? reviewCandidates(selectedEvent) : navigate(next)}
            onNotify={setToast}
          /> : <SecondaryView {...secondaryProps} view={view} />}
        </main>
      </div>
      <footer className="statusbar"><span><span className="status-dot" aria-hidden="true" />{realMode ? "Custódia registrada, não verificada" : "Custódia DEMO íntegra"}</span><span>Local, sem telemetria</span><span className="statusbar-right">UTC · {density === "compact" ? "Compacta" : "Confortável"} · {view}</span></footer>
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
