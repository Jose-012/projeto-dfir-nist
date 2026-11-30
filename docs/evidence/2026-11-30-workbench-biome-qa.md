<!-- doc-type: evidence | status: current -->
# EVD-077 - Biome, Node latest e Vitest 5 no Workbench

> **PASS no escopo local Linux x86_64.** O Workbench adotou Biome somente como formatter, atualizou o runner para Vitest 5.1.2 e alinhou o piso Node ao pacote instalado. A clean archive final de `3854fa3` passou os gates Rust, frontend e documentais, instalação offline e audits npm de produção/desenvolvimento. Esta evidência não reescreve nem amplia retroativamente `EVD-076`.

## Implementação e fronteira

- Tooling: commit `49f94df`, com `@biomejs/biome 2.6.9` e `vitest 5.1.2` exatos. Biome usa somente formatter, com lint e assist desativados. ESLint conserva as regras React/hooks.
- Formatação: commit `acae7e9`, com 29 arquivos mecânicos e `format:check` no início de `workbench-check` e `workbench-verify`. Bindings Specta, `src-tauri/gen`, `.impeccable`, dependências e relatórios ficam fora do formatter.
- Engine Node: commit `3854fa377457ee50a4a1de826cf71a0eff532b52`, tree `ec2f194c6bf29b64ea7e8cead89a93d4de70252c`. O manifesto passou a exigir `^22.12.0 || ^24.0.0 || >=26.0.0`, o requisito do Vitest 5.1.2 instalado.
- Node **26.13.1** foi o latest retornado pelo `mise` na consulta executada. O tarball oficial teve SHA-256 `5c063e46bab0fbc1c17cc445d7ff129cbdcd0471be6ed83b6ab864f8143bc864`, e o binário instalado foi comparado byte a byte com o arquivo extraído do tarball. Node e pnpm continuam fora do runtime de produção.
- O executor final foi pnpm **10.24.0**, selecionado pelo Corepack. Um pnpm global 12.6.0 encontrado durante a rodada não substituiu o pin do manifesto.
- Locks: `Cargo.lock` SHA-256 `c972a488500ad9e5d01850d58e2ecb82565cd2bb6ce50b2b9198a9500130ca60`, inalterado desde `EVD-076`; `pnpm-lock.yaml` SHA-256 `dc2ba682feaadd1655c6170405e1eeab54337a97d765dba742d4e51db219eff7`. `bindings.ts` manteve SHA-256 `ca52bedbf24af96fcee5a78c9c540d5b94d5c08ecf91817d265af8c037656848`.

## Verificação

- Archive `git archive 3854fa3` em `/home/jose/.jcode/scratch/lume-stack-20261130/node-final-3854fa3.9ZRQ6m`, sem `.git` nem target interno. O root `Cargo.toml` é idêntico ao HEAD, **31 arquivos** do changeset passaram `cmp` e os bindings também foram comparados. O overlay local não entrou na archive.
- `pnpm install --offline --frozen-lockfile`: **316 pacotes reutilizados, zero downloads**. Biome, Vitest e Playwright ficaram executáveis antes dos gates.
- `just workbench-verify`: Biome conferiu **48 arquivos** sem correções; ESLint passou; Vitest **54/54**; build, configuração Tauri/CSP/assets locais, seis guardas Python e Playwright **79/79** passaram. O bundle principal ficou em **477,83 kB**, 152,40 kB gzip, com chunks Router 85,05 kB e Query 33,59 kB.
- `just verify`: nextest **532 passed, 1 skipped**, incluindo `bindings_drift`, doctests e Clippy `-D warnings` verdes.
- `just doc-gate`: **81 testes**, todos com sucesso. O static check manteve três warnings de consulta para os requisitos RC do Specta, sem erros.
- `pnpm audit --prod --json` e `pnpm audit --dev --json`: zero vulnerabilidades em info/low/moderate/high/critical, com 54 e 258 dependências reportadas respectivamente. O inventário tem 15 classes de licença; Biome é `MIT OR Apache-2.0`, Vitest e jest-dom são MIT.
- O gate Rust terminou durante um reload do harness. O metadata do wrapper ficou `failed` por exit ilegível, mas `/tmp/jcode-bg-tasks/447806xv0o.output` preserva `node_final_rust_verify_exit=0`, e o log completo termina o Clippy normalmente. Os dois registros foram mantidos, sem apagar a divergência.

## Falhas preservadas e controles

- O primeiro check completo encontrou `src-tauri/gen/schemas/acl-manifests.json`, artefato gerado e ignorado pelo Git. Ele não foi reformatado. A exclusão `!src-tauri/gen` foi adicionada e o check final passou.
- A instalação offline inicial falhou com pnpm global 12.6.0 e novamente com 10.24.0, ambas por `ERR_PNPM_NO_OFFLINE_TARBALL` para Biome 2.6.9. Os binários estavam ausentes. O fetch com lock congelado baixou 13 tarballs já pinados, o hash do lock não mudou e a archive final instalou offline.
- A revisão do pacote instalado revelou que o piso Node anterior era permissivo demais para Vitest 5. O commit `3854fa3` corrigiu o manifesto, e uma nova archive substituiu a anterior. Resultados de `acae7e9` não foram apresentados como prova do novo HEAD.
- O comando `pnpm licenses --json` falhou por falta de subcomando. `pnpm licenses list --json` executou o inventário efetivo, e o erro inicial foi preservado.
- `execution-exits.log` separa exits do produto, falhas iniciais e diagnósticos do harness. Nenhum log foi higienizado ou rehashed para melhorar sua aparência.

## Artefatos

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-biome-qa/archive-identity.log` | `e0fa65fb2cc3c5b0cbf15234d9e9b0798f9f7cf0f60376f604d4e4f524db416c` |
| `workbench-biome-qa/doc-gate.log` | `0fafc4f4e781d1df2bd2f24ec46c58207b736d9f544a2c75cb2b0c7957f45220` |
| `workbench-biome-qa/execution-exits.log` | `d38f8ce0b24c9c92242a960a01e41283dfe25fd02fd73b38de7ad0f1787aff9f` |
| `workbench-biome-qa/format-check-generated-schema-failure.log` | `531ce0258953d2e6de54f3cb4c435d3c233ad74c31f89f33c0720c1f3b93bb56` |
| `workbench-biome-qa/node-engine-pnpm-install.log` | `c43361d89818e06374b9b89b1941d03707e568515104c8d54259a2c1ac40bb91` |
| `workbench-biome-qa/node-engine-workbench-check.log` | `c54cad8fec62751a6d86f5652f05d227112c69158cc1ad918e1af9c2cab37485` |
| `workbench-biome-qa/node-install-verify.log` | `dc25846070c8aac885dc466f4874cc23ed21824c5d9b84546dfa050d22c656f8` |
| `workbench-biome-qa/node-v26.13.1-linux-x64.sha256` | `980c7c844c112ed7ea319b6b58aab4d8b73480f76747aec4d82ffa3cd5b2cf5b` |
| `workbench-biome-qa/pnpm-audit-dev.json` | `86c8ecc35230c6fe679ff6d6d4c4a20c67e77a6e04b1e4554a94ce3988b69d92` |
| `workbench-biome-qa/pnpm-audit-prod.json` | `1afb6e3b33ba0f43af6ccaa7d568a4cb53f622990beb176de565f5cda1924757` |
| `workbench-biome-qa/pnpm-cache-warm-lock-check.log` | `8c9075bd538dc9d6c3ed9047f29c83fba6ac248d89d91ae8e6c59366a5c0c2f5` |
| `workbench-biome-qa/pnpm-controlled-fetch.log` | `227fd18817ab6068268760ed31908726c0ab8b4c8ec59d1e1bb1ab8d613adbcb` |
| `workbench-biome-qa/pnpm-licenses-command-failure.json` | `8c9823226f6a646f44f00640f3401447d4eec7e4ed6c76a7a5d584f696acc07d` |
| `workbench-biome-qa/pnpm-licenses.json` | `9f94c77d6d54aa9c599c181f634e1ae9257b1ccec108744726c3b4f85d540247` |
| `workbench-biome-qa/pnpm-offline-final.log` | `7ee335d1c02e88fd80b7f6ed35586d46b25906d509065624664413ca624af879` |
| `workbench-biome-qa/pnpm-offline-pnpm10-failure.log` | `c59dd0f221d94358f47a506738e12ed220aeb8b5ec93850c19670cd9a598eb93` |
| `workbench-biome-qa/pnpm-offline-pnpm12-failure.log` | `f35b2cb4b8265dd8bdc3f56b4b5ccfad59141061c5afbda7068790443c69a01d` |
| `workbench-biome-qa/rust-verify-exit.log` | `2d85e03ba299cacef3475463f10eab57c0fed8f8c6909ea459dbcff9b4677f90` |
| `workbench-biome-qa/rust-verify.log` | `d15d1842335adda92238e6e4f3c845f05917d72154e3e1dfe7620cd548856e4d` |
| `workbench-biome-qa/rust-verify-wrapper-status.json` | `cf019386f8fa2331702998f45850eb1a1b26b8c2c6b08d2b7369f38018474ae4` |
| `workbench-biome-qa/source-hashes.sha256` | `72b09a172d2b834a48cae0d94a088ac589d81dcb37794a3bfd76091bf9223d75` |
| `workbench-biome-qa/specta-drift.log` | `66d47acd35682cc516caed497f8f323c15004ac699e3261c73dc8922baf4725f` |
| `workbench-biome-qa/toolchain.log` | `0b46c5445617c3bf3fa9c9c67f7e77a73356c360653a1678bf4971251ad379f2` |
| `workbench-biome-qa/workbench-verify.log` | `e215585f76e14aa881958679c57d71c34e51911ac33304c92ac68a46ed88d265` |

## Limites

- Não houve novo `cargo audit`/`cargo deny`, E2E headless, smoke AT-SPI nativo, WebDriver, CI remoto, packaging, push ou release. O `Cargo.lock` inalterado não é apresentado como uma nova execução de supply chain Rust.
- IPC simulado em Playwright não é evidência nativa. Detecções, Resposta, Relatórios e Visão geral continuam DEMO, e nenhuma aceitação visual ou de produção decorre desta evidência.
- Os audits npm e o inventário de licenças descrevem o grafo no momento executado, não eliminam advisories futuros nem a revisão jurídica de distribuição.
- `Latest` significa a versão 26.13.1 retornada pelo `mise` na consulta registrada, não uma garantia para consultas futuras.
- Windows, Linux aarch64, incidente real e aceite visual/humano permanecem pendentes. Storybook e WebDriver continuam em avaliação separada.
