<!-- doc-type: evidence | status: current -->
# EVD-081 - Incidentes e análises reais no Workbench

> **PASS no escopo local headless, frontend e smoke AT-SPI sintético.** Visão geral lista incidentes vigentes e exige seleção explícita de incidente, evidência e análise. A clean archive passou Rust 557/557 com 2 skipped, Vitest 67/67, Playwright 84/84, doc-gate 81 e E2E 141/141. O workflow nativo v2 passou com contagens exatas de IPC e um novo job. Aceite visual/humano, packaging e release continuam `PENDING-HUMAN`.

## Implementação e fronteira

- Implementação em `d416167cd6895a272003fca66e50f4efd478eea3`, tree `90157db098be2610283df4033c43105ae6bb740a`, com 14 arquivos de código e testes.
- `dfir-app incident-list` chama `service::list_incidents`, que seleciona somente `deleted_at IS NULL` em ordem de criação. Não cria, infere ou escolhe incidentes.
- A IPC passa a catorze comandos Specta. `list_incidents` usa a nova CLI e `incident_evidence` reutiliza `EvidenceDto` e a CLI existente, com `incident_id` limitado, `deny_unknown_fields` e argumentos separados.
- A análise reutiliza `analyze_evidence` e `AnalyzeResponseDto`, sem histórico de jobs inventado e sem mudança de domínio, engine, migrations ou dependências.
- `IncidentsView` não seleciona incidente ou evidência por padrão. A lista carrega uma vez, a evidência depende de ação explícita e a análise depende de outra ação explícita. Sequenciadores ignoram respostas fora de ordem.
- Loading, empty, error e retry são específicos por etapa. Formatos desconhecidos falham fechado, EVTX/JSONL preservam seus tipos, texto hostil permanece inerte e PT-BR/English são cobertos. O browser sem mock Tauri mantém a DEMO.
- O workflow v2 foi adicionado em `7bc19c458ce867131690328a01eddf64a23bafcf`, tree `8ec0a30f5c30761dec5899418fa3f3b07934be77`. A navegação explícita para Visão geral foi corrigida em `6f14d2e2e1364a033252f6e3e625a9b1c652ebaa`, tree `1cdd98dd69249e3e41fd9bf5c150c68c867deb91`.

## Clean archive e operação offline

- Archive de `9130713d541f97c01ec5c382b317265d05110f59`, tree `b5f5a4bc6aec7640560e899c773d6383d2214962`, sem `.git` e com target externo. A correção de rota foi aplicada depois como um único arquivo e conferida por `cmp` e SHA-256.
- `pnpm install --offline --frozen-lockfile`: **316 pacotes reutilizados, zero downloads**.
- `just verify`: exit 0, **557 testes executados e aprovados, 2 skipped**, doctests e Clippy pela receita.
- `just workbench-verify`: exit 0, **Vitest 67/67**, oito guardas Python e **Playwright 84/84**.
- `just doc-gate`: exit 0, **81 testes**.
- `cargo check --workspace --locked --offline --all-targets`: exit 0.
- Build Tauri oficial com assets locais e sem bundle: exit 0. Build headless explícito de app/engine: exit 0.
- E2E com os caminhos explícitos dos binários: **141/141 etapas**.
- Não houve nova dependência nem novo gate supply-chain nesta vertical. A evidência anterior não é reivindicada como uma nova execução.

## Smoke AT-SPI v2

- Binários: shell SHA-256 `41cca966a46e08b2996355de0e40eae407d020768d9417184d509de1a4c88c66`, app `ca9178e689d2489ad4eb7f4b1fc02b1907a025a0a908199b60e10ce763d7e734`, engine `9f11724e1484f01468f200c1a49d908b239a94ac72f1235901eef0068accbaad`.
- Linux x86_64, Xorg `:0`, sysroot GTK 3.24.49, AT-SPI, shim de helpers de engenharia, `bwrap --unshare-net` e sandbox `required`.
- O seed sintético abriu Timeline por rota default. O harness abriu Visão geral explicitamente, conferiu `incident-list=1`, `incident-evidence=0` e `analyze=0`, e só então selecionou o incidente.
- Após selecionar a evidência, a análise ainda estava em zero. A ação Executar análise produziu `COMPLETED` e `EVTX_TIMELINE`. Após o reinício, os totais finais foram **incident-list=2, incident-evidence=1 e analyze=1**, sem nova seleção ou análise automática.

- O SQLite terminou com **quatro jobs**, sendo dois `EVTX_TIMELINE` concluídos com 12 itens: o job do seed e o da ação explícita. Nenhum histórico foi fabricado pela UI.
- O workflow rejeitou um candidato e confirmou outro, persistindo **1 CONFIRMED, 1 REJECTED e 3 PENDING** após reinício. Os cinco previews foram abertos com redação, sem exports ou auditoria de geração novos.
- Foram validados 38 eventos de log, modo `0600` e sanitização. A fonte permaneceu íntegra, zero sockets foram encontrados e não restaram processos próprios.
- A task final `455566ufv3` terminou com exit 0 em 75,4 segundos. Quatro capturas sintéticas estão preservadas sem aceite estético.

## Falhas preservadas e correções

- O primeiro `just workbench-check` da lane falhou com TS4111 no mock, e o lint focado anterior rejeitou atualização síncrona em efeito. Ambos foram corrigidos antes dos gates finais, sem apagar os logs.
- O primeiro E2E limpo saiu com código 2 porque o build Tauri produziu a shell, mas não o binário normal `dfir-app`. O build headless explícito passou e o retry concluiu 141/141. Os demais gates não foram repetidos desnecessariamente.
- O primeiro AT-SPI v2 não encontrou o botão de incidente porque `/` redireciona para `/timeline`. O seed e a view estavam corretos. `6f14d2e` adiciona Visão geral explicitamente após cada start. O retry passou com todas as pós-condições.
- O binário antigo de EVD-080 rejeitou `incident-list` com exit 2, confirmando que não poderia validar a nova lane. Os hashes dos binários corretos estão registrados acima.

## Limites

- Playwright injeta `__TAURI_INTERNALS__` e prova o contrato frontend com IPC simulado. O teste `incident-list` usa SQLite temporário real. O AT-SPI cobre o fluxo sintético completo descrito, não um incidente real nem aceite com leitor de tela.
- Não houve aceite visual/humano, CI, packaging, push ou release. Windows, Linux aarch64 e corpus production-realistic continuam pendentes.
- Resposta continua DEMO. Visão geral real não cria incidentes, não infere vínculos e não inventa histórico de jobs.
- Sysroot e shim são tooling local, não deployment. Não houve nova dependência, benchmark ou nova execução supply-chain.

## Artefatos

O diretório `workbench-incidents/` preserva lane, clean archive, tentativa nativa, diagnósticos, resultado e capturas. `execution-exits.log` separa exits e falhas. `SHA256SUMS` cobre todos os artefatos do diretório, exceto ele próprio.

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-incidents/native-final/result.json` | `2840cfa01fa01f2b4e3b6c9c206cbc8943d0a1f3922f48756ee3c2eb41a6c9d7` |
| `workbench-incidents/clean/clean-verify.log` | `76157174d6c92f6dd7196a538d9b45a247f06111fd9f6be93dc324070d8816da` |
| `workbench-incidents/clean/clean-workbench-verify.log` | `4d9308c5a9503d1fe5332a5a40e5edc11ce9dfb82ca01dcd3c48eec7c2b5ec4f` |
| `workbench-incidents/clean/clean-doc-gate.log` | `526fd083431d13437253c551331aa7a715d6d5ebbc7ce882c1936b8eb27bc5ac` |
| `workbench-incidents/clean/clean-e2e-retry.log` | `884c8b57e2f140b4b4f204421d65e2135598433447b66dd31669d17337a5310f` |
| `workbench-incidents/clean/clean-native-tauri-build.log` | `04087f1c9b3c3a3d5a7ee75e69bd220a94facb0a226a794b49de3c79be1a06a4` |
| `workbench-incidents/clean/clean-headless-build.log` | `b2ccfd48478e1aa68f7d3cc454f7eb2551e513d1337aa140a7e97fe0b6246f31` |
| `workbench-incidents/native-diagnostics/route-overlay.log` | `3105d069c622d4c524977ac6d7c788ca98b51158ee72dbc626c6aae3b190f245` |
