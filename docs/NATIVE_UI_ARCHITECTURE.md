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

A integração real cobre incidentes e evidências vinculadas, listagem e importação de evidências, análise `EVTX_TIMELINE` ou `JSONL_TIMELINE`, leitura paginada e filtrada da timeline, verificação de custódia por evidência, leitura da auditoria persistida, revisão dos candidatos de detecção, prévia estruturada E1–E5 e leitura do plano de resposta. Visão geral não seleciona incidente ou evidência por padrão e só analisa após ação explícita. Detecções permite confirmar/rejeitar com motivo, sem confirmação automática. Relatórios exige incidente e apresenta o documento atual com redação, sem gravar ou assinar. Resposta exige um `incident_id` explícito e apresenta itens e cobertura por domínio, sem executar ações ou atribuir estado `VERIFIED`. A verificação de custódia comprova hashes, sequência e âncora da cadeia registrada, não a veracidade dos eventos.

O browser sem Tauri usa fixtures DEMO, inclusive em Resposta. O teste Playwright que injeta `__TAURI_INTERNALS__` valida somente o contrato frontend com IPC simulado. Nenhum desses modos é apresentado como execução do engine. O smoke nativo com `dfir-app` e `dfir-engine` reais é uma camada separada de evidência. `EVD-080` registra decisões, reinício e cinco previews com dados sintéticos, sem aceite visual/humano. `EVD-081` acrescenta Incidentes com seleção explícita, contagens exatas de IPC e o quarto job no SQLite.

## Configuração e persistência

No desenvolvimento e nos smokes, o modo real usa caminhos absolutos para `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT`. Na instalação da ADR-0037, sem essas variáveis, a shell resolve os binários em `resource_dir()/bin` e os dados/logs em `app_data_dir()`. Se qualquer override estiver presente, a configuração precisa ser completa e válida, sem fallback silencioso. O adapter passa o data root como `DFIR_DATA_ROOT` e o executável como `DFIR_ENGINE_PATH`. A concorrência do engine é limitada a um job por invocação.

O frontend persiste somente identificadores de sessão do job e da evidência para restauração. Eventos, conteúdo de evidências e dados de proveniência não são copiados para `localStorage`. Favoritos DEMO permanecem separados; favoritos REAL são identificadores em memória, agrupados por job e limitados à sessão atual. A coleção acompanha o job, mas a listagem continua sendo o recorte da página IPC carregada, com total e estado vazio explícitos. O banco e as cópias de custódia continuam sob o data root controlado pelo serviço. Enquanto `workbench_status` está pendente, a interface apresenta verificação do backend e não exibe dados DEMO ou REAL.

## Limites do adapter

- Timeout padrão de 300 segundos, configurável entre 1 e 3600 segundos.
- Stdout retido até 64 MiB e stderr até 64 KiB.
- Drenagem dos pipes durante a execução e encerramento do filho após timeout.
- Páginas entre 1 e 200 registros, com offset e filtro validados.
- Auditoria entre 1 e 1000 registros por consulta IPC; a visão solicita os 200 eventos mais recentes.
- Candidatos por `evidence_id`; decisões com motivo de 3 a 4000 bytes após trim. Confirmar exige incidente explícito e rejeitar usa `incident_id: null`.
- Incidentes vigentes sem seleção default; evidências por `incident_id` explícito, limitado e validado antes do subprocesso. A análise reutiliza o comando e o DTO existentes, sem histórico de jobs inferido.
- Preview E1–E5: 1 MiB por Markdown, 5 MiB no total, 16 MiB no JSON, 20.000 eventos e profundidade 32; somente blocos tipados do documento selecionado atravessam a IPC.
- Plano de resposta: `incident_id` explícito e validado, até 512 itens, oito entradas de cobertura, 4096 bytes por texto e 256 IDs por lista. `response_plan` projeta somente campos conhecidos em `items` e `coverage`; o campo canônico `findings` é aceito e descartado, e nenhum `payload` ou objeto de achado arbitrário atravessa a IPC.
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
| `apps/lume-workbench/src/views/IncidentsView.tsx` | incidentes vigentes, seleção explícita de incidente/evidência e análise com sequenciadores contra respostas tardias |
| `apps/lume-workbench/src/views/ReportsView.tsx` | prévia real E1–E5, seleção, estados, retry da última tentativa e blocos locais |
| `apps/lume-workbench/src/views/ResponseView.tsx` | plano real por incidente explícito, cobertura, loading/empty/error/retry e apresentação somente leitura |
| `apps/lume-workbench/src/components/` | wrapper shadcn/Radix local, Motion com reduced motion e componentes compartilhados |
| `apps/lume-workbench/tests/workbench.spec.ts` | fluxos browser, acessibilidade e IPC explicitamente simulado |
| `apps/lume-workbench/src-tauri/src/lib.rs` | entrypoint, invoke handler e builder compartilhado Specta |
| `apps/lume-workbench/src-tauri/examples/export_bindings.rs` | exportação reproduzível dos bindings |
| `apps/lume-workbench/src-tauri/tests/bindings_drift.rs` | comparação byte a byte do arquivo gerado |
| `apps/lume-workbench/src-tauri/src/backend.rs` | adapter headless com limites |
| `apps/lume-workbench/src-tauri/src/contracts.rs` | contratos e validações da fronteira |
| `apps/lume-workbench/src-tauri/src/markdown_preview.rs` | `pulldown-cmark` para DTOs, com allowlist de eventos e limites |

A direção visual permanece em `docs/LUME_WORKBENCH_DESIGN.md`, e o propósito do produto em `docs/LUME_WORKBENCH_PRODUCT.md`. A adoção de Motion/Radix/shadcn local, Router/Query/Specta e Biome segue ADR-0036 e os manifests efetivos. MCPs e catálogos são somente tooling/revisão, sem geração externa implícita.

A avaliação [`docs/WORKBENCH_REACT_UTILITY_EVALUATION.md`](WORKBENCH_REACT_UTILITY_EVALUATION.md) mantém `clsx`/`tailwind-merge` no helper `cn` e `@tailwindcss/vite` no build, diferindo `cmdk`, `react-resizable-panels` e Zustand até necessidade reproduzível. [`docs/WORKBENCH_TAURI_FILE_PLUGINS.md`](WORKBENCH_TAURI_FILE_PLUGINS.md) recomenda Dialog somente por comando Rust/capability mínima após testes de paths e UX, e difere Fs para a WebView. Nenhum desses documentos instalou plugin ou mudou a arquitetura vigente.

A prévia dos entregáveis reais segue o contrato de [`docs/WORKBENCH_MARKDOWN_PREVIEW.md`](WORKBENCH_MARKDOWN_PREVIEW.md) e está implementada com `pulldown-cmark =0.13.6` somente na shell. `deliverable_preview` usa o serviço real com redação, sem gravar, exportar, assinar ou auditar geração. Markdown e IDs de origem ficam entre processos Rust; a WebView recebe somente blocos tipados, sem HTML, SVG ou URLs. Os limites são provisórios, e IPC simulado, AT-SPI e aceite humano permanecem evidências distintas.

`response_plan` chama `dfir-app plan-view <incident_id>` e reduz o `PlanView` canônico a `ResponsePlanDto { incident_id, items, coverage }`. A visão diferencia prompt inicial, carregamento, incidente sem itens e erro com retry. Ela não cria nem decide itens, não executa hardening e não possui transição para `VERIFIED`. `verification`, `source` e `confidence` são dados persistidos da recomendação, não evidência de execução ou eficácia.

## Testes e acessibilidade

- Biome 2.6.9 executa formatação mecânica e lint; `format:check` antecede `biome lint .` nos dois loops. Bindings Specta e `src-tauri/gen` ficam fora do formatter e do linter, e `biome.json` explicita as regras migradas de React/hooks e TypeScript com `preset: none`.
- Vitest cobre filtros, contratos do adapter frontend e persistência permitida.
- Playwright cobre navegação, formulários, estados, paginação, temas, viewports, restauração de foco, revisão de candidatos e prévia E1–E5 com IPC explicitamente simulado, incluindo retry, XSS inerte, reflow e região rolável focalizável. A revisão intensiva acrescenta contraste de placeholders após transições, deep link ausente, escopo de favoritos REAL, paleta vazia e teclado, status pendente, prévia/ARIA do filtro e alvo da Timeline. Vitest também rejeita variáveis CSS sem definição.
- axe cobre os estados automatizados declarados na suíte, sem substituir avaliação humana com leitor de tela.
- Testes Rust do crate Tauri cobrem validação, montagem de argumentos, limites do adapter e drift dos bindings, incluindo controle negativo com mutação temporária.
- A resolução instalada, a precedência explícita e os logs em `app_data_dir()` têm testes próprios. O guard de configuração também exige rejeição de um layout sem `bin/dfir-app` em controle negativo de scratch.
- O smoke nativo exercita WebView, IPC, serviços e engine reais. AT-SPI é uma evidência delimitada, não certificação completa de acessibilidade.
- O E2E headless continua exercitando `dfir-app` e `dfir-engine` sem WebView.

A avaliação condicional de Storybook 8 e `tauri-driver`/WebDriver/Selenium está em [`docs/WORKBENCH_QA_DRIVERS.md`](WORKBENCH_QA_DRIVERS.md). Ambos foram diferidos nesta etapa, com gatilhos objetivos para reavaliação.

Os resultados e as não demonstrações são registrados em `docs/evidence/` e na RTM. Testes simulados, E2E headless e smoke nativo nunca são agregados como se fossem a mesma evidência.

## Distribuição

A ADR-0037 delimita o pacote a `deb` em Linux x86_64. `tauri.conf.json` permanece com `bundle.active: false` e sem `resources`, portanto os gates normais e `--no-bundle` não exigem binários release. O overlay opt-in `tauri.package.conf.json` ativa somente `deb` e declara app/engine em `resource_dir()/bin` e licença/notices em `resource_dir()/licenses`. Somente `just workbench-package` aplica esse overlay com `--config` e continua compilando app/engine em release antes do bundle. Não há updater, assinatura ou release autorizado. Os assets de produção são locais, a CSP não admite origens remotas e o `devCsp` permite somente o HMR local de desenvolvimento.

A configuração e o build do pacote não provam instalação, atualização ou distribuição final. A instalação em scratch, o smoke sem overrides e os gates limpos são verificações separadas; revisão jurídica e aceite humano permanecem pendentes.
