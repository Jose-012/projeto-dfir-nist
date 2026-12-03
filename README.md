<!-- doc-type: overview | status: current -->
# Lume — ferramenta forense local

Aplicação pessoal, local e offline para preservar e analisar evidências, reconstruir timelines e produzir entregáveis alinhados ao NIST CSF 2.0. O MVP e a origem escolar são fases históricas; a evolução vigente segue a ADR-0032 e `docs/LUME_ROADMAP.md`.

Repositório público, com nome técnico legado preservado: [Jose-012/projeto-dfir-nist](https://github.com/Jose-012/projeto-dfir-nist). Os identificadores `dfir-app`, `dfir-engine`, `dfir-protocol` e os caminhos de dados existentes são compatibilidade técnica, não marca vigente (ADR-0032).

## Arquitetura

```text
apps/lume-workbench - Tauri 2 + React/TypeScript
  │
  │ IPC local versionado
  ▼
dfir-app - CLI e serviços Rust + SQLite
  │
  │ stdin/stdout + JSONL
  ▼
dfir-engine - Rust + evtx + yara-x (um processo por job)
```

A aplicação é nativa, local e offline, sem contas, login, sessões, RBAC, servidor HTTP ou porta de rede. A shell Tauri chama `dfir-app` por subprocesso headless com limites de tempo e saída. O parser recebe evidência como entrada não confiável e roda em processo separado, com caminhos validados e storage autorizado (ADR-0035 e ADR-0024).

## Execução em desenvolvimento

Use `just workbench-install` uma vez para instalar as dependências frontend com pnpm. Depois, `just run` compila `dfir-app` e `dfir-engine` e abre a shell Tauri. Configure os caminhos absolutos do modo real antes de iniciar:

```bash
export LUME_DFIR_APP="$PWD/target/debug/dfir-app"
export LUME_DFIR_ENGINE="$PWD/target/debug/dfir-engine"
export LUME_WORKBENCH_DATA_ROOT="$PWD/storage/workbench"
mkdir -p "$LUME_WORKBENCH_DATA_ROOT"
just run
```

Sem essas variáveis, a interface informa modo DEMO e não finge que o backend está disponível. O equivalente manual e os pré-requisitos WebKitGTK estão em `apps/lume-workbench/README.md`. Se o host não expuser GTK ao `pkg-config`, consulte o sysroot externo em `docs/TOOLCHAINS.md`. Para validar somente o processo de análise sem abrir a interface, use `just engine-smoke`.

## Linha de comando (headless)

Sem subcomando, `dfir-app` informa que é um serviço headless e mostra como obter ajuda. Os subcomandos são não interativos, escrevem JSON em stdout e logs em stderr.

| Subcomando | Uso | O que faz |
|---|---|---|
| `import` | `import <ARQUIVO> [--source ..] [--provided-by ..] [--collection-method ..] [--collection-tool ..] [--collection-tool-version ..] [--collected-at AAAA-MM-DD] [--authorization ..] [--personal-data]` | preserva, calcula hash e registra custódia/proveniência declarada |
| `evidence-list` | `evidence-list` | lista evidências ativas |
| `incident-list` | `incident-list` | lista incidentes vigentes, sem criar ou selecionar um implicitamente |
| `analyze` | `analyze <ID> [--kind EVTX_TIMELINE, JSONL_TIMELINE ou YARA_SCAN] [--max-output-bytes N] [--max-items N]` | executa análise; o padrão é `EVTX_TIMELINE` |
| `cancel-analysis` | `cancel-analysis <ID>` | cancela a análise vigente da evidência, persiste `CANCELLED` e encerra o engine |
| `results` | `results <JOB_ID> [--offset N] [--limit N] [--filter TEXTO]` | pagina a timeline; aceita texto livre e `campo:valor` |
| `findings` | `findings <ID>` | lista resultados analíticos da evidência |
| `detect` | `detect <ID>` | cria candidatos de detecção pendentes |
| `candidates` | `candidates <ID> [--status PENDING, CONFIRMED ou REJECTED]` | lista candidatos |
| `candidate-confirm` | `candidate-confirm <CANDIDATO> --incident <ID> [--note ..]` | confirma candidato e cria achado/IOCs no incidente |
| `candidate-reject` | `candidate-reject <CANDIDATO> --reason ..` | rejeita com motivo auditado |
| `link-evidence` | `link-evidence <ID> --incident <INCIDENTE>` | vincula evidência ao incidente de forma idempotente |
| `incident-evidence` | `incident-evidence <INCIDENTE>` | lista evidências vigentes do incidente |
| `plan-view` | `plan-view <INCIDENTE>` | lê itens vigentes, achados ligáveis e cobertura do plano, sem criar, alterar ou executar ações |
| `custody` | `custody <ID>` | mostra a cadeia de custódia |
| `custody-verify` | `custody-verify <ID>` | retorna entradas e verifica hashes, sequência e âncora da custódia |
| `audit` | `audit [--limit N]` | mostra eventos da trilha de auditoria |
| `destroy` | `destroy <ID> --confirm-filename <NOME>` | descarta evidência após confirmação exata |
| `deliverables` | `deliverables <INCIDENTE> [--out PASTA] [--no-redaction] [--sign-with CHAVE]` | gera documentos/manifest, mascarados por padrão; opcionalmente assina o digest do manifest |
| `deliverables-preview` | `deliverables-preview <INCIDENTE>` | devolve os cinco Markdown mascarados em JSON, sem gravar exports, assinar ou auditar geração |
| `verify-deliverables` | `verify-deliverables <PASTA_EXPORTADA> --public-key <HEX>` | verifica offline documentos, hashes e assinatura Ed25519 |
| `demo` | `demo <ARQUIVO.evtx>` | registra o incidente sintético de demonstração, rotulado DEMO |
| `diagnostics` | `diagnostics` | emite diagnóstico seguro, sem nomes/conteúdo de evidências |
| `audit-verify` | `audit-verify` | verifica audit chain e custódia |
| `engine-smoke` | `engine-smoke` | executa smoke test do engine |
| `backup-verify` | `backup-verify <PASTA>` | reverifica cópia do banco feita antes de migration |

O fluxo ponta a ponta usa `just e2e caminho/arquivo.evtx`. Operação, volume protegido e backup: `docs/OPERATION.md`. Demonstração: `docs/DEMO.md`.

## Logs, timeline e diagnóstico

- Logs ficam em `<DFIR_DATA_ROOT>/logs/dfir.log`, com rotação e permissão restrita. Contêm ids, contagens, durações e códigos de erro, nunca nome ou conteúdo de evidência. Não há telemetria.
- `dfir-app diagnostics` produz JSON seguro para suporte.
- A timeline fica no SQLite, paginada e filtrável no banco. Ela reaparece sem reanálise.
- `DFIR_MIN_FREE_DISK_BYTES` protege importação e análise contra falta de espaço. Avisos do parser ficam no job e na timeline.
- Vitest, Playwright e axe cobrem frontend e IPC explicitamente simulado. O smoke nativo e o E2E headless são evidências separadas; execução real fica em `docs/EVIDENCE_REGISTER.md` e `docs/evidence/`.

## Limites de saída

A análise não trunca a timeline por padrão (ADR-0020). Tempo, memória, tamanho de importação, espaço livre e profundidade JSON têm limites de segurança. `--max-output-bytes` e `--max-items` permitem tetos opcionais por análise, com erro explícito ao estourar.

## Requisitos e escopo

A demanda original está em `docs/source/DEMANDA_ORIGINAL_SENAI_12412.md` e é rastreada em `docs/DEMAND_TRACE.md`. A especificação canônica é `docs/PROJECT_SPEC_v6_5_1.md`.

O Lume analisa **EVTX** e o **JSONL delimitado de ADR-0033**. Outros arquivos podem ser preservados e varridos com YARA, mas não ganham timeline automaticamente. CSV, parsers específicos Zeek/Wireshark, PCAP e coletas de rede continuam fora dessa fatia.

- Estado de requisitos e tickets: `docs/rtm.md`.
- Gates e evidências executadas: `docs/RELEASE_GATE.md` e `docs/EVIDENCE_REGISTER.md`.
- Trabalho remanescente e prioridades: `docs/LUME_ROADMAP.md`.

A detecção só enxerga o que o log registrou. Ausência de candidato não prova ausência de ataque e, sem log de rede, exfiltração não pode ser confirmada. Fixture e cenário DEMO não substituem incidente real.

## Capacidades

- SQLite/WAL, migrations e cópia verificada antes de migration;
- audit chain append-only com BLAKE3-256-v2-JCS e verificação da versão anterior;
- preservação com SHA-256, custódia e proveniência declarada;
- engine separado, JSONL versionado e sandbox Linux;
- timeline EVTX e JSONL com campos estruturais e filtro `campo:valor`;
- YARA-X e detecção determinística com confirmação/rejeição pelo analista;
- NIST Current/Target/Gap e visão por Function;
- ATT&CK, caminho crítico, impacto, IOCs, achados e recomendações;
- plano nos oito domínios, lacunas de fonte e redação de dados pessoais;
- leitura do plano de resposta na shell por `response_plan`, com DTO tipado de itens e cobertura, sem execução ou estado `VERIFIED`;
- cinco documentos Markdown com `manifest.json` e cenário DEMO;
- prévia real E1–E5 na shell, convertida em blocos tipados sem Markdown/HTML na WebView e sem gravação;
- cancelamento explícito de jobs e assinatura destacada Ed25519 opcional dos entregáveis.

O parser usa `evtx 0.15.1` com `default-features = false`. BinXML não é reimplementado.

## Interface

A interface definitiva usa Tauri 2, React e TypeScript em `apps/lume-workbench/`. O adapter Rust valida contratos, limita subprocessos e sanitiza erros IPC. A integração real cobre listagem, importação, análise, timeline, custódia, auditoria, revisão de candidatos, prévia estruturada dos cinco entregáveis e leitura do plano de resposta. Resposta exige `incident_id` explícito, apresenta loading/empty/error/retry e recebe somente `ResponsePlanDto { incident_id, items, coverage }`, sem `payload` ou objetos `findings` arbitrários. É uma consulta somente leitura, sem execução de hardening ou transição para `VERIFIED`. O browser sem Tauri permanece DEMO. Detalhes e limites: `docs/NATIVE_UI_ARCHITECTURE.md`.

## Configuração

Variáveis principais:

- `DFIR_DATA_ROOT`
- `DFIR_ENGINE_PATH`
- `DFIR_ENGINE_MAX_LINE_BYTES`
- `DFIR_ENGINE_TIMEOUT_SECONDS`
- `DFIR_ENGINE_MAX_CONCURRENT_JOBS`
- `DFIR_ENGINE_MAX_MEMORY_BYTES`
- `DFIR_ENGINE_SANDBOX`
- `DFIR_MAX_UPLOAD_BYTES`
- `DFIR_MIN_FREE_DISK_BYTES`
- `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT` configuram o modo real da shell Tauri.
- `LUME_HEADLESS_TIMEOUT_SECONDS` ajusta o timeout do adapter entre 1 e 3600 segundos.
- `RUST_LOG`
- `DFIR_ENGINE_INPUT_FILE`, `DFIR_ENGINE_INPUT_ROOT`, `DFIR_ENGINE_OUTPUT_ROOT` e `DFIR_ENGINE_MEMORY_LIMIT_BYTES` são internas e não devem ser configuradas manualmente.

Valores, padrões e fallback de instalação: `docs/OPERATION.md` e `src/config.rs`. Toolchain de desenvolvimento: `docs/TOOLCHAINS.md`.

## Validação

```bash
just doctor
just watch       # opcional: Bacon; check --all-targets ao salvar Rust
just doc-gate
just workbench-check  # loop rápido: Biome (format/lint), typecheck e Vitest
just workbench-verify # fechamento: Biome, Vitest, build, Tauri, guardas e Playwright
just verify
just supply-chain
just e2e tests/fixtures/senai-demo.evtx
```

`just verify` executa nextest e doc-tests, sem rodar unitários/integração duas vezes. `just test` permanece disponível para o runner padrão completo. `just workbench-check` acelera a iteração, mas não substitui o `just workbench-verify` no fechamento. O loop opcional do Bacon e seus jobs estão descritos em `docs/TOOLCHAINS.md`; ele não substitui os gates abaixo.

O workflow `.github/workflows/ci.yml` executa esses gates no GitHub Actions, em `ubuntu-24.04`, com Rust 1.100.0, CPython 3.14.6 e Node.js 22.23.5. A execução [44582760249](https://github.com/Jose-012/projeto-dfir-nist/actions/runs/44582760249) terminou com nextest 536 passed/1 skipped, supply chain e doc-gate verdes e E2E 110/110 (`EVD-054`/`EVD-055`). Esse resultado cobre Linux x86_64 e não substitui as verificações externas ou nativas pendentes.

Testes adicionais de runtime:

```bash
just runtime-test
just runtime-security
cargo run -- audit-verify
just engine-smoke
```

Nenhum gate deve ser descrito como executado sem evidência real do ambiente correspondente.

## Segurança

```text
arquivo de evidência
      ↓
engine (processo separado; tempo/memória limitados; saída sem truncamento, com tetos opcionais)
      ↓
resultado JSONL validado e persistido sem truncamento
      ↓
aplicação local
```

A evidência original é preservada. A cadeia de auditoria é tamper-evident e serializa writers com `BEGIN IMMEDIATE`. Importação, evento `EVIDENCE_IMPORTED` e primeira custódia são gravados na mesma transação. A destruição governada preserva a auditoria e a custódia.

### Preferências da interface

A shell oferece os temas Sinal, Porcelana, Vento Áureo e Alto contraste, densidades compacta e confortável, idiomas Português (Brasil) e English e respeito a movimento reduzido. O seletor de idioma traduz chrome, controles, diálogos e nomes acessíveis, sincroniza `html lang` e preserva IDs, timestamps, hashes, enums técnicos e conteúdo de evidências na língua de origem. As preferências ficam no armazenamento local do frontend; eventos, proveniência e conteúdo de evidências não são persistidos ali.

### Entrada de arquivos

O formulário de importação recebe um caminho absoluto. A shell canonicaliza o caminho, exige um arquivo regular e o envia ao serviço como argumento separado. Não há plugin de filesystem ou diálogo `rfd`; a validação do serviço e a preservação byte a byte permanecem obrigatórias.

Detalhes de operação e limitações estão em `docs/OPERATION.md` e `apps/lume-workbench/README.md`.
