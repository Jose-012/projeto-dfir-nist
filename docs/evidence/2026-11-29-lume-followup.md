<!-- doc-type: evidence | status: current -->
# EVD-072 — Gates do HEAD a724f55 e fechamento overnight

> **PASS no escopo local e no CI Linux x86_64.** Esta evidência cobre os sete commits posteriores à consolidação registrada em `EVD-071`. Não promove packaging, release, paridade das demais visões, plataformas externas, incidente real ou aceite humano.

## Árvore e cadeia de execução

- HEAD: `a724f556e315339588884a7e4e11d2a225d7b8a1`.
- Tree: `4dab87fc902c29972752842c76ea8b33dfef38cb`.
- Escopo: otimizações dos gates, PT-BR/English persistente, documentação pública, tolerância de subpixel e cobertura da troca de idioma sem refetch (`b051c77`, `e057f01`, `75753fc`, `a0a5d2a`, `a00ca65`, `6c1bd68`, `a724f55`).
- CI: [execução 46246631628](https://github.com/Jose-012/projeto-dfir-nist/actions/runs/46246631628), `completed/success` no HEAD acima, confirmada por `gh run view` em 2026-11-29T18:29Z. O job `Linux x86_64 quality gates` terminou com as 17 etapas de produto/gates verdes.
- Toolchain do CI: Ubuntu 24.04, Linux x86_64, Rust/Cargo 1.100.0, CPython 3.14.6, Node.js 22 e pnpm 10.24.0.
- Os arquivos `validation/final-head.txt` e `validation/final-gates.txt` do run overnight identificam `a00ca65`, não o HEAD final. Eles são usados somente como evidência daquela etapa. Os commits posteriores `6c1bd68` e `a724f55` alteram testes, e o CI acima é a evidência integral do HEAD final.

## Gates no CI do HEAD final

| Gate | Resultado |
| --- | --- |
| Frontend e acessibilidade | `just workbench-verify`: typecheck, lint, build, configuração, Vitest **49/49**, guardas Python **6/6**, Playwright **77/77** com axe |
| Rust | `just verify`: nextest **528 passed, 1 skipped**, doctests e Clippy endurecido verdes |
| Supply chain | 1.571 advisories e 645 pacotes; três warnings informativos permitidos; `advisories/bans/licenses/sources ok` |
| Documentação | Fase 0 com zero erros/warnings, `documentation gate: PASS`, auditoria com 34 referências e **81 testes** |
| Engine real | `just e2e tests/fixtures/senai-demo.evtx`: **141/141** |

Os warnings de cargo-audit permanecem visíveis: `RUSTSEC-2025-0141` (bincode), `RUSTSEC-2024-0370` (proc-macro-error) e `RUSTSEC-2024-0429` (glib). Eles não são convertidos em correção ou inexploração.

## Verificações locais do último commit

No run `overnight_1795914000910_15209718245856458313`:

- `validation/task-009-full.log`: 49 Vitest, seis guardas Python e 77 Playwright verdes.
- `validation/task-009-targeted.log`: teste Tauri com IPC explicitamente simulado, **1/1**, cobrindo troca para English sem novas chamadas IPC, com página, registro e conteúdo bruto preservados.
- `validation/task-009-standalone-a11y.log`: fluxo standalone com build e teste axe de Timeline em English, **1/1**.
- `completion.json`: nove de nove cards concluídos, HEAD `a724f55` e CI 46246631628 verde.

IPC simulado não é smoke nativo nem execução real do engine. O smoke nativo e o build Tauri de `EVD-071` continuam sendo evidências da árvore em que foram executados; não houve novo smoke AT-SPI nativo completo sobre `a724f55`.

## Método e preservação

1. `gh run view 46246631628 --log` retornou zero bytes com exit 0. Esse resultado não foi usado para provar ausência nem conteúdo dos gates.
2. O método alternativo `gh api repos/Jose-012/projeto-dfir-nist/actions/runs/46246631628/logs` obteve o ZIP oficial, expandido somente em stdout para um log de scratch.
3. ZIP: 136.622 bytes, SHA-256 `dbaa2d9cad369acf1d982fa069620f8480146b562bce2f8ded1d1b4c500e45c7`.
4. Log consolidado: 9.040 linhas/856.070 bytes, SHA-256 `d7a0763319d9f7b6dc74e99cd927da0bf7bd7a116d5e7d7dd45f818ead435cce`.
5. Metadados JSON do CI, log ZIP e log consolidado estão em `$JCODE_SCRATCH_DIR/lume-reconcile-a724f55-20261129/`. O JSON tem SHA-256 `0d51ac556c770093b4b7493051c4169cbfcb8d9dba144b30681f5abad3b74476`.

## Limites que permanecem

- As visões fora de listagem, importação, análise e timeline continuam DEMO.
- Packaging, assinatura de instalador, updater, instalação normal e release não foram executados.
- Windows, Linux aarch64 e incidente real não foram executados.
- Leitor de tela completo, aceite estético, aceite de acessibilidade e aceite de produção permanecem `PENDING-HUMAN`.
- Textos/notices MPL e obrigações de distribuição continuam pendentes antes de packaging.
