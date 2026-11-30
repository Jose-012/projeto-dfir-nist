<!-- doc-type: evidence | status: current -->
# EVD-076 - Router, Query e bindings Specta no Workbench

> **PASS no escopo local Linux x86_64.** O Workbench adotou TanStack Router e Query, além de bindings TypeScript gerados pelo Specta. A clean archive de `f9372b9` passou os gates Rust, frontend, documentais e de supply chain. Esta evidência não cobre Biome, TanStack Table, TanStack Virtual, Storybook ou WebDriver e não amplia retroativamente `EVD-075`.

## Implementação e fronteira

- Router: commit `64447c324a933d9e6b287725a83b04b0c5965711`, com `@tanstack/react-router 1.170.46`, oito rotas hash tipadas, redirect da raiz, parâmetro `event` validado e fallback para rota desconhecida. Deep links e histórico Voltar/Avançar permanecem compatíveis.
- Query: commit `4b1821ca80e5aa193f7362172abb082dbde0bc39`, com `@tanstack/react-query 5.108.4`. Status e evidências usam cache de DTOs nativos, `retry: false`, `staleTime: Infinity` e sem refetch por foco/reconnect. Importações atualizam o cache explicitamente; idioma deriva apresentação sem repetir IPC.
- Query não é persistido em storage adicional e não copia eventos, custódia ou conteúdo de evidências para outra base. Zustand não foi adotado.
- Specta: commit `f9372b96bdfae595b85c6722eb203506684b4bf6`, tree `0ad53664641d081993061e39911a2180ce329f40`, com `specta =2.0.0-rc.28`, `tauri-specta =2.0.0-rc.29` e `specta-typescript =0.0.15`.
- Um builder compartilhado registra os mesmos oito comandos no invoke handler e no exporter. `bindings.ts` é gerado, o frontend consome aliases `_Serialize`, e o teste `bindings_drift` compara os bytes com uma nova exportação em memória.
- O contrato Rust continua autoridade. Inteiros e validações não mudaram. Overrides locais `Number` descrevem o transporte JSON existente sem prometer precisão acima de `2^53-1`; metadados arbitrários usam `Unknown`, sem `any` ou cast global.
- Locks: `Cargo.lock` SHA-256 `c972a488500ad9e5d01850d58e2ecb82565cd2bb6ce50b2b9198a9500130ca60`; `pnpm-lock.yaml` SHA-256 `f4a3b0fa987beecb7af48d2da9fcb7d02e2b8d4dbf2cc3f398c2e0ebd362c23e`.
- Router, Query e seus cores constam como MIT no inventário npm. `LICENSES_THIRD_PARTY.md` foi regenerado para o grafo Cargo de 653 dependências.

## Verificação

- Working tree de `f9372b9`: `just verify` com **532 passed, 1 skipped**, doctests e Clippy verdes; `just workbench-verify` com Vitest **54/54**, seis guardas Python e Playwright **79/79**; `just doc-gate` com **81 testes**.
- Archive `git archive f9372b9` em `/home/jose/.jcode/scratch/lume-clean-f9372b9-evd076`, sem `.git`, `target`, `node_modules` ou overlay local. O root `Cargo.toml` é idêntico ao HEAD e **41 arquivos** de Router/Query/Specta/documentação passaram `cmp` contra `638f7c9..f9372b9`.
- Na archive, com target externo `/mnt/hd/projetos/lume/target` e sysroot GTK 3.24.49:
  - `just verify`: **532 passed, 1 skipped**, incluindo `bindings_drift`, doctests e Clippy `-D warnings`.
  - `just workbench-verify`: Vitest **54/54**, configuração Tauri/CSP/assets locais, seis guardas e Playwright **79/79**, incluindo deep links, histórico, foco e IPC explicitamente simulado.
  - `just doc-gate`: **81 testes**, todos com sucesso. O static check manteve três warnings de consulta para os novos requisitos RC, sem erros; metadata `--locked --offline` passou separadamente.
  - `cargo tree --workspace --locked -e features`, `cargo tree --workspace --locked -d` e `just supply-chain`: exit 0. Audit/deny carregaram **1.590 advisories/653 crates**, quatro warnings informativos permitidos no audit e `advisories/bans/licenses/sources ok`.
- `pnpm audit --prod --json`: zero vulnerabilidades em info/low/moderate/high/critical. A repetição `pnpm install --frozen-lockfile --offline` passou após o fetch controlado descrito abaixo.
- Bundle principal: **477,83 kB**, 152,04 kB gzip; chunks separados de Router **85,05 kB** e Query **33,59 kB**. Não há chunk acima de 500 kB.

## Falhas preservadas e controles

- O exporter inicial falhou no loader por `libwebkit2gtk-4.1.so.0` ausente. O sysroot e `LD_LIBRARY_PATH` corretos foram então aplicados e documentados.
- Specta rejeitou primeiro campos inteiros e depois `serde_json::Value`. A solução usa overrides por campo, não conversão global nem alteração dos tipos Rust. `specta-export-unknown.log` registra a exportação bem-sucedida após `Unknown` para metadados.
- O controle negativo acrescentou uma marca temporária em `bindings.ts`; `bindings_drift` falhou com **exit 101**. O exporter restaurou o arquivo e `cmp`/SHA-256 confirmou bytes idênticos à cópia anterior.
- O primeiro deny pós-dependência falhou com **exit 1** em `RUSTSEC-2024-0436`, advisory informativo de `paste 1.0.15`, proc-macro build-time do Specta. A exceção nominal foi justificada, sem waiver de vulnerabilidade. O supply-chain final limpo passou.
- A primeira instalação offline da archive falhou por `ERR_PNPM_NO_OFFLINE_TARBALL` para Query 5.108.4. O fetch controlado com o mesmo lock congelado baixou os pacotes ausentes, sem alterar o lock; a repetição offline passou com `cmp=0`.
- Os logs brutos não foram higienizados nem rehashed para melhorar sua aparência. `execution-exits.log` separa os exits observados das falhas iniciais e dos gates finais.

## Artefatos

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-typed-stack/archive-identity.log` | `4cd3e4ecca92e3bb213aa44c0ad77ec1a5e46393a6d9eff3995660d62169b015` |
| `workbench-typed-stack/clean-dependency-exits.log` | `e3c73f6f9f70dbd98a59342d5aaa19f28ec4fc0a5bf9c0bea5828105d44581c8` |
| `workbench-typed-stack/clean-doc-gate.log` | `6529c6fc7981aa80301d06be0ac09bb1d533d11a33301cd57699869a4cfc75a7` |
| `workbench-typed-stack/clean-supply-chain.log` | `916b8c08d79376079f54d558660168398cfd25d34b12521dcd1fcb9a1645dfd3` |
| `workbench-typed-stack/clean-tree-duplicates.log` | `23883453ef93451e610f9f053b1da515e652f3e9be84c04df39c8c1a5155058c` |
| `workbench-typed-stack/clean-tree-features.log` | `74319b4b95ad9c8ab4e650394601d83cbab5a931b70e6971ff124616176f60c8` |
| `workbench-typed-stack/clean-verify.log` | `712b1c0438942f200936e284b4dce41b4c1f60e30f82e0c07b651266d4987307` |
| `workbench-typed-stack/clean-workbench-verify.log` | `f988cbe372e8d466e2149ed31f23f91923f0559b08e978f16456956d6c45a055` |
| `workbench-typed-stack/execution-exits.log` | `ced09fd550318f2c3fef64dc838a3abb8623c27471ecd65947523d5362e39d14` |
| `workbench-typed-stack/pnpm-audit.json` | `1afb6e3b33ba0f43af6ccaa7d568a4cb53f622990beb176de565f5cda1924757` |
| `workbench-typed-stack/pnpm-controlled-fetch.log` | `6291f5f9d551c950d16d04b40dc6b0073f5f2ecd0380477c11ee6b8c58453dfb` |
| `workbench-typed-stack/pnpm-licenses.json` | `d21970db664b2fa5e989da97913f641d669308e0a2d0910c93163a884bc6b4fb` |
| `workbench-typed-stack/pnpm-offline-after.log` | `2a257a23de2c8523262e277bfd88edb3aa4b59975c8c31122873a17fc23d7638` |
| `workbench-typed-stack/pnpm-offline-before.log` | `22b5a998034eb11d7c463a447e3bf0c9cac8027008883ff3a388b070ac31cfe4` |
| `workbench-typed-stack/specta-drift-negative.log` | `595dbc81bf8989d03e7e7329226bf56c65431fd833a3fea28f996cf915381279` |
| `workbench-typed-stack/specta-export-bigint-failure.log` | `83d8639998c62ff593d01d7643b2fb2b5edd387a5e44c816ae7c3141a5a32424` |
| `workbench-typed-stack/specta-export-json-value-failure.log` | `89fd8e3a9544da4c677a075012b4da2f87d60aca082d51e67cf3959097251dc2` |
| `workbench-typed-stack/specta-export-loader-failure.log` | `eb08859f0d2447cea2acdbac6fab7bca56f519cbe613616abec146b6cd0122db` |
| `workbench-typed-stack/specta-export-restore.log` | `e6da68777fe014bf979bd8122a9406e3d46898dcdb0189cae4693932a13479ed` |
| `workbench-typed-stack/specta-export-unknown.log` | `1f318ef726c5a931e520e573187f96c5d6c9efb5f86e34dbf88b3d75ce5bfe26` |
| `workbench-typed-stack/specta-restore-cmp.log` | `a0103cdbe79655e3cadaa9f527611174539e549f3421c94e569bc641e39239e5` |
| `workbench-typed-stack/working-dependency-initial.log` | `79c8808fd5de55baedce92a43d6152805f7aa915c90b3c619fd7bada1b22951e` |

## Limites

- Não houve novo smoke AT-SPI nativo, WebDriver, E2E headless, CI remoto, packaging, push ou release. Os seis testes Python são guardas do harness, não execução nativa da WebView.
- IPC simulado em Playwright não é evidência nativa. Detecções, Resposta, Relatórios e Visão geral continuam DEMO.
- Table e Virtual não foram adotados. Table exige necessidade além da paginação/filtragem backend atual; Virtual exige benchmark e provas de foco, scroll e acessibilidade.
- Windows, Linux aarch64, incidente real e aceite visual/humano permanecem pendentes. Nenhuma aceitação de produção decorre desta evidência.
