import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLocation, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Bookmark,
  ChevronRight,
  Command,
  FileClock,
  FileText,
  FolderSearch,
  LayoutDashboard,
  Menu,
  SearchCheck,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  auditEntries,
  deliverables,
  detectionCandidates,
  evidenceItems,
  responseItems,
  timelineEvents,
} from "./data/demo";
import { usePersistentState } from "./hooks/usePersistentState";
import { nativeQueryKeys } from "./lib/queryClient";
import { NAV_IDS, viewFromPathname } from "./navigation";
import { useI18n, useDictionary } from "./i18n";
import { TimelineView } from "./views/TimelineView";
import { SecondaryView } from "./views/SecondaryViews";
import { DetectionsView } from "./views/DetectionsView";
import { IncidentsView } from "./views/IncidentsView";
import { ReportsView } from "./views/ReportsView";
import { ResponseView } from "./views/ResponseView";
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
  nativeErrorMessage,
  nativeEvidenceToItem,
  nativeTimelineToEvents,
  type NativeEvidence,
  type NativeImportInput,
  type NativeSession,
  type NativeTimelinePage,
} from "./lib/native";

/**
 * Nome do produto. Não é texto de interface e por isso não entra no
 * dicionário: permanece igual em qualquer idioma.
 */
const BRAND_NAME = "Lume";

const NAV_ICONS = {
  overview: LayoutDashboard,
  evidence: FolderSearch,
  timeline: FileClock,
  detections: SearchCheck,
  bookmarks: Bookmark,
  response: Wrench,
  reports: FileText,
  audit: ShieldCheck,
} as const;

function eventById(events: TimelineEvent[], id: string | undefined) {
  return events.find((event) => event.id === id);
}

export default function App() {
  const router = useRouter();
  const navigateWithRouter = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useLocation({ select: (location) => location.pathname });
  const eventId = useSearch({ strict: false, select: (search) => search.event });
  const view = viewFromPathname(pathname);
  const nativeRuntime = isTauri();
  const nativeStatusQuery = useQuery({
    queryKey: nativeQueryKeys.status,
    queryFn: getNativeStatus,
    enabled: nativeRuntime,
  });
  const nativeStatus = nativeStatusQuery.data ?? null;
  const runtimePending = nativeRuntime && nativeStatusQuery.isPending;
  const realMode = nativeRuntime && nativeStatus?.backend_available === true;
  const nativeEvidenceQuery = useQuery({
    queryKey: nativeQueryKeys.evidence,
    queryFn: listNativeEvidence,
    enabled: realMode,
  });
  const { language, setLanguage } = useI18n();
  const t = useDictionary();
  const nav = useMemo(() => NAV_IDS.map((id) => ({ id, label: t.nav[id], Icon: NAV_ICONS[id] })), [t]);
  const [theme, setTheme] = usePersistentState<Theme>("lume-demo-theme", "dark");
  const [density, setDensity] = usePersistentState<Density>("lume-demo-density", "compact");
  const [dataState, setDataState] = useState<DataState>("ready");
  const [nativeSession, setNativeSession] = usePersistentState<NativeSession | null>("lume-native-session-v1", null);
  const [demoBookmarks, setDemoBookmarks] = usePersistentState<string[]>("lume-demo-bookmarks", ["evt-420"]);
  const [nativeBookmarksByJob, setNativeBookmarksByJob] = useState<Record<string, string[]>>({});
  const bookmarks = useMemo(
    () => (realMode ? (nativeBookmarksByJob[nativeSession?.jobId ?? ""] ?? []) : demoBookmarks),
    [demoBookmarks, nativeBookmarksByJob, nativeSession?.jobId, realMode],
  );
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | undefined>(
    () =>
      eventById(timelineEvents, eventId) ?? timelineEvents.find((event) => event.id === "evt-420") ?? timelineEvents[0],
  );
  const [responsePlan, setResponsePlan] = usePersistentState<ResponseItem[]>("lume-demo-response-plan", responseItems);
  const [candidates, setCandidates] = usePersistentState("lume-demo-candidates", detectionCandidates);
  const [decisionReasons, setDecisionReasons] = usePersistentState<Record<string, string>>(
    "lume-demo-decision-reasons",
    {},
  );
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const commandButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const [deepLinkIssue, setDeepLinkIssue] = useState("");
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [nativeDataState, setNativeDataState] = useState<DataState>("ready");
  const [nativeBusy, setNativeBusy] = useState(false);
  const [nativeError, setNativeError] = useState("");
  const [nativePage, setNativePage] = useState<NativeTimelinePage | null>(null);
  const [nativeFilter, setNativeFilter] = useState("");
  const nativeTimelineRequest = useRef(0);
  const nativeTimelineAttempt = useRef<{
    jobId: string;
    offset: number;
    reportMissingEvent: boolean;
    filter: string;
  } | null>(null);
  const initialNativeSession = useRef(nativeSession);
  const [events, setEvents] = useState<TimelineEvent[]>(timelineEvents);
  const [analysisByEvidence, setAnalysisByEvidence] = useState<
    Record<string, { eventCount: number; warningCount: number }>
  >({});
  const dictionaryRef = useRef(t);
  const nextToastId = useRef(0);
  const notify = useCallback((message: string) => {
    nextToastId.current += 1;
    setToast({ id: nextToastId.current, message });
  }, []);
  const evidence = useMemo(() => {
    if (runtimePending) return [];
    if (!realMode) return evidenceItems;
    return (nativeEvidenceQuery.data ?? []).map((item) => {
      const base = nativeEvidenceToItem(item, t);
      const analysis = analysisByEvidence[item.id];
      return analysis ? { ...base, status: "ANALYZED" as const, ...analysis } : base;
    });
  }, [analysisByEvidence, nativeEvidenceQuery.data, realMode, runtimePending, t]);
  const displayEvents = useMemo(
    () => (runtimePending ? [] : nativePage ? nativeTimelineToEvents(nativePage, t) : events),
    [nativePage, runtimePending, t, events],
  );
  const displaySelectedEvent = useMemo(() => {
    if (runtimePending) return undefined;
    const linkedEvent = eventById(displayEvents, eventId);
    if (linkedEvent) return linkedEvent;
    if (!nativePage || !selectedEvent) return selectedEvent;
    return displayEvents.find((event) => event.id === selectedEvent.id) ?? displayEvents[0];
  }, [nativePage, runtimePending, selectedEvent, displayEvents, eventId]);

  useEffect(() => {
    if (view !== "timeline" && view !== "bookmarks") return;
    if (!eventId || runtimePending || realMode) return;
    if (eventById(displayEvents, eventId)) return;
    const fallback = selectedEvent && eventById(displayEvents, selectedEvent.id) ? selectedEvent : displayEvents[0];
    const timer = window.setTimeout(() => {
      setDeepLinkIssue(eventId);
      setSelectedEvent(fallback);
      void navigateWithRouter({
        to: `/${view}`,
        search: fallback ? { event: fallback.id } : {},
        replace: true,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [displayEvents, eventId, nativePage, navigateWithRouter, realMode, runtimePending, selectedEvent, view]);

  useEffect(() => {
    dictionaryRef.current = t;
  }, [t]);

  const loadNativeTimeline = useCallback(
    async (jobId: string, offset = 0, reportMissingEvent = false, filter = "") => {
      const request = ++nativeTimelineRequest.current;
      nativeTimelineAttempt.current = { jobId, offset, reportMissingEvent, filter };
      setNativeBusy(true);
      setNativeDataState("loading");
      setNativeError("");
      try {
        const page = filter
          ? await getNativeTimeline(jobId, offset, 200, filter)
          : await getNativeTimeline(jobId, offset, 200);
        if (request !== nativeTimelineRequest.current) return { status: "stale" as const };
        const mapped = nativeTimelineToEvents(page, dictionaryRef.current);
        setNativePage(page);
        setEvents(mapped);
        setNativeFilter(filter);
        setAnalysisByEvidence((current) => ({
          ...current,
          [page.job.evidence_id]: { eventCount: page.job.item_count, warningCount: page.job.warning_count },
        }));
        setNativeSession({ jobId: page.job.job_id, evidenceId: page.job.evidence_id });
        const requestedEvent = router.state.location.search.event;
        const linkedEvent = eventById(mapped, requestedEvent);
        setSelectedEvent((current) => linkedEvent ?? mapped.find((event) => event.id === current?.id) ?? mapped[0]);
        if (!linkedEvent) {
          if (reportMissingEvent && requestedEvent) setDeepLinkIssue(requestedEvent);
          if (!reportMissingEvent) setDeepLinkIssue("");
          void navigateWithRouter({
            to: `/${viewFromPathname(router.state.location.pathname)}`,
            search: mapped[0] ? { event: mapped[0].id } : {},
            replace: true,
          });
        }
        setNativeDataState("ready");
        return { status: "ready" as const, page };
      } catch (error) {
        if (request !== nativeTimelineRequest.current) return { status: "stale" as const };
        setNativeError(nativeErrorMessage(error, dictionaryRef.current));
        setNativeDataState("error");
        return { status: "error" as const };
      } finally {
        if (request === nativeTimelineRequest.current) setNativeBusy(false);
      }
    },
    [navigateWithRouter, router, setNativeSession],
  );

  useEffect(() => {
    if (!realMode) return;
    let cancelled = false;
    async function bootstrapNative() {
      setEvents([]);
      setNativePage(null);
      setSelectedEvent(undefined);
      setNativeDataState("empty");
      const session = initialNativeSession.current;
      if (session && !cancelled) await loadNativeTimeline(session.jobId, 0, true);
    }
    void bootstrapNative();
    return () => {
      cancelled = true;
      nativeTimelineRequest.current += 1;
    };
  }, [realMode, loadNativeTimeline]);

  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    document.documentElement.dataset["density"] = density;
  }, [theme, density]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandQuery("");
        setCommandsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function navigate(next: ViewId) {
    setDeepLinkIssue("");
    setDataState("ready");
    void navigateWithRouter({ to: `/${next}`, search: {} });
  }

  function selectEvent(event: (typeof timelineEvents)[number], returnToTimeline = false) {
    setDeepLinkIssue("");
    setSelectedEvent(event);
    if (returnToTimeline) {
      setDataState("ready");
    }
    void navigateWithRouter({
      to: returnToTimeline ? "/timeline" : `/${view}`,
      search: { event: event.id },
      replace: !returnToTimeline,
    });
  }

  function reviewCandidates(event: (typeof timelineEvents)[number]) {
    setSelectedEvent(event);
    setDataState("ready");
    void navigateWithRouter({ to: "/detections", search: { event: event.id } });
  }

  function toggleBookmark(id: string) {
    if (!realMode) {
      setDemoBookmarks((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
      return;
    }
    const jobId = nativeSession?.jobId;
    if (!jobId) return;
    setNativeBookmarksByJob((current) => {
      const saved = current[jobId] ?? [];
      const next = saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id];
      return { ...current, [jobId]: next };
    });
  }

  function openCommands() {
    setCommandQuery("");
    setCommandsOpen(true);
  }

  function decideCandidate(id: string, status: CandidateStatus, reason: string) {
    setCandidates((current) =>
      current.map((candidate) => (candidate.id === id ? { ...candidate, status } : candidate)),
    );
    setDecisionReasons((current) => ({ ...current, [id]: reason.trim() }));
    notify(status === "CONFIRMED" ? t.toast.candidateConfirmed : t.toast.candidateRejected);
  }

  function download(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify(t.toast.fileGenerated(filename));
  }

  function applyNativeFilter(filter: string) {
    const jobId = nativeSession?.jobId ?? nativePage?.job.job_id;
    if (!jobId) return;
    void loadNativeTimeline(jobId, 0, false, filter);
  }

  async function runNativeImport(input: NativeImportInput): Promise<boolean> {
    if (!realMode || nativeBusy) return false;
    setNativeBusy(true);
    setNativeError("");
    let imported: NativeEvidence;
    try {
      imported = await importNativeEvidence(input);
      queryClient.setQueryData<NativeEvidence[]>(nativeQueryKeys.evidence, (current) => [
        imported,
        ...(current ?? []).filter((item) => item.id !== imported.id),
      ]);
    } catch (error) {
      setNativeError(`${t.evidence.importFailed}${nativeErrorMessage(error, t)}`);
      setNativeBusy(false);
      return false;
    }
    let timelineOwnsBusy = false;
    try {
      const kind = imported.format.toLowerCase() === "jsonl" ? "JSONL_TIMELINE" : "EVTX_TIMELINE";
      const analysis = await analyzeNativeEvidence(imported.id, kind);
      setAnalysisByEvidence((current) => ({
        ...current,
        [analysis.evidence_id]: { eventCount: analysis.item_count, warningCount: analysis.warnings.length },
      }));
      timelineOwnsBusy = true;
      const result = await loadNativeTimeline(analysis.job_id);
      if (result.status === "stale") return false;
      if (result.status === "error") {
        setNativeError((current) => current || t.evidence.analysisDoneNoTimeline);
        return false;
      }
      notify(t.evidence.importAndAnalysisDone(analysis.item_count));
      navigate("timeline");
      return true;
    } catch (error) {
      setNativeError(`${t.evidence.analysisFailed}${nativeErrorMessage(error, t)}`);
      return false;
    } finally {
      if (!timelineOwnsBusy) setNativeBusy(false);
    }
  }

  const relatedEvent =
    view === "detections" && eventById(displayEvents, eventId)?.id === displaySelectedEvent?.id
      ? displaySelectedEvent
      : undefined;
  const visibleNativeError =
    nativeError ||
    (nativeStatusQuery.error ? nativeErrorMessage(nativeStatusQuery.error, t) : "") ||
    (nativeEvidenceQuery.error ? nativeErrorMessage(nativeEvidenceQuery.error, t) : "");
  const timelineDataState: DataState =
    !nativePage && nativeEvidenceQuery.isPending
      ? "loading"
      : !nativePage && nativeEvidenceQuery.isError
        ? "error"
        : nativeDataState;

  const secondaryProps = {
    dataState: realMode ? ("ready" as const) : dataState,
    events: displayEvents,
    evidence,
    candidates,
    relatedEvent,
    decisionReasons,
    responseItems: responsePlan,
    deliverables,
    auditEntries,
    onRetry: () => setDataState("ready"),
    onNavigate: navigate,
    onSelectEvent: (event: (typeof timelineEvents)[number]) => selectEvent(event, true),
    onCandidateDecision: decideCandidate,
    onResponseChange: (id: string, state: ResponseItem["state"]) => {
      setResponsePlan((current) => current.map((item) => (item.id === id ? { ...item, state } : item)));
    },
    onDownload: download,
    onNotify: notify,
    ...(nativeRuntime
      ? { native: { available: realMode, busy: nativeBusy, error: visibleNativeError, onImport: runNativeImport } }
      : {}),
  };

  const normalizedCommandQuery = commandQuery.trim().toLocaleLowerCase();
  const visibleNavCommands = nav.filter(({ label }) => label.toLocaleLowerCase().includes(normalizedCommandQuery));
  const themeCommandVisible = t.commands.toggleTheme.toLocaleLowerCase().includes(normalizedCommandQuery);
  const visibleCommandCount = visibleNavCommands.length + (themeCommandVisible ? 1 : 0);

  function handleCommandKeys(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || visibleCommandCount === 0) return;
    event.preventDefault();
    const buttons = commandButtons.current.slice(0, visibleCommandCount).filter((button) => button !== null);
    const current = buttons.findIndex((button) => button === document.activeElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? buttons.length - 1
          : event.key === "ArrowUp"
            ? current < 0
              ? buttons.length - 1
              : (current - 1 + buttons.length) % buttons.length
            : current < 0
              ? 0
              : (current + 1) % buttons.length;
    buttons[next]?.focus();
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <path d="M4 21V9l6-5 6 7 8-5v15" />
            <circle cx="4" cy="9" r="2" />
            <circle cx="10" cy="4" r="2" />
            <circle cx="16" cy="11" r="2" />
            <circle cx="24" cy="6" r="2" />
          </svg>
          <span>
            {BRAND_NAME}
            <small>{t.brandTagline}</small>
          </span>
        </div>
        <div className="incident">
          <strong>
            {runtimePending ? t.topbar.pendingIncident : realMode ? t.topbar.realIncident : t.topbar.demoIncident}
          </strong>
          <span>
            {runtimePending
              ? t.topbar.pendingMeta
              : realMode
                ? t.topbar.realIncidentMetaCount(nativePage?.total ?? displayEvents.length)
                : t.topbar.demoIncidentMeta}
          </span>
        </div>
        <div className="topbar-spacer" />
        <span className="demo-label">
          {runtimePending ? t.topbar.pendingLabel : realMode ? t.topbar.realLabel : t.topbar.demoLabel}
        </span>
        <button className="button button-secondary" onClick={openCommands}>
          <Command size={15} aria-hidden="true" />
          {t.topbar.openCommands}
        </button>
        <button className="icon-button" aria-label={t.topbar.preferences} onClick={() => setPreferencesOpen(true)}>
          <Settings size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="app-body">
        <nav className="nav" aria-label={t.nav.destinations}>
          <ul>
            {nav.map(({ id, label, Icon }) => (
              <li
                key={id}
                className={
                  ["overview", "timeline", "detections", "response"].includes(id) ? "nav-primary" : "nav-secondary"
                }
              >
                <a
                  href={`#/${id}`}
                  aria-label={label}
                  title={label}
                  aria-current={view === id ? "page" : undefined}
                  className={view === id ? "nav-link is-active" : "nav-link"}
                  onClick={(event) => {
                    event.preventDefault();
                    navigate(id);
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                  {id === "detections" && !realMode && (
                    <span
                      className="nav-count"
                      data-count={candidates.filter((item) => item.status === "PENDING").length}
                      aria-hidden="true"
                    />
                  )}
                </a>
              </li>
            ))}
            <li className="nav-more-item">
              <button
                type="button"
                className="nav-link mobile-nav-more"
                aria-label={t.nav.moreDestinations}
                title={t.nav.moreDestinations}
                onClick={openCommands}
              >
                <Menu size={18} aria-hidden="true" />
                <span>{t.nav.moreLabel}</span>
              </button>
            </li>
          </ul>
          <div className="nav-foot">
            <Activity size={15} aria-hidden="true" />
            <span>
              {runtimePending ? (
                t.navFoot.pending
              ) : realMode ? (
                <>
                  {t.navFoot.realConnected}
                  <br />
                  {t.navFoot.realScope}
                </>
              ) : (
                <>
                  {t.navFoot.demoDisconnected}
                  <br />
                  {t.navFoot.demoMockup}
                </>
              )}
            </span>
          </div>
        </nav>
        <main className="main-content">
          {runtimePending ? (
            <div className="state-block" role="status">
              <h1>{t.dataState.backendHeading}</h1>
              <p>{t.dataState.backendPending}</p>
            </div>
          ) : view === "overview" && realMode ? (
            <IncidentsView />
          ) : view === "reports" && realMode ? (
            <ReportsView />
          ) : view === "detections" && realMode ? (
            <DetectionsView
              evidence={nativeEvidenceQuery.data ?? []}
              evidenceLoading={nativeEvidenceQuery.isPending}
              evidenceError={nativeEvidenceQuery.error ? nativeErrorMessage(nativeEvidenceQuery.error, t) : ""}
              initialEvidenceId={nativeSession?.evidenceId}
              onNotify={notify}
            />
          ) : view === "response" && realMode ? (
            <ResponseView />
          ) : view === "timeline" || view === "bookmarks" ? (
            <TimelineView
              events={displayEvents}
              candidates={realMode ? [] : candidates}
              bookmarks={bookmarkSet}
              selectedEvent={displaySelectedEvent}
              dataState={realMode ? timelineDataState : dataState}
              realMode={realMode}
              errorMessage={realMode ? visibleNativeError : ""}
              onApplyRealFilter={realMode ? applyNativeFilter : undefined}
              pagination={
                realMode && nativePage
                  ? {
                      offset: nativePage.offset,
                      limit: 200,
                      total: nativePage.total,
                      busy: nativeBusy,
                      onPrevious: () => {
                        void loadNativeTimeline(
                          nativePage.job.job_id,
                          Math.max(0, nativePage.offset - 200),
                          false,
                          nativeFilter,
                        );
                      },
                      onNext: () => {
                        void loadNativeTimeline(nativePage.job.job_id, nativePage.offset + 200, false, nativeFilter);
                      },
                    }
                  : undefined
              }
              bookmarksOnly={view === "bookmarks"}
              deepLinkNotice={deepLinkIssue ? t.timeline.deepLinkNotFound(deepLinkIssue, displaySelectedEvent?.id) : ""}
              onToggleBookmark={toggleBookmark}
              onSelectEvent={(event) => selectEvent(event)}
              onRetry={() => {
                const attempt = nativeTimelineAttempt.current;
                if (realMode && attempt) {
                  void loadNativeTimeline(attempt.jobId, attempt.offset, attempt.reportMissingEvent, attempt.filter);
                } else if (realMode && nativePage) {
                  void loadNativeTimeline(nativePage.job.job_id, nativePage.offset, false, nativeFilter);
                } else if (realMode && nativeSession?.jobId) {
                  void loadNativeTimeline(nativeSession.jobId, 0, false, nativeFilter);
                } else if (realMode) {
                  navigate("evidence");
                } else {
                  setDataState("ready");
                }
              }}
              onNavigate={(next) =>
                next === "detections" && displaySelectedEvent ? reviewCandidates(displaySelectedEvent) : navigate(next)
              }
              onNotify={notify}
            />
          ) : (
            <SecondaryView {...secondaryProps} view={view} />
          )}
        </main>
      </div>
      <footer className="statusbar">
        <span>
          <span className="status-dot" aria-hidden="true" />
          {runtimePending ? t.statusbar.pending : realMode ? t.statusbar.realCustody : t.statusbar.demoCustody}
        </span>
        <span>{t.statusbar.local}</span>
        <span className="statusbar-right">
          UTC · {density === "compact" ? t.density.compact : t.density.comfortable} · {view}
        </span>
      </footer>
      {toast && (
        <div className="toast" role="status">
          {toast.message}
        </div>
      )}

      <Modal open={preferencesOpen} title={t.preferences.title} onClose={() => setPreferencesOpen(false)}>
        <div className="preference-grid">
          <fieldset>
            <legend>{t.preferences.theme}</legend>
            <div className="theme-options">
              <label>
                <input type="radio" name="theme" checked={theme === "dark"} onChange={() => setTheme("dark")} />
                {t.preferences.themeDark} <span>{t.preferences.themeDarkHint}</span>
              </label>
              <label>
                <input type="radio" name="theme" checked={theme === "light"} onChange={() => setTheme("light")} />
                {t.preferences.themeLight} <span>{t.preferences.themeLightHint}</span>
              </label>
              <label>
                <input type="radio" name="theme" checked={theme === "golden"} onChange={() => setTheme("golden")} />
                {t.preferences.themeGolden} <span>{t.preferences.themeGoldenHint}</span>
              </label>
              <label>
                <input type="radio" name="theme" checked={theme === "contrast"} onChange={() => setTheme("contrast")} />
                {t.preferences.themeContrast}
              </label>
            </div>
            <p>{t.preferences.themeHint}</p>
          </fieldset>
          <fieldset>
            <legend>{t.preferences.density}</legend>
            <label>
              <input
                type="radio"
                name="density"
                checked={density === "compact"}
                onChange={() => setDensity("compact")}
              />
              {t.preferences.densityCompact}
            </label>
            <label>
              <input
                type="radio"
                name="density"
                checked={density === "comfortable"}
                onChange={() => setDensity("comfortable")}
              />
              {t.preferences.densityComfortable}
            </label>
            <p>{t.preferences.densityHint}</p>
          </fieldset>
          <fieldset>
            <legend>{t.preferences.language}</legend>
            <label>
              <input
                type="radio"
                name="language"
                checked={language === "pt-BR"}
                onChange={() => setLanguage("pt-BR")}
              />
              {t.preferences.languagePtBr}
            </label>
            <label>
              <input type="radio" name="language" checked={language === "en"} onChange={() => setLanguage("en")} />
              {t.preferences.languageEn}
            </label>
            <p>{t.preferences.languageHint}</p>
          </fieldset>
          <fieldset>
            <legend>{t.preferences.mockupState}</legend>
            <label>
              {t.preferences.exerciseData}
              <select value={dataState} onChange={(event) => setDataState(event.target.value as DataState)}>
                <option value="ready">{t.preferences.stateReady}</option>
                <option value="loading">{t.preferences.stateLoading}</option>
                <option value="empty">{t.preferences.stateEmpty}</option>
                <option value="error">{t.preferences.stateError}</option>
              </select>
            </label>
            <p>{t.preferences.mockupHint}</p>
          </fieldset>
        </div>
        <button className="button button-primary" onClick={() => setPreferencesOpen(false)}>
          {t.common.closeAndKeep}
        </button>
      </Modal>

      <Modal open={commandsOpen} title={t.commands.title} onClose={() => setCommandsOpen(false)}>
        <div onKeyDown={handleCommandKeys}>
          <label className="field">
            <span className="field-label">{t.commands.search}</span>
            <input
              className="field-input"
              type="search"
              autoFocus
              value={commandQuery}
              aria-controls="workbench-command-list"
              aria-describedby="workbench-command-hint"
              placeholder={t.commands.searchPlaceholder}
              onChange={(event) => setCommandQuery(event.target.value)}
            />
          </label>
          <div className="command-list" id="workbench-command-list" role="group" aria-label={t.commands.results}>
            {visibleNavCommands.map(({ id, label, Icon }, index) => (
              <button
                key={id}
                ref={(button) => {
                  commandButtons.current[index] = button;
                }}
                type="button"
                className="command-item"
                onClick={() => {
                  navigate(id);
                  setCommandsOpen(false);
                }}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            ))}
            {themeCommandVisible && (
              <button
                ref={(button) => {
                  commandButtons.current[visibleNavCommands.length] = button;
                }}
                type="button"
                className="command-item"
                onClick={() => {
                  setTheme(
                    theme === "dark"
                      ? "light"
                      : theme === "light"
                        ? "golden"
                        : theme === "golden"
                          ? "contrast"
                          : "dark",
                  );
                  setCommandsOpen(false);
                }}
              >
                <Settings size={17} aria-hidden="true" />
                {t.commands.toggleTheme}
              </button>
            )}
            {visibleCommandCount === 0 && (
              <p className="command-empty" role="status">
                {t.commands.empty}
              </p>
            )}
          </div>
          <p className="view-subtitle" id="workbench-command-hint">
            {t.commands.hint}
          </p>
        </div>
      </Modal>
    </div>
  );
}
