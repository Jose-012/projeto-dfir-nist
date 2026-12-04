import { useCallback, useRef, useState } from "react";
import { statusLabel, useDictionary } from "../i18n";
import { getNativeResponsePlan, nativeErrorMessage, type NativeResponsePlan } from "../lib/native";
// Estilos desta vista. Ficam fora de `src/styles.css`, que segue sendo o shell do
// workbench e o DEMO do browser; `main.tsx` não precisa conhecer este arquivo.
import "../views.css";

/**
 * Plano de resposta vigente (F1-29, RF-052).
 *
 * Vista real, separada do DEMO do browser: ela só aparece quando o backend
 * headless está disponível e exige um identificador de incidente explícito.
 *
 * A interface é inerte. Não há caixa de seleção, execução, mudança de estado
 * nem qualquer escrito: o `support_kind`, o `source` e o `confidence` vêm do
 * serviço local e nenhuma linha aqui afirma que algo foi executado ou
 * verificado. A contribuição do operador permanece no campo de incidente.
 */
export function ResponseView() {
  const t = useDictionary();
  const [incidentInput, setIncidentInput] = useState("");
  const [submittedIncident, setSubmittedIncident] = useState("");
  const [plan, setPlan] = useState<NativeResponsePlan | null>(null);
  const [state, setState] = useState<"empty" | "loading" | "ready" | "error">("empty");
  const [error, setError] = useState("");
  // Sequência monotônica: uma resposta atrasada de uma leitura anterior nunca
  // sobrescreve o resultado da leitura mais recente.
  const requestSequence = useRef(0);

  const load = useCallback(
    async (incident: string) => {
      const normalized = incident.trim();
      const sequence = requestSequence.current + 1;
      requestSequence.current = sequence;
      if (!normalized) {
        setPlan(null);
        setSubmittedIncident("");
        setError("");
        setState("empty");
        return;
      }
      setSubmittedIncident(normalized);
      setState("loading");
      setError("");
      try {
        const result = await getNativeResponsePlan(normalized);
        if (requestSequence.current !== sequence) return;
        setPlan(result);
        setState("ready");
      } catch (cause) {
        if (requestSequence.current !== sequence) return;
        setError(nativeErrorMessage(cause, t));
        setState("error");
      }
    },
    [t],
  );

  const retry = useCallback(() => {
    void load(submittedIncident || incidentInput);
  }, [incidentInput, load, submittedIncident]);

  return (
    <section className="view native-response-view">
      <header className="view-header">
        <div>
          <h1>{t.response.title}</h1>
          <p>{t.response.realSubtitle}</p>
        </div>
      </header>
      <div className="notice">{t.response.realScope}</div>
      <form
        className="panel inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void load(incidentInput);
        }}
      >
        <label htmlFor="response-incident-id">{t.response.incidentId}</label>
        <input
          id="response-incident-id"
          name="incident_id"
          type="text"
          value={incidentInput}
          maxLength={128}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setIncidentInput(event.target.value)}
        />
        <button type="submit" className="button button-secondary" disabled={!incidentInput.trim()}>
          {t.response.loadPlan}
        </button>
      </form>

      {state === "loading" && (
        <div className="state-block state-block-inline" role="status">
          {t.response.loadingPlan}
        </div>
      )}

      {state === "empty" && (
        <div className="state-block state-block-inline" role="status">
          {t.response.emptyPrompt}
        </div>
      )}

      {state === "error" && (
        <div className="state-block state-block-inline" role="alert">
          <p>{t.response.loadFailed}</p>
          <p className="row-meta">{error}</p>
          <button type="button" className="button button-secondary" onClick={retry}>
            {t.response.retry}
          </button>
        </div>
      )}

      {state === "ready" && plan && (
        <>
          <div className="panel" role="region" aria-label={t.response.coverageLabel}>
            <h2>{t.response.coverageLabel}</h2>
            <ul className="native-response-coverage">
              {plan.coverage.map((entry) => (
                <li key={entry.domain}>
                  <strong>{entry.label}</strong>
                  <span className="row-meta">{t.response.coverageItems(entry.items, entry.general_items)}</span>
                </li>
              ))}
            </ul>
          </div>
          {plan.items.length === 0 ? (
            <div className="state-block state-block-inline" role="status">
              {t.response.emptyIncident}
            </div>
          ) : (
            <div className="panel native-response-items" role="region" aria-label={t.response.itemsLabel}>
              <h2>{t.response.itemsLabel}</h2>
              {plan.items.map((item) => (
                <article className="list-row native-response-item" key={item.id} data-plan-item-id={item.id}>
                  <span className="tag">{item.priority}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <p className="row-meta">
                      {item.domain_label} · {statusLabel(t, item.phase)} · {item.effort} ·{" "}
                      {statusLabel(t, item.cost_class)}
                    </p>
                    <p>{item.rationale}</p>
                    <p className="row-meta">{t.response.support(item.support_kind)}</p>
                    <dl className="native-response-details">
                      <div>
                        <dt>{t.response.precondition}</dt>
                        <dd>{item.precondition}</dd>
                      </div>
                      <div>
                        <dt>{t.response.postcondition}</dt>
                        <dd>{item.postcondition}</dd>
                      </div>
                      <div>
                        <dt>{t.response.verification}</dt>
                        <dd>{item.verification}</dd>
                      </div>
                      {(item.framework_reference || item.regulatory_reference) && (
                        <div>
                          <dt>{t.response.references}</dt>
                          <dd>
                            {item.framework_reference ?? t.notInformed}
                            {item.regulatory_reference ? ` · ${item.regulatory_reference}` : ""}
                          </dd>
                        </div>
                      )}
                      {(item.source || item.confidence) && (
                        <div>
                          <dt>{t.response.provenance}</dt>
                          <dd>
                            {item.source ? statusLabel(t, item.source) : t.notInformed} ·{" "}
                            {item.confidence ? statusLabel(t, item.confidence) : t.notInformed}
                          </dd>
                        </div>
                      )}
                      {item.nist_subcategory_ids.length > 0 && (
                        <div>
                          <dt>{t.response.subcategories}</dt>
                          <dd>{item.nist_subcategory_ids.join(", ")}</dd>
                        </div>
                      )}
                      {item.depends_on.length > 0 && (
                        <div>
                          <dt>{t.response.dependsOn}</dt>
                          <dd>{item.depends_on.join(", ")}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
