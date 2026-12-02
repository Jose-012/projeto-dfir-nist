<!-- doc-type: evidence | status: current -->
# EVD-084 - Escopo, piloto `cross` e perfil Cargo de desenvolvimento

> **PASS somente no escopo das decisões, do piloto `dfir-protocol` e do perfil Cargo verificado.** Windows/Linux aarch64 nativo, release, assinatura, distribuição e aceite humano permanecem fora desse resultado. As falhas de harness, a interrupção do primeiro gate e os limites de benchmark estão preservados.

## Decisões de escopo concluídas

- `19b5965`: `docs/TIMELINE_AGGREGATION_EVALUATION.md` adia timeline agregada e define gatilhos de identidade, cursor/snapshot, completude e logs.
- `2630d7b`: `docs/INTEROPERABILITY_EVALUATION.md` mantém os envelopes JSONL delimitados e adia parsers nativos/Sigma. Um possível spike Hayabusa continua condicionado e não foi executado.
- `7c10979`: `docs/YARA_X_COST_EVALUATION.md` mantém YARA-X 1.22.1/Wasmtime 48.0.9, features mínimas e quatro regras curadas. Não houve A/B que sustente remoção ou substituição.
- `6e13a3a`: `docs/DISTRIBUTION_LEGAL_REVIEW.md` fecha a revisão técnica desta etapa. Distribuição futura, formas-fonte e revisão jurídica humana permanecem fora do escopo concluído.

Essas decisões não alteram ADRs, código de domínio, contratos, dependências ou locks. O spike Hayabusa, medições A/B de YARA-X e demais gatilhos não se tornam tarefas automáticas.

## Piloto `cross`: ambiente e proveniência

- Fonte: archive de `19b5965a11efe0b465258b7e52dc1551eb6231d3`, tree `9f2e4e314cd0a6e8697e92f6dafddbc871fea6fa`, mais `Cross.toml` somente de QA. Nenhum target, imagem ou cache entrou no Git.
- Tooling: `cross 0.2.5`, Podman 5.4.2, Rust/Cargo 1.100.0. O binário foi instalado somente em scratch. As imagens foram fixadas pelos digests `sha256:1f02a17b…df7` (aarch64) e `sha256:e1e46201…31e` (Windows GNU).
- `CARGO_TARGET_DIR` foi separado por target e todos os comandos Cargo usaram `--locked --offline`. A preparação usou rede para instalar `cross`, baixar imagens e obter o `rust-std` inicial; offline não descreve toda a preparação.
- O Cargo herdou `rustc-wrapper = "sccache"` da configuração global do usuário e `clang/lld` do projeto, ausentes nas imagens. O piloto bem-sucedido anulou o wrapper e ajustou linker/rustflags somente por `--config`, sem editar a configuração normal do produto.

| Alvo e runner | Operação | Exit | Duração, s | Pós-condição |
|---|---|---:|---:|---|
| aarch64-unknown-linux-gnu, QEMU | `cross check -p dfir-protocol` | 0 | 17,049 | `dfir-protocol` e dependências conferidos; Finished |
| aarch64-unknown-linux-gnu, QEMU | `cross test -p dfir-protocol` | 0 | 56,547 | 52 unitários + 3 propriedades, 0 falhas; 0 doctests |
| x86_64-pc-windows-gnu, cross-compile | `cross check -p dfir-protocol` com `x86-64-v3` | 0 | 93,807 | `dfir-protocol` e dependências conferidos; Finished |
| x86_64-pc-windows-gnu, Wine | `cross test -p dfir-protocol` com `x86-64-v3` | 84 | 69,605 | Iniciou 52 testes e abortou em instrução ilegal; não é PASS |
| x86_64-pc-windows-gnu, Wine | `cross test -p dfir-protocol` com `x86-64` | 0 | 47,610 | 52 unitários + 3 propriedades, 0 falhas; 0 doctests |

O crash Wine ocorreu em `0x14000689d`. O disassembly independente encontrou `vpbroadcastb`, instrução AVX gerada por `x86-64-v3`. O retry com `x86-64` altera somente o harness e não prova que Windows nativo tenha a mesma limitação. Warnings de display, Vulkan, tray e Bluetooth do Wine ficaram no log final sem filtros.

Tentativas anteriores com `sccache` ausente saíram 101. A primeira configuração de linker válida para o wrapper revelou `clang` ausente, também exit 101. Os logs e JSONs de todas essas tentativas foram preservados. Os alvos descartáveis ficaram em 296 MiB para aarch64 e 408 MiB para Windows na medida `du -sh`.

### Limites de plataforma

QEMU/Wine e cross-compile são somente pré-validação de `dfir-protocol`. Não foram executados app, engine, YARA-X/Wasmtime, shell Tauri, SQLite, WebView2/MSVC, Job Object, Landlock/seccomp, GTK/WebKit do target, AT-SPI, installer, packaging ou desempenho. Não houve runner Windows ou ARM nativo, três repetições ou promoção a CI/gate. Windows e Linux aarch64 nativos continuam **PENDING**, não `VERIFIED`.

## Benchmark Cargo de desenvolvimento

Foram comparados o baseline local com line tables/dependências em `opt-level = 1`, debug completo com 64 units e debug completo com 16 units. Cada configuração usou target vazio próprio e `cargo build --locked --offline -p dfir-engine`, seguido de um build incremental sem mudança de fonte.

| Configuração | Frio, s | RSS frio, KiB | Incremental, s | RSS incremental, KiB | Target |
|---|---:|---:|---:|---:|---:|
| Baseline local | 750,113 | 777.692 | 3,313 | 779.812 | 1,6 GiB |
| Debug completo, 64 units | 579,945 | 1.738.796 | 13,643 | 1.739.000 | 2,4 GiB |
| Debug completo, 16 units | 267,007 | 1.560.020 | 12,765 | 1.561.476 | 2,3 GiB |

Todos os seis builds saíram 0. A configuração escolhida foi `debug = true`, `incremental = true`, `codegen-units = 16`: entre 64 e 16, somente units mudou e 16 foi melhor nas medidas observadas. Contra o baseline, o frio caiu 64,4%, mas o incremental e o RSS pioraram; a configuração prioriza debug completo e não declara otimização universal.

A comparação com o baseline muda três variáveis e a ordem das execuções não controlou caches globais/page cache. “Frio” significa target vazio, uma observação por configuração, sem significância estatística. `/usr/bin/time` estava ausente; a primeira tentativa foi preservada e o medidor Python registrou argv, cwd, exit, duração, user/system seconds e RSS.

### Verificação da configuração escolhida

A configuração foi commitada em `0035ab7707629cbd2ccc75f952539ac91b293019`, tree `df3c36c61497c408c60bac5364d79a96fc558bef`. O primeiro `just verify` foi interrompido pela recarga do servidor após 486,35 s, sem deixar Cargo ativo; o log parcial está preservado e não conta como PASS. A retomada reutilizou o target válido e terminou exit 0 em 1.216,078 s, RSS máximo 1.603.472 KiB: **571/571 testes, 2 skipped**, doctests sem falhas e Clippy `-D warnings` com Finished. O commit posterior contém exatamente o bloco `[profile.dev]` exercitado; fora dele, somente documentação não usada como input Rust mudou durante a redação. Não se declara clean archive neste gate.

A documentação final passou `just doc-gate` em 164,865 s: **81/81 testes**, documentation/coordination/repo audit PASS, com somente os quatro warnings estáticos conhecidos de requisitos da shell. O log e o JSON fazem parte dos artefatos.

Nenhum `[profile.release]`, lockfile ou dependência foi alterado pelo benchmark.

## Dependências de QA confirmadas no host

Inspeção somente leitura, sem instalação ou privilégio: WebKitGTK 2.54.3 runtime/dev, GTK 3.24.49 dev, `scrot` 1.12.1, `bubblewrap`, `xdotool`, `python3-pyatspi` e AT-SPI 2.56.2 estão instalados. O runtime GTK concreto no Debian 13 é `libgtk-3-0t64`, que declara `Provides: libgtk-3-0 (= 3.24.49-3)`. O controle do `.deb` continua `libwebkit2gtk-4.1-0, libgtk-3-0`. `docs/OPERATION.md` registra os detalhes.

## Artefatos e limites finais

`scope-cross-cargo/` contém `setup/` com os manifests de perfil, comandos consolidados, `Cross.toml` e inspeção de ambiente; `cargo/` com logs/JSONs Before, candidatos, interrupção e gate final; e `cross/` com instalação, pulls, todos os checks/tests, falhas e disassembly. `execution-exits.log` consolida exits/contagens e `SHA256SUMS` cobre todos os artefatos do diretório, exceto ele próprio.

Não houve push, release, assinatura, updater, instalação normal/privilegiada, distribuição, incidente real ou aceite humano. Nenhum banco, corpus, `.deb`, imagem OCI, target ou dado operacional foi commitado.
