# Shell Tauri isolada do Lume Workbench

## Estado

Protótipo local definido pela ADR-0034. A shell serve `../dist`, expõe contratos `lume.workbench.v1` e conecta importação, análise e timeline aos executáveis headless existentes. Egui permanece no binário de produção.

A integração não reimplementa parsers nem regras forenses em TypeScript. Cada comando inicia `dfir-app` com argumentos separados, ambiente explícito e limites de saída e tempo.

## Comandos

- `workbench_contract_version`: versão estável do contrato.
- `workbench_status`: informa se o backend real está configurado.
- `list_evidence`: lista metadados das evidências do data root configurado.
- `import_evidence`: importa uma fonte por caminho absoluto com proveniência declarada.
- `analyze_evidence`: executa `EVTX_TIMELINE` ou `JSONL_TIMELINE`.
- `timeline_page`: retorna uma página validada do job concluído.

## Configuração obrigatória do modo real

```bash
export LUME_DFIR_APP=/caminho/absoluto/lume/target/debug/dfir-app
export LUME_DFIR_ENGINE=/caminho/absoluto/lume/target/debug/dfir-engine
export LUME_WORKBENCH_DATA_ROOT=/caminho/absoluto/dados-workbench
```

Os executáveis precisam existir e todos os caminhos precisam ser absolutos. O data root é passado ao serviço como `DFIR_DATA_ROOT`; o engine como `DFIR_ENGINE_PATH`. A concorrência do engine é limitada a um job por invocação.

Limites implementados:

- Timeout padrão de 300 segundos, configurável de 1 a 3600 por `LUME_HEADLESS_TIMEOUT_SECONDS`.
- Stdout retido até 64 MiB e stderr até 64 KiB, com drenagem limitada e erro explícito ao exceder.
- `kill_on_drop` e kill após timeout.
- Páginas de 1 a 200 registros e validação de offset e filtro.
- Erros IPC sanitizados, sem stdout, stderr ou caminhos sensíveis no retorno ao frontend.

## Segurança

- `withGlobalTauri: false`.
- `core:default` somente na janela `main`.
- Sem plugins de filesystem, shell, diálogos, HTTP, updater ou telemetria.
- CSP de produção sem script inline e sem origens remotas.
- `devCsp` permite somente o HMR local em `127.0.0.1:4173`.
- `bundle.active: false`.
- O frontend importa `@tauri-apps/api/core` diretamente e detecta IPC sem expor uma API global.

Essas propriedades não substituem revisão de segurança, assinatura, packaging ou teste em instalação normal.

## Build e testes

```bash
cd design/lume-workbench
pnpm exec tauri build --debug --no-bundle --ci
node src-tauri/scripts/validate-config.mjs
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
```

O build oficial executa `pnpm build` por `beforeBuildCommand`. O target pode ser isolado com `CARGO_TARGET_DIR`. O crate contém `[workspace]` próprio para não entrar no workspace Rust de produção.

No host de validação, as bibliotecas Debian foram apenas baixadas e extraídas em scratch, sem sudo nem instalação de sistema. Esse arranjo exigiu helpers de ambiente e linker. Ele é evidência do smoke local, não um procedimento de deployment.

## Limites

Não há bundle, assinatura, updater ou paridade completa com Egui. A validação nativa cobre a vertical slice delimitada, não todos os fluxos DFIR nem uma avaliação completa com tecnologia assistiva. Consulte `../NATIVE_VALIDATION.md` para resultados e limites medidos.
