# Handoff para Tauri 2

## Decisão preservada

Egui permanece no binário de produção até paridade e aprovação humana. Tauri 2 é a shell do protótipo isolado, conforme ADR-0034. A integração realizada não autoriza migrar produção automaticamente nem reescreve a ADR-0029.

## Vertical slice implementada

A shell compila e serve o build local `dist`. Expõe `workbench_status`, `list_evidence`, `import_evidence`, `analyze_evidence` e `timeline_page`, além do probe de contrato. O adapter invoca `dfir-app` e `dfir-engine` existentes, sem duplicar regras de negócio no frontend.

O frontend tem dois modos explícitos:

- Browser: fixtures DEMO e nenhum IPC nativo.
- Tauri configurado: importação e timeline reais, com as demais visões ainda DEMO e o rótulo `TIMELINE REAL · MODO MISTO`.

A custódia exibida é registrada, não verificada. Somente IDs de job e evidência são guardados como sessão local. O payload de eventos e proveniência permanece no data root e nos serviços.

## Toolchain deste host

- Node `v20.19.2`, pnpm `10.24.0` e Rust/Cargo `1.100.0`.
- `@tauri-apps/api 2.12.5`, CLI `2.12.6` e crates Tauri `2.12.x` alinhados por lockfile.
- Bibliotecas WebKitGTK/GTK baixadas e extraídas em `$JCODE_SCRATCH_DIR/lume-native-sysroot`, sem sudo ou instalação de sistema.
- Build isolado em `$JCODE_SCRATCH_DIR/lume-native-target` com helpers scratch de ambiente e linker.

Esse sysroot é específico do smoke deste host. Não é uma distribuição, não foi incorporado ao repositório e não substitui os pré-requisitos oficiais em outro ambiente.

## Como reproduzir o build

```sh
cd design/lume-workbench
pnpm install --frozen-lockfile
pnpm exec tauri build --debug --no-bundle --ci
node src-tauri/scripts/validate-config.mjs
```

O build oficial executa o frontend por `beforeBuildCommand`. Para executar o modo real, configure `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT` com caminhos absolutos. Detalhes e limites estão em `src-tauri/README.md`.

## Evidências já estabelecidas

- Typecheck, lint, testes unitários, build frontend, rustfmt e testes Rust isolados.
- Playwright cobre os fluxos browser e um modo Tauri com IPC explicitamente simulado.
- A shell nativa abriu assets locais sem Vite e expôs documento, navegação, headings e controles por AT-SPI.
- EVTX real foi importado e analisado pela UI nativa, produzindo os eventos 4656 e 4663.
- JSONL válido com 20.000 eventos foi importado e analisado pela UI nativa.
- Filtros na página, navegação para `record:201` e retorno para `record:1` foram exercitados por AT-SPI.
- O job grande e a primeira página foram restaurados após reinício real do processo com o mesmo data root.
- Os hashes SHA-256 das fontes e das cópias preservadas coincidiram.
- A execução offline usou namespace sem rede e não apresentou sockets TCP/UDP no snapshot da shell.

Os números, artefatos e ressalvas estão em [NATIVE_VALIDATION.md](NATIVE_VALIDATION.md). IPC simulado, smoke de acessibilidade e E2E nativo são evidências distintas.

## Nota sobre o harness Linux

A composição `bwrap + proot` fez o engine terminar com `SIGSYS` neste host. A política de sandbox do engine não foi enfraquecida no código de produção. O smoke final executou app e engine fora de `proot`, dentro de um namespace sem rede, com `DFIR_ENGINE_SANDBOX=required`.

Somente os executáveis auxiliares WebKit e o injected bundle foram redirecionados ao sysroot por um shim `LD_PRELOAD` scratch. Isso permitiu separar o problema de helper paths do engine. O shim não faz parte do produto e não é uma recomendação de deployment.

## Gates ainda abertos antes de qualquer supersessão da ADR-0029

### Contratos e engine

- Repetir as suítes Rust completas do workspace e os testes de custódia antes de ampliar a shell.
- Cobrir cancelamento, falhas de parser, jobs concorrentes e formatos além desta vertical slice.
- Implementar e revisar candidatos relacionados reais antes de retirar o rótulo DEMO dessas visões.

### Browser e tecnologia assistiva

- Manter typecheck, lint, build, unitários, Playwright e axe como gates de regressão.
- Ampliar axe para as demais views e estados reais.
- Avaliar leitores de tela, zoom, foco, teclado, reduced motion e temas em cada target. AT-SPI smoke não é aceitação completa de acessibilidade.

### Nativo e release

- Validar clipboard, downloads, comportamento de janela e instalação normal em cada target.
- Medir startup, memória e grandes timelines em builds comparáveis antes de claims de desempenho.
- Revisar CSP, capabilities, logs e ausência de requests remotos em cada release.
- Só testar packaging, assinatura e atualização quando essa fase for autorizada.

## Limite deste handoff

A entrega é uma vertical slice funcional e delimitada, não uma release nem uma migração concluída. Não há compatibilidade nativa completa, avaliação em incidente real ou aprovação para remover Egui.
