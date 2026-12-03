import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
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

/**
 * Guarda JAG-05: toda classe estática usada em `className` precisa de regra CSS
 * própria, salvo ganchos semânticos declarados. Isso fecha a classe de defeitos
 * de JAG-01 (`field-button` sem regra) sem depender de browser.
 */
export function findStaticClassNames(source: string): Set<string> {
  const sourceFile = ts.createSourceFile("fixture.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const classes = new Set<string>();
  const add = (text: string) => {
    for (const token of text.split(/\s+/).filter(Boolean)) classes.add(token);
  };
  const collect = (node: ts.Node): void => {
    // Arrays dentro da expressão (ex.: `["overview", ...].includes(id)`) são
    // lógica de seleção, não nomes de classe.
    if (ts.isArrayLiteralExpression(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      add(node.text);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      add(node.head.text);
      for (const span of node.templateSpans) add(span.literal.text);
      return;
    }
    node.forEachChild(collect);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node) && node.name.getText(sourceFile) === "className" && node.initializer) {
      collect(node.initializer);
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
  return classes;
}

export function findUndefinedCssClasses(sources: string[], css: string, intentional: string[] = []): string[] {
  const defined = new Set(
    Array.from(css.matchAll(/\.(-?[_a-zA-Z]+[_a-zA-Z0-9-]*)/g), (match) => match[1]).filter(
      (token): token is string => token !== undefined,
    ),
  );
  const allowed = new Set(intentional);
  const missing = new Set<string>();
  for (const source of sources) {
    for (const token of findStaticClassNames(source)) {
      // Prefixos dinâmicos (ex.: `severity-${...}`) têm a família coberta por
      // teste próprio; não são classes completas.
      if (token.endsWith("-") || defined.has(token) || allowed.has(token)) continue;
      missing.add(token);
    }
  }
  return Array.from(missing).sort();
}

// Ganchos semânticos/estado sem regra própria: herdam de `.view`, `.panel` e
// `.nav-link` e servem a seletores compostos e a testes. Ausência fora desta
// lista é defeito de apresentação, não hook.
const INTENTIONAL_UNSTYLED_CLASSES = [
  "candidate",
  "deliverable-preview",
  "mobile-nav-more",
  "native-audit-view",
  "native-detections-view",
  "native-incidents-view",
  "native-reports-view",
  "native-response-items",
  "nav-primary",
];

function localTsxSources(): string[] {
  // `process.cwd()` é a raiz do workbench no Vitest; `import.meta.url` não é
  // confiável aqui porque o ambiente jsdom da suíte completa muda o scheme.
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : [],
    );
  return walk(join(process.cwd(), "src")).map((path) => readFileSync(path, "utf8"));
}

function localCss(): string {
  return ["styles.css", "views.css"].map((name) => readFileSync(join(process.cwd(), "src", name), "utf8")).join("\n");
}

describe("cobertura de classes CSS (JAG-05)", () => {
  it("detecta classe sem regra em uma fixture mínima", () => {
    const source = 'const view = <button className="panel field-button">Enviar</button>;';
    expect(findUndefinedCssClasses([source], ".panel { padding: 4px; }")).toEqual(["field-button"]);
  });

  it("ignora arrays de lógica e prefixos dinâmicos na extração", () => {
    const source =
      'const view = <a className={cn("nav-link", ["overview"].includes(id) ? "nav-primary" : "nav-secondary")}><span className={`status-badge severity-${severity}`} /></a>;';
    expect(
      findUndefinedCssClasses([source], ".nav-link {} .nav-secondary {} .status-badge {}", ["nav-primary"]),
    ).toEqual([]);
  });

  it("não deixa className estático sem regra nos estilos locais do Workbench", () => {
    expect(findUndefinedCssClasses(localTsxSources(), localCss(), INTENTIONAL_UNSTYLED_CLASSES)).toEqual([]);
  });

  it("cobre toda a família de severidades emitida pelo mapper real (JAG-03)", () => {
    const css = localCss();
    for (const severity of ["HIGH", "MEDIUM", "LOW", "INFO", "UNKNOWN"]) {
      expect(css, `.severity-${severity} precisa de tratamento deliberado`).toMatch(
        new RegExp(`\\.severity-${severity}\\b`),
      );
    }
  });
});
