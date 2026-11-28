import { useState } from "react";
import { Check, Download, ShieldAlert, X } from "lucide-react";
import { formatBytes } from "../lib/filter";
import type { NativeImportInput } from "../lib/native";
import type { SecondaryViewProps } from "./props";

export function SecondaryView(props: SecondaryViewProps & { view: "overview" | "evidence" | "detections" | "response" | "reports" | "audit" }) {
  if (props.dataState !== "ready") return <StateView state={props.dataState} onRetry={props.onRetry} />;
  switch (props.view) {
    case "overview": return <Overview {...props} />;
    case "evidence": return <Evidence {...props} />;
    case "detections": return <Detections {...props} />;
    case "response": return <Response {...props} />;
    case "reports": return <Reports {...props} />;
    case "audit": return <Audit {...props} />;
  }
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return <header className="view-header"><div><h1>{title}</h1><p>{subtitle}</p></div></header>;
}

function StateView({ state, onRetry }: { state: string; onRetry: () => void }) {
  return <div className="state-block"><h1>{state === "loading" ? "Carregando dados DEMO" : state === "error" ? "Falha simulada" : "Nenhum dado"}</h1><p>{state === "loading" ? "Preparando a visão local." : state === "error" ? "A fonte DEMO não respondeu. Tente novamente." : "Não há registros neste estado do mockup."}</p>{state !== "loading" && <button className="button button-primary" onClick={onRetry}>Tentar novamente</button>}</div>;
}

function Overview(props: SecondaryViewProps) {
  const pending = props.candidates.filter((item) => item.status === "PENDING");
  return <section className="view"><Header title="Visão geral do incidente" subtitle="Fila de revisão e próximos passos do cenário DEMO" />
    <div className="metric-strip"><div className="metric"><strong>{pending.length}</strong><span>candidatos pendentes</span></div><div className="metric"><strong>{props.events.length}</strong><span>eventos normalizados</span></div><div className="metric"><strong>{props.evidence.length}</strong><span>fontes preservadas</span></div></div>
    <div className="split-panel"><section className="panel"><div className="panel-header"><h2>Revisar primeiro</h2></div>{pending.slice(0, 4).map((candidate) => <div className="list-row" key={candidate.id}><span className={`status-badge severity-${candidate.severity}`}>{candidate.severity}</span><div><strong>{candidate.title}</strong><p>{candidate.ruleId} · {candidate.techniqueId} · confiança {candidate.confidence}</p></div><button className="button button-secondary" onClick={() => props.onNavigate("detections")}>Revisar</button></div>)}</section>
    <section className="panel"><div className="panel-header"><h2>Estado da investigação</h2></div><div className="notice notice-warning"><ShieldAlert size={18} aria-hidden="true" /><p>Regras produzem candidatos, não conclusões. Todos os números e registros nesta tela são sintéticos.</p></div><div className="list-row"><div><strong>Fonte ausente: Sysmon</strong><p>Período não medido. Não interpretar como ausência de ataque.</p></div></div><button className="button button-secondary" onClick={() => props.onNavigate("response")}>Abrir plano de resposta</button></section></div>
  </section>;
}

function Evidence(props: SecondaryViewProps) {
  const real = props.native?.available === true;
  return <section className="view"><Header title="Evidências e custódia" subtitle={real ? "Importação local, proveniência e análise pelo engine separado" : "Artefatos originais e eventos normalizados, todos sintéticos"} />
    {real ? <><div className="notice">Escopo REAL: importação, análise e timeline. Demais visões continuam DEMO. A custódia é registrada pelo serviço, não apresentada como verificação criptográfica.</div><NativeImportForm busy={props.native!.busy} error={props.native!.error} onImport={props.native!.onImport} /></> : <div className="notice">{props.native ? "Backend real não configurado. A interface permanece em DEMO até que as variáveis documentadas estejam presentes." : "Importação e análise real não estão conectadas neste mockup."}</div>}
    <div className="table-scroll"><table className="data-table"><thead><tr><th>Artefato</th><th>Formato</th><th>Eventos</th><th>Tamanho</th><th>Custódia{real ? " registrada" : " DEMO"}</th><th>SHA-256{real ? "" : " DEMO"}</th><th>Ação</th></tr></thead><tbody>{props.evidence.map((item) => <tr key={item.id}><td><strong>{item.originalFilename}</strong><span className="row-meta">{item.id} · {item.source}</span></td><td>{item.format}</td><td className="mono">{item.eventCount}</td><td>{formatBytes(item.sizeBytes)}</td><td><span className="status-badge severity-INFO">{item.custody}{real ? "" : " / DEMO"}</span></td><td className="mono hash">{item.sha256.slice(0, 12)}…</td><td><button className="button button-secondary" onClick={() => props.onDownload(`${item.id}-${real ? "metadata" : "manifest-demo"}.json`, JSON.stringify(item, null, 2))}><Download size={14} aria-hidden="true" />{real ? "Metadados" : "Manifesto"}</button></td></tr>)}</tbody></table></div>
  </section>;
}

function NativeImportForm({ busy, error, onImport }: { busy: boolean; error: string; onImport: (input: NativeImportInput) => Promise<boolean> }) {
  const [path, setPath] = useState("");
  const [source, setSource] = useState("");
  const [providedBy, setProvidedBy] = useState("");
  const [collectionMethod, setCollectionMethod] = useState("");
  const [authorizationReference, setAuthorizationReference] = useState("");
  const [containsPersonalData, setContainsPersonalData] = useState(false);
  return <form className="panel inline-form native-import-form" aria-label="Importação real de evidência" onSubmit={(event) => {
    event.preventDefault();
    void onImport({ path: path.trim(), source, providedBy, collectionMethod, authorizationReference, containsPersonalData });
  }}>
    <div><h2>Importar e analisar arquivo local</h2><p>Use um caminho absoluto EVTX ou JSONL. O serviço preserva o original, calcula hashes e executa a análise correspondente.</p></div>
    <label className="field"><span className="field-label">Caminho absoluto do arquivo</span><input className="field-input" required disabled={busy} value={path} onChange={(event) => setPath(event.target.value)} placeholder="/caminho/para/evidencia.evtx" autoComplete="off" /></label>
    <div className="form-grid">
      <label className="field"><span className="field-label">Origem declarada</span><input className="field-input" disabled={busy} value={source} onChange={(event) => setSource(event.target.value)} placeholder="Sistema ou área" /></label>
      <label className="field"><span className="field-label">Fornecido por</span><input className="field-input" disabled={busy} value={providedBy} onChange={(event) => setProvidedBy(event.target.value)} placeholder="Pessoa ou área" /></label>
    </div>
    <label className="field"><span className="field-label">Método de coleta</span><textarea className="field-textarea" rows={2} disabled={busy} value={collectionMethod} onChange={(event) => setCollectionMethod(event.target.value)} placeholder="Como o arquivo foi obtido e preservado" /></label>
    <label className="field"><span className="field-label">Referência de autorização</span><input className="field-input" disabled={busy} value={authorizationReference} onChange={(event) => setAuthorizationReference(event.target.value)} placeholder="Ticket, termo ou procedimento" /></label>
    <label className="check-label"><input type="checkbox" disabled={busy} checked={containsPersonalData} onChange={(event) => setContainsPersonalData(event.target.checked)} />A evidência contém dados pessoais</label>
    {error && <p className="notice notice-error" role="alert">{error}</p>}
    <button className="button button-primary" type="submit" disabled={busy || !path.trim()}>{busy ? "Importando e analisando…" : "Importar e analisar"}</button>
  </form>;
}

function Detections(props: SecondaryViewProps) {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const visibleCandidates = props.relatedEvent ? props.candidates.filter((candidate) => props.relatedEvent!.candidateIds.includes(candidate.id)) : props.candidates;
  return <section className="view"><Header title="Detecções por regras" subtitle="Confirmação humana obrigatória, nenhuma conclusão automática" />{props.relatedEvent && <div className="notice candidate-context"><p>Contexto: {props.relatedEvent.id} · {props.relatedEvent.summary}</p><button type="button" className="button button-secondary" onClick={() => props.onNavigate("detections")}>Limpar contexto</button></div>}{visibleCandidates.map((candidate) => <article className="panel candidate" data-candidate-id={candidate.id} key={candidate.id}><div className="candidate-head"><div><span className={`status-badge severity-${candidate.severity}`}>{candidate.severity}</span><h2>{candidate.title}</h2><p className="mono">{candidate.ruleId} v{candidate.ruleVersion} · {candidate.techniqueId} · {candidate.tactic}</p></div><span className="tag">{candidate.status}</span></div><p>{candidate.description}</p><p className="notice notice-warning"><strong>Limite:</strong> {candidate.limitations}</p><div className="row-meta">{candidate.eventRefs.length} eventos de origem · {candidate.firstSeen.slice(0, 10)} · regras {candidate.ruleSetVersion}</div><div className="related-event-links" aria-label="Registros relacionados">{candidate.eventRefs.map((reference) => { const related = props.events.find((event) => event.rawReference === reference); return related ? <button type="button" className="event-ref-link mono" key={reference} aria-label={`Abrir registro ${reference}`} onClick={() => props.onSelectEvent(related)}>{reference}</button> : <span className="mono" key={reference}>{reference}</span>; })}</div>{candidate.status === "PENDING" ? <div className="inline-form"><label className="field"><span className="field-label">Motivo da decisão ou rejeição</span><textarea className="field-textarea" rows={2} value={reasons[candidate.id] ?? ""} onChange={(event) => setReasons((current) => ({ ...current, [candidate.id]: event.target.value }))} placeholder="Registre a interpretação do analista" /></label><div className="button-row"><button className="button button-primary" disabled={!reasons[candidate.id]?.trim()} onClick={() => props.onCandidateDecision(candidate.id, "CONFIRMED", reasons[candidate.id])}><Check size={15} aria-hidden="true" />Confirmar candidato</button><button className="button button-secondary" disabled={!reasons[candidate.id]?.trim()} onClick={() => props.onCandidateDecision(candidate.id, "REJECTED", reasons[candidate.id])}><X size={15} aria-hidden="true" />Rejeitar com motivo</button></div></div> : <p className="notice">Decisão DEMO registrada: {candidate.status}. {props.decisionReasons[candidate.id] ? `Motivo: ${props.decisionReasons[candidate.id]}` : "Decisão anterior sem motivo nesta sessão."}</p>}</article>)}</section>;
}

function Response(props: SecondaryViewProps) {
  return <section className="view"><Header title="Plano de resposta" subtitle="Ações, responsáveis e verificação explícita para o incidente DEMO" /><div className="panel">{props.responseItems.map((item) => <div className="list-row" key={item.id}><span className="tag">{item.priority}</span><div><strong>{item.action}</strong><p>{item.domain} · {item.owner}</p><p className="row-meta">Verificar: {item.verification}</p></div><label>Estado<select className="field-select" value={item.state} onChange={(event) => { props.onResponseChange(item.id, event.target.value as typeof item.state); props.onNotify(`Estado DEMO de ${item.id} atualizado e salvo neste navegador.`); }}><option>NOT_VERIFIED</option><option>IN_PROGRESS</option><option>VERIFIED</option></select></label></div>)}</div></section>;
}

function Reports(props: SecondaryViewProps) {
  return <section className="view"><Header title="Relatórios e entregáveis" subtitle="Pré-visualização e downloads locais de arquivos DEMO" /><div className="notice notice-warning">Os arquivos baixados contêm apenas uma representação textual do registro DEMO, não documentos DOCX ou PDF reais.</div><div className="panel">{props.deliverables.map((item) => <div className="list-row" key={item.id}><span className="tag">{item.format}</span><div><strong>{item.title}</strong><p>{formatBytes(item.sizeBytes)} · {item.status} · hash DEMO {item.sha256.slice(0, 10)}…</p></div><button className="button button-secondary" onClick={() => props.onDownload(`${item.id}-demo.txt`, `${item.title}\n\nDADOS SINTÉTICOS. Este arquivo é uma prévia textual, não um entregável de produção.\n\n${JSON.stringify(item, null, 2)}`)}><Download size={15} aria-hidden="true" />Baixar prévia</button></div>)}</div></section>;
}

function Audit(props: SecondaryViewProps) {
  return <section className="view"><Header title="Auditoria do incidente" subtitle="Sequência de ações e hashes de demonstração" /><div className="button-row"><button className="button button-primary" onClick={() => props.onNotify("Cadeia sintética íntegra. Isso não é uma verificação criptográfica real.")}>Verificar cadeia DEMO</button><button className="button button-secondary" onClick={() => props.onDownload("lume-audit-demo.json", JSON.stringify(props.auditEntries, null, 2))}><Download size={15} aria-hidden="true" />Exportar trilha</button></div><div className="panel"><ol className="provenance">{props.auditEntries.map((entry) => <li key={entry.id}><strong>{entry.action}</strong><span>{entry.timestamp} · {entry.actor}</span><span className="mono">{entry.hash}</span></li>)}</ol></div></section>;
}
