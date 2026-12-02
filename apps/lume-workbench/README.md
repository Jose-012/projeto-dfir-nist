# Lume Workbench

Interface definitiva do Lume em React, TypeScript e Tauri 2, integrada ao workspace Rust pela ADR-0035. `dfir-app` fornece os serviços headless e `dfir-engine` executa a análise em processo separado.

## Estado funcional

- No browser, os dados são sintéticos e identificados como DEMO.
- Na shell Tauri configurada, listagem de incidentes e evidências, importação, análise, timeline, verificação de custódia, auditoria, revisão de candidatos, prévia dos entregáveis e leitura do plano de resposta usam os serviços reais `dfir-app` e `dfir-engine`.
- Visão geral lista incidentes vigentes sem seleção default. Selecionar um incidente consulta suas evidências, selecionar uma evidência habilita a análise e somente a ação explícita Executar análise chama o serviço. Não há criação/inferência de incidentes nem histórico inventado de jobs.
- A timeline real é paginada em blocos de até 200 registros e identificada como `TIMELINE REAL · MODO MISTO`. Durante a verificação inicial do backend, nenhum dado DEMO ou REAL é apresentado. Favoritos REAL são mantidos em memória por job, sem compartilhar o storage DEMO; a página de Favoritos mostra o recorte carregado e o total do job, sem prometer uma listagem global fora da IPC.
- Detecções lista os candidatos persistidos da evidência selecionada e permite confirmar ou rejeitar com campos independentes de justificativa. Confirmar exige incidente explícito e cria os registros analíticos pela mesma operação da CLI; rejeitar não exige incidente. Nenhuma confirmação é automática.
- Relatórios exige um incidente explícito e apresenta E1–E5 como blocos tipados, com redação, loading/empty/error/retry e i18n. A prévia não grava, exporta, assina nem envia Markdown/HTML à WebView; a representação DEMO permanece somente fora do modo real.
- Resposta exige `incident_id` explícito e chama `response_plan`, que invoca `dfir-app plan-view <incident_id>`. A visão apresenta itens e cobertura por domínio com loading, prompt/estado vazio, erro e retry. `ResponsePlanDto` contém somente `incident_id`, `items` e `coverage`; o adapter aceita e descarta o campo canônico `findings`, sem enviar `payload` ou objetos de achados arbitrários à WebView. A leitura não executa ações, não muda estado e não atribui `VERIFIED`. A representação do browser sem Tauri permanece DEMO e separada.
- A visão Auditoria verifica hashes, sequência e âncora por evidência e lista os eventos persistidos. Isso comprova integridade da cadeia registrada, não a veracidade dos eventos.
- Somente identificadores de sessão do job e da evidência são persistidos no frontend no modo REAL. Eventos, favoritos REAL e proveniência não são copiados para `localStorage`.
- Português (Brasil) é o idioma padrão; English é opcional e persistente. A troca traduz a interface e `html lang`, preservando dados forenses, fixtures DEMO e enums técnicos.
- Não há packaging, updater, telemetria ou aceitação final com leitor de tela.

A evidência histórica da vertical slice está em [validação nativa v6](../../docs/evidence/2026-11-28-workbench-native-v6.md). As validações atuais de Relatórios e Incidentes estão em `EVD-080` e `EVD-081`, sem aceite visual/humano. A arquitetura vigente está em [NATIVE_UI_ARCHITECTURE.md](../../docs/NATIVE_UI_ARCHITECTURE.md).

## Executar no browser

Use somente pnpm:

```sh
cd apps/lume-workbench
pnpm install --frozen-lockfile --offline
pnpm dev
```

Abra `http://127.0.0.1:5173`. O modo browser não exige backend nem serviços externos e permanece DEMO.

## Executar a shell Tauri

Instale os pré-requisitos oficiais do Tauri 2 para a plataforma. No Linux, isso inclui WebKitGTK 4.1, JavaScriptCoreGTK 4.1 e GTK 3. O harness scratch usado no smoke anterior não substitui uma instalação normal e não é um guia portátil de deployment.

A partir da raiz do repositório:

```sh
cargo build --locked -p dfir-app -p dfir-engine
cd apps/lume-workbench
export LUME_DFIR_APP=/caminho/absoluto/lume/target/debug/dfir-app
export LUME_DFIR_ENGINE=/caminho/absoluto/lume/target/debug/dfir-engine
export LUME_WORKBENCH_DATA_ROOT=/caminho/absoluto/dados-workbench
mkdir -p "$LUME_WORKBENCH_DATA_ROOT"
pnpm exec tauri dev
```

Sem essas três variáveis válidas, a shell informa modo DEMO e não finge que o backend está disponível. O timeout padrão do adapter é 300 segundos. `LUME_HEADLESS_TIMEOUT_SECONDS` pode definir um valor de 1 a 3600.

Para compilar assets locais e a shell sem gerar pacote:

```sh
pnpm exec tauri build --debug --no-bundle --ci
```

## Validar

Na pasta da aplicação:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
node src-tauri/scripts/validate-config.mjs
```

Na raiz do workspace:

```sh
just workbench-check
just workbench-verify
cargo fmt --all -- --check
cargo test --locked -p lume-workbench-shell
```

`pnpm test:e2e` constrói o app uma vez e abre preview em `127.0.0.1:4173`. O `just workbench-verify` reutiliza o build de sua própria etapa e chama Playwright diretamente, sem reconstruir no `webServer`. Não inicie outro servidor nessa porta durante a suíte.

Os testes com IPC simulado injetam explicitamente `__TAURI_INTERNALS__`. Eles validam o contrato frontend, inclusive decisões/releitura de candidatos e os cinco previews, retry, XSS inerte, reflow e axe, mas não são execução nativa nem evidência de engine ou persistência SQLite. E2E headless, IPC simulado e smoke nativo permanecem separados nos relatórios.

## Direção e evidências

- [Direção visual](../../docs/LUME_WORKBENCH_DESIGN.md)
- [Propósito do produto](../../docs/LUME_WORKBENCH_PRODUCT.md)
- [Validação nativa v6](../../docs/evidence/2026-11-28-workbench-native-v6.md)
- [Revisão real de candidatos, EVD-079](../../docs/evidence/2026-11-30-workbench-detection-review.md)
- [Capturas e artefatos](../../docs/evidence/workbench-v6/)

Não copie fixtures DEMO para dados reais e não trate `localStorage` como armazenamento de custódia.
