import { Fragment, useState } from "react";
import { Bookmark, ChevronDown, ChevronRight } from "lucide-react";
import { eventTime } from "../lib/filter";
import { statusLabel, useDictionary } from "../i18n";
import type { TimelineEvent } from "../types";

interface EventListProps {
  groups: TimelineEvent[][];
  bookmarks: Set<string>;
  selectedId: string;
  onSelect: (event: TimelineEvent) => void;
  onToggleBookmark: (id: string) => void;
}

export function EventList({ groups, bookmarks, selectedId, onSelect, onToggleBookmark }: EventListProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const t = useDictionary();

  function toggleBurst(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderEvent(event: TimelineEvent) {
    return (
      <li key={event.id} className={selectedId === event.id ? "is-selected" : ""}>
        <span className="event-list-route" aria-hidden="true">
          <span />
        </span>
        <button
          type="button"
          className="event-list-main"
          onClick={() => onSelect(event)}
          aria-label={t.eventList.ariaEvent(
            event.summary,
            eventTime(event.timestamp),
            event.channel,
            statusLabel(t, event.severity),
          )}
        >
          <span className="event-list-kicker">
            <time className="mono" dateTime={event.timestamp}>
              {eventTime(event.timestamp)}
            </time>
            <span className={`status-badge severity-${event.severity}`}>{statusLabel(t, event.severity)}</span>
          </span>
          <strong>{event.summary}</strong>
          <span className="event-list-meta">
            <span className="mono">{t.eventList.idRecord(event.eventId, event.recordId)}</span>
            <span>
              {event.channel} · {event.host}
            </span>
          </span>
        </button>
        <button
          type="button"
          className="icon-button event-list-bookmark"
          aria-label={
            bookmarks.has(event.id)
              ? t.eventList.unbookmarkEvent(event.rawReference)
              : t.eventList.bookmarkEvent(event.rawReference)
          }
          onClick={() => onToggleBookmark(event.id)}
        >
          <Bookmark size={16} fill={bookmarks.has(event.id) ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </li>
    );
  }

  return (
    <ol className="event-list" aria-label={t.eventList.label}>
      {groups.map((group) => {
        const first = group[0];
        if (!first) return null;
        const last = group.at(-1) ?? first;
        if (group.length === 1) return <Fragment key={first.id}>{renderEvent(first)}</Fragment>;
        const isExpanded = expanded.has(first.id);
        const severity = group.some((event) => event.severity === "HIGH")
          ? "HIGH"
          : group.some((event) => event.severity === "MEDIUM")
            ? "MEDIUM"
            : "INFO";
        return (
          <Fragment key={first.id}>
            <li className="event-burst">
              <span className="event-list-route" aria-hidden="true">
                <span />
              </span>
              <button
                type="button"
                className="event-list-main"
                aria-expanded={isExpanded}
                onClick={() => toggleBurst(first.id)}
                aria-label={t.eventList.burstLabel(isExpanded, group.length, first.summary)}
              >
                <span className="event-list-kicker">
                  <span className="mono">
                    {eventTime(first.timestamp)}–{eventTime(last.timestamp)}
                  </span>
                  <span className={`status-badge severity-${severity}`}>{statusLabel(t, severity)}</span>
                </span>
                <strong>{t.eventList.similarEvents(group.length)}</strong>
                <span className="event-list-meta">
                  <span>{first.summary}</span>
                  <span>
                    {first.channel} · {first.host}
                  </span>
                </span>
              </button>
              <span className="icon-button event-list-bookmark" aria-hidden="true">
                {isExpanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
              </span>
            </li>
            {isExpanded && group.map(renderEvent)}
          </Fragment>
        );
      })}
    </ol>
  );
}
