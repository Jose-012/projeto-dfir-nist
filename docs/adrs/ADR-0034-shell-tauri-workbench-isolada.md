<!-- doc-type: decision | status: superseded -->
> **SUPERSEDED BY ADR-0035 em 2026-11-28.** A shell deixa de ser protótipo isolado e passa a interface definitiva em `apps/lume-workbench/`.
> A ADR-0037 delimita posteriormente a proibição de `bundle.active` para uma validação local de pacote Debian, sem reabrir o caráter isolado da shell nem autorizar release.
# ADR-0034 - Shell Tauri 2 isolada para o workbench

## Status

ACEITA para protótipo isolado em 2026-11-28. Produção e retirada de Egui permanecem **PENDING-HUMAN**. Não declara supersessão da ADR-0029.

## Contexto

O operador pediu auditoria e refinamento de `design/lume-workbench` e transferência do design validado para Rust/Tauri. A ADR-0029 mantém `eframe/egui` porque nenhuma migração demonstrou ganho necessário ou paridade. `TAURI_HANDOFF.md` já previa uma shell posterior, mas nenhuma existia.

A revisão atual do frontend tem quatro temas, navegação responsiva, deep links, proveniência, candidatos relacionados e gates browser. O host tem Rust 1.100, mas não tem Tauri CLI nem `webkit2gtk-4.1`, `javascriptcoregtk-4.1` e `gtk+-3.0`. Logo, criação de arquivos e testes de contratos não equivalem a aplicação desktop validada.

## Decisão

1. Criar `design/lume-workbench/src-tauri` como crate isolado, com `[workspace]` próprio. Não alterar o workspace, o binário nem os serviços Egui.
2. Servir somente o build local de `design/lume-workbench/dist`; desenvolvimento usa Vite em loopback. Não criar servidor HTTP de aplicação.
3. Manter `withGlobalTauri: false`, CSP explícita, `core:default` apenas para `main` e `bundle.active: false`. Não habilitar filesystem, shell, diálogos, HTTP, updater ou telemetria.
4. Expor inicialmente apenas `workbench_contract_version`. Não simular importação, engine, custódia ou produção.
5. Versionar DTOs como `lume.workbench.v1`, com paginação limitada, erros sanitizados e campos de evidência, parser, record ID e candidatos relacionados.
6. Testar contratos puros separadamente da stack gráfica quando necessário. Formatação e JSON são gates estáticos, não evidência de compilação nativa.

## Por que Tauri neste protótipo

A escolha reutiliza o frontend revisado, sua árvore semântica, testes Playwright/axe e temas, mantendo comandos e regras forenses em Rust nas futuras fatias. Não pressupõe superioridade de memória, startup ou responsividade sobre Egui. Electron, Slint, Iced, Dioxus e uma reescrita Egui não foram escolhidos porque não atendem simultaneamente ao pedido explícito e ao reuso do design já validado.

## Consequências

- Existe uma shell concreta para validação posterior, sem modificar o aplicativo de produção.
- A ausência de comandos de engine é intencional e impede que fixtures sejam confundidas com integração real.
- O lockfile Tauri e a compilação nativa ficam pendentes de dependências autorizadas e revisão de supply chain.
- A migração poderá ser removida apagando apenas o diretório isolado e os documentos do protótipo, sem reverter código Egui.

## Gates antes de qualquer supersessão da ADR-0029

1. Importação real preservando custódia, timeline paginada e candidatos com revisão humana.
2. Teclado, foco, leitores de tela/plataforma, zoom, reduced motion e temas validados na WebView de cada target.
3. Ausência comprovada de requests remotos, CSP/capabilities revisadas e arquivos sensíveis fora de logs e erros.
4. Medição comparável de startup, memória, grandes timelines e cancelamento, sem extrapolar resultados browser.
5. Suítes Rust existentes e novas verdes, packaging reproduzível e aprovação humana explícita.

## Evidência desta etapa

- JSON de configuração/capability: válido.
- `cargo fmt --check`: verde após formatação.
- Quatro testes de DTOs: executados em harness offline separado; resultado registrado em `validation/task-008-contracts.log` no diretório overnight.
- Build, execução, testes na WebView e packaging: **BLOQUEADOS**, pois Tauri CLI e bibliotecas de sistema estão ausentes.

## Atualização de implementação em 2026-11-28

A dependência foi autorizada e preparada localmente, sem sudo nem instalação de sistema. A shell passou a compilar com o toolchain fixado e a executar uma vertical slice real sobre `dfir-app` e `dfir-engine`: importação, análise e timeline paginada. O browser continua DEMO e a interface nativa identifica explicitamente o modo misto.

A execução nativa cobriu EVTX com dois eventos, JSONL sintético válido com 20.000 eventos, filtros na página, paginação bidirecional, restauração após reinício, preservação de SHA-256 e namespace sem rede. O harness e as medições estão em `design/lume-workbench/NATIVE_VALIDATION.md`.

Esta atualização não muda o status da decisão. Egui permanece em produção, as demais visões continuam DEMO e packaging, paridade completa, avaliação com leitor de tela e aprovação humana continuam pendentes.
