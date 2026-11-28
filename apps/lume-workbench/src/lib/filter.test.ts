import { describe, expect, it } from "vitest";

import type { Channel, Severity, TimelineEvent } from "../types";
import {
  eventDate,
  eventTime,
  filterEvents,
  formatBytes,
  groupEventBursts,
  validateFilter,
} from "./filter";

function makeEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  const base: TimelineEvent = {
    id: "evt-1",
    recordId: 41002,
    rawReference: "evidence/demo.evtx:12",
    timestamp: "2026-03-11T14:22:41.500Z",
    eventId: 4624,
    channel: "Security",
    provider: "Microsoft-Windows-Security-Auditing",
    sourceType: "EVTX",
    host: "WKSTN-014",
    account: "finance.analyst",
    severity: "HIGH",
    action: "Logon",
    outcome: "success",
    summary: "Logon bem-sucedido com tipo 3 (Network)",
    process: undefined,
    commandLine: undefined,
    sourceIp: "10.20.4.31",
    destinationIp: undefined,
    evidenceId: "EV-001",
    parser: "evtx-record",
    normalizationStatus: "NORMALIZED",
    candidateIds: [],
    fields: {},
  };

  return { ...base, ...overrides };
}

const DEMO_EVENTS: TimelineEvent[] = [
  makeEvent(),
  makeEvent({
    id: "evt-2",
    recordId: 41003,
    timestamp: "2026-03-11T14:23:07.120Z",
    eventId: 4688,
    channel: "Security",
    host: "SRV-FS-02",
    account: "svc_backup",
    severity: "MEDIUM",
    action: "ProcessCreate",
    outcome: "success",
    summary: "Processo criado: powershell.exe",
    process: "powershell.exe",
    commandLine: "powershell.exe -EncodedCommand SQBFAFgA",
    sourceIp: undefined,
    evidenceId: "EV-001",
  }),
  makeEvent({
    id: "evt-3",
    recordId: 41004,
    timestamp: "2026-03-11T14:25:55.000Z",
    eventId: 7040,
    channel: "System",
    host: "WKSTN-014",
    account: "SYSTEM",
    severity: "INFO",
    action: "ServiceStateChange",
    outcome: "observed",
    summary: "Tipo de início de serviço alterado",
    sourceIp: undefined,
    destinationIp: undefined,
    evidenceId: "EV-002",
  }),
];

function ids(events: TimelineEvent[]): string[] {
  return events.map((event) => event.id);
}

describe("validateFilter", () => {
  it("aceita consulta vazia e texto livre sem separador", () => {
    expect(validateFilter("")).toBeNull();
    expect(validateFilter("   ")).toBeNull();
    expect(validateFilter("powershell 10.20.4.31")).toBeNull();
  });

  it("aceita campos conhecidos com valor", () => {
    expect(validateFilter("channel:Security")).toBeNull();
    expect(validateFilter("host:wktn-014 source_ip:10.20.4.31")).toBeNull();
    expect(validateFilter("event_id:4688 record_id:41003")).toBeNull();
  });

  it("rejeita campo desconhecido", () => {
    expect(validateFilter("severity:HIGH")).toContain("Campo desconhecido");
    expect(validateFilter("username:foo")).toContain("Campo desconhecido: username");
  });

  it("rejeita campo conhecido sem valor", () => {
    expect(validateFilter("channel:")).toContain("Informe um valor para channel:");
    expect(validateFilter("host: account:foo")).toContain("host:");
  });

  it("permanece válido para tokens com texto livre após campo válido", () => {
    expect(validateFilter("channel:System powershell")).toBeNull();
  });
});

describe("filterEvents", () => {
  it("devolve todos os eventos com filtros em ALL e consulta vazia", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-2",
      "evt-3",
    ]);
  });

  it("filtra por texto livre no resumo, host, conta, processo ou ip", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "powershell", "ALL", "ALL"))).toEqual([
      "evt-2",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "WKSTN-014", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-3",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "10.20.4.31", "ALL", "ALL"))).toEqual([
      "evt-1",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "svc_backup", "ALL", "ALL"))).toEqual([
      "evt-2",
    ]);
  });

  it("filtra por texto livre sem diferenciar maiúsculas", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "POWERSHELL", "ALL", "ALL"))).toEqual([
      "evt-2",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "Network", "ALL", "ALL"))).toEqual([
      "evt-1",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "TIpO 3", "ALL", "ALL"))).toEqual([
      "evt-1",
    ]);
  });

  it("compara valor de campo por igualdade, sem diferenciar maiúsculas", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "host:WKSTN-014", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-3",
    ]);
    // Termo e valor do campo são normalizados nos dois lados.
    expect(ids(filterEvents(DEMO_EVENTS, "host:wkstn-014", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-3",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "host:WkStN-014", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-3",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "channel:security", "ALL", "ALL"))).toEqual([
      "evt-1",
      "evt-2",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "event_id:4688", "ALL", "ALL"))).toEqual([
      "evt-2",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "record_id:41004", "ALL", "ALL"))).toEqual([
      "evt-3",
    ]);
  });

  it("valor de campo é casado por igualdade, não por pedaço", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "host:WKST", "ALL", "ALL"))).toEqual([]);
    expect(ids(filterEvents(DEMO_EVENTS, "host:WKSTN", "ALL", "ALL"))).toEqual([]);
    expect(ids(filterEvents(DEMO_EVENTS, "event_id:46", "ALL", "ALL"))).toEqual([]);
  });

  it("combina termos com AND (todos precisam casar)", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "powershell host:SRV-FS-02", "ALL", "ALL"))).toEqual(
      ["evt-2"],
    );
    expect(
      ids(filterEvents(DEMO_EVENTS, "powershell host:WKSTN-014", "ALL", "ALL")),
    ).toEqual([]);
    expect(
      ids(filterEvents(DEMO_EVENTS, "channel:Security host:WKSTN-014", "ALL", "ALL")),
    ).toEqual(["evt-1"]);
  });

  it("trata valor vazio em campo como não casado em vez de falso positivo", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "process:", "ALL", "ALL"))).toEqual([]);
    expect(ids(filterEvents(DEMO_EVENTS, "source_ip:", "ALL", "ALL"))).toEqual([]);
  });

  it("devolve vazio quando o campo é desconhecido", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "severity:HIGH", "ALL", "ALL"))).toEqual([]);
    expect(filterEvents(DEMO_EVENTS, "severity:HIGH", "ALL", "ALL")).toHaveLength(0);
  });

  it("filtra por gravidade", () => {
    const high: TimelineEvent[] = filterEvents(DEMO_EVENTS, "", "HIGH", "ALL");
    expect(ids(high)).toEqual(["evt-1"]);

    const medium: TimelineEvent[] = filterEvents(DEMO_EVENTS, "", "MEDIUM", "ALL");
    expect(ids(medium)).toEqual(["evt-2"]);

    expect(filterEvents(DEMO_EVENTS, "", "LOW", "ALL")).toHaveLength(0);
  });

  it("filtra por canal", () => {
    expect(ids(filterEvents(DEMO_EVENTS, "", "ALL", "Security" as Channel))).toEqual([
      "evt-1",
      "evt-2",
    ]);
    expect(ids(filterEvents(DEMO_EVENTS, "", "ALL", "System" as Channel))).toEqual([
      "evt-3",
    ]);
    expect(filterEvents(DEMO_EVENTS, "", "ALL", "JSONL" as Channel)).toHaveLength(0);
  });

  it("combina gravidade e canal com consulta textual", () => {
    const severity: Severity = "MEDIUM";
    const channel: Channel = "Security";
    expect(
      ids(filterEvents(DEMO_EVENTS, "powershell", severity, channel)),
    ).toEqual(["evt-2"]);
    expect(ids(filterEvents(DEMO_EVENTS, "powershell", "HIGH", channel))).toEqual([]);
    expect(ids(filterEvents(DEMO_EVENTS, "powershell", severity, "System"))).toEqual([]);
  });

  it("não muta a lista recebida", () => {
    const snapshot = [...DEMO_EVENTS];
    filterEvents(DEMO_EVENTS, "channel:System", "ALL", "ALL");
    expect(DEMO_EVENTS).toEqual(snapshot);
    expect(DEMO_EVENTS).toHaveLength(3);
  });
});

describe("groupEventBursts", () => {
  it("agrupa somente eventos consecutivos equivalentes a até 60 segundos", () => {
    const events = [
      makeEvent(),
      makeEvent({ id: "evt-2", timestamp: "2026-03-11T14:23:41.500Z" }),
      makeEvent({ id: "evt-3", timestamp: "2026-03-11T14:24:41.500Z" }),
      makeEvent({ id: "evt-4", timestamp: "2026-03-11T14:25:42.500Z" }),
    ];
    expect(groupEventBursts(events).map((group) => ids(group))).toEqual([["evt-1", "evt-2", "evt-3"], ["evt-4"]]);
  });

  it("quebra a rajada quando host, ação ou ordem cronológica muda", () => {
    const events = [
      makeEvent(),
      makeEvent({ id: "evt-2", host: "OTHER", timestamp: "2026-03-11T14:23:11.500Z" }),
      makeEvent({ id: "evt-3", timestamp: "2026-03-11T14:23:41.500Z" }),
      makeEvent({ id: "evt-4", timestamp: "2026-03-11T14:23:21.500Z" }),
    ];
    expect(groupEventBursts(events).map((group) => ids(group))).toEqual([["evt-1"], ["evt-2"], ["evt-3"], ["evt-4"]]);
  });

  it("não muta os eventos nem a ordem de entrada", () => {
    const events = [makeEvent(), makeEvent({ id: "evt-2", timestamp: "2026-03-11T14:23:11.500Z" })];
    const snapshot = [...events];
    const groups = groupEventBursts(events);
    expect(groups).toHaveLength(1);
    expect(events).toEqual(snapshot);
    expect(groups[0]).not.toBe(events);
  });
});

describe("formatação", () => {
  it("extrai hora e data de timestamp ISO", () => {
    expect(eventTime("2026-03-11T14:22:41.500Z")).toBe("14:22:41");
    expect(eventDate("2026-03-11T14:22:41.500Z")).toBe("2026-03-11");
    expect(eventTime("2026-03-11T09:05:00.000Z")).toBe("09:05:00");
  });

  it("formata bytes em KiB e MiB", () => {
    expect(formatBytes(4096)).toBe("4 KiB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MiB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MiB");
    expect(formatBytes(1536)).toBe("2 KiB");
  });

  it("mantém no mínimo 1 KiB para bytes positivos pequenos", () => {
    expect(formatBytes(0)).toBe("1 KiB");
    expect(formatBytes(512)).toBe("1 KiB");
    expect(formatBytes(1023)).toBe("1 KiB");
  });
});