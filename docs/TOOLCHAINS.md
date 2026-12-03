<!-- doc-type: reference | status: current -->
# Toolchains de desenvolvimento — v6.5.1

## Produção

Nenhum runtime Node, Bun, Deno ou Python é necessário na imagem final.

## Interface nativa Tauri

A interface definitiva fica em `apps/lume-workbench/` e usa Tauri 2, React, TypeScript, Vite e Tailwind. O crate `lume-workbench-shell` participa do workspace Rust único. Node.js **26.13.1** foi a versão executada nesta rodada; o manifesto restringe o piso a `^22.12.0 || ^24.0.0 || >=26.0.0` pelo Vitest 5.1.2. O pnpm **10.24.0** permanece pinado em `packageManager` e deve ser selecionado pelo Corepack quando outro pnpm global existir. Node e pnpm pertencem somente ao build e QA dos assets locais; não há runtime Node nem servidor na aplicação final. Biome 2.6.9, Vitest 5.1.2, Playwright e axe são dependências de desenvolvimento fixadas no `pnpm-lock.yaml` (ADR-0035/ADR-0036).

Dentro da ADR-0036, TypeScript estrito adicional, Motion/Radix/shadcn local, TanStack Router/Query, Specta e Biome já estão integrados. Storybook/WebDriver foram avaliados e diferidos em `docs/WORKBENCH_QA_DRIVERS.md`, com gatilhos objetivos para um piloto futuro. `pulldown-cmark =0.13.6`, com `default-features = false`, está resolvido no lock e restrito à shell para a prévia estruturada; não há parser Markdown no frontend. As demais bibliotecas Rust continuam condicionadas a prova própria. Os manifests e lockfiles identificam o que está instalado; a ADR, sozinha, não comprova verificação. Zustand, oxlint, redb e fjall não são adotados nesta etapa.

As decisões sobre utilitários React/Tailwind estão em `docs/WORKBENCH_REACT_UTILITY_EVALUATION.md`, e as de traversal/grafos em `docs/RUST_SEARCH_GRAPH_LIBRARIES.md`. Dialog/Fs são avaliados em `docs/WORKBENCH_TAURI_FILE_PLUGINS.md`, sem plugin instalado. Compressão, arquivos e mmap foram diferidos em `docs/RUST_ARCHIVE_MEMORY_LIBRARIES.md`. `cross` permanece apenas como complemento opt-in após o piloto de `EVD-084`: `dfir-protocol` passou em QEMU/aarch64 e Wine/Windows GNU, com imagens por digest, Cargo offline e targets isolados; isso não substitui runners Windows/aarch64 reais nem promove `cross` a gate/CI.

Os gates normais e o build `--no-bundle` usam `tauri.conf.json` com `bundle.active: false` e sem `resources`, sem exigir binários release. O empacotamento local da ADR-0037 é opt-in: somente `just workbench-package` passa `src-tauri/tauri.package.conf.json` por `--config`, cujo overlay ativa `bundle.active: true`, target `deb` e os recursos locais. A receita continua exigindo e compilando `dfir-app`/`dfir-engine` em release antes do Tauri CLI. Nenhum serviço Node, launcher shell, updater ou assinatura entra no runtime. Build, inspeção, extração e smoke instalado são pós-condições separadas.

## Python

CPython 3.14.6 é a referência do tooling Python deste ciclo. A variante free-threaded não é exigida nem adotada por padrão; só pode ser introduzida mediante benchmark/necessidade demonstrada.

## Shell

Shell é usado para automação e testes de ambiente. Scripts devem usar `set -euo pipefail` quando aplicável, evitar interpolação insegura e nunca transformar entrada de usuário em comando privilegiado.

## Harness de agente (usado)

O harness de agente de desenvolvimento usado no projeto é o **Jcode** (declaração do operador em 2026-11-04; ADR-0027). Consta aqui apenas como ferramenta que foi usada: não é ferramenta obrigatória, não faz parte do runtime nem do build toolchain, e nenhum gate, receita ou documento depende dele. O harness não impede o commit automático nem a gravação do histórico de conversa (ADR-0027, atualização de 2026-11).

Fora desta seção e da ADR-0027, os documentos não nomeiam o harness.

## RTK: filtros e retenção de saída

RTK 0.49.0 é somente tooling de engenharia/QA. Não o use para importação ou processamento de EVTX, diagnósticos, auditoria, exports, inspeção SQLite ou comandos com dados de caso. Filtro de texto não é sanitização nem controle de confidencialidade.

Para qualquer comando potencialmente sensível, desabilite a retenção por invocação, sem mudar a configuração do usuário:

```bash
RTK_RECALL=0 rtk <comando>
```

Com `recall disabled`, não há cópia recuperável pelo `rtk recall`; quando uma saída de engenharia sanitizada precisar ser recuperada, execute novamente `RTK_RECALL=0 rtk proxy <comando>` para obter stdout/stderr sem filtro. Para dados de caso, prefira o comando original sem RTK. Se o operador optar por desabilitar retenção persistentemente, o comando abaixo altera `~/.config/rtk/config.toml`; ele é uma opção documentada, não um requisito nem uma alteração executada pelo projeto:

```bash
rtk config recall disabled
```

`.rtk/filters.toml` filtra somente as linhas `PASS` individuais de nextest emitidas por `just verify`. Não há corte por quantidade/comprimento nem mesclagem de stderr; falhas, contagens, advisories e dicas de recuperação permanecem. Revise o arquivo e faça opt-in explícito com `rtk trust` antes de `rtk verify --require-all`; uma edição invalida o trust pelo hash.

A QA não executa o build nem comandos reais de engenharia: usa comandos fake sanitizados, trust/HOME/XDG isolados e temporários sob `$JCODE_SCRATCH_DIR`. Ela cobre filtros positivos/negativos, stderr, exits 0/23, `rtk proxy`, comando próximo fora do match e ausência de registros com `RTK_RECALL=0`:

```bash
python3 scripts/qa_rtk_filters.py
```

Nenhum hook global é instalado ou exigido por essa QA.

## Rust: stable mais recente (1.100.0)

Decisão do operador (2026-11): o projeto usa a versão **stable mais recente** do Rust, não a 1.97.1. Hoje é a **1.100.0** (anunciada em 2026-11-12), fixada em `rust-toolchain.toml` e `toolchains.toml`; `scripts/doc_gate.py` e `scripts/validate_fase0.py` exigem que as duas fixações sejam a mesma versão exata (`X.Y.Z`). `rust-version = "1.100"` nos quatro manifests do workspace (raiz, engine, protocol e Tauri) é o piso de compatibilidade, igual ao pin. Para trocar de versão, atualize os dois arquivos e os quatro manifests juntos.

## Perfil Cargo de desenvolvimento

`Cargo.toml` usa `[profile.dev]` com `debug = true`, `incremental = true` e `codegen-units = 16`, sem override de otimização das dependências e sem alterar `[profile.release]`. A escolha preserva debug completo para agentes e foi medida em `EVD-084` somente com `dfir-engine`: 16 units foi melhor que 64 na amostra fria, incremental, RSS e disco. Contra o baseline local com line tables e dependências em `opt-level = 1`, o frio observado caiu de 750,113 s para 267,007 s, mas o no-op incremental subiu de 3,313 s para 12,765 s, o RSS aproximadamente dobrou e o target passou de 1,6 para 2,3 GiB.

Esses números são uma observação ordenada por configuração, com targets vazios mas caches globais não controlados; não atribuem todo o resultado a `codegen-units` nem estabelecem speedup geral. O baseline também reduzia debugging. A comparação completa e os limites estão em `docs/evidence/scope-cross-cargo/setup/profile-comparison.md`; a verificação do workspace é separada do benchmark.

## Feedback contínuo opcional com Bacon

`just watch` abre o Bacon no job `check`: `just check` (`cargo check --workspace --locked --all-targets`), executado ao salvar arquivos Rust, manifests ou o toolchain pinado. O watcher não inclui `target/`. Para sessões não interativas, `just watch-headless` executa `bacon --headless` e permanece observando em background; não é um job de execução única.

`bacon check-fast` usa apenas `cargo check --workspace --locked`: economiza cerca de 1 s por iteração quente no host medido, mas não verifica os targets de teste. Ele é uma alternativa explícita de menor cobertura, não o default.

| Tecla no Bacon | Comando equivalente | Job |
|---|---|---|
| inicial | `just check` | `check` |
| `a` | `cargo check --workspace --locked` | `check-fast` |
| `c` | `just clippy` | `clippy` |
| `t` | `just nextest` (mesma seleção de testes) | `nextest` |
| `d` | `just doctest` | `doctest` |
| `f` | `just fmt` | `fmt` |
| `v` | `just verify` | `verify` |
| `g` | `just doc-gate` | `doc-gate` |

Também é possível iniciar um job diretamente, por exemplo `bacon clippy`, `bacon nextest` ou `bacon verify`. Para filtrar testes do adapter: `bacon nextest -- lume_workbench_shell`. `bacon supply-chain` observa apenas manifests e configuração de supply chain. Jobs pesados são escolhidos explicitamente e, se houver nova mudança durante uma execução, o Bacon espera o processo atual terminar antes de reiniciar; não aumenta o paralelismo do Cargo.

Os built-ins adicionais exibidos por `bacon --list-jobs` não são gates do projeto. `just verify` continua autoritativo e deve rodar em uma árvore limpa conforme o fluxo de release. Ele não repete `just check` antes de nextest: o Clippy final executa a verificação de todos os targets/features, enquanto `just check` permanece no loop rápido e disponível isoladamente. O modo headless do Bacon também permanece observando após o job; para uma execução única, use diretamente o comando `just` correspondente.

Em 2026-12-02, `EVD-085` exerceu `bacon --headless check-fast` com um wrapper de QA que encerra o watcher após `Finished`. O Cargo concluiu em 1m10s na primeira execução e em 11,97 s no retry quente; essas amostras não são benchmark. A falha inicial do marcador causada por hyperlinks ANSI/OSC foi preservada, o controle offline validou a sanitização e o retry terminou sem processo residual. O wrapper e os logs ficam na evidência, sem criar um novo gate nem substituir `just verify`.

### Sysroot GTK fora do checkout

Em um host sem os pacotes de desenvolvimento GTK no `pkg-config` global, reutilize um sysroot local já extraído fora do checkout. Não instale dependências nem copie o sysroot para o Git como parte do gate. Defina a raiz explicitamente e valide antes do build:

```bash
export LUME_NATIVE_SYSROOT=/caminho/para/o/sysroot
export PKG_CONFIG_SYSROOT_DIR="$LUME_NATIVE_SYSROOT"
export PKG_CONFIG_PATH="$LUME_NATIVE_SYSROOT/usr/lib/x86_64-linux-gnu/pkgconfig:$LUME_NATIVE_SYSROOT/usr/share/pkgconfig"
export LD_LIBRARY_PATH="$LUME_NATIVE_SYSROOT/usr/lib/x86_64-linux-gnu:$LUME_NATIVE_SYSROOT/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
pkg-config --modversion gdk-3.0 gtk+-3.0
just verify
```

O comando `pkg-config` precisa resolver as duas bibliotecas antes de `just verify`; uma falha de `gdk-sys` por `.pc` ausente é ambiente incompleto, não falha de teste do produto. `LD_LIBRARY_PATH` também é necessário para executar testes nativos e o exporter Specta (`cargo run -p lume-workbench-shell --example export_bindings`); sem ele, o loader pode falhar com exit 127 por `libwebkit2gtk-4.1.so.0` ausente. O sysroot e qualquer shim de harness não fazem parte do runtime nem do deployment.

Quando os helpers WebKit estiverem disponíveis apenas em `LUME_NATIVE_SYSROOT`, o suporte de `6d49ac0` faz `scripts/tauri_native_smoke.py` e `scripts/tauri_workflow_smoke.py` adicionarem, depois de `--dev-bind / /`, um overlay somente leitura com as fontes `/usr/lib/x86_64-linux-gnu` do host e `$LUME_NATIVE_SYSROOT/usr/lib/x86_64-linux-gnu`, nesta ordem, montado pelo bwrap em `/usr/lib/x86_64-linux-gnu` via `--overlay-src`/`--ro-overlay`. A versão do bwrap precisa aceitar essas duas opções. O overlay preserva o loader e as bibliotecas do host enquanto expõe os helpers no caminho absoluto esperado, sem criar shim ou arquivos auxiliares. `PYTHONPATH`, `GI_TYPELIB_PATH` e `LD_LIBRARY_PATH` continuam configuração externa de engenharia/QA; não são runtime nem deploy, e o controle do overlay não comprova o workflow AT-SPI completo.

### sccache entre árvores limpas

`.cargo/config.toml` define `SCCACHE_BASEDIRS` como a raiz do próprio checkout, sem `force`: uma variável de ambiente explícita tem precedência. Com o wrapper sccache configurado pelo usuário, árvores limpas podem reutilizar entradas sem compartilhar `target/`. A configuração não instala sccache, não escolhe linker/jobs e não define backend remoto. Diretório e limite do cache permanecem na configuração local do usuário; neste host, `/mnt/hd/.cache/sccache` tem 32 GiB.

O mesmo arquivo limita `net.retry` a duas tentativas para falhas transitórias de rede, e o CI fixa `CARGO_NET_RETRY=2`. O padrão de verificação continua sendo lockfile pinado e operação offline; retries não são estratégia de reconciliação nem autorização para downloads indiscriminados.

## Obter o Rust sem `rustup` (registro de 2026-10-27; repetido com `rust=1.99.1` em 2026-11-09 e 2026-11-14; `rust=1.100.0` em 2026-11-18)

> Histórico: o texto abaixo registra a 1.97.1, o pin de 2026-10-27. O procedimento é o mesmo trocando a versão por `1.100.0`; a rodada de 2026-11-18 usou `rustc 1.100.0` diretamente.

Em um ambiente sem acesso a `static.rust-lang.org`, o toolchain pinado foi obtido do conda-forge e conferiu `rustc`, `cargo`, `clippy` e `rustfmt`:

```bash
micromamba create -y -p /opt/rust -c conda-forge --override-channels "rust=1.100.0"
PATH=/opt/rust/bin:$PATH cargo test --locked --workspace
```

Isto **não** substitui o `rustup` do operador; é só o caminho que funcionou onde o `rustup` não alcança. Para checar o engine contra Windows (type-check, sem executar): `micromamba install -p /opt/rust -c conda-forge rust-std-x86_64-pc-windows-gnu=1.100.0` e `cargo check --workspace --locked --target x86_64-pc-windows-gnu` (precisa de `x86_64-w64-mingw32-gcc`).

## QA empírica de protocolo e loops

Ferramentas de engenharia/QA, fora do runtime e do gate `just verify` por padrão:

- **hyperfine 2.0.0**: mede comandos completos com warmup e repetições; decisões de cache/loop usam o JSON exportado, não amostras isoladas.
- **cargo-mutants 27.1.0**: `cargo mutants -p dfir-protocol --test-tool nextest ...` mede eficácia dos testes. Exit 2 com mutantes `missed` é achado de QA, não falha do harness.
- **cargo-llvm-cov 0.9.1 + llvm-tools-preview**: `just coverage-protocol` executa nextest com instrumentação e grava `target/llvm-cov/protocol.json`. Não há limiar numérico promovido a critério de release sem análise prévia.
- **cargo-fuzz 0.13.2 + nightly**: `just fuzz-protocol <alvo> <segundos>` executa campanhas limitadas com ASan sobre `protocol_jsonl`, `protocol_items` e `normalize_event`; `just fuzz-jsonl <segundos>` cobre `jsonl_import` e o roundtrip de eventos aceitos. O workspace `fuzz/` tem lockfile próprio e não entra no runtime nem no lockfile principal. Na receita Linux, o target é `x86_64-unknown-linux-gnu`; o default musl do cargo-fuzz 0.13.2 falhou neste host por ASan com libc estática. Seeds sintéticas nomeadas são versionadas; corpus gerado e crashes ficam fora do Git.
- **Smokes headless de engine/runtime**: `just engine-protocol-smoke` envia o `Request` vigente e exige progresso `accepted`/`parsing_evtx` antes do `INPUT_UNAVAILABLE` intencional; execute-o após mudar o contrato do protocolo. `just engine-smoke` compila os binários debug e verifica a fronteira do processo. `just runtime-test` exige os executáveis release, preparáveis com `cargo build --locked --release -p dfir-app -p dfir-engine`; a ausência deles é pré-requisito não atendido, não falha do engine.

Uma campanha sem crash prova apenas o orçamento executado. Cobertura e mutantes orientam novos testes, mas não substituem revisão nem os gates integrados.

Em 2026-11-26, a terceira campanha de mutantes chegou a **238 capturados, 12 inviáveis e 1 sobrevivente equivalente** (o Before tinha 61 missed); o mutante restante altera uma comparação que não produz comportamento novo porque o relógio ainda exige minutos. Essa campanha antecedeu `protocol/src/jsonl.rs` e não cobre esse módulo. A cobertura de 41 testes anteriores ao importador foi 90,73% de linhas, 94,62% de funções e 87,51% de regiões. O novo `jsonl_import` executou 1.110.515 entradas em 31 s sem crash, e o E2E integrado passou 141/141; nenhum desses números substitui os gates finais do workspace.

Também em 2026-11-26, a campanha dirigida somente a `protocol/src/jsonl.rs` partiu de **14 mutantes: 10 caught, 3 missed e 1 unviable**. Testes para o limite exato de 8 MiB e todas as mensagens `Display` mataram os dois mutantes úteis. O After repetiu os mesmos 14 com **12 caught, 1 missed equivalente e 1 unviable**: trocar o segundo `||` por `&&` entre as exigências de `timestamp` e `data` não muda o comportamento porque a contagem do envelope e os dois `ok_or` independentes continuam rejeitando as mesmas entradas. A cobertura final do arquivo foi **98,60% linhas, 100% funções e 98,14% regiões**, contra 94,67%/100%/89,57% antes. Os denominadores aumentaram porque os testes ficam no próprio arquivo, portanto a mutação é a evidência causal mais direta. O harness sanitizado `scripts/qa/yara_utility_harness.py` e suas 12 execuções permanecem descritos nas evidências históricas correspondentes, fora do contexto automático.

## Evidência

A versão efetiva de Rust/Cargo/Python/Node.js/pnpm usada em um gate deve ser registrada. Manifests pinam a referência; eles não provam que uma ferramenta foi executada. `just doctor` consulta as versões sem instalar ou alterar ferramentas. Divergência de Python/nextest/pnpm é aviso; ausência de Rust/Cargo/nextest/Node.js/pnpm, Rust fora do pin ou Node.js fora de `apps/lume-workbench/package.json#engines.node` é erro. `just test-doctor` cobre as fronteiras do engines e as classes de diagnóstico com comandos fake, sem consultar o host; esses unitários também rodam em `just workbench-verify`. Ferramentas locais opcionais (`just`, Git, `delta`, Bacon, mold e sccache) produzem `INFO` quando ausentes, não erro.

### Ambiente observado em 2026-11-18

Linux x86_64: rustc/cargo **1.100.0**, Python **3.13.5**, cargo-nextest **0.9.151**, cargo-deny **0.20.2**, just **1.59.0** e Git **2.47.3**. O Python real divergia da referência 3.14.6; os gates Python executados naquela rodada valiam para 3.13.5, não para 3.14.6. Esta observação histórica não foi reescrita.

### CPython alinhado em 2026-11-19

`EVD-049` registra CPython **3.14.6** instalado somente em scratch com uv 0.12.3. O archive teve SHA-256 conferido contra o release do GitHub e o executável instalado foi comparado byte a byte com o executável extraído do archive verificado. `validate_fase0.py` (0 erros/0 avisos), `doc_gate.py` (PASS) e `e2e_headless.py` (110/110) passaram com esse interpretador. O coordinator conferiu independentemente todos os hashes do manifesto. O `/usr/bin/python3` do host continua 3.13.5; a reprodução exige selecionar o caminho 3.14.6 documentado em `EVD-049`, não uma instalação global implícita. CPython continua fora do runtime de produção.


Toolchains de referência: `toolchains.toml`.

## Rust engine dependency policy

O parser EVTX do MVP é `evtx 0.15.1` com `default-features = false` (primeira versão que corrige `RUSTSEC-2026-0431`; `scripts/validate_fase0.py` exige `>= 0.15.1`). A geração definitiva de `Cargo.lock` continua obrigatória no ambiente Cargo de release; nenhum checksum de registry é inventado manualmente.

## Ferramentas de teste e verificação (2026-10-11)

- **Biome, Vitest, Playwright e `@axe-core/playwright`**: Biome 2.6.9 executa formatação mecânica e lint, com assist desativado; `biome.json` usa `preset: none` e explicita as regras migradas do antigo ESLint, incluindo React/hooks e TypeScript. A migração oficial considera somente equivalências diretas e não declara cobertura das regras ainda não implementadas pelo Biome. `just workbench-check` executa `format:check`, Biome lint, typecheck e Vitest durante a iteração. `just workbench-verify` repete formatação, lint e Vitest, além de build com typecheck, validação da configuração Tauri, guardas e Playwright/axe. O formatter e o linter excluem `src/lib/bindings.ts`, `src-tauri/gen`, `.impeccable`, dependências e relatórios, para não reescrever bindings Specta, schemas Tauri ou artefatos de revisão.
- **Testes Rust do `lume-workbench-shell`**: contratos, argumentos e limites do adapter, incluídos em `just nextest` e `just test`.
- **`cargo-deny` 0.20.2** (binário oficial, fora do `Cargo.lock`): `cargo deny --workspace check`; o banco RustSec é baixado a cada execução.
- **GitHub Actions:** o workflow usa actions fixadas por SHA completo e ferramentas com versões exatas, checksum e `fallback: none`. Antes de trocar uma action ou versão de ferramenta, confira na tag exata da `install-action` que o manifesto contém a versão e o hash da plataforma; pin de SHA, sozinho, não prova essa disponibilidade (`EVD-054`). O cache contém somente downloads do registry Cargo, sem `target/`; `df -h` e `cargo clean` antecedem o E2E no runner efêmero para preservar a guarda de disco sem reduzi-la (`EVD-055`). O supply-chain executa `cargo audit` (incluindo yanked) e `just licenses`; não repete o `cargo audit --no-yanked` do agregador `just supply-chain`, que continua disponível localmente.
- **AT-SPI + smoke nativo Tauri** (verificação delimitada, não gate multiplataforma): exercita WebView, IPC e serviços reais quando o harness do host está disponível. Não substitui leitor de tela, instalação normal nem aceite humano.
- **Python** (`scripts/e2e_headless.py`): tooling de QA, nunca backend do produto.
