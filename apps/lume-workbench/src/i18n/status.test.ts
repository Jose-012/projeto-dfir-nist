import { describe, expect, it } from "vitest";
import { en } from "./en";
import { ptBR } from "./pt-BR";
import { statusLabel } from "./status";

describe("statusLabel", () => {
  it("traduz o texto PT-BR sem alterar o idioma English", () => {
    expect(statusLabel(ptBR, "COMPLETED")).toBe("Concluído");
    expect(statusLabel(ptBR, "HIGH")).toBe("Alta");
    expect(statusLabel(ptBR, "PENDING")).toBe("Pendente");
    expect(statusLabel(en, "COMPLETED")).toBe("COMPLETED");
    expect(statusLabel(en, "HIGH")).toBe("HIGH");
  });

  it("aceita estados em minúsculas e preserva enums futuros sem conversão silenciosa", () => {
    expect(statusLabel(ptBR, " open ")).toBe("Aberto");
    expect(statusLabel(ptBR, "in_progress")).toBe("Em andamento");
    expect(statusLabel(ptBR, "FUTURE_BACKEND_STATE")).toBe("FUTURE_BACKEND_STATE");
    expect(statusLabel(en, "mixedCaseValue")).toBe("mixedCaseValue");
  });
});
