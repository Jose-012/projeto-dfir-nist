# Shell Tauri do Lume Workbench

## Estado

Interface definitiva definida pela ADR-0035 e membro do workspace Rust raiz. A shell serve `../dist`, expõe contratos `lume.workbench.v1` e conecta listagem, importação, análise, timeline, verificação de custódia e auditoria aos executáveis headless.

A integração não reimplementa parsers nem regras forenses em TypeScript. Cada comando inicia `dfir-app` com argumentos separados, ambiente explícito e limites de saída e tempo.

## Comandos

- `workbench_contract_version`: versão estável do contrato.
- `workbench_status`: informa se o backend real está configurado.
- `list_evidence`: lista metadados das evidências do data root configurado.
- `list_incidents`: lista incidentes vigentes, sem criar ou selecionar um implicitamente.
- `incident_evidence`: lista as evidências vinculadas a um `incident_id` explícito e limitado.
- `import_evidence`: importa uma fonte por caminho absoluto com proveniência declarada.
- `analyze_evidence`: executa `EVTX_TIMELINE` ou `JSONL_TIMELINE`.
- `timeline_page`: retorna uma página validada do job concluído.
- `custody_verification`: retorna entradas e integridade real da custódia de uma evidência.
- `audit_events`: retorna eventos persistidos, com filtro opcional de incidente e limite validado.
- `list_candidates`: lista candidatos persistidos de uma evidência.
- `confirm_candidate`: confirma um candidato com incidente e motivo explícitos.
- `reject_candidate`: rejeita um candidato com motivo, sem exigir incidente.
- `deliverable_preview`: devolve blocos tipados de um documento E1–E5 com redação, sem gravação ou assinatura.

## Configuração do modo real

```bash
export LUME_DFIR_APP=/caminho/absoluto/lume/target/debug/dfir-app
export LUME_DFIR_ENGINE=/caminho/absoluto/lume/target/debug/dfir-engine
export LUME_WORKBENCH_DATA_ROOT=/caminho/absoluto/dados-workbench
```

Os executáveis precisam existir e todos os caminhos precisam ser absolutos. O data root é passado ao serviço como `DFIR_DATA_ROOT`; o engine como `DFIR_ENGINE_PATH`. A concorrência do engine é limitada a um job por invocação.

Na instalação delimitada pela ADR-0037, sem essas três variáveis, a shell resolve os executáveis em `resource_dir()/bin` e a raiz de dados em `app_data_dir()`. Se qualquer override estiver definido, todos precisam ser válidos; uma configuração explícita inválida não usa o layout instalado como fallback.

## Logs locais

Com `LUME_WORKBENCH_DATA_ROOT` absoluto ou `app_data_dir()` no modo instalado, a shell grava JSON em `logs/workbench.log`, com permissão `0600` em Unix e rotação de cinco arquivos de até 5 MiB. O caminho explícito tem precedência. O stderr sempre recebe JSON. Sem configuração ou em falha de abertura, somente stderr é usado e a condição é informada.

Os eventos incluem apenas contrato, modo, operação interna, código público, `retryable`, duração e flags de cleanup. Não registram paths, IDs, argumentos completos, proveniência, eventos, conteúdo de arquivos ou stderr do serviço. Targets de terceiros não são habilitados nesse logger e não há telemetria.

## Limites implementados

- Timeout padrão de 300 segundos, configurável de 1 a 3600 por `LUME_HEADLESS_TIMEOUT_SECONDS`.
- Stdout retido até 64 MiB e stderr até 64 KiB, com drenagem limitada e erro explícito ao exceder.
- `kill_on_drop` e kill após timeout.
- Páginas de 1 a 200 registros e validação de offset e filtro.
- Consultas de auditoria entre 1 e 1000 registros, com identificadores limitados e campos desconhecidos rejeitados.
- Erros IPC sanitizados, sem stdout, stderr ou caminhos sensíveis no retorno ao frontend.

## Segurança

- `withGlobalTauri: false`.
- `core:default` somente na janela `main`.
- Sem plugins de filesystem, shell, diálogos, HTTP, updater ou telemetria.
- CSP de produção sem script inline e sem origens remotas.
- `devCsp` permite somente o HMR local em `127.0.0.1:4173`.
- `tauri.conf.json` mantém `bundle.active: false` e não declara `resources`. O overlay opt-in `tauri.package.conf.json` ativa somente `deb` e declara app/engine em `bin/` e textos em `licenses/` como recursos locais.
- O frontend importa `@tauri-apps/api/core` diretamente e detecta IPC sem expor uma API global.

Essas propriedades não substituem revisão de segurança, assinatura, packaging ou teste em instalação normal.

## Build e testes

```bash
cd apps/lume-workbench
pnpm exec tauri build --debug --no-bundle --ci
node src-tauri/scripts/validate-config.mjs
cd ../..
cargo fmt --all -- --check
cargo test --locked -p lume-workbench-shell
# opt-in, fora dos gates normais:
just workbench-package
```

O build oficial executa `pnpm build` por `beforeBuildCommand`. O crate usa o `Cargo.lock` e o target do workspace raiz. Não mantém um workspace nem um lockfile isolado. Gates normais e `--no-bundle` não exigem binários release. Somente `just workbench-package` aplica `src-tauri/tauri.package.conf.json` por `--config` e continua compilando app/engine em release antes do pacote.

## Limites

Não há assinatura ou updater. O pacote Debian local está em implementação e ainda não constitui release nem instalação validada. A validação nativa cobre os fluxos delimitados, não todos os fluxos DFIR nem uma avaliação completa com tecnologia assistiva. Consulte as evidências vigentes do Workbench para resultados e limites medidos.
