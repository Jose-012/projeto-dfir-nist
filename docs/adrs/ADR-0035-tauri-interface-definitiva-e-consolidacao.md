<!-- doc-type: decision | status: accepted -->
# ADR-0035 - Tauri como interface definitiva e consolidação do Lume

## Status

ACEITA em 2026-11-28 por decisão explícita do operador. Supersede a escolha de interface da ADR-0017, a manutenção de Egui da ADR-0029 e o caráter isolado de protótipo da ADR-0034. Supersede somente a escolha `egui_kittest` da ADR-0022; seus requisitos de observabilidade local continuam vigentes.

## Contexto

A shell Tauri validada na vertical slice demonstrou importação, análise e timeline reais sobre os serviços headless, incluindo EVTX, 20.000 eventos, paginação, filtros, restauração e operação offline. O operador agora autorizou explicitamente remover Egui, tornar Tauri a interface definitiva, eliminar a pasta de design e elevar os workflows de qualidade.

A demanda original SENAI não escolhe framework de interface. Ela e sua rastreabilidade precisam permanecer disponíveis para comparação futura, sem serem confundidas com requisitos vigentes de arquitetura.

## Decisão

### D-1 - Interface e fronteiras

1. `apps/lume-workbench/` é a aplicação Tauri 2 definitiva, com frontend React/TypeScript, testes e crate `src-tauri` no workspace Rust raiz.
2. `dfir-app` permanece como CLI e camada de serviço headless. `dfir-engine` permanece processo separado com stdin/stdout + JSONL, limites e sandbox.
3. A interface chama os serviços por IPC Tauri e pelo adapter headless limitado. Não haverá servidor HTTP de aplicação nem duplicação de regras DFIR no TypeScript.
4. Egui, Eframe, `egui_extras`, `rfd`, `egui_kittest`, `src/gui/` e seus harnesses específicos serão removidos de produção, desenvolvimento e gates.
5. `design/lume-workbench/` deixará de existir. Código, testes, `DESIGN.md`, `PRODUCT.md`, evidências úteis e demais artefatos vigentes serão transferidos para `apps/lume-workbench/`; documentos de mockup e handoffs concluídos serão descartados.

### D-2 - Preservação e limpeza documental

1. `docs/source/DEMANDA_ORIGINAL_SENAI_12412.md` e `docs/source/demanda-12412-impressao-2026-04-23.txt` são preservados byte a byte. `docs/DEMAND_TRACE.md` continua ligando a demanda aos requisitos.
2. Análises transitórias, relatórios de rodada, checklists concluídos, pesquisas derivadas e matrizes duplicadas de Fase 0/Fase 1 serão removidos.
3. `docs/rtm.md` permanece a única matriz de estado. `docs/LUME_ROADMAP.md` registra prioridades. `CHANGELOG.md`, ADRs e `docs/archive/` preservam somente histórico necessário e não entram no contexto automático.
4. ADRs superseded não são apagadas nem reescritas para aparentar que a decisão anterior não existiu.

### D-3 - Coordenação por swarm

1. Playbook e prompts usarão nomes de lanes funcionais e IDs reais das sessões de swarm, sem codinomes obrigatórios de pessoas ou workers.
2. Uma lane precisa de entrega concreta, escopo exclusivo, orçamento, pós-condições e um único mecanismo de início.
3. O coordenador integra, executa trabalho Rust pesado sequencialmente e responde pelo resultado. Workers não recebem ações destrutivas ou externas por padrão.
4. Busca e contexto devem ser limitados por caminho, símbolo e orçamento. Duas tentativas sem informação nova exigem mudança de método; retries de gates devem ser dirigidos à falha observada, nunca repetição ampla automática.

### D-4 - Qualidade e debugging

1. Playwright e axe fazem parte dos gates da aplicação Tauri e do CI. IPC simulado, E2E headless e smoke nativo são evidências distintas.
2. A shell produz logs locais estruturados e sanitizados, sem telemetria remota, caminhos de evidências ou conteúdo de eventos.
3. Clippy permanece obrigatório com warnings como erros. Níveis adicionais serão introduzidos com baseline medido e correções ou justificativas explícitas, sem supressão ampla.
4. Bacon oferece feedback em background sem competir com gates pesados. Frontend e documentação têm jobs separados para reduzir retries e consumo de tokens.

## Plano de execução e pós-condições

1. **Documentação:** fonte SENAI inalterada, arquivos obsoletos removidos, referências e gates reconciliados.
2. **Swarm:** prompt e playbook generalizados, fixtures positivas e negativas verdes, nenhuma nomeação específica obrigatória.
3. **Migração:** workspace sem dependências Egui, crate Tauri integrado, `design/` ausente e CLI headless funcional.
4. **Workflow:** `just run` abre Tauri com serviços configurados; CI instala dependências WebKitGTK e executa frontend, Playwright, axe e gates Rust.
5. **Fechamento:** `just doc-gate`, `just verify`, `just verify-ui`, `just supply-chain` e E2E headless executados; smoke nativo repetido quando o ambiente gráfico permitir.

Nenhuma fase será declarada concluída somente por movimentação de arquivos ou exit 0. Cada fase exige suas pós-condições e um commit temático, sem push.

## Consequências

- Node.js e pnpm entram na toolchain de build/test da interface, não como serviço de runtime. A aplicação instalada usa a WebView do sistema e assets locais.
- Desenvolvimento pode usar Vite em loopback; produção continua sem servidor HTTP de aplicação.
- A limpeza reduz contexto e duplicação, mas não altera os requisitos originais nem a cobertura DFIM declarada na RTM.
- Evidências anteriores específicas de Egui tornam-se históricas e não validam a nova interface. A vertical slice Tauri anterior serve de baseline, não de aceite final da consolidação.
