# Shell Tauri isolada do Lume Workbench

## Estado

Protótipo local definido pela ADR-0034. A shell serve `../dist` e expõe apenas `workbench_contract_version`. Não há comandos de engine, persistência, importação ou custódia conectados. Egui permanece no binário de produção.

## Segurança

- `withGlobalTauri: false`.
- `core:default` somente na janela `main`.
- Sem filesystem, shell, diálogos, HTTP, updater ou telemetria.
- CSP de produção sem script inline e sem origens remotas.
- `devCsp` permite somente o HMR local em `127.0.0.1:4173`.
- `bundle.active: false`.

## Pré-requisitos ainda ausentes neste host

Tauri CLI, `webkit2gtk-4.1`, `javascriptcoregtk-4.1` e `gtk+-3.0`. Não instalar dependências de sistema sem autorização. A ausência impede build e smoke nativo, não os testes puros dos DTOs.

## Quando as dependências estiverem disponíveis

```bash
cd design/lume-workbench
pnpm build
cargo tauri dev
```

Antes disso, revisar e fixar o lockfile Tauri e executar os gates da ADR-0034. Nenhum comando acima foi apresentado como executado nesta rodada.

## Gates executados

- JSON de configuração/capability: válido.
- `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`: verde.
- DTOs: quatro testes em harness offline separado, registrados no overnight.

Build, execução, packaging e paridade nativa permanecem pendentes.
