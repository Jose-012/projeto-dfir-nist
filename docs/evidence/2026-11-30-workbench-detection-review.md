<!-- doc-type: evidence | status: current -->
# EVD-079 - Revisão real de candidatos no Workbench

> **PASS no escopo local headless e frontend.** O Workbench passa a listar candidatos persistidos e a confirmar/rejeitar com motivo pela IPC versionada. A clean archive de `b05a2cd` passou Rust 544 passed/1 skipped, Vitest 54/54, Playwright 82/82, doc-gate 81 e E2E headless 141/141. Playwright usa IPC simulado; não houve smoke AT-SPI específico nem aceite nativo/humano.

## Implementação e fronteira

- Commit `b05a2cd22b9d3f9a27d04393bac64b068d70799a`, tree `702588a743e8100c12976783cd0ce5c43715b311`, com 17 arquivos de implementação, testes e documentação.
- A shell chama `candidates`, `candidate-confirm` e `candidate-reject` por argumentos separados, sem shell intermediário. O builder Specta passa de oito a onze comandos e os bindings foram gerados pelo exporter e conferidos por drift.
- `CandidateDecisionRequest` exige motivo após trim com 3 a 4000 bytes e IDs limitados, sem NUL. Confirmar exige incidente explícito; rejeitar envia `incident_id: null`. Erros IPC são estáticos e sanitizados.
- A visão real fica separada da DEMO e remove a contagem DEMO da navegação real. Candidato PENDING permanece hipótese; nenhuma confirmação é automática. O serviço continua autoridade sobre status, motivo, mapeamento, achado, IOCs e vínculo evidência-incidente.
- Após toda decisão, `onSettled` invalida e relê candidatos, inclusive em erro retomável. Após confirmação bem-sucedida, também invalida `nativeQueryKeys.evidence` antes do toast; rejeição não invalida incidentes desnecessariamente.
- Não houve mudança de regras, engine, migrations, dependências, geração de entregáveis ou escopo de Resposta/Relatórios/Visão geral, que continuam DEMO.

## Controles e revisão de cache

- Os testes focados finais passaram **28/28**: 20 unitários, sete em `candidate_contract` e um drift Specta. Clippy com `-D warnings` e os dois Playwright de detecções passaram sem retry.
- O Before da revisão de cache falhou com exit 1 esperado: a última `list_evidence` estava no índice 1 e `confirm_candidate` no índice 5. Isso reproduziu o cache `staleTime: Infinity` após o serviço vincular a evidência ao incidente.
- O After passou **2/2**: evidência é relida após confirmação, candidatos são relidos após falha retomável e loading/erro sanitizado/retry/empty continuam cobertos.
- O mock de falha cria somente progresso parcial sintético e exige nova `list_candidates`; a UI mantém PENDING e apresenta o erro, sem anunciar confirmação.

## Gates na working tree

- `just verify`: **544 passed/1 skipped**, doctests e Clippy verdes.
- `just workbench-verify`: Vitest **54/54**, seis guardas Python e Playwright **82/82**.
- `just doc-gate`: **81 testes**, todos com sucesso.
- O precheck inicial com `PKG_CONFIG_LIBDIR` falhou antes dos testes porque ocultou `gobject`, `glib` e `harfbuzz`. `PKG_CONFIG_PATH` com o sysroot à frente e fallback do sistema passou GDK/GTK 3.24.49 e foi usado nos gates.

## Clean archive e operação offline

- `git archive b05a2cd`, sem `.git` nem target interno. O root `Cargo.toml` corresponde ao HEAD e os 17 arquivos do changeset foram comparados a `git show HEAD:<path>`.
- `pnpm install --offline --frozen-lockfile`: **316/316 pacotes reutilizados, zero downloads**.
- `just verify`: **544 passed/1 skipped**, um teste lento, doctests e Clippy verdes.
- `just workbench-verify`: Vitest **54/54**, seis guardas Python e Playwright **82/82**.
- `just doc-gate`: **81 testes**.
- Build explícito de `dfir-app`/`dfir-engine` na archive e E2E com os dois caminhos de binários explícitos: **141/141 etapas**, com engine real e sandbox da recipe.
- Após as referências finais, um overlay delimitado de sete arquivos documentais e do diretório de artefatos foi comparado por `cmp`; `just doc-gate` repetiu **81 testes** na mesma archive identificada.
- O target Rust ficou externo em `/mnt/hd/projetos/lume/target`; a identidade da archive e o overlay root ausente foram verificados antes dos gates.

## Falhas preservadas

- Typecheck inicial da mutation/fixture, concatenação de teste Rust e expectativas incompatíveis do harness falharam antes das correções.
- Um teste Rust revelou NUL aceito por `incident_for_confirm`; a validação foi corrigida, sem remover obrigatoriedade de campos ou sanitização.
- O Clippy inicial falhou na mesma compilação e foi preservado. Typecheck intermediário da regressão de cache também foi preservado.
- `execution-exits.log` separa falhas de implementação, controles Before/After, setup e gates finais. Nenhum teste foi relaxado para transformar essas falhas em PASS.

## Limites

- Playwright injeta `__TAURI_INTERNALS__` e prova o contrato frontend com IPC simulado, não SQLite, engine ou WebView nativa. O E2E 141/141 prova o pipeline headless existente, não a nova interação visual.
- Não houve smoke AT-SPI de Detecções, aceite visual/nativo humano, CI, packaging, push ou release. Windows, Linux aarch64 e incidente real permanecem pendentes.
- Não houve nova dependência nem novo gate supply-chain; esta evidência não revalida advisories ou licenças de outras mudanças.

## Artefatos

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-detection-review/clean-archive-identity.log` | `cde3ca44a995a5cb7797d1844f264b21d1c1faeb24fa0b23377df855c33d3b22` |
| `workbench-detection-review/clean-doc-gate.log` | `ef6d55b4c1f62bec1fb3e384ae019845c815dae510083553153787f33415c0bd` |
| `workbench-detection-review/clean-e2e.log` | `faa48cc91074bc8660f10cf8ee2d5e3234b30bc7b8f32a726a801dc51203d013` |
| `workbench-detection-review/clean-pnpm-offline.log` | `986f59ccfec7cc338884bbc775ca048c975df9188540516c3d636957b945501a` |
| `workbench-detection-review/clean-verify.log` | `f9767fce2bf846a1d460ca6f3a350af0e38a18298b457108c564c9901ba796a7` |
| `workbench-detection-review/clean-workbench-verify.log` | `60390706192fc6917a1e3454ed29ac9ff54c5c567f5f7ff8f75eaef5b7e891ac` |
| `workbench-detection-review/detections-playwright.log` | `d1dc5ad4c1cf90cacfb2462912d54167551e59e31db1098e9f73ae1eb3309a4b` |
| `workbench-detection-review/execution-exits.log` | `080937ccf9c3773a8bd3e6d863c3c81c24695dbd062a4ccb34101a7d524cb073` |
| `workbench-detection-review/evidence-doc-gate.log` | `ee521cad2ae8ae7e9949539865f994ba2dddb8581b0dcef06cdde3350e93f6b3` |
| `workbench-detection-review/evidence-docs-overlay.log` | `df30486033be617bfbb76e63f6038a3ec42fd864c986a29049a4e09dca681387` |
| `workbench-detection-review/frontend-build.log` | `c1f4750d8b2ecceecd8c611b5f66010117128a159a7a4f84813c5ddd9e0fbef5` |
| `workbench-detection-review/invalidation-after.log` | `bb9f6c30234a223dfd0dfc54f164e1f723cf6962601670aa3fa51c03beeb516b` |
| `workbench-detection-review/invalidation-before.log` | `c54135ca7324db4db77d0ad0f6b21aadbae775a5f91db3b2f8d111873583ca69` |
| `workbench-detection-review/invalidation-build-after.log` | `ea403b2e941aa6b6f359c75e1c81b7c16e47dc487b023c89f66a01d0fd7fd124` |
| `workbench-detection-review/invalidation-workbench-check-after.log` | `53a0da964c2033ea6dbe8f483b8fa967aaef6137bfe6e6c863a292b115ed6e4e` |
| `workbench-detection-review/invalidation-workbench-check.log` | `b8f047c17aa29a7409944be755a96b9d1517d5db0713d36f5a1f17eba89f0f50` |
| `workbench-detection-review/root-doc-gate-working.log` | `f92d9254600265f0798c8f3cc7f5c13ec32ce39581d3143fbdd37e8a83ded0ed` |
| `workbench-detection-review/root-rust-precheck.log` | `ccef95290bf9d884ab0d5f70f008ee093583e8661eb7e4ce303c6ae5598fdd5a` |
| `workbench-detection-review/root-rust-precheck-path.log` | `067b07a378d7a0ef87d9c4d91d79bcb0d5f2b652eacbb727ae4e524760606c40` |
| `workbench-detection-review/root-verify-working.log` | `7ebeda52be0693b4713ab196bba4392098a514b03d474df0e64c4727be33d116` |
| `workbench-detection-review/root-workbench-verify-working.log` | `5922bfd7c022733280e601dfa4def11059e01618ba6422d434bf71d604c817bb` |
| `workbench-detection-review/rust-clippy-final.log` | `0289cde9fa31da53503d88803c7c0808f9f8a13b359aadf7f2f02f347e2f3d62` |
| `workbench-detection-review/rust-clippy.log` | `2ac591f543dbf11d2f7ae86d07e9ae9a9e78d327d7ff9cdb506081fd7fe86bfb` |
| `workbench-detection-review/rust-tests-after.log` | `f95c26275aa0c652ded62631d4838f73d086676733bb7ae65169b1125d900f71` |
| `workbench-detection-review/rust-tests-final.log` | `4f0f4a7290e1ce23babc7880dc801369ececcb421289b38c9d99aabd9bfa941e` |
| `workbench-detection-review/rust-tests.log` | `f83f595c2df63f4bcd5b83b8c3c95dd539b83eb0277a270d17617904930d3feb` |
| `workbench-detection-review/rust-tests-verified.log` | `4b3ead5dd29066bc6b00f370de701d360b324aae009a1a93e9683df5bd336bfd` |
| `workbench-detection-review/specta-export.log` | `49f2cc7f5e87e10bb5795702f53a1b0d43f523cd01169b90bccf81b80ab786e2` |
| `workbench-detection-review/workbench-check-after.log` | `22b2f27bd43df3ee1aeedea008b517d11c22722f5f08262eddb718f58eb5fb24` |
| `workbench-detection-review/workbench-check.log` | `a62c8ac8dc5a4570b0a4ebf28b72048dbca8e770ccb2e4d65839868cfb0a9de7` |
