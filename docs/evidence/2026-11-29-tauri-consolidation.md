<!-- doc-type: evidence | status: current -->
# EVD-071 — Consolidação Tauri, qualidade e smoke nativo

> **PASS no escopo local delimitado.** A consolidação torna Tauri a interface definitiva, mas este registro não promove packaging, release, paridade de todas as visões, aceite completo de acessibilidade ou produção. Execuções entre 2026-11-28 e 2026-11-29 em Linux x86_64.

## Árvore e ambiente

- Base documental: `165532d`.
- Consolidação Tauri/Egui e lanes: `41beb88`.
- Logging e workflows: `0cf8f9c`.
- Harness nativo e supply chain revisado: `0eb2d01` (tree testada pelo smoke e gates finais).
- Documentação desta evidência: commit seguinte.
- `rustc`/`cargo` 1.100.0, nextest 0.9.151, cargo-audit 0.22.2 e cargo-deny 0.20.2.
- Node 20.19.2 e pnpm 10.24.0 no host. O workflow está configurado para Node 22, mas não houve nova execução remota.
- Python 3.13.5 para QA, Xorg `:0`, AT-SPI, `bwrap --unshare-net` e `DFIR_ENGINE_SANDBOX=required`.
- O sysroot e o shim `LD_PRELOAD` ficaram em scratch e pertencem somente ao harness. Não são deployment nem parte do produto.
- O perfil dev preexistente de `Cargo.toml` ficou fora dos commits e não altera os resultados reportados.

## Gates executados

| Gate | Resultado |
| --- | --- |
| Workspace integrado | `cargo metadata --locked --offline` e `cargo check --workspace --locked --all-targets` PASS, quatro pacotes e 645 entradas no lock |
| `just verify` | PASS; nextest **528 passed, 1 skipped**, doctests, fmt, check e Clippy verdes |
| Clippy endurecido | `-D warnings -D clippy::dbg_macro -D clippy::todo -D clippy::unimplemented` PASS |
| `just workbench-verify` | PASS; typecheck, ESLint, build, config Tauri, Vitest **29/29**, guardas Python **6/6**, Playwright **59/59** |
| E2E headless | `just e2e tests/fixtures/senai-demo.evtx`: **141/141**, engine real, custódia, entregáveis, assinatura e descarte |
| Supply chain | 1.571 advisories, 645 pacotes; cargo-audit com três warnings informativos permitidos; deny `advisories/bans/licenses/sources ok` |
| Build nativo oficial | `pnpm exec tauri build --debug --no-bundle --ci` PASS, assets locais, sem bundle |
| Doc-gate do harness | PASS; Fase 0 zero erros/warnings, 80 testes de coordenação e 34 referências auditadas |

O teste Playwright de modo Tauri usa IPC explicitamente simulado. O E2E headless usa `dfir-app` e `dfir-engine`, mas não a janela. O smoke abaixo é a evidência nativa independente; nenhum dos três foi tratado como substituto dos demais.

## Smoke nativo Tauri

Comando: `scripts/tauri_native_smoke.py` sobre `target/debug/lume-workbench-shell`, com raízes vazias separadas e fontes externas à raiz de dados.

| Pós-condição | Resultado |
| --- | --- |
| Janela e documento acessíveis | PASS, 31,743 s até o documento |
| Importação/análise da fixture SENAI | PASS, 12 eventos em 0,517 s após o clique |
| Importação/análise JSONL sintético | PASS, 20.000 eventos em 187,968 s após o clique |
| Filtro delimitado | PASS, 100 registros e nenhum Event ID 4625, 1,767 s |
| Próxima/anterior | PASS, `record:201` e `record:1`, 2,816 s/3,524 s |
| Reinício real | PASS, página e `record:1` restaurados em 32,662 s |
| Preservação | PASS; fonte e cópia com mesmo tamanho/SHA-256 para as duas entradas |
| Namespace sem rede | PASS; snapshot do PID real da shell com TCP/TCP6/UDP/UDP6 = 0 |
| Logging | PASS; 26 eventos JSON, duas partidas, modo `0600`, sem paths, IDs, proveniência ou stderr sensível |

As durações são medições de um smoke debug neste host e incluem o harness. Não são benchmark de release nem expectativa de desempenho em instalação normal.

### Fontes e SENAI

- `tests/fixtures/senai-demo.evtx`: 69.632 bytes, SHA-256 `256a655a7e259908e1dfd23b914abf27b7ecb8fd98c0b3f73033336f6ed448be`.
- JSONL sintético de escala: 7.643.181 bytes, SHA-256 `1b84906dbac85867c1588b84e890c5df7599609221fa0416bbb839dc8aa0c8f8`.
- Os hashes preservados de `docs/source/DEMANDA_ORIGINAL_SENAI_12412.md` e `docs/source/demanda-12412-impressao-2026-04-23.txt` foram reconferidos contra o checkpoint anterior. As duas especificações v6.5.1 continuam byte a byte equivalentes.

## Supply chain e licenças

MPL-2.0 foi aceita somente por exceções nomeadas para `cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext` e `selectors`. Não houve allow global. Textos completos, notices e obrigações de distribuição continuam pendentes antes de packaging, que permanece desativado.

`RUSTSEC-2024-0370` (`proc-macro-error`, informational unmaintained, build-time via GTK) recebeu exceção explícita. `RUSTSEC-2024-0429` (`glib 0.18.5`, unsound em `VariantStrIter`) permanece warning visível, sem ignore; a correção >=0.20.0 exige outra stack GTK. Não há chamada direta no produto, mas isso não prova ausência de uso transitivo. Bincode e chrono mantêm as decisões informativas anteriores. Nenhuma vulnerabilidade nova foi ocultada.

## Falhas de harness preservadas

1. A primeira tentativa rejeitou sockets durante a partida. Isso não correspondia ao snapshot final do v6 e ainda deixava o zero final hardcoded; o harness foi corrigido para medir o snapshot final real.
2. A segunda tentativa chegou à paginação e falhou porque o PID consultado era o supervisor `bwrap`. Um controle `bwrap --unshare-net ... sleep` mostrou sockets do host no supervisor e zero no filho. O harness passou a resolver o filho exato por `/proc/<pid>/exe`, com teste próprio.
3. A terceira execução, com raízes novas, repetiu todo o fluxo e passou. As falhas de harness não foram convertidas em defeitos do produto nem apagadas.

## Artefatos sanitizados

- [Resultado nativo](workbench-consolidation/native-result.json), SHA-256 `415d08ffcbeb2be4463fd341a014430d2e58ba014034f4c19d32d5981c8fa09b`.
- [Log JSON do workbench](workbench-consolidation/workbench.log), SHA-256 `d6135ec8ca84c349e78b987b3d16545002778bffdc7119823614ac73a21d8ebd`.
- [EVTX na timeline](workbench-consolidation/captures/native-real-evtx.png).
- [Página 201–400](workbench-consolidation/captures/native-real-large-page-1.png).
- [Restauração após reinício](workbench-consolidation/captures/native-restored-after-process-restart.png).

Logs brutos de build/E2E e raízes de dados permanecem em scratch, fora do contexto automático e do pacote.

## Limites que permanecem

- Visões fora da vertical slice de listagem, importação, análise e timeline continuam DEMO.
- Não houve packaging, assinatura de instalador, updater, instalação normal ou release.
- Não houve nova execução do GitHub Actions, push, Windows, Linux aarch64 ou incidente real.
- AT-SPI cobriu os controles exercitados, não leitor de tela completo, todos os anúncios ou aceite humano de acessibilidade/estética.
- O aceite de produção e a revisão jurídica de distribuição continuam `PENDING-HUMAN`.
