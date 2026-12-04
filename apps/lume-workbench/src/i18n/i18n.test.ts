import { describe, expect, it } from "vitest";
import { en } from "./en";
import { ptBR } from "./pt-BR";
import { DICTIONARIES } from "./index";
import { LANGUAGE_STORAGE_KEY, DEFAULT_LANGUAGE } from "./config";

function entries(value: unknown, prefix = ""): Array<[string, unknown]> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
      entries(item, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [[prefix, value]];
}

const ptFlat = entries(ptBR);
const enFlat = entries(en);

describe("dicionários i18n", () => {
  it("usa PT-BR como idioma padrão e persiste a escolha em storage estável", () => {
    expect(DEFAULT_LANGUAGE).toBe("pt-BR");
    expect(LANGUAGE_STORAGE_KEY).toBe("lume-demo-language-v1");
    expect(Object.keys(DICTIONARIES)).toEqual(["pt-BR", "en"]);
  });

  it("declara o atributo lang correto por idioma", () => {
    expect(ptBR.htmlLang).toBe("pt-BR");
    expect(en.htmlLang).toBe("en");
    expect(ptBR.documentTitle).not.toBe(en.documentTitle);
    expect(ptBR.documentDescription).not.toBe(en.documentDescription);
  });

  it("mantém paridade total de chaves e de tipo entre PT-BR e English", () => {
    const ptPaths = ptFlat.map(([path]) => path);
    const enPaths = enFlat.map(([path]) => path);
    expect(enPaths.slice().sort()).toEqual(ptPaths.slice().sort());
  });

  it("mantém a mesma natureza de valor (texto estático ou função de interpolação)", () => {
    const enByPath = new Map(enFlat);
    for (const [path, value] of ptFlat) {
      const mirror = enByPath.get(path);
      const kind = (item: unknown) => (typeof item === "function" ? "function" : typeof item);
      expect(kind(mirror), `tipo divergente em ${path}`).toBe(kind(value));
    }
  });

  it("não deixa texto vazio em nenhum dicionário", () => {
    for (const [dictionary, flat] of [
      ["pt-BR", ptFlat],
      ["en", enFlat],
    ] as const) {
      for (const [path, value] of flat) {
        if (typeof value === "string") {
          expect(value.trim(), `texto vazio em ${dictionary}.${path}`).not.toBe("");
        }
        if (typeof value === "function") {
          expect(value.length, `função sem parâmetros em ${dictionary}.${path}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("traduz indicadores visíveis sem alterar os tokens internos usados pelos dados", () => {
    expect(ptBR.nav.bookmarks).toBe("Favoritos");
    expect(en.nav.bookmarks).toBe("Bookmarks");
    expect(ptBR.nav.overview).not.toBe(en.nav.overview);
    expect(ptBR.status).not.toEqual(en.status);
    expect(ptBR.status.HIGH).toBe("Alta");
    expect(ptBR.status.PENDING).toBe("Pendente");
    expect(ptBR.status.ANALYZED).toBe("Analisado");
    expect(ptBR.status.COMPLETED).toBe("Concluído");
    expect(en.status.HIGH).toBe("HIGH");
    expect(en.status.PENDING).toBe("PENDING");
  });

  it("interpola valores dinâmicos sem vazar chaves nem separadores", () => {
    expect(ptBR.timeline.realSummary(3, 40, 2)).toBe(
      "3 eventos reais nesta página · 40 correspondências no índice completo · 2 grupos.",
    );
    expect(en.timeline.realSummary(3, 40, null)).toBe("3 real events on this page · 40 matches in the full index.");
    expect(ptBR.timeline.pageRange(1, 200, 640)).toBe("Registros 1–200 de 640");
    expect(en.timeline.pageRange(1, 200, null)).toBe("Records 1–200");
    expect(ptBR.timeline.deleteSavedView("")).toBe("Excluir vista selecionada");
    expect(en.timeline.deleteSavedView("BEC")).toBe("Delete view BEC");
    expect(ptBR.evidence.importAndAnalysisDone(12)).toContain("12");
    expect(ptBR.inspector.reviewCandidates(2)).toBe("Revisar 2 candidato(s)");
    expect(en.toast.fileGenerated("relatorio-demo.txt")).toBe("relatorio-demo.txt generated locally.");
  });

  it("expõe os labels do inspector achatados, sem subseção fields duplicada", () => {
    // `fields` continua existindo como label da aba, mas o objeto aninhado que
    // antes colidia com ele virou chaves planas dentro de `inspector`.
    expect(typeof ptBR.inspector.fields).toBe("string");
    expect(typeof en.inspector.fields).toBe("string");
    expect(ptBR.inspector.fields).toBe("Campos");
    expect(en.inspector.fields).toBe("Fields");

    const detailKeys = ["timestamp", "eventId", "channel", "host", "account", "sourceIp", "process", "parser"].filter(
      (key) => typeof ptBR.inspector[key as keyof typeof ptBR.inspector] === "string",
    );
    expect(detailKeys).toHaveLength(8);
    expect(ptBR.inspector.notRecorded).toBe("Não registrada");
    expect(en.inspector.notRecorded).toBe("Not recorded");
  });

  it("mantém os labels de campos crus do mapper real com paridade PT-BR/English", () => {
    expect(Object.keys(ptBR.inspector.fieldsLabels)).toEqual(Object.keys(en.inspector.fieldsLabels));
    expect(ptBR.inspector.fieldsLabels.evidenceReference).toBe("Referência da evidência");
    expect(en.inspector.fieldsLabels.evidenceReference).toBe("Evidence reference");
  });

  it("expõe os textos de fallback do serviço local nos dois idiomas", () => {
    expect(ptBR.nativeErrorFallback).toContain("serviço local");
    expect(en.nativeErrorFallback).toContain("local service");
    expect(ptBR.notInformed).toBe("Não informado");
    expect(en.notInformed).toBe("Not informed");
  });

  it("mantém o dicionário livre de JSX para permitir paridade por teste", () => {
    for (const [dictionary, flat] of [
      ["pt-BR", ptFlat],
      ["en", enFlat],
    ] as const) {
      for (const [path, value] of flat) {
        expect(
          ["string", "number", "boolean", "function"].includes(typeof value),
          `valor não serializável em ${dictionary}.${path}`,
        ).toBe(true);
      }
    }
  });
});
