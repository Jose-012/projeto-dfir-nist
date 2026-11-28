import { Bookmark } from "lucide-react";
import { eventTime } from "../lib/filter";
import type { TimelineEvent } from "../types";

interface EventListProps {
  events: TimelineEvent[];
  bookmarks: Set<string>;
  selectedId: string;
  onSelect: (event: TimelineEvent) => void;
  onToggleBookmark: (id: string) => void;
}

export function EventList({ events, bookmarks, selectedId, onSelect, onToggleBookmark }: EventListProps) {
  return <ol className="event-list" aria-label="Eventos filtrados">{events.map((event) => <li key={event.id} className={selectedId === event.id ? "is-selected" : ""}>
    <span className="event-list-route" aria-hidden="true"><span /></span>
    <button type="button" className="event-list-main" onClick={() => onSelect(event)} aria-label={`${event.summary}, ${eventTime(event.timestamp)} UTC, ${event.channel}, severidade ${event.severity}`}>
      <span className="event-list-kicker"><time className="mono" dateTime={event.timestamp}>{eventTime(event.timestamp)}</time><span className={`status-badge severity-${event.severity}`}>{event.severity}</span></span>
      <strong>{event.summary}</strong>
      <span className="event-list-meta"><span className="mono">ID {event.eventId} · #{event.recordId}</span><span>{event.channel} · {event.host}</span></span>
    </button>
    <button type="button" className="icon-button event-list-bookmark" aria-label={`${bookmarks.has(event.id) ? "Remover bookmark de" : "Marcar evento"} ${event.rawReference}`} onClick={() => onToggleBookmark(event.id)}><Bookmark size={16} fill={bookmarks.has(event.id) ? "currentColor" : "none"} aria-hidden="true" /></button>
  </li>)}</ol>;
}
