<!-- doc-type: evidence | status: current -->
# EVD-073 — Custódia e auditoria reais no Workbench

> **PASS no escopo local Linux x86_64.** A visão Auditoria do Workbench passa a consultar a custódia criptográfica e os eventos de auditoria persistidos. Os gates foram repetidos na árvore limpa do commit `c4e040b`. Esta evidência não promove packaging, release, demais visões DEMO, plataformas externas, incidente real ou aceite humano.

## Árvore e escopo

- Implementação e contratos: `c4e040b900692a666b8875169bc8ae835b93acef`, tree `04efcbd673140e67668981a89460cfd7d9c678b0`.
- Escopo: `dfir-app custody-verify <EVIDENCE_ID>`, comandos Tauri `custody_verification` e `audit_events`, DTOs validados, adapter sanitizado, visão nativa com estados independentes, exports dos dados carregados e smoke AT-SPI.
- As visões Detecções, Resposta, Relatórios e Visão geral continuam DEMO. Importação, análise, timeline, custódia e auditoria têm integração real delimitada.
- O smoke nativo foi executado sobre a implementação de trabalho com o overlay local preexistente de `[profile.dev]`. Os gates limpos abaixo usam exatamente `git archive c4e040b`, sem esse overlay, sem artefatos preservados e sem mudanças posteriores.
- Árvore limpa: `/home/jose/.jcode/scratch/lume-clean-c4e040b.m0Gyoo`. O `node_modules` reutilizado foi conferido contra o lockfile com Vitest 3.2.7 e Playwright 1.65.1; o offline setup não foi apresentado como instalação reproduzível porque um tarball de fonte não estava no cache.

## Gates na árvore limpa

A sequência foi retomada incrementalmente após a primeira compilação fria atingir o timeout de 900 segundos do wrapper, sem falha de teste. A retomada começou em `2026-11-29T23:28:03Z` e terminou em `2026-11-29T23:39:32Z`; os três comandos imprimiram exit 0.

| Gate | Resultado |
| --- | --- |
| `just verify` | nextest **531 passed, 1 skipped**, doctests e Clippy endurecido verdes |
| `just workbench-verify` | lint, typecheck, build e configuração verdes; Vitest **50/50**; guardas Python **6/6**; Playwright **78/78** |
| `just doc-gate` | Fase 0 com zero erros/warnings, documentação e coordenação PASS, **81 testes** |

O Playwright cobre refresh de custódia/auditoria, exports, metadados, troca de idioma sem refetch IPC, axe, reflow em 720×900 e 390×844 e alvos móveis de 44 px. IPC simulado nesses testes não é smoke nativo nem execução real do engine.

Logs preservados:

| Artefato | SHA-256 |
| --- | --- |
| `workbench-custody-audit/gates/clean-verify.log` | `417fe5fb24e2d7ec14eb0f91578d0387f3d3d6d8d7f963724f30f3556b982b7d` |
| `workbench-custody-audit/gates/clean-workbench-verify.log` | `0c8fc1bdf99723f9f53afb268dc832766d4a2596effaf7d77dc4d812f8bb1505` |
| `workbench-custody-audit/gates/clean-doc-gate.log` | `1239148b1fcf0a9abccb1bad6f339256924fe52a04c15beaf951ad3f4e4e36fd` |

## Smoke nativo com dados sintéticos

`scripts/tauri_native_smoke.py` executou a shell Tauri real com engine, diretório de dados isolado, namespace sem rede e AT-SPI. O fluxo importou EVTX com 12 registros e JSONL com 20.000 registros, verificou custódia e auditoria, reiniciou o processo e restaurou o trabalho.

- `custodyAuditVerified: true`.
- Custódia íntegra, hashes/metadados acessíveis e eventos persistidos visíveis; `EVIDENCE_IMPORTED`, `ANALYSIS_JOB_COMPLETED` e demais ações esperadas foram conferidos.
- Duas verificações independentes de custódia foram executadas pelo harness.
- Seis capturas foram produzidas; a captura de custódia/auditoria está preservada neste registro.
- Namespace: `disabled`; sockets TCP, TCP6, UDP e UDP6: zero no PID real.
- Log operacional: 32 eventos, modo `0600`, sanitizado; sem nomes de evidências, conteúdo de eventos ou stderr sensível.
- Fontes sintéticas preservadas: 69.632 bytes/SHA-256 `256a655a…48be` e 7.643.181 bytes/SHA-256 `1b84906d…c8f8`.
- Escopo declarado pelo resultado: vertical slice nativa limitada, não release, packaging ou aceite completo de acessibilidade.

Artefatos preservados:

| Artefato | SHA-256 |
| --- | --- |
| `workbench-custody-audit/native-result.json` | `7cbfa008a2667f59206cd6f0e00b86efaba10f389a1bfb6bea00f4e65a23b902` |
| `workbench-custody-audit/workbench.log` | `75590358a1bf1959c16d000b8cde61b8b9afa72990fc638d00e331decb8e59cb` |
| `workbench-custody-audit/captures/native-custody-audit.png` | `5cd052ed00cecb38938a8ab5810102b91efb52c76b05ace902be90480efd44c9` |

## Falhas diagnósticas preservadas

1. A primeira sequência fria terminou por timeout após `Finished dev profile`, antes dos testes; a retomada incremental passou e não foi reescrita como compilação fria completa dentro do timeout.
2. O ESLint reprovou atualizações síncronas de estado em efeitos. O componente passou a inicializar o estado correto, atualizar busy em handlers e agendar loads canceláveis.
3. O doc-gate exigiu documentação de `custody-verify` no README principal; a correção precedeu o PASS.
4. A asserção AT-SPI por igualdade exata falhou para `EVIDENCE_IMPORTED`, embora o evento existisse no banco e na árvore acessível com whitespace renderizado. O harness passou a usar `contains=True` somente para esse conteúdo semântico; o produto não foi alterado para acomodar o teste.
5. O wrapper de background chegou a relatar status exit 0 em uma etapa anterior com exits impressos 1. Logs e `rc=$?` foram tratados como autoridade operacional, e somente os exits impressos 0 e resumos finais sustentam este PASS.

## Limites que permanecem

- Não houve novo E2E headless, supply-chain ou CI remoto neste commit; `EVD-072` permanece a evidência desses gates no HEAD `a724f55`, não uma prova do HEAD `c4e040b`.
- O smoke usa dados sintéticos locais e não é incidente real, benchmark representativo ou aceite de produção.
- Leitor de tela completo, aceite estético, aceite de acessibilidade e aceite humano permanecem `PENDING-HUMAN`.
- Packaging, assinatura de instalador, updater, release, Windows e Linux aarch64 continuam não executados.
- Detecções, Resposta, Relatórios e Visão geral continuam DEMO até integração e evidência próprias.
