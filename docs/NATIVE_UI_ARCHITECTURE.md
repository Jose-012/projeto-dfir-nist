# Interface nativa Tauri: arquitetura vigente

> **Status: CURRENT.** ADR-0035 torna Tauri 2 a interface definitiva do Lume e remove Egui. ADR-0036/D49 define a evolução tipada e o QA por etapas, sem provar instalação ou aceite por si só. Este documento descreve a fronteira de produção e os limites ainda demonstrados. A evidência anterior da vertical slice está em `docs/evidence/2026-11-28-workbench-native-v6.md`.

## Objetivo

O Lume é uma aplicação local. A interface não abre servidor HTTP, não envia telemetria e não reimplementa parsing ou regras forenses em TypeScript. O trabalho analítico continua nos serviços Rust existentes e no processo `dfir-engine` separado.

A interface fica em `apps/lume-workbench/`. `dfir-app` é o CLI e a camada de serviços headless. Seu target de biblioteca evita duplicar módulos e mantém os serviços reutilizáveis; o binário fino continua sendo o único contrato chamado pelo Tauri. `dfir-engine` permanece um executável separado, invocado pelo serviço com limites e sandbox conforme a plataforma.

## Processos e fluxo

```text
React + TypeScript em apps/lume-workbench/src/
                  |
             IPC Tauri 2
                  |
apps/lume-workbench/src-tauri/src/lib.rs
                  |
apps/lume-workbench/src-tauri/src/backend.rs
                  |
        subprocesso local dfir-app
                  |
        subprocesso local dfir-engine
```

- O frontend usa os comandos TypeScript gerados pelo Specta sobre `@tauri-apps/api/core`, com `withGlobalTauri: false`.
- `lib.rs` registra os comandos estáveis `lume.workbench.v1`, gerencia `WorkbenchState` e concentra o `specta_builder` usado pelo invoke handler e pelo exporter.
- `contracts.rs` valida identificadores, filtros, paginação, proveniência, custódia, auditoria e limites dos DTOs. `src/lib/bindings.ts` é gerado, nunca editado manualmente; o teste `bindings_drift` compara seus bytes com uma exportação em memória. Campos numéricos usam overrides locais de exportação e não prometem precisão JavaScript acima de `2^53-1`; os tipos e limites Rust não mudam.
- `backend.rs` executa `dfir-app` com argumentos separados, ambiente explícito e pipes limitados.
- `src/main.rs` do workspace é exclusivamente headless. Sem subcomando, ele informa o uso da CLI e não inicia interface.
- `src/service/` e `src/persistence/` permanecem compartilhados com a CLI e não dependem da WebView.

## Escopo real e escopo DEMO

A integração real cobre listagem e importação de evidências, análise `EVTX_TIMELINE` ou `JSONL_TIMELINE`, leitura paginada e filtrada da timeline, verificação de custódia por evidência, leitura da auditoria persistida e revisão dos candidatos de detecção. Detecções lista o estado persistido e permite confirmar/rejeitar com motivo, sem confirmação automática. Resposta, Relatórios e Visão geral continuam marcadas como DEMO até receberem comandos reais e validação própria. A verificação de custódia comprova hashes, sequência e âncora da cadeia registrada, não a veracidade dos eventos.

O browser sem Tauri usa fixtures DEMO. O teste Playwright que injeta `__TAURI_INTERNALS__` valida somente o contrato frontend com IPC simulado. Nenhum desses modos é apresentado como execução do engine. O smoke nativo com `dfir-app` e `dfir-engine` reais é uma camada separada de evidência.

## Configuração e persistência

O modo real exige caminhos absolutos para `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT`. O adapter passa o data root como `DFIR_DATA_ROOT` e o executável como `DFIR_ENGINE_PATH`. A concorrência do engine é limitada a um job por invocação.

O frontend persiste somente identificadores de sessão do job e da evidência para restauração. Eventos, conteúdo de evidências e dados de proveniência não são copiados para `localStorage`. O banco e as cópias de custódia continuam sob o data root controlado pelo serviço.

## Limites do adapter

- Timeout padrão de 300 segundos, configurável entre 1 e 3600 segundos.
- Stdout retido até 64 MiB e stderr até 64 KiB.
- Drenagem dos pipes durante a execução e encerramento do filho após timeout.
- Páginas entre 1 e 200 registros, com offset e filtro validados.
- Auditoria entre 1 e 1000 registros por consulta IPC; a visão solicita os 200 eventos mais recentes.
- Candidatos por `evidence_id`; decisões com motivo de 3 a 4000 bytes após trim. Confirmar exige incidente explícito e rejeitar usa `incident_id: null`.
- Erros IPC sanitizados, sem devolver stdout, stderr, caminhos ou conteúdo sensível ao frontend.
- Nenhum plugin de filesystem, shell, HTTP, updater ou telemetria.

Esses limites reduzem risco operacional, mas não substituem revisão de segurança, packaging, assinatura ou instalação normal.

## Estrutura do frontend

| Caminho | Responsabilidade |
| --- | --- |
| `apps/lume-workbench/src/App.tsx` | coordenação das visões, sessão e cache de apresentação |
| `apps/lume-workbench/src/router.tsx` | rotas hash tipadas, redirect da raiz e validação do parâmetro `event` |
| `apps/lume-workbench/src/lib/native.ts` | detecção de IPC e DTOs/comandos gerados pelo Specta |
| `apps/lume-workbench/src/lib/bindings.ts` | bindings TypeScript gerados; não editar manualmente |
| `apps/lume-workbench/src/lib/queryClient.ts` | Query sem retry/refetch automático; cache de DTOs nativos |
| `apps/lume-workbench/src/views/` | timeline, inspetor e visões de trabalho |
| `apps/lume-workbench/src/views/DetectionsView.tsx` | lista real de candidatos, decisões motivadas e invalidação dos caches afetados |
| `apps/lume-workbench/src/components/` | wrapper shadcn/Radix local, Motion com reduced motion e componentes compartilhados |
| `apps/lume-workbench/tests/workbench.spec.ts` | fluxos browser, acessibilidade e IPC explicitamente simulado |
| `apps/lume-workbench/src-tauri/src/lib.rs` | entrypoint, invoke handler e builder compartilhado Specta |
| `apps/lume-workbench/src-tauri/examples/export_bindings.rs` | exportação reproduzível dos bindings |
| `apps/lume-workbench/src-tauri/tests/bindings_drift.rs` | comparação byte a byte do arquivo gerado |
| `apps/lume-workbench/src-tauri/src/backend.rs` | adapter headless com limites |
| `apps/lume-workbench/src-tauri/src/contracts.rs` | contratos e validações da fronteira |

A direção visual permanece em `docs/LUME_WORKBENCH_DESIGN.md`, e o propósito do produto em `docs/LUME_WORKBENCH_PRODUCT.md`. A adoção de Motion/Radix/shadcn local, Router/Query/Specta e Biome segue ADR-0036 e os manifests efetivos. MCPs e catálogos são somente tooling/revisão, sem geração externa implícita.

A avaliação de preview dos entregáveis reais está em [`docs/WORKBENCH_MARKDOWN_PREVIEW.md`](WORKBENCH_MARKDOWN_PREVIEW.md). Ela recomenda `pulldown-cmark` somente na shell, com blocos tipados e sem HTML/URLs na WebView. É uma proposta condicionada a implementação, limites, supply chain, offline e testes próprios: não há dependência ou comando integrado, e Relatórios permanece DEMO.

## Testes e acessibilidade

- Biome 2.6.9 executa somente formatação mecânica; `format:check` antecede ESLint nos dois loops. Bindings Specta e `src-tauri/gen` ficam fora do formatter, e ESLint mantém as regras React/hooks.
- Vitest cobre filtros, contratos do adapter frontend e persistência permitida.
- Playwright cobre navegação, formulários, estados, paginação, temas, viewports, restauração de foco e a revisão de candidatos com IPC explicitamente simulado.
- axe cobre os estados automatizados declarados na suíte, sem substituir avaliação humana com leitor de tela.
- Testes Rust do crate Tauri cobrem validação, montagem de argumentos, limites do adapter e drift dos bindings, incluindo controle negativo com mutação temporária.
- O smoke nativo exercita WebView, IPC, serviços e engine reais. AT-SPI é uma evidência delimitada, não certificação completa de acessibilidade.
- O E2E headless continua exercitando `dfir-app` e `dfir-engine` sem WebView.

A avaliação condicional de Storybook 8 e `tauri-driver`/WebDriver/Selenium está em [`docs/WORKBENCH_QA_DRIVERS.md`](WORKBENCH_QA_DRIVERS.md). Ambos foram diferidos nesta etapa, com gatilhos objetivos para reavaliação.

Os resultados e as não demonstrações são registrados em `docs/evidence/` e na RTM. Testes simulados, E2E headless e smoke nativo nunca são agregados como se fossem a mesma evidência.

## Distribuição

`bundle.active` permanece `false`. Não há updater, assinatura ou pacote de release validado. Os assets de produção são locais, a CSP não admite origens remotas e o `devCsp` permite somente o HMR local de desenvolvimento.

A ausência de packaging não impede o desenvolvimento e os gates da interface, mas impede declarar distribuição final ou aceite de produção.
