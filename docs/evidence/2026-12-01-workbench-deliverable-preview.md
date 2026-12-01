<!-- doc-type: evidence | status: current -->
# EVD-080 - Prévia real de entregáveis no Workbench

> **PASS no escopo local headless, frontend e smoke AT-SPI sintético.** Relatórios apresenta os cinco documentos atuais com redação pela IPC versionada, sem gravar exports, assinar ou auditar geração. A clean archive passou Rust 552 passed/2 skipped, Vitest 59/59, Playwright 83/83, doc-gate 81, supply chain e E2E 141/141. O workflow nativo final passou com reinício, decisões e cinco previews. Aceite visual/humano, packaging e release continuam `PENDING-HUMAN`.

## Implementação e fronteira

- Implementação em `17ba4c627f53b869ad12456d5c28e3d3666ebce4`, tree `846efe995ecc9be4ad69790347dc08e49bf9d357`, com 29 arquivos de código, testes e documentação.
- `dfir-app deliverables-preview <incident_id>` usa `service::deliverables::preview` com redação. Não grava exports, não assina e não registra geração na auditoria.
- O builder Specta passa a doze comandos. A WebView recebe somente DTOs e blocos tipados do documento selecionado, sem Markdown cru, HTML, SVG, URLs, `generated_at` ou `source_result_ids`.
- `pulldown-cmark =0.13.6`, com `default-features = false`, fica somente na shell. `unicase 2.10.0` entrou transitivamente no lock.
- Relatórios exige incidente explícito e cobre E1–E5, loading, empty, error, retry, PT-BR e English. Retry repete a última tentativa e tabelas roláveis são focalizáveis. DEMO permanece fora do modo real.
- Os tetos implementados são 1 MiB por Markdown, 5 MiB totais, 16 MiB de JSON, 20.000 eventos e profundidade 32. Eles não são resultado de benchmark production-realistic.
- O harness de workflow foi corrigido em `7f86246eb29292713cf38cfe5a65cc8b56c1009f`, tree `c709a6d56881bb77d3626bab5b6fe87b6f253900`, sem alteração de produto.

## Clean archive e operação offline

- Archive de `96d6c9f37185d15f64bee45d97d6488c5e409d1c`, tree `46bfd78201e246fe92453aed2b93e1f60026b2fe`, sem `.git` e com target externo. A correção do harness foi aplicada depois como um único arquivo nomeado e conferida por `cmp`.
- `pnpm install --offline --frozen-lockfile`: **316 pacotes reutilizados, zero downloads**.
- `just verify`: exit 0, **552 passed/2 skipped**, doctests e Clippy pela receita.
- `just workbench-verify`: exit 0, **Vitest 59/59**, seis guardas Python e **Playwright 83/83**.
- `just doc-gate`: exit 0, **81 testes**.
- Equivalência dos cinco documentos canônicos: **1/1**. O teste ignorado do parser foi executado explicitamente: **1 passed/26 filtered**.
- `cargo audit`: zero vulnerabilidades e quatro warnings permitidos. `cargo deny` passou advisories, bans, licenses e sources.
- `cargo check --workspace --locked --offline --all-targets`: exit 0.
- Build explícito de app, engine e shell seguido do E2E headless com `tests/fixtures/senai-demo.evtx`: **141/141**.
- O master `475527x3yr` terminou com exit 0 após 2614 segundos. O build Tauri oficial adicional terminou com exit 0 e está registrado separadamente.

## Smoke AT-SPI real

- Shell produzida por `pnpm exec tauri build --debug --no-bundle --ci -- --locked`, com `CARGO_NET_OFFLINE=true`, assets locais e sem bundle.
- Binários: shell SHA-256 `c35191ec42c0987c2be09e41ed790a52cb114923343de8414480e8f8310b4ffa`, app `34f2aa5359109b4d5a8bece4c80ec02998be70ebe1f452f5a040472f5bbcfb70`, engine `2eac41379b81c60a1270d0a8e324f7d7d56c5a7caf0b9c9507b2ceaa1831ff51`.
- Linux x86_64, Xorg `:0`, sysroot GTK 3.24.49, AT-SPI, `bwrap --unshare-net` e sandbox `required`. O shim `LD_PRELOAD` de engenharia somente redireciona o prefixo absoluto dos helpers WebKit para o sysroot. Ele não é runtime de produção nem guia de deployment.
- O seed sintético produziu cinco candidatos. A UI rejeitou um e confirmou outro com motivos, persistindo **1 CONFIRMED, 1 REJECTED e 3 PENDING**. O reinício real releu ambas as decisões.

- O workflow final, task `292511gd9r`, terminou com exit 0 em 73,3 segundos. Abriu `01-relatorio-forense.md`, `02-vulnerabilidades-attack.md`, `03-nist-recomendacoes.md`, `04-hardening.md` e `05-criptografia.md` pela UI.
- `previewRedacted=true`, `previewUnsigned=true`, `previewExportsUnchanged=true` e `previewGenerationAuditUnchanged=true`. O conteúdo `{EMAIL-1}` foi observado na preview.
- A fonte sintética de 69.632 bytes permaneceu íntegra, SHA-256 `256a655a7e259908e1dfd23b914abf27b7ecb8fd98c0b3f73033336f6ed448be`.
- Foram validados 30 eventos de log, modo `0600` e sanitização. O snapshot no PID real encontrou zero sockets TCP, TCP6, UDP e UDP6. Não restaram processos próprios após a execução.
- As três capturas sintéticas estão preservadas localmente em `native-final/captures/`. Elas não foram usadas como aceite estético ou revisão visual humana.

## Falhas preservadas e correções do harness

1. **Helper WebKit ausente, exit 1.** O primeiro run não encontrou `WebKitNetworkProcess` no prefixo absoluto do host. O sysroot e o shim de engenharia foram usados sem instalação global.
2. **WebView vazia, exit 1.** Com o shim, a janela e os helpers existiam, mas a árvore tinha oito nós e nenhum conteúdo. O binário vinha de `cargo build` comum. O build oficial Tauri reconstruiu os assets e o conteúdo passou a aparecer, sem mudança de produto.
3. **`PENDING` exato, exit 1.** O CLI confirmou cinco candidatos PENDING. Na árvore de Detecções, igualdade exata falhou e substring passou. Somente a consulta foi alterada para `contains=True`.
4. **Filename exato, exit 1.** Rejeição, confirmação, reinício e `deliverables-preview` já tinham passado. As `<option>`s mostram títulos, enquanto o filename existe somente nos metadados selecionados. As duas esperas passaram a usar substring sem admitir outro documento.

Os quatro runs e os diagnósticos estão preservados. `7f86246` contém somente as três correções de consulta AT-SPI. As seis guardas Python passaram e o overlay na archive foi conferido por `cmp` e SHA-256. Nenhum teste de dados, redação, persistência ou contenção foi relaxado.

## Limites

- Playwright injeta `__TAURI_INTERNALS__` e prova o contrato frontend com IPC simulado. O E2E 141/141 prova o pipeline headless existente. O AT-SPI prova somente o workflow sintético descrito aqui.
- Não houve aceite visual/humano, avaliação completa com tecnologia assistiva, incidente real, CI, packaging, push ou release. Windows e Linux aarch64 continuam pendentes.
- Sysroot e shim são tooling local desta execução, não instalação normal nem distribuição. A padronização permanente do ambiente não foi feita.
- Os limites de parsing e DTO foram testados, mas não benchmarkados com corpus production-realistic.
- Resposta e Visão geral continuam DEMO na archive validada. O trabalho posterior de Incidentes não pertence a esta evidência.

## Artefatos

O diretório `workbench-deliverable-preview/` contém os logs da lane e da clean archive, as quatro tentativas nativas, os diagnósticos, o resultado final e as capturas sintéticas. `workbench-deliverable-preview/execution-exits.log` separa exits, contagens e pendências. `workbench-deliverable-preview/SHA256SUMS` cobre os artefatos do diretório, exceto ele próprio.

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-deliverable-preview/native-final/result.json` | `55a9c69df816bcbb8a3685a39ec142586bbf74eeaf67c4f04d2414497cb45913` |
| `workbench-deliverable-preview/clean/clean-verify.log` | `4967fd058de0d66b741993558fff2e6caf8feba6fed011780c6e00122c1e5b7e` |
| `workbench-deliverable-preview/clean/clean-workbench-verify.log` | `408fb234b580e955b96c85ca24cd3b67853f4a63769dc065ebeeea9a137a5131` |
| `workbench-deliverable-preview/clean/clean-doc-gate.log` | `c0273893c5da8586a323fbd605da9dc6c866461e66dd736d45e43e82ab062215` |
| `workbench-deliverable-preview/clean/clean-e2e.log` | `3b25f6ea1d493fd31076565ca0afe10c423151b14f32581bff7d4945a06fd095` |
| `workbench-deliverable-preview/clean/clean-native-tauri-build.log` | `1884221e6f8ab6f69f21d2fff8575088513feb48db7ceed7adca86cb1320714e` |
| `workbench-deliverable-preview/native-diagnostics/harness-overlay-final.log` | `0f664d2b72e85952a2cfc7cb6adda3d73dc2291676981c377bba4dd43adcf1aa` |
