import type { Channel, Severity, TimelineEvent } from "../types";

const FIELD_MAP: Record<string, (event: TimelineEvent) => string | number | undefined> = {
  event_id: (event) => event.eventId,
  record_id: (event) => event.recordId,
  channel: (event) => event.channel,
  host: (event) => event.host,
  account: (event) => event.account,
  source_ip: (event) => event.sourceIp,
  destination_ip: (event) => event.destinationIp,
  process: (event) => event.process,
  source_type: (event) => event.sourceType,
  action: (event) => event.action,
  outcome: (event) => event.outcome,
  evidence_id: (event) => event.evidenceId,
};

export function validateFilter(query: string): string | null {
  for (const token of query.trim().split(/\s+/).filter(Boolean)) {
    const separator = token.indexOf(":");
    if (separator < 0) continue;
    const field = token.slice(0, separator);
    const value = token.slice(separator + 1);
    if (!FIELD_MAP[field]) return `Campo desconhecido: ${field}. Use campos como event_id, channel, host ou source_ip.`;
    if (!value) return `Informe um valor para ${field}:.`;
  }
  return null;
}

export function buildNativeTimelineFilter(query: string, severity: "ALL" | Severity, channel: "ALL" | Channel): string {
  return [query.trim(), channel === "ALL" ? "" : `channel:${channel}`, severity === "ALL" ? "" : `severity:${severity}`]
    .filter(Boolean)
    .join(" ");
}

export function filterEvents(
  events: TimelineEvent[],
  query: string,
  severity: "ALL" | Severity,
  channel: "ALL" | Channel,
): TimelineEvent[] {
  if (validateFilter(query)) return [];
  const terms = query.trim().toLocaleLowerCase("pt-BR").split(/\s+/).filter(Boolean);

  return events.filter((event) => {
    if (severity !== "ALL" && event.severity !== severity) return false;
    if (channel !== "ALL" && event.channel !== channel) return false;

    return terms.every((term) => {
      const separator = term.indexOf(":");
      if (separator > 0) {
        const field = term.slice(0, separator);
        const expected = term.slice(separator + 1);
        const actual = FIELD_MAP[field]?.(event);
        return String(actual ?? "").toLocaleLowerCase("pt-BR") === expected;
      }

      const haystack = [
        event.summary,
        event.account,
        event.host,
        event.process,
        event.commandLine,
        event.sourceIp,
        event.channel,
        event.eventId,
        event.recordId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return haystack.includes(term);
    });
  });
}

export function groupEventBursts(events: TimelineEvent[]): TimelineEvent[][] {
  const groups: TimelineEvent[][] = [];
  for (const event of events) {
    const current = groups.at(-1);
    const previous = current?.at(-1);
    const elapsed = previous ? Date.parse(event.timestamp) - Date.parse(previous.timestamp) : Number.NaN;
    const equivalent =
      previous &&
      previous.eventId === event.eventId &&
      previous.channel === event.channel &&
      previous.host === event.host &&
      previous.account === event.account &&
      previous.action === event.action &&
      previous.outcome === event.outcome &&
      previous.summary === event.summary &&
      previous.evidenceId === event.evidenceId;
    if (current && equivalent && elapsed >= 0 && elapsed <= 60_000) current.push(event);
    else groups.push([event]);
  }
  return groups;
}

export function eventTime(timestamp: string): string {
  return timestamp.slice(11, 19);
}

export function eventDate(timestamp: string): string {
  return timestamp.slice(0, 10);
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}
