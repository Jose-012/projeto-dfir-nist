# Handoff para Tauri 2

## Decisão

Egui permanece no binário de produção até paridade e aprovação humana. Tauri 2 é a shell escolhida para o protótipo da nova direção visual, conforme ADR-0034; isso não autoriza migrar produção automaticamente.

A revisão de 2026-11-28 criou `src-tauri` isolado, CSP/capability mínimas e contratos `lume.workbench.v1`. O único comando é `workbench_contract_version`; nenhum comando de engine ou persistência foi conectado.

## Pré-requisitos medidos neste host

Verificação de 2026-11-27T14:24:30Z:

- Node `v20.19.2` e pnpm `10.24.0`: disponíveis.
- Rust/Cargo `1.100.0`: disponíveis.
- Tauri CLI: não instalado.
- `webkit2gtk-4.1`, `javascriptcoregtk-4.1` e `gtk+-3.0` via pkg-config: não encontrados.
- npm: ausente e não instalado.

Isso bloqueia uma compilação Tauri Linux neste host até que as dependências de sistema sejam instaladas com autorização. Não houve tentativa de instalação. Consulte a fonte oficial: <https://v2.tauri.app/start/prerequisites/>.

## Condições para iniciar

1. O usuário autorizou o início do protótipo; aceitação visual final e migração de produção continuam PENDING-HUMAN.
2. Registrar uma ADR que marque a nova decisão sem reescrever o histórico Egui.
3. Delimitar paridade funcional e compatibilidade com os fluxos atuais antes de remover código antigo.
4. Preparar WebKitGTK/Tauri CLI no Linux e WebView2/Build Tools no Windows, conforme os targets escolhidos.
5. Manter pnpm e assets locais. Não introduzir npm, telemetria ou conteúdo remoto.

## Implementação atual

- `src-tauri/tauri.conf.json`: `devUrl`, `frontendDist`, comandos pnpm, CSP e janela mínima.
- `src-tauri/capabilities/default.json`: somente `core:default` para `main`.
- `src-tauri/src/contracts.rs`: estados explícitos, DTOs de timeline, paginação e decisão, erros sanitizados.
- `bundle.active: false`: não há packaging nem release.
- JSON e `cargo fmt --check`: verdes. Testes puros usam harness offline separado; build nativo continua bloqueado.

## Sequência proposta depois da aprovação

1. Criar uma shell Tauri 2 mínima que sirva o build local deste frontend.
2. Configurar `devUrl`, `frontendDist`, `beforeDevCommand` e `beforeBuildCommand` para o fluxo pnpm/Vite.
3. Definir uma CSP restritiva e capabilities mínimas. Não habilitar shell, filesystem ou diálogos nativos sem necessidade demonstrada.
4. Isolar fixtures atrás de uma interface de repositório. Elas não devem vazar para comandos de produção.
5. Substituir o repositório DEMO por comandos/eventos Tauri tipados, preservando contratos de estado e erros.
6. Reutilizar a lógica Rust existente por APIs explícitas, sem duplicar parsers ou regras no TypeScript.
7. Validar browser e nativo em cada etapa. Só considerar retirar Egui depois de paridade revisada e aprovação explícita.

## Gates da migração futura

### Contratos e engine

- Definir DTOs versionados e mapeamento de erros entre Rust e TypeScript.
- Provar que eventos mantêm evidência, parser, record ID e candidatos relacionados.
- Repetir a suíte Rust existente e os testes de custódia antes de conectar a nova shell.
- Não apresentar verificação DEMO como verificação criptográfica real.

### Browser

- Manter typecheck, lint, build e testes unitários.
- Manter Playwright e axe-core como gates de regressão do frontend.
- Ampliar axe para as demais views e testar tecnologia assistiva antes da aceitação de acessibilidade.

### Nativo

- Validar fontes locais, tema, densidade, clipboard e downloads dentro da WebView.
- Validar foco, atalhos, Escape, zoom, reflow e comportamento de janela em cada target.
- Conferir CSP, capabilities, origem de assets e ausência de requests remotos.
- Medir startup, memória, grandes timelines e comportamento offline antes de qualquer claim de desempenho.
- Testar packaging e atualização somente quando essa fase for autorizada.

## Limites deste handoff

Não há compatibilidade nativa comprovada, bundle Tauri, assinatura, updater ou avaliação em incidente real. A entrega atual é um mockup navegável e testado, pronto para revisão humana, não uma release.
