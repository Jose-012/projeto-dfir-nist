import { Fragment, useMemo, useState } from "react";
import { Bookmark, ChevronDown, ChevronRight, Download, Layers3, Save, Search, Trash2 } from "lucide-react";
import { buildNativeTimelineFilter, filterEvents, eventTime, groupEventBursts, validateFilter } from "../lib/filter";
import { usePersistentState } from "../hooks/usePersistentState";
import { statusLabel, useDictionary } from "../i18n";
import { Modal } from "../components/Modal";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { EventInspector } from "./EventInspector";
import { EventList } from "./EventList";
import type { Channel, DataState, DetectionCandidate, SavedView, Severity, TimelineEvent, ViewId } from "../types";

interface TimelineProps {
  events: TimelineEvent[];
  candidates: DetectionCandidate[];
  bookmarks: Set<string>;
  selectedEvent?: TimelineEvent | undefined;
  dataState: DataState;
  bookmarksOnly?: boolean | undefined;
  deepLinkNotice?: string | undefined;
  realMode?: boolean | undefined;
  errorMessage?: string | undefined;
  onApplyRealFilter?: ((filter: string) => void) | undefined;
  pagination?:
    | {
        offset: number;
        limit: number;
        total: number | null;
        busy: boolean;
        onPrevious: () => void;
        onNext: () => void;
      }
    | undefined;
  onToggleBookmark: (id: string) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onRetry: () => void;
  onNavigate: (view: ViewId) => void;
  onNotify: (message: string) => void;
}

export function TimelineView(props: TimelineProps) {
  const { events, bookmarks, selectedEvent, bookmarksOnly = false } = props;
  const t = useDictionary();
  const compact = useMediaQuery("(max-width: 1100px)");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [severity, setSeverity] = useState<"ALL" | Severity>("ALL");
  const [channel, setChannel] = useState<"ALL" | Channel>("ALL");
  const [appliedSeverity, setAppliedSeverity] = useState<"ALL" | Severity>("ALL");
  const [appliedChannel, setAppliedChannel] = useState<"ALL" | Channel>("ALL");
  const [filterError, setFilterError] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [savedViews, setSavedViews] = usePersistentState<SavedView[]>("lume-demo-saved-views", []);
  const [activeSavedView, setActiveSavedView] = useState("");
  const [groupBursts, setGroupBursts] = useState(false);
  const [expandedBursts, setExpandedBursts] = useState<Set<string>>(new Set());
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const visible = useMemo(() => {
    const source = bookmarksOnly ? events.filter((event) => bookmarks.has(event.id)) : events;
    return props.realMode ? source : filterEvents(source, appliedQuery, appliedSeverity, appliedChannel);
  }, [events, bookmarks, bookmarksOnly, appliedQuery, appliedSeverity, appliedChannel, props.realMode]);
  const displayGroups = useMemo(
    () => (groupBursts ? groupEventBursts(visible) : visible.map((event) => [event])),
    [visible, groupBursts],
  );
  const previewCount = useMemo(() => {
    if (props.realMode) return null;
    const dirty = query !== appliedQuery || severity !== appliedSeverity || channel !== appliedChannel;
    if (!dirty || validateFilter(query)) return null;
    const source = bookmarksOnly ? events.filter((event) => bookmarks.has(event.id)) : events;
    return filterEvents(source, query, severity, channel).length;
  }, [
    appliedChannel,
    appliedQuery,
    appliedSeverity,
    bookmarks,
    bookmarksOnly,
    channel,
    events,
    query,
    severity,
    props.realMode,
  ]);

  function apply() {
    if (props.realMode) {
      props.onApplyRealFilter?.(buildNativeTimelineFilter(query, severity, channel));
    } else {
      const validation = validateFilter(query);
      if (validation) {
        setFilterError(validation);
        return;
      }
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
    setDeleteOpen(false);
    props.onNotify(t.timeline.deletedView(active.name));
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(visible, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = props.realMode
      ? `lume-eventos-reais-pagina-${(props.pagination?.offset ?? 0) + 1}.json`
      : "lume-eventos-demo.json";
    anchor.click();
    URL.revokeObjectURL(url);
    props.onNotify(props.realMode ? t.timeline.exportedReal(visible.length) : t.timeline.exportedDemo(visible.length));
  }

  return (
    <div className="work-area">
      <section className="workspace" aria-labelledby="timeline-title">
        <header className="view-header">
          <div>
            <h1 id="timeline-title">
              {bookmarksOnly
                ? props.realMode
                  ? t.timeline.bookmarksRealTitle
                  : t.timeline.bookmarksTitle
                : t.timeline.title}
            </h1>
            <p>
              {props.realMode
                ? bookmarksOnly
                  ? t.timeline.realBookmarksSummary(visible.length, bookmarks.size, props.pagination?.total ?? null)
                  : t.timeline.realSummary(
                      visible.length,
                      props.pagination?.total ?? null,
                      groupBursts ? displayGroups.length : null,
                    )
                : t.timeline.demoSummary(
                    visible.length,
                    bookmarksOnly ? bookmarks.size : events.length,
                    groupBursts ? displayGroups.length : null,
                  )}
            </p>
          </div>
          <div className="button-row">
            <button
              className="button button-secondary"
              type="button"
              aria-pressed={groupBursts}
              onClick={() => {
                setGroupBursts((current) => !current);
                setExpandedBursts(new Set());
              }}
            >
              <Layers3 size={15} aria-hidden="true" />
              {groupBursts ? t.timeline.ungroupBursts : t.timeline.groupBursts}
            </button>
            <button className="button button-secondary" type="button" onClick={() => setSaveOpen(true)}>
              <Save size={15} aria-hidden="true" />
              {t.timeline.saveView}
            </button>
            <button className="button button-secondary" type="button" onClick={exportJson}>
              <Download size={15} aria-hidden="true" />
              {t.timeline.exportJson}
            </button>
          </div>
        </header>
        {props.deepLinkNotice && (
          <p className="notice notice-warning" role="alert">
            {props.deepLinkNotice}
          </p>
        )}
        <form
          className="filter-bar"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <label className="filter-search">
            <span>{t.timeline.filterEvents}</span>
            <div>
              <Search size={15} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setFilterError("");
                }}
                placeholder={t.timeline.filterPlaceholder}
                aria-invalid={filterError ? true : undefined}
                aria-describedby={
                  filterError
                    ? "timeline-filter-hint timeline-filter-error"
                    : previewCount !== null
                      ? "timeline-filter-hint timeline-filter-preview"
                      : "timeline-filter-hint"
                }
              />
            </div>
          </label>
          <label>
            <span>{t.timeline.severity}</span>
            <select
              value={severity}
              onChange={(event) => {
                setSeverity(event.target.value as "ALL" | Severity);
                setFilterError("");
              }}
            >
              <option value="ALL">{t.timeline.severityAll}</option>
              <option value="HIGH">{statusLabel(t, "HIGH")}</option>
              <option value="MEDIUM">{statusLabel(t, "MEDIUM")}</option>
              <option value="LOW">{statusLabel(t, "LOW")}</option>
              <option value="INFO">{statusLabel(t, "INFO")}</option>
            </select>
          </label>
          <label>
            <span>{t.timeline.channel}</span>
            <select
              value={channel}
              onChange={(event) => {
                setChannel(event.target.value as "ALL" | Channel);
                setFilterError("");
              }}
            >
              <option value="ALL">{t.timeline.channelAll}</option>
              <option>Security</option>
              <option>PowerShell</option>
              <option>JSONL</option>
              <option>System</option>
              <option>Sysmon</option>
            </select>
          </label>
          <button className="button button-primary" type="submit">
            {t.timeline.applyFilter}
          </button>
          {savedViews.length > 0 && (
            <div className="saved-view-control">
              <label>
                <span>{t.timeline.savedViews}</span>
                <select
                  value={activeSavedView}
                  onChange={(event) => {
                    setActiveSavedView(event.target.value);
                    const saved = savedViews.find((item) => item.id === event.target.value);
                    if (saved) {
                      setQuery(saved.query);
                      setAppliedQuery(saved.query);
                      setSeverity(saved.severity);
                      setAppliedSeverity(saved.severity);
                      setChannel(saved.channel);
                      setAppliedChannel(saved.channel);
                      setFilterError("");
                      if (props.realMode) {
                        props.onApplyRealFilter?.(
                          buildNativeTimelineFilter(saved.query, saved.severity, saved.channel),
                        );
                      }
                    }
                  }}
                >
                  <option value="">{t.timeline.savedViewsPlaceholder}</option>
                  {savedViews.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {activeSavedView && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t.timeline.deleteSavedView(
                    savedViews.find((item) => item.id === activeSavedView)?.name ?? "",
                  )}
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </form>
        <p className="view-subtitle filter-hint" id="timeline-filter-hint">
          {props.realMode ? t.timeline.filterSyntaxReal : t.timeline.filterSyntax}
        </p>
        {previewCount !== null && !filterError && (
          <p className="view-subtitle filter-preview" id="timeline-filter-preview" role="status">
            {t.timeline.filterPreview(previewCount)}
          </p>
        )}
        {filterError && (
          <p className="notice notice-error" id="timeline-filter-error" role="alert">
            {filterError} {t.timeline.filterErrorSuffix}
          </p>
        )}
        {props.dataState !== "ready" ? (
          <DataPanel
            state={props.dataState}
            onRetry={props.onRetry}
            realMode={props.realMode}
            errorMessage={props.errorMessage}
          />
        ) : visible.length === 0 ? (
          <div className="state-block">
            <h2>{t.timeline.emptyHeading}</h2>
            <p>
              {props.realMode
                ? bookmarksOnly
                  ? t.timeline.emptyRealBookmarks(bookmarks.size)
                  : t.timeline.emptyReal
                : t.timeline.emptyDemo}
            </p>
            <button
              className="button button-secondary"
              onClick={() => {
                setQuery("");
                setAppliedQuery("");
                setSeverity("ALL");
                setAppliedSeverity("ALL");
                setChannel("ALL");
                setAppliedChannel("ALL");
                setFilterError("");
                if (props.realMode) props.onApplyRealFilter?.("");
              }}
            >
              {t.timeline.clearFilter}
            </button>
          </div>
        ) : compact ? (
          <EventList
            groups={displayGroups}
            bookmarks={bookmarks}
            selectedId={selectedEvent?.id ?? ""}
            onSelect={selectEvent}
            onToggleBookmark={props.onToggleBookmark}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table event-table">
              <thead>
                <tr>
                  <th>{t.timeline.timeUtc}</th>
                  <th>{t.timeline.event}</th>
                  <th>{t.timeline.channel}</th>
                  <th>{t.timeline.origin}</th>
                  <th>{t.timeline.description}</th>
                  <th>
                    {t.timeline.state}
                    <span className="sr-only">{t.timeline.currentFilter(appliedQuery)}</span>
                  </th>
                  <th>
                    <span className="sr-only">{t.timeline.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayGroups.map((group) => {
                  const first = group[0];
                  if (!first) return null;
                  const last = group.at(-1) ?? first;
                  const expanded = expandedBursts.has(first.id);
                  return (
                    <Fragment key={first.id}>
                      {group.length > 1 && (
                        <tr className="event-burst-row">
                          <td colSpan={7}>
                            <button
                              type="button"
                              className="burst-button"
                              aria-expanded={expanded}
                              onClick={() => toggleBurst(first.id)}
                            >
                              {expanded ? (
                                <ChevronDown size={15} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={15} aria-hidden="true" />
                              )}
                              {expanded ? t.timeline.burstClose : t.timeline.burstOpen}{" "}
                              {t.timeline.burstButton(group.length, first.summary)}
                              <span>
                                {t.timeline.burstRange(eventTime(first.timestamp), eventTime(last.timestamp))}
                              </span>
                            </button>
                          </td>
                        </tr>
                      )}
                      {(group.length === 1 || expanded) &&
                        group.map((event) => (
                          <tr
                            key={event.id}
                            className={selectedEvent?.id === event.id ? "is-selected" : ""}
                            onClick={() => selectEvent(event)}
                          >
                            <td className="mono route-cell">
                              <span className="route-node" aria-hidden="true" />
                              {eventTime(event.timestamp)}
                            </td>
                            <td className="mono">
                              {event.eventId}
                              <span className="record-id">#{event.recordId}</span>
                            </td>
                            <td>{event.channel}</td>
                            <td>{event.host}</td>
                            <td>
                              <button type="button" className="row-select" onClick={() => selectEvent(event)}>
                                {event.summary}
                              </button>
                              <span className="row-meta">
                                {event.account}
                                {event.process ? ` · ${event.process}` : ""}
                              </span>
                            </td>
                            <td>
                              <span className={`status-badge severity-${event.severity}`}>
                                {statusLabel(t, event.severity)}
                              </span>
                            </td>
                            <td>
                              <button
                                className="icon-button"
                                aria-label={
                                  bookmarks.has(event.id)
                                    ? t.timeline.unbookmarkEvent(event.rawReference)
                                    : t.timeline.bookmarkEvent(event.rawReference)
                                }
                                onClick={(click) => {
                                  click.stopPropagation();
                                  props.onToggleBookmark(event.id);
                                }}
                              >
                                <Bookmark
                                  size={16}
                                  fill={bookmarks.has(event.id) ? "currentColor" : "none"}
                                  aria-hidden="true"
                                />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {props.pagination && (
          <nav className="pagination" aria-label={t.timeline.paginationLabel}>
            <button
              type="button"
              className="button button-secondary"
              disabled={props.pagination.busy || props.pagination.offset === 0}
              onClick={props.pagination.onPrevious}
            >
              {t.timeline.previousPage}
            </button>
            <span>
              {t.timeline.pageRange(
                props.pagination.offset + (events.length > 0 ? 1 : 0),
                props.pagination.offset + events.length,
                props.pagination.total,
              )}
            </span>
            <button
              type="button"
              className="button button-secondary"
              disabled={
                props.pagination.busy ||
                events.length === 0 ||
                (props.pagination.total != null && props.pagination.offset + events.length >= props.pagination.total)
              }
              onClick={props.pagination.onNext}
            >
              {t.timeline.nextPage}
            </button>
          </nav>
        )}
      </section>

      {!compact && (
        <aside className="inspector" aria-label={t.timeline.inspectorLabel}>
          {selectedEvent ? (
            <EventInspector
              event={selectedEvent}
              bookmarked={bookmarks.has(selectedEvent.id)}
              onToggleBookmark={props.onToggleBookmark}
              onNavigate={props.onNavigate}
              onNotify={props.onNotify}
            />
          ) : (
            <div className="state-block">
              <h2>{t.timeline.inspectorEmptyHeading}</h2>
              <p>{t.timeline.inspectorEmpty}</p>
            </div>
          )}
        </aside>
      )}
      {compact && selectedEvent && (
        <Modal
          open={inspectorOpen}
          className="modal-inspector"
          title={t.timeline.inspectorTitle}
          onClose={() => setInspectorOpen(false)}
        >
          <EventInspector
            event={selectedEvent}
            bookmarked={bookmarks.has(selectedEvent.id)}
            showHeader={false}
            onToggleBookmark={props.onToggleBookmark}
            onNavigate={props.onNavigate}
            onNotify={props.onNotify}
          />
        </Modal>
      )}
      <Modal open={deleteOpen} title={t.timeline.deleteViewDialogTitle} onClose={() => setDeleteOpen(false)}>
        <p>{t.timeline.deleteViewConfirm(savedViews.find((item) => item.id === activeSavedView)?.name ?? "")}</p>
        <div className="button-row">
          <button type="button" className="button button-secondary" onClick={() => setDeleteOpen(false)}>
            {t.common.cancel}
          </button>
          <button type="button" className="button button-primary" onClick={deleteActiveSavedView}>
            {t.timeline.confirmDeleteView}
          </button>
        </div>
      </Modal>
      <Modal open={saveOpen} title={t.timeline.saveViewDialogTitle} onClose={() => setSaveOpen(false)}>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            const saved: SavedView = {
              id: crypto.randomUUID(),
              name: viewName.trim(),
              query: appliedQuery,
              severity: appliedSeverity,
              channel: appliedChannel,
            };
            setSavedViews((current) => [...current, saved]);
            setViewName("");
            setSaveOpen(false);
            props.onNotify(props.realMode ? t.timeline.savedReal : t.timeline.savedDemo);
          }}
        >
          <label className="field">
            <span className="field-label">{t.timeline.viewName}</span>
            <input
              className="field-input"
              required
              autoFocus
              value={viewName}
              onChange={(event) => setViewName(event.target.value)}
              placeholder={t.timeline.viewNamePlaceholder}
            />
          </label>
          <p className="view-subtitle">{t.timeline.scope(appliedQuery, appliedSeverity, appliedChannel)}</p>
          <button className="button button-primary" disabled={!viewName.trim()} type="submit">
            {t.timeline.saveView}
          </button>
        </form>
      </Modal>
    </div>
  );
}

function DataPanel({
  state,
  onRetry,
  realMode = false,
  errorMessage = "",
}: {
  state: DataState;
  onRetry: () => void;
  realMode?: boolean | undefined;
  errorMessage?: string | undefined;
}) {
  const t = useDictionary();
  const heading =
    state === "loading"
      ? t.dataState.loadingHeading
      : state === "error" && !realMode
        ? t.dataState.errorDemoHeading
        : state === "error"
          ? t.dataState.errorHeading
          : t.dataState.emptyHeading;
  const description =
    state === "error" && errorMessage
      ? errorMessage
      : state === "loading" && !realMode
        ? t.dataState.loadingDemo
        : state === "loading"
          ? t.dataState.loadingReal
          : state === "error" && !realMode
            ? t.dataState.errorDemo
            : state === "error"
              ? t.dataState.errorReal
              : t.dataState.empty;
  return (
    <div className="state-block">
      <h2>{heading}</h2>
      <p>{description}</p>
      {state !== "loading" && (
        <button className="button button-primary" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}
