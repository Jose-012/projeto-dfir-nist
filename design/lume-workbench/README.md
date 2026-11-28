# Lume Workbench

Protótipo isolado em React/TypeScript com shell Tauri 2. Egui permanece a interface de produção. Este diretório não é uma release e não altera o binário de produção.

## Estado

- Interface implementada com Vite, React, TypeScript, Tailwind CSS e Lucide React.
- No browser, os dados são sintéticos e identificados como DEMO.
- Na shell Tauri configurada, importação, análise e timeline usam os serviços headless reais `dfir-app` e `dfir-engine`.
- A timeline real é paginada em blocos de 200 registros e identificada como `TIMELINE REAL · MODO MISTO`.
- As demais visões continuam DEMO. Custódia importada é registrada, não apresentada como verificação forense concluída.
- Somente identificadores de sessão do job e da evidência são persistidos no frontend. Eventos e proveniência não são copiados para localStorage.
- Não há packaging, updater, telemetria, compatibilidade completa com Egui ou aceitação final com leitor de tela.

A evidência nativa e seus limites estão em [NATIVE_VALIDATION.md](NATIVE_VALIDATION.md).

## Executar no browser

Use somente pnpm:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra `http://127.0.0.1:5173`. O modo browser não exige backend nem serviços externos e permanece DEMO.

## Executar a shell Tauri

Instale os pré-requisitos oficiais do Tauri 2 para a plataforma. No Linux, isso inclui WebKitGTK 4.1, JavaScriptCoreGTK 4.1 e GTK 3. O harness scratch usado neste host não substitui uma instalação normal e não é um guia portátil de deployment.

Compile os binários headless existentes no workspace raiz e configure caminhos absolutos:

```sh
cd design/lume-workbench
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

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm exec playwright test
node src-tauri/scripts/validate-config.mjs
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
```

O runner Playwright constrói o app e abre preview em `127.0.0.1:4173`. Não inicie outro servidor nessa porta durante a suíte.

O teste `modo Tauri com IPC simulado` injeta explicitamente `__TAURI_INTERNALS__`. Ele valida o contrato frontend, mas não é execução nativa nem evidência de engine. Os resultados e a distinção entre testes estão registrados em [NATIVE_VALIDATION.md](NATIVE_VALIDATION.md).

## Revisão visual

As capturas do mockup original continuam disponíveis:

1. [Timeline escura, desktop](review/timeline-dark-desktop.png)
2. [Timeline escura, mobile](review/timeline-dark-mobile.png)
3. [Timeline clara, desktop](review/timeline-light-desktop.png)

As capturas da vertical slice nativa estão separadas em `review/native-*`. O veredito visual anterior está em [FINISH_REVIEW.md](FINISH_REVIEW.md) e não constitui aceitação de paridade nativa.

## Handoff

Leia [TAURI_HANDOFF.md](TAURI_HANDOFF.md) e a ADR-0034 antes de ampliar a integração. Não copie fixtures DEMO para produção e não trate localStorage como armazenamento de custódia. Não remova Egui sem paridade revisada e aprovação humana explícita.
