<!-- doc-type: evidence | status: current -->
# EVD-082 - Resposta real somente leitura no Workbench

> **PASS no escopo local headless, frontend e smoke AT-SPI sintético.** A vertical Resposta reutiliza o plano vigente persistido, sem executar ações ou mutações. A clean archive passou Rust 567/567 com 2 skipped, Vitest 75/75, Playwright 93/93, doc-gate 81 e E2E 149/149. O workflow nativo confirmou 13 itens, oito domínios e duas leituras com reinício. Aceite visual/humano, packaging e release continuam `PENDING-HUMAN`.

## Implementação e fronteira

- A vertical foi integrada em `52249b6` a `d6751eb`, com correções em `3dab5b8`, bindings em `acf7c34` e contratos em `b92babd`/`feb95db`. O adapter foi corrigido em `eeb6a88` para aceitar o envelope canônico completo do serviço.
- `dfir-app plan-view <incident_id>` chama `service::plan::plan_view`. A IPC `response_plan` é o décimo quinto comando Specta e devolve somente itens e cobertura tipados. Metadados canônicos do envelope e `findings` são aceitos e descartados; metadados desconhecidos continuam rejeitados e nenhum payload/provenance arbitrário atravessa a fronteira.
- `ResponseView` exige incident ID explícito e cobre loading, vazio, erro, retry e respostas fora de ordem. Não há checkbox, execução, conclusão ou alteração de estado. O browser DEMO permanece separado do modo real.
- O harness recebeu overlay WebKit em `6d49ac0`, asserções para nomes acessíveis dobrados em `85fefcb` e a contagem da operação real `plan-view` em `f8fab91`.
- A lição 54 foi registrada em `207af14`, sem alterar requisitos, arquitetura ou aceite.

## Clean archive e operação offline

- Base `f8fab91e0fb6ab6c389047e7c07f35758df8ba87`, tree `f15211e8017104cd18f3a8ec57dc28ecb94de17a`. O tarball SHA-256 é `c0c7e46da653c31129fe23ffed065de0ac3ce4e2aa4e79ca2f215f01d2a23811`. Não há `.git` nem `target` da origem; o target fica em scratch externo e o `Cargo.toml` local sujo não entrou na archive.
- O único overlay é `docs/SESSION_LEARNINGS.md` de `207af140ec028944738b129cfe47c9527dcc7b94`, conferido por `cmp` e SHA-256 `4d1891240f9f228cee7dfd20a9780f107e9b4f10c5b358883ea36682356090a6`.
- A instalação offline inicial falhou por ausência do tarball de `cross-spawn@7.1.0` no store padrão. Com pnpm 10.24.0 e o store efetivo `/mnt/hd/.pnpm-store/v10`, a repetição concluiu com **316 pacotes reutilizados e zero downloads**. Nenhuma instalação global foi feita.
- `just verify`: primeira tentativa atingiu timeout de 20 minutos, exit 124. O retry com o target já populado terminou exit 0, **567 testes executados e aprovados, 2 skipped**, doctests e Clippy pela receita.
- `just workbench-verify`: a primeira execução parou no lint por instalação parcial. O retry terminou exit 0, **Vitest 75/75**, doctor 6/6, guards Python 14/14 e **Playwright 93/93**. Validate-config registrou três PASS e o build Vite permaneceu com os warnings conhecidos.
- `just doc-gate`: exit 0, **81 testes**. `verify-bindings.py`: nove checks. `cargo check --workspace --locked --offline --all-targets`: exit 0.
- `just supply-chain`: exit 0, com cargo audit sem vulnerabilidade bloqueante e cargo deny verde. Os audits npm de produção e desenvolvimento de `6b34c59` ficaram com zero advisories.
- O build Tauri oficial `--debug --no-bundle --ci -- --locked` terminou exit 0. O E2E inicial falhou ao procurar o app em `archive/target`; com `--app` e `--engine` explícitos no target externo, terminou **149/149 etapas**.

## Smoke AT-SPI final

- Shell SHA-256 `0e2da94b432acba2e48bedb3c33dde08347413176a35b28b6a01fab98ec3894e`, app `2d3524f0de525817c9632f5b38bbfdc6bf3fae884d64cefb5c6fda93c88c67ca` e engine `607706ec4ace1760a28fbdd359763f73c6af96a80f07110cbb0b9fcba50c6c57`.
- Linux x86_64, Xorg `:0`, sysroot GTK 3.24.49, overlay host+sysroot, AT-SPI, `bwrap --unshare-net` e sandbox `required`. Todos os binários pertencem ao target externo da clean archive.
- Resposta apresentou **13 itens, oito domínios e duas leituras**, com `restartVerified=true` e `readOnly=true`. A view permaneceu idêntica após reinício, sem mutation. Os cinco previews foram abertos com redação, sem alterar exports ou auditoria de geração.
- Foram validados 42 eventos de log, modo `0600` e sanitização. A fonte permaneceu íntegra, os quatro contadores de sockets ficaram em zero e seis capturas sintéticas foram preservadas sem aceite estético.
- A task `693175asy0`, que encadeou o E2E explícito e o AT-SPI, terminou exit 0 em 101,8 segundos. Não restaram processos próprios.

## QA auxiliar delimitado

- `6b34c59` atualiza somente o lockfile para `cross-spawn@7.1.0`, fechando `GHSA-ghv9-86vm-4v8m`. Audits npm prod/dev ficaram zerados e `workbench-check` passou 75/75.
- `15f9007` registra benchmark descritivo com duas réplicas independentes de 20.000 eventos, warmup 1 e cinco repetições. Sequencial: 58,977 ms e 33,912 consultas/s. Paralelo com dois processos: 42,020 ms e 47,596 consultas/s. A razão 1,404x é descritiva, não requisito nem otimização de produto.

## Falhas preservadas e correções

- O Before do envelope falhou com `unknown field analysis_job_id`; `eeb6a88` adicionou regressão com envelope completo e After 10/10, mantendo rejeição de campos desconhecidos.
- A primeira tentativa AT-SPI não encontrou o helper WebKit absoluto. A segunda avançou até Resposta e revelou o envelope incompatível. A terceira revelou a busca exata incompatível com nomes acessíveis dobrados, e a quarta o contador `response-plan` inexistente. O retry final passou após os três fixes de harness/adapter.
- A primeira verificação limpa atingiu timeout e foi repetida sem apagar o log. As duas falhas de store offline, o lint inicial por instalação parcial e o E2E inicial com caminho implícito também foram preservados antes dos retries verdes.

## Limites

- Playwright injeta `__TAURI_INTERNALS__` e prova contratos frontend com IPC simulado. O AT-SPI cobre somente o workflow sintético descrito, não incidente real nem aceite com leitor de tela.
- Não houve aceite visual/humano, CI, packaging, push ou release. Windows, Linux aarch64 e corpus production-realistic continuam pendentes.
- O benchmark não demonstra significância estatística, escalabilidade, contenção no mesmo banco ou desempenho production-realistic. Nenhuma otimização decorreu da medição.
- Sysroot, overlay e shims são tooling local de engenharia, não deployment.

## Artefatos

`workbench-response-plan/` preserva contratos Before/After, benchmark, tentativas nativas, clean archive, retries, logs, hashes, resultado e capturas. `execution-exits.log` separa exits e pós-condições. `SHA256SUMS` cobre todos os arquivos do diretório, exceto ele próprio.
