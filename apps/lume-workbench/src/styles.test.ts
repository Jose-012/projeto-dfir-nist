import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

export function findMissingCssVariables(css: string) {
  const definitions = new Set(
    Array.from(css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g), (match) => match[1]).filter(
      (token): token is string => token !== undefined,
    ),
  );
  const references = Array.from(css.matchAll(/var\(\s*(--[\w-]+)/g), (match) => match[1]).filter(
    (token): token is string => token !== undefined,
  );
  return Array.from(new Set(references.filter((token) => !definitions.has(token)))).sort();
}

describe("tokens semânticos CSS", () => {
  it("detecta uma referência ausente em uma fixture mínima", () => {
    const fixture = ":root { --muted: #53635b; } .pagination { color: var(--text-muted); }";
    expect(findMissingCssVariables(fixture)).toEqual(["--text-muted"]);
  });

  it("não deixa referências sem definição nos estilos locais do Workbench", () => {
    const files = ["./styles.css", "./views.css"].map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));
    expect(findMissingCssVariables(files.join("\n"))).toEqual([]);
  });
});
