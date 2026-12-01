import type { Page } from "@playwright/test";

/**
 * Suporte de teste para o modo Tauri com IPC simulado do plano de resposta
 * (F1-29, RF-052).
 *
 * O mock só conhece o comando IPC real `response_plan` e devolve o DTO
 * sanitizado que o backend produz. Nada aqui cria estado persistido, executa
 * ação do plano ou toca disco: o mesmo vale para a vista que consome o dado.
 */

export interface ResponsePlanFixture {
  incident_id: string;
  items: Array<{
    id: string;
    domain: string;
    domain_label: string;
    priority: string;
    phase: string;
    effort: string;
    cost_class: string;
    support_kind: string;
    title: string;
    rationale: string;
    precondition: string;
    postcondition: string;
    verification: string;
    framework_reference: string | null;
    regulatory_reference: string | null;
    source: string | null;
    confidence: string | null;
    finding_ids: string[];
    nist_subcategory_ids: string[];
    depends_on: string[];
  }>;
  coverage: Array<{ domain: string; label: string; items: number; general_items: number }>;
}

export const HOSTILE_PLAN_TEXT = "<img src=x onerror=alert(1)> <script>alert(1)</script>";

export function makePlanItem(overrides: Partial<ResponsePlanFixture["items"][number]> = {}) {
  return {
    id: "pl-00000001",
    domain: "OS_HARDENING",
    domain_label: "Hardening de SO e servidores",
    priority: "P1",
    phase: "IMMEDIATE",
    effort: "S",
    cost_class: "LOW",
    support_kind: "FINDING_BACKED",
    title: "Isolar estação afetada",
    rationale: "Movimento lateral observado",
    precondition: "Acesso administrativo ao console",
    postcondition: "Estação isolada da rede produtiva",
    verification: "Confirmar que a estação não responde no segmento",
    framework_reference: null,
    regulatory_reference: null,
    source: "OBSERVED",
    confidence: "MEDIUM",
    finding_ids: ["finding-synthetic"],
    nist_subcategory_ids: ["DE.CM-01"],
    depends_on: [],
    ...overrides,
  };
}

export function makePlan(items = [makePlanItem()]): ResponsePlanFixture {
  return {
    incident_id: "incident-response-real",
    items,
    coverage: [
      { domain: "OS_HARDENING", label: "Hardening de SO e servidores", items: items.length, general_items: 0 },
      { domain: "AUTENTICACAO_ACESSO", label: "Autenticação e controle de acesso", items: 0, general_items: 0 },
    ],
  };
}

/**
 * Instala `__TAURI_INTERNALS__` com IPC simulado em duas fases.
 *
 * `mode` define o comportamento do `response_plan`: `ready` devolve o plano,
 * `fail` rejeita a primeira leitura com erro sanitizado e devolve o plano nas
 * seguintes, `slow` mantém a primeira leitura pendente até o teste liberar.
 */
export async function installResponsePlanIpc(
  page: Page,
  options: { mode: "ready" | "fail" | "slow"; plan?: ResponsePlanFixture } = { mode: "ready" },
) {
  const plan = options.plan ?? makePlan();
  await page.addInitScript(
    ({ mode, plan: fixture, known }) => {
      localStorage.removeItem("lume-native-session-v1");
      Object.assign(window, {
        __planCalls: [],
        __releasePlan: null as null | (() => void),
      });
      const state = window as unknown as {
        __planCalls: Array<{ incident_id: string }>;
        __releasePlan: null | (() => void);
      };
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          invoke: async (command: string, args?: { request?: Record<string, unknown> }) => {
            const request = args?.request ?? {};
            if (command === "workbench_status") {
              return { contract: "lume.workbench.v1", backend_available: true, mode: "real" };
            }
            if (command === "list_evidence") return [];
            if (command === "response_plan") {
              state.__planCalls.push({ incident_id: String(request["incident_id"] ?? "") });
              if (mode === "slow") {
                await new Promise<void>((resolve) => {
                  state.__releasePlan = resolve;
                });
                return fixture;
              }
              if (mode === "fail") {
                const calls = state.__planCalls.length;
                if (calls === 1) {
                  throw {
                    code: "unavailable",
                    message: "local service rejected or could not complete the request",
                    retryable: true,
                    stderr: "/private/evidence.evtx sensitive stdout",
                  };
                }
              }
              await new Promise((resolve) => setTimeout(resolve, 20));
              return fixture;
            }
            throw new Error(`unexpected command: ${command} — ${known}`);
          },
        },
      });
    },
    { mode: options.mode, plan, known: Object.keys(plan) },
  );
}

/** Leituras de `response_plan` registradas pelo mock, na ordem. */
export async function planCalls(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __planCalls: Array<{ incident_id: string }> }).__planCalls,
  );
}

/** Libera uma leitura lenta pendente. */
export async function releasePlan(page: Page) {
  await page.evaluate(() => {
    const release = (window as unknown as { __releasePlan: null | (() => void) }).__releasePlan;
    if (release) release();
  });
}