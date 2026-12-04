import type { Dictionary } from "./pt-BR";

/**
 * Resolve somente o texto visível de um indicador. O token original continua
 * sendo usado em IPC, filtros, classes CSS, persistência e comparações.
 *
 * O backend expõe alguns estados como `string`; um valor novo ou desconhecido
 * deve permanecer visível em vez de ser ocultado ou convertido silenciosamente.
 */
export function statusLabel(t: Dictionary, value: string): string {
  const token = value.trim().toUpperCase() as keyof Dictionary["status"];
  return t.status[token] ?? value;
}
