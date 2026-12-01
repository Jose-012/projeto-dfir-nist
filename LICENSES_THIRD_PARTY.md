<!-- doc-type: reference | status: current -->
# Third-party licenses

As dependências devem ser inventariadas a partir do `Cargo.lock`, do `pnpm-lock.yaml` e do inventário de componentes do release. Este arquivo é gerado por `scripts/generate_third_party_licenses.py`; a conferência jurídica antes de distribuir continua obrigatória.

> **Atualização 2026-11-28 (ADR-0035):** inventário gerado por `cargo metadata --locked --offline --format-version 1` (cargo 1.100.0 (3acc79c0c 2026-11-05), rustc 1.100.0 (0ef1bc386 2026-11-09)). São 655 pacotes Rust, 4 do workspace e 651 de terceiros. SHA-256 do `Cargo.lock`: `bdbcc4e356a7b87a6f552890490c6da800c5812a8f88bc8caeed4a9c2b1ed006`. A licença de cada pacote é o campo `license` do manifesto; os textos de licença não foram revisados nesta geração. SBOM permanece fora do escopo (ADR-0028).

## Assets tipográficos e frontend fora do `Cargo.lock`

- **IBM Plex Sans Regular 3.006**, copyright 2017 IBM Corp., **SIL Open Font License 1.1**, Reserved Font Name `Plex`. O asset histórico e sua licença estão em `assets/fonts/`; ele não pertence mais ao runtime Egui.
- **Source Sans 3 Variable** e **IBM Plex Mono**, distribuídos pelos pacotes npm `@fontsource-variable/source-sans-3` e `@fontsource/ibm-plex-mono`, usam **SIL Open Font License 1.1**. Os arquivos e avisos ficam nos pacotes instalados e no lock pnpm.
- Dependências JavaScript diretas são listadas abaixo a partir dos manifestos instalados. A ADR-0037 delimita um pacote Debian local em validação; a revisão jurídica e a suficiência da composição final continuam pendentes.
- `docs/DISTRIBUTION_NOTICES.md`, gerado na mesma execução, contém os textos/notices das cinco famílias MPL-2.0, dos 53 pacotes frontend de produção (diretos e transitivos) e das fontes OFL. A coleta é reproduzível; revisão jurídica humana e packaging continuam pendentes. Não é SBOM.

## Ferramentas explicitamente rejeitadas como componentes do produto

**Hayabusa** e **Chainsaw** não fazem parte do produto e não devem ser adicionados a manifests, inventário de componentes, fixtures ou pacotes distribuídos sem nova decisão arquitetural e revisão jurídica aplicável.

A razão técnica registrada na ADR-0002 é preservar a possibilidade de distribuição comercial e licenciamento próprio, reduzir supply chain e evitar incorporar regras ou artefatos de terceiros sem necessidade demonstrada.

## Dependências Rust diretas já inventariadas

- blake3 1.8.7 - CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception.
- chrono 0.4.45 - MIT OR Apache-2.0.
- clap 4.6.7 - MIT OR Apache-2.0.
- ed25519-dalek 3.0.0 - BSD-3-Clause.
- evtx 0.15.1 - MIT/Apache-2.0.
- futures-util 0.3.34 - MIT OR Apache-2.0.
- libc 0.2.191 - MIT OR Apache-2.0.
- proptest 1.12.0 - MIT OR Apache-2.0.
- pulldown-cmark 0.13.6 - MIT.
- serde 1.0.229 - MIT OR Apache-2.0.
- serde_json 1.0.154 - MIT OR Apache-2.0.
- serde_json_canonicalizer 0.3.2 - MIT.
- specta 2.0.0-rc.28 - MIT.
- specta-typescript 0.0.15 - MIT.
- sqlx 0.9.1 - MIT OR Apache-2.0.
- tauri 2.12.7 - Apache-2.0 OR MIT.
- tauri-build 2.7.6 - Apache-2.0 OR MIT.
- tauri-specta 2.0.0-rc.29 - MIT.
- tempfile 3.27.0 - MIT OR Apache-2.0.
- tokio 1.54.1 - MIT.
- tokio-util 0.7.20 - MIT.
- tracing 0.1.44 - MIT.
- tracing-subscriber 0.3.23 - MIT.
- uuid 1.29.2 - Apache-2.0 OR MIT.
- yara-x 1.22.1 - BSD-3-Clause.
- dfir-app, dfir-engine, dfir-protocol e lume-workbench-shell 0.1.0 - código próprio, Apache-2.0.
- cargo-audit, cargo-deny, cargo-nextest e just - ferramentas de desenvolvimento e release, fora do lock e do runtime.

## Dependências frontend diretas já inventariadas

- `@fontsource-variable/source-sans-3` 5.3.1 - OFL-1.1.
- `@fontsource/ibm-plex-mono` 5.3.0 - OFL-1.1.
- `@radix-ui/react-dialog` 1.3.1 - MIT.
- `@tanstack/react-query` 5.108.4 - MIT.
- `@tanstack/react-router` 1.170.46 - MIT.
- `@tauri-apps/api` 2.12.5 - Apache-2.0 OR MIT.
- `clsx` 2.1.1 - MIT.
- `lucide-react` 1.81.0 - ISC.
- `motion` 14.14.0 - MIT.
- `react` 19.3.1 - MIT.
- `react-dom` 19.3.1 - MIT.
- `tailwind-merge` 3.7.1 - MIT.

## Resumo por licença Rust

As expressões abaixo são declarações SPDX dos manifests. Quando há alternativas, a escolha e a revisão jurídica permanecem responsabilidade do release. Nenhuma contagem inclui os quatro pacotes do workspace.

| Licença (expressão SPDX declarada) | Pacotes |
| --- | ---: |
| MIT OR Apache-2.0 | 281 |
| MIT | 149 |
| Apache-2.0 OR MIT | 46 |
| Apache-2.0 WITH LLVM-exception | 28 |
| MIT/Apache-2.0 | 27 |
| Unicode-3.0 | 18 |
| Zlib OR Apache-2.0 OR MIT | 18 |
| Unlicense OR MIT | 17 |
| Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | 10 |
| BSD-3-Clause | 8 |
| MPL-2.0 | 7 |
| Apache-2.0 | 6 |
| Apache-2.0/MIT | 5 |
| (MIT OR Apache-2.0) AND Unicode-3.0 | 2 |
| BSD-2-Clause OR Apache-2.0 OR MIT | 2 |
| BSD-3-Clause OR MIT OR Apache-2.0 | 2 |
| CC0-1.0 OR MIT-0 OR Apache-2.0 | 2 |
| MIT OR Apache-2.0 OR LGPL-2.1-or-later | 2 |
| MIT OR Apache-2.0 OR Zlib | 2 |
| MIT OR Zlib OR Apache-2.0 | 2 |
| Unlicense/MIT | 2 |
| Zlib | 2 |
| (Apache-2.0 OR MIT) AND BSD-3-Clause | 1 |
| 0BSD OR MIT OR Apache-2.0 | 1 |
| Apache-2.0 / MIT | 1 |
| Apache-2.0 AND MIT | 1 |
| Apache-2.0 OR BSL-1.0 | 1 |
| Apache-2.0 OR BSL-1.0 OR MIT | 1 |
| BSD-2-Clause | 1 |
| BSD-2-Clause OR MIT OR Apache-2.0 | 1 |
| BSD-3-Clause AND MIT | 1 |
| BSD-3-Clause/MIT | 1 |
| CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception | 1 |
| ISC | 1 |
| MIT OR Apache-2.0 OR BSD-1-Clause | 1 |

## Inventário do `Cargo.lock` (655 pacotes)

Crate, versão, licença declarada e origem, ordenados por nome e versão.

| Crate | Versão | Licença | Origem |
| --- | --- | --- | --- |
| Inflector | 0.11.4 | BSD-2-Clause | crates.io |
| addr2line | 0.26.1 | Apache-2.0 OR MIT | crates.io |
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | crates.io |
| ahash | 0.8.12 | MIT OR Apache-2.0 | crates.io |
| aho-corasick | 1.1.5 | Unlicense OR MIT | crates.io |
| alloc-no-stdlib | 3.0.0 | BSD-3-Clause | crates.io |
| alloc-stdlib | 0.3.0 | BSD-3-Clause | crates.io |
| allocator-api2 | 0.2.21 | MIT OR Apache-2.0 | crates.io |
| android_system_properties | 0.1.6 | MIT OR Apache-2.0 | crates.io |
| annotate-snippets | 0.12.17 | MIT OR Apache-2.0 | crates.io |
| anstream | 1.0.0 | MIT OR Apache-2.0 | crates.io |
| anstyle | 1.0.14 | MIT OR Apache-2.0 | crates.io |
| anstyle-parse | 1.0.0 | MIT OR Apache-2.0 | crates.io |
| anstyle-query | 1.1.5 | MIT OR Apache-2.0 | crates.io |
| anstyle-wincon | 3.0.11 | MIT OR Apache-2.0 | crates.io |
| anyhow | 1.0.104 | MIT OR Apache-2.0 | crates.io |
| arbitrary | 1.5.0 | MIT OR Apache-2.0 | crates.io |
| arrayvec | 0.7.8 | MIT OR Apache-2.0 | crates.io |
| ascii_tree | 0.1.1 | MIT | crates.io |
| async-trait | 0.1.92 | MIT OR Apache-2.0 | crates.io |
| atk | 0.18.2 | MIT | crates.io |
| atk-sys | 0.18.2 | MIT | crates.io |
| atoi | 2.0.0 | MIT | crates.io |
| atomic-waker | 1.1.2 | Apache-2.0 OR MIT | crates.io |
| autocfg | 1.5.1 | Apache-2.0 OR MIT | crates.io |
| base64 | 0.21.7 | MIT OR Apache-2.0 | crates.io |
| base64 | 0.22.1 | MIT OR Apache-2.0 | crates.io |
| base64 | 0.23.1 | MIT OR Apache-2.0 | crates.io |
| bincode | 2.0.1 | MIT | crates.io |
| bincode_derive | 2.0.1 | MIT | crates.io |
| bit-set | 0.11.1 | Apache-2.0 OR MIT | crates.io |
| bit-set | 0.8.0 | Apache-2.0 OR MIT | crates.io |
| bit-vec | 0.10.1 | Apache-2.0 OR MIT | crates.io |
| bit-vec | 0.8.0 | Apache-2.0 OR MIT | crates.io |
| bitflags | 1.3.2 | MIT/Apache-2.0 | crates.io |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | crates.io |
| bitvec | 1.1.1 | MIT | crates.io |
| blake3 | 1.8.7 | CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception | crates.io |
| block-buffer | 0.10.4 | MIT OR Apache-2.0 | crates.io |
| block-buffer | 0.12.1 | MIT OR Apache-2.0 | crates.io |
| block2 | 0.6.2 | MIT | crates.io |
| borsh | 1.8.1 | MIT OR Apache-2.0 | crates.io |
| borsh-derive | 1.8.1 | Apache-2.0 | crates.io |
| brotli | 9.1.3 | BSD-3-Clause AND MIT | crates.io |
| brotli-decompressor | 6.4.0 | BSD-3-Clause/MIT | crates.io |
| bs58 | 0.5.1 | MIT/Apache-2.0 | crates.io |
| bstr | 1.13.1 | MIT OR Apache-2.0 | crates.io |
| bumpalo | 3.20.3 | MIT OR Apache-2.0 | crates.io |
| bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| byteorder | 1.5.0 | Unlicense OR MIT | crates.io |
| bytes | 1.12.1 | MIT | crates.io |
| cairo-rs | 0.18.5 | MIT | crates.io |
| cairo-sys-rs | 0.18.2 | MIT | crates.io |
| camino | 1.2.6 | MIT OR Apache-2.0 | crates.io |
| cargo-platform | 0.1.9 | MIT OR Apache-2.0 | crates.io |
| cargo_metadata | 0.19.2 | MIT | crates.io |
| cargo_toml | 1.0.1 | Apache-2.0 OR MIT | crates.io |
| cc | 1.10.0 | MIT OR Apache-2.0 | crates.io |
| cesu8 | 1.1.0 | Apache-2.0/MIT | crates.io |
| cfb | 0.14.0 | MIT | crates.io |
| cfg-expr | 0.15.8 | MIT OR Apache-2.0 | crates.io |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | crates.io |
| cfg_aliases | 0.2.2 | MIT | crates.io |
| chacha20 | 0.10.2 | MIT OR Apache-2.0 | crates.io |
| chrono | 0.4.45 | MIT OR Apache-2.0 | crates.io |
| clap | 4.6.7 | MIT OR Apache-2.0 | crates.io |
| clap_builder | 4.6.7 | MIT OR Apache-2.0 | crates.io |
| clap_derive | 4.6.7 | MIT OR Apache-2.0 | crates.io |
| clap_lex | 1.1.1 | MIT OR Apache-2.0 | crates.io |
| cmov | 0.5.4 | Apache-2.0 OR MIT | crates.io |
| cobs | 0.3.0 | MIT OR Apache-2.0 | crates.io |
| colorchoice | 1.0.5 | MIT OR Apache-2.0 | crates.io |
| combine | 4.6.9 | MIT | crates.io |
| const-oid | 0.10.3 | Apache-2.0 OR MIT | crates.io |
| constant_time_eq | 0.4.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 | crates.io |
| cookie | 0.18.3 | MIT OR Apache-2.0 | crates.io |
| core-foundation | 0.10.1 | MIT OR Apache-2.0 | crates.io |
| core-foundation-sys | 0.8.7 | MIT OR Apache-2.0 | crates.io |
| core-graphics | 0.25.0 | MIT OR Apache-2.0 | crates.io |
| core-graphics-types | 0.2.0 | MIT OR Apache-2.0 | crates.io |
| core_detect | 1.0.0 | MIT/Apache-2.0 | crates.io |
| countme | 3.0.1 | MIT OR Apache-2.0 | crates.io |
| cpp_demangle | 0.5.1 | MIT OR Apache-2.0 | crates.io |
| cpufeatures | 0.2.17 | MIT OR Apache-2.0 | crates.io |
| cpufeatures | 0.3.1 | MIT OR Apache-2.0 | crates.io |
| cranelift-assembler-x64 | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-assembler-x64-meta | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-bforest | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-bitset | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-codegen | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-codegen-meta | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-codegen-shared | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-control | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-entity | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-frontend | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-isle | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-native | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| cranelift-srcgen | 0.135.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| crc | 3.4.0 | MIT OR Apache-2.0 | crates.io |
| crc-catalog | 2.5.0 | MIT OR Apache-2.0 | crates.io |
| crc32fast | 1.5.3 | MIT OR Apache-2.0 | crates.io |
| crossbeam-channel | 0.5.17 | MIT OR Apache-2.0 | crates.io |
| crossbeam-deque | 0.8.8 | MIT OR Apache-2.0 | crates.io |
| crossbeam-epoch | 0.9.21 | MIT OR Apache-2.0 | crates.io |
| crossbeam-queue | 0.3.14 | MIT OR Apache-2.0 | crates.io |
| crossbeam-utils | 0.8.23 | MIT OR Apache-2.0 | crates.io |
| crypto-common | 0.1.7 | MIT OR Apache-2.0 | crates.io |
| crypto-common | 0.2.2 | MIT OR Apache-2.0 | crates.io |
| cssparser | 0.37.0 | MPL-2.0 | crates.io |
| cssparser | 0.38.0 | MPL-2.0 | crates.io |
| cssparser-macros | 0.7.1 | MPL-2.0 | crates.io |
| ctor | 1.0.14 | Apache-2.0 OR MIT | crates.io |
| ctutils | 0.4.7 | Apache-2.0 OR MIT | crates.io |
| curve25519-dalek | 5.1.0 | BSD-3-Clause | crates.io |
| curve25519-dalek-derive | 0.1.1 | MIT/Apache-2.0 | crates.io |
| daachorse | 5.1.0 | MIT OR Apache-2.0 | crates.io |
| darling | 0.24.1 | MIT | crates.io |
| darling_core | 0.24.1 | MIT | crates.io |
| darling_macro | 0.24.1 | MIT | crates.io |
| dbus | 0.9.12 | Apache-2.0/MIT | crates.io |
| deranged | 0.5.9 | MIT OR Apache-2.0 | crates.io |
| derive_more | 2.1.1 | MIT | crates.io |
| derive_more-impl | 2.1.1 | MIT | crates.io |
| dfir-app | 0.1.0 | Apache-2.0 | workspace |
| dfir-engine | 0.1.0 | Apache-2.0 | workspace |
| dfir-protocol | 0.1.0 | Apache-2.0 | workspace |
| digest | 0.10.7 | MIT OR Apache-2.0 | crates.io |
| digest | 0.11.3 | MIT OR Apache-2.0 | crates.io |
| dirs | 7.0.0 | MIT OR Apache-2.0 | crates.io |
| dirs-sys | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| dispatch2 | 0.3.1 | Zlib OR Apache-2.0 OR MIT | crates.io |
| displaydoc | 0.2.7 | MIT OR Apache-2.0 | crates.io |
| dlopen2 | 0.8.2 | MIT | crates.io |
| dlopen2_derive | 0.4.3 | MIT | crates.io |
| dom_query | 0.28.0 | MIT | crates.io |
| dom_query | 0.30.0 | MIT | crates.io |
| dotenvy | 0.15.7 | MIT | crates.io |
| dpi | 0.1.2 | Apache-2.0 AND MIT | crates.io |
| dtoa | 1.0.11 | MIT OR Apache-2.0 | crates.io |
| dtoa-short | 0.3.5 | MPL-2.0 | crates.io |
| dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | crates.io |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 | crates.io |
| ed25519 | 3.0.0 | Apache-2.0 OR MIT | crates.io |
| ed25519-dalek | 3.0.0 | BSD-3-Clause | crates.io |
| either | 1.19.0 | MIT OR Apache-2.0 | crates.io |
| embed-resource | 3.0.12 | MIT | crates.io |
| embed_plist | 1.2.2 | MIT OR Apache-2.0 | crates.io |
| embedded-io | 0.4.0 | MIT OR Apache-2.0 | crates.io |
| embedded-io | 0.6.1 | MIT OR Apache-2.0 | crates.io |
| encoding_rs | 0.8.44 | (Apache-2.0 OR MIT) AND BSD-3-Clause | crates.io |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | crates.io |
| erased-serde | 0.4.11 | MIT OR Apache-2.0 | crates.io |
| errno | 0.3.14 | MIT OR Apache-2.0 | crates.io |
| etcetera | 0.11.0 | MIT OR Apache-2.0 | crates.io |
| event-listener | 5.4.2 | Apache-2.0 OR MIT | crates.io |
| evtx | 0.15.1 | MIT/Apache-2.0 | crates.io |
| fallible-iterator | 0.3.0 | MIT/Apache-2.0 | crates.io |
| fastrand | 2.5.0 | Apache-2.0 OR MIT | crates.io |
| faststr | 0.2.34 | MIT OR Apache-2.0 | crates.io |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 | crates.io |
| fiat-crypto | 0.3.0 | MIT OR Apache-2.0 OR BSD-1-Clause | crates.io |
| field-offset | 0.3.6 | MIT OR Apache-2.0 | crates.io |
| find-msvc-tools | 0.1.15 | MIT OR Apache-2.0 | crates.io |
| flate2 | 1.1.10 | MIT OR Apache-2.0 | crates.io |
| flume | 0.12.0 | Apache-2.0/MIT | crates.io |
| fnv | 1.0.7 | Apache-2.0 / MIT | crates.io |
| foldhash | 0.2.0 | Zlib | crates.io |
| foreign-types | 0.5.0 | MIT/Apache-2.0 | crates.io |
| foreign-types-macros | 0.2.4 | MIT/Apache-2.0 | crates.io |
| foreign-types-shared | 0.3.1 | MIT/Apache-2.0 | crates.io |
| form_urlencoded | 1.2.3 | MIT OR Apache-2.0 | crates.io |
| funty | 2.0.0 | MIT | crates.io |
| futures | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-channel | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-core | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-executor | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-intrusive | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| futures-io | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-macro | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-sink | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-task | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| futures-util | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| gdk | 0.18.2 | MIT | crates.io |
| gdk-pixbuf | 0.18.5 | MIT | crates.io |
| gdk-pixbuf-sys | 0.18.0 | MIT | crates.io |
| gdk-sys | 0.18.2 | MIT | crates.io |
| gdkwayland-sys | 0.18.2 | MIT | crates.io |
| gdkx11 | 0.18.2 | MIT | crates.io |
| gdkx11-sys | 0.18.2 | MIT | crates.io |
| generic-array | 0.14.7 | MIT | crates.io |
| getrandom | 0.3.4 | MIT OR Apache-2.0 | crates.io |
| getrandom | 0.4.3 | MIT OR Apache-2.0 | crates.io |
| gimli | 0.32.3 | MIT OR Apache-2.0 | crates.io |
| gimli | 0.33.0 | MIT OR Apache-2.0 | crates.io |
| gio | 0.18.4 | MIT | crates.io |
| gio-sys | 0.18.1 | MIT | crates.io |
| glib | 0.18.5 | MIT | crates.io |
| glib-macros | 0.18.5 | MIT | crates.io |
| glib-sys | 0.18.1 | MIT | crates.io |
| glob | 0.3.4 | MIT OR Apache-2.0 | crates.io |
| globset | 0.4.21 | Unlicense OR MIT | crates.io |
| globwalk | 0.9.1 | MIT | crates.io |
| gobject-sys | 0.18.0 | MIT | crates.io |
| gtk | 0.18.2 | MIT | crates.io |
| gtk-sys | 0.18.2 | MIT | crates.io |
| gtk3-macros | 0.18.2 | MIT | crates.io |
| hashbrown | 0.12.3 | MIT OR Apache-2.0 | crates.io |
| hashbrown | 0.14.5 | MIT OR Apache-2.0 | crates.io |
| hashbrown | 0.16.1 | MIT OR Apache-2.0 | crates.io |
| hashbrown | 0.17.1 | MIT OR Apache-2.0 | crates.io |
| hashlink | 0.11.1 | MIT OR Apache-2.0 | crates.io |
| heck | 0.4.1 | MIT OR Apache-2.0 | crates.io |
| heck | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| hex | 0.4.3 | MIT OR Apache-2.0 | crates.io |
| hkdf | 0.13.0 | MIT OR Apache-2.0 | crates.io |
| hmac | 0.13.0 | MIT OR Apache-2.0 | crates.io |
| html5ever | 0.39.0 | MIT OR Apache-2.0 | crates.io |
| html5ever | 0.40.1 | MIT OR Apache-2.0 | crates.io |
| http | 1.5.0 | MIT OR Apache-2.0 | crates.io |
| http-body | 1.1.0 | MIT | crates.io |
| http-body-util | 0.1.5 | MIT | crates.io |
| httparse | 1.10.1 | MIT OR Apache-2.0 | crates.io |
| hybrid-array | 0.4.15 | MIT OR Apache-2.0 | crates.io |
| hyper | 1.12.0 | MIT | crates.io |
| hyper-util | 0.1.21 | MIT | crates.io |
| iana-time-zone | 0.1.65 | MIT OR Apache-2.0 | crates.io |
| iana-time-zone-haiku | 0.1.2 | MIT OR Apache-2.0 | crates.io |
| ico | 0.6.0 | MIT | crates.io |
| icu_collections | 2.4.0 | Unicode-3.0 | crates.io |
| icu_locale_core | 2.4.0 | Unicode-3.0 | crates.io |
| icu_normalizer | 2.4.0 | Unicode-3.0 | crates.io |
| icu_normalizer_data | 2.4.0 | Unicode-3.0 | crates.io |
| icu_properties | 2.4.0 | Unicode-3.0 | crates.io |
| icu_properties_data | 2.4.0 | Unicode-3.0 | crates.io |
| icu_provider | 2.4.0 | Unicode-3.0 | crates.io |
| id-arena | 2.3.0 | MIT/Apache-2.0 | crates.io |
| ident_case | 1.0.1 | MIT/Apache-2.0 | crates.io |
| idna | 1.1.0 | MIT OR Apache-2.0 | crates.io |
| idna_adapter | 1.2.2 | Apache-2.0 OR MIT | crates.io |
| ignore | 0.4.34 | Unlicense OR MIT | crates.io |
| indexmap | 1.9.3 | Apache-2.0 OR MIT | crates.io |
| indexmap | 2.14.2 | Apache-2.0 OR MIT | crates.io |
| infer | 0.22.0 | MIT | crates.io |
| intaglio | 1.15.1 | Apache-2.0 OR MIT | crates.io |
| inventory | 0.3.25 | MIT OR Apache-2.0 | crates.io |
| ipnet | 2.12.2 | MIT OR Apache-2.0 | crates.io |
| is_terminal_polyfill | 1.70.2 | MIT OR Apache-2.0 | crates.io |
| itertools | 0.14.0 | MIT OR Apache-2.0 | crates.io |
| itertools | 0.15.0 | MIT OR Apache-2.0 | crates.io |
| itoa | 1.0.18 | MIT OR Apache-2.0 | crates.io |
| javascriptcore-rs | 1.1.2 | MIT | crates.io |
| javascriptcore-rs-sys | 1.1.1 | MIT | crates.io |
| jiff | 0.2.44 | Unlicense OR MIT | crates.io |
| jiff | 1.0.3 | Unlicense OR MIT | crates.io |
| jiff-core | 0.1.6 | Unlicense OR MIT | crates.io |
| jiff-core | 1.0.2 | Unlicense OR MIT | crates.io |
| jiff-static | 0.2.44 | Unlicense OR MIT | crates.io |
| jiff-static | 1.0.3 | Unlicense OR MIT | crates.io |
| jiff-tzdb | 0.1.9 | Unlicense OR MIT | crates.io |
| jiff-tzdb | 1.0.0 | Unlicense OR MIT | crates.io |
| jiff-tzdb-platform | 0.1.3 | Unlicense OR MIT | crates.io |
| jiff-tzdb-platform | 1.0.0 | Unlicense OR MIT | crates.io |
| jni | 0.21.1 | MIT/Apache-2.0 | crates.io |
| jni-sys | 0.3.1 | MIT OR Apache-2.0 | crates.io |
| jni-sys | 0.4.1 | MIT OR Apache-2.0 | crates.io |
| jni-sys-macros | 0.4.1 | MIT OR Apache-2.0 | crates.io |
| js-sys | 0.3.106 | MIT OR Apache-2.0 | crates.io |
| json-patch | 4.2.0 | MIT/Apache-2.0 | crates.io |
| jsonptr | 0.7.1 | MIT OR Apache-2.0 | crates.io |
| keyboard-types | 0.8.3 | MIT OR Apache-2.0 | crates.io |
| lazy_static | 1.5.1 | MIT OR Apache-2.0 | crates.io |
| leb128 | 0.2.7 | MIT OR Apache-2.0 | crates.io |
| leb128fmt | 0.1.0 | MIT OR Apache-2.0 | crates.io |
| libappindicator | 0.9.0 | Apache-2.0 OR MIT | crates.io |
| libappindicator-sys | 0.9.0 | Apache-2.0 OR MIT | crates.io |
| libc | 0.2.191 | MIT OR Apache-2.0 | crates.io |
| libdbus-sys | 0.2.7 | Apache-2.0/MIT | crates.io |
| libloading | 0.7.4 | ISC | crates.io |
| libm | 0.2.16 | MIT | crates.io |
| libredox | 0.1.25 | MIT | crates.io |
| libsqlite3-sys | 0.40.0 | MIT | crates.io |
| link-section | 0.19.4 | Apache-2.0 OR MIT | crates.io |
| linux-raw-sys | 0.12.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| litemap | 0.8.3 | Unicode-3.0 | crates.io |
| lock_api | 0.4.14 | MIT OR Apache-2.0 | crates.io |
| log | 0.4.34 | MIT OR Apache-2.0 | crates.io |
| logos | 0.16.1 | MIT OR Apache-2.0 | crates.io |
| logos-codegen | 0.16.1 | MIT OR Apache-2.0 | crates.io |
| logos-derive | 0.16.1 | MIT OR Apache-2.0 | crates.io |
| lume-workbench-shell | 0.1.0 | Apache-2.0 | workspace |
| mach2 | 0.6.0 | BSD-2-Clause OR MIT OR Apache-2.0 | crates.io |
| markup5ever | 0.39.0 | MIT OR Apache-2.0 | crates.io |
| markup5ever | 0.40.0 | MIT OR Apache-2.0 | crates.io |
| matchers | 0.2.0 | MIT | crates.io |
| md-5 | 0.11.0 | MIT OR Apache-2.0 | crates.io |
| memchr | 2.8.3 | Unlicense OR MIT | crates.io |
| memfd | 0.6.6 | MIT OR Apache-2.0 | crates.io |
| memmap2 | 0.9.12 | MIT OR Apache-2.0 | crates.io |
| memoffset | 0.9.1 | MIT | crates.io |
| mime | 0.3.17 | MIT OR Apache-2.0 | crates.io |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 | crates.io |
| miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 | crates.io |
| mio | 1.2.4 | MIT | crates.io |
| muda | 0.20.0 | Apache-2.0 OR MIT | crates.io |
| multiversion_no_op | 1.0.0 | Apache-2.0 OR MIT | crates.io |
| munge | 0.4.7 | MIT | crates.io |
| munge_macro | 0.4.7 | MIT | crates.io |
| ndk | 0.9.0 | MIT OR Apache-2.0 | crates.io |
| ndk-context | 0.1.1 | MIT OR Apache-2.0 | crates.io |
| ndk-sys | 0.6.0+11769913 | MIT OR Apache-2.0 | crates.io |
| new_debug_unreachable | 1.0.6 | MIT | crates.io |
| nu-ansi-term | 0.50.3 | MIT | crates.io |
| num-conv | 0.2.2 | MIT OR Apache-2.0 | crates.io |
| num-derive | 0.3.3 | MIT OR Apache-2.0 | crates.io |
| num-derive | 0.5.1 | MIT OR Apache-2.0 | crates.io |
| num-traits | 0.2.19 | MIT OR Apache-2.0 | crates.io |
| num_enum | 0.7.6 | BSD-3-Clause OR MIT OR Apache-2.0 | crates.io |
| num_enum_derive | 0.7.6 | BSD-3-Clause OR MIT OR Apache-2.0 | crates.io |
| objc2 | 0.6.5 | MIT | crates.io |
| objc2-app-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-cloud-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-data | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-foundation | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-graphics | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-image | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-location | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-core-text | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-encode | 4.1.0 | MIT | crates.io |
| objc2-exception-helper | 0.1.1 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-foundation | 0.3.2 | MIT | crates.io |
| objc2-io-surface | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-quartz-core | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-system-configuration | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-ui-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-user-notifications | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| objc2-web-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT | crates.io |
| object | 0.39.1 | Apache-2.0 OR MIT | crates.io |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | crates.io |
| once_cell_polyfill | 1.70.2 | MIT OR Apache-2.0 | crates.io |
| option-ext | 0.2.0 | MPL-2.0 | crates.io |
| pango | 0.18.3 | MIT | crates.io |
| pango-sys | 0.18.0 | MIT | crates.io |
| parking | 2.2.1 | Apache-2.0 OR MIT | crates.io |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 | crates.io |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 | crates.io |
| paste | 1.0.15 | MIT OR Apache-2.0 | crates.io |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 | crates.io |
| phf | 0.13.1 | MIT | crates.io |
| phf | 0.14.0 | MIT | crates.io |
| phf_codegen | 0.13.1 | MIT | crates.io |
| phf_codegen | 0.14.0 | MIT | crates.io |
| phf_generator | 0.13.1 | MIT | crates.io |
| phf_generator | 0.14.0 | MIT | crates.io |
| phf_macros | 0.13.1 | MIT | crates.io |
| phf_macros | 0.14.0 | MIT | crates.io |
| phf_shared | 0.13.1 | MIT | crates.io |
| phf_shared | 0.14.0 | MIT | crates.io |
| pin-project-lite | 0.2.17 | Apache-2.0 OR MIT | crates.io |
| pkg-config | 0.3.34 | MIT OR Apache-2.0 | crates.io |
| plist | 1.10.5 | MIT | crates.io |
| png | 0.18.1 | MIT OR Apache-2.0 | crates.io |
| portable-atomic | 1.15.0 | Apache-2.0 OR MIT | crates.io |
| portable-atomic-util | 0.2.8 | Apache-2.0 OR MIT | crates.io |
| postcard | 1.1.3 | MIT OR Apache-2.0 | crates.io |
| potential_utf | 0.1.6 | Unicode-3.0 | crates.io |
| powerfmt | 0.2.1 | MIT OR Apache-2.0 | crates.io |
| precomputed-hash | 0.1.1 | MIT | crates.io |
| proc-macro-crate | 1.3.1 | MIT OR Apache-2.0 | crates.io |
| proc-macro-crate | 2.0.2 | MIT OR Apache-2.0 | crates.io |
| proc-macro-crate | 3.5.0 | MIT OR Apache-2.0 | crates.io |
| proc-macro-error | 1.0.4 | MIT OR Apache-2.0 | crates.io |
| proc-macro-error-attr | 1.0.4 | MIT OR Apache-2.0 | crates.io |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 | crates.io |
| proptest | 1.12.0 | MIT OR Apache-2.0 | crates.io |
| protobuf | 3.7.2 | MIT | crates.io |
| protobuf-support | 3.7.2 | MIT | crates.io |
| ptr_meta | 0.3.2 | MIT | crates.io |
| ptr_meta_derive | 0.3.2 | MIT | crates.io |
| pulldown-cmark | 0.13.6 | MIT | crates.io |
| pulley-interpreter | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| pulley-macros | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| quick-error | 1.2.3 | MIT/Apache-2.0 | crates.io |
| quick-xml | 0.42.0 | MIT | crates.io |
| quote | 1.0.47 | MIT OR Apache-2.0 | crates.io |
| r-efi | 5.3.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later | crates.io |
| r-efi | 6.0.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later | crates.io |
| radium | 0.7.0 | MIT | crates.io |
| rancor | 0.1.3 | MIT | crates.io |
| rand | 0.10.3 | MIT OR Apache-2.0 | crates.io |
| rand_core | 0.10.1 | MIT OR Apache-2.0 | crates.io |
| rand_xorshift | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib | crates.io |
| redox_syscall | 0.5.18 | MIT | crates.io |
| redox_users | 0.5.3 | MIT | crates.io |
| ref-cast | 1.0.27 | MIT OR Apache-2.0 | crates.io |
| ref-cast-impl | 1.0.27 | MIT OR Apache-2.0 | crates.io |
| regalloc2 | 0.15.2 | Apache-2.0 WITH LLVM-exception | crates.io |
| regex | 1.13.1 | MIT OR Apache-2.0 | crates.io |
| regex-automata | 0.4.18 | MIT OR Apache-2.0 | crates.io |
| regex-syntax | 0.8.11 | MIT OR Apache-2.0 | crates.io |
| rend | 0.5.4 | MIT | crates.io |
| reqwest | 0.13.5 | MIT OR Apache-2.0 | crates.io |
| rkyv | 0.8.18 | MIT | crates.io |
| rkyv_derive | 0.8.18 | MIT | crates.io |
| rowan | 0.17.0 | MIT OR Apache-2.0 | crates.io |
| rustc-demangle | 0.1.28 | MIT/Apache-2.0 | crates.io |
| rustc-hash | 1.1.0 | Apache-2.0/MIT | crates.io |
| rustc-hash | 2.1.3 | Apache-2.0 OR MIT | crates.io |
| rustc_version | 0.4.1 | MIT OR Apache-2.0 | crates.io |
| rustix | 1.1.6 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| rustversion | 1.0.23 | MIT OR Apache-2.0 | crates.io |
| rusty-fork | 0.3.1 | MIT/Apache-2.0 | crates.io |
| ryu-js | 1.0.3 | Apache-2.0 OR BSL-1.0 | crates.io |
| same-file | 1.0.6 | Unlicense/MIT | crates.io |
| schemars | 0.8.22 | MIT | crates.io |
| schemars | 0.9.0 | MIT | crates.io |
| schemars | 1.2.3 | MIT | crates.io |
| schemars_derive | 0.8.22 | MIT | crates.io |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 | crates.io |
| selectors | 0.38.0 | MPL-2.0 | crates.io |
| selectors | 0.41.0 | MPL-2.0 | crates.io |
| semver | 1.0.28 | MIT OR Apache-2.0 | crates.io |
| serde | 1.0.229 | MIT OR Apache-2.0 | crates.io |
| serde-untagged | 0.1.9 | MIT OR Apache-2.0 | crates.io |
| serde_core | 1.0.229 | MIT OR Apache-2.0 | crates.io |
| serde_derive | 1.0.229 | MIT OR Apache-2.0 | crates.io |
| serde_derive_internals | 0.29.1 | MIT OR Apache-2.0 | crates.io |
| serde_json | 1.0.154 | MIT OR Apache-2.0 | crates.io |
| serde_json_canonicalizer | 0.3.2 | MIT | crates.io |
| serde_repr | 0.1.21 | MIT OR Apache-2.0 | crates.io |
| serde_spanned | 0.6.9 | MIT OR Apache-2.0 | crates.io |
| serde_spanned | 1.1.2 | MIT OR Apache-2.0 | crates.io |
| serde_with | 3.25.0 | MIT OR Apache-2.0 | crates.io |
| serde_with_macros | 3.25.0 | MIT OR Apache-2.0 | crates.io |
| serialize-to-javascript | 0.1.2 | MIT OR Apache-2.0 | crates.io |
| serialize-to-javascript-impl | 0.1.2 | MIT OR Apache-2.0 | crates.io |
| servo_arc | 0.4.3 | MIT OR Apache-2.0 | crates.io |
| servo_arc | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| sha1 | 0.11.0 | MIT OR Apache-2.0 | crates.io |
| sha2 | 0.10.9 | MIT OR Apache-2.0 | crates.io |
| sha2 | 0.11.1 | MIT OR Apache-2.0 | crates.io |
| sharded-slab | 0.1.7 | MIT | crates.io |
| shlex | 2.0.1 | MIT OR Apache-2.0 | crates.io |
| signal-hook-registry | 1.4.8 | MIT OR Apache-2.0 | crates.io |
| signature | 3.0.0 | Apache-2.0 OR MIT | crates.io |
| simd-adler32 | 0.3.10 | MIT | crates.io |
| simdutf8 | 0.1.5 | MIT OR Apache-2.0 | crates.io |
| siphasher | 1.0.4 | MIT OR Apache-2.0 | crates.io |
| slab | 0.4.12 | MIT | crates.io |
| smallvec | 1.16.4 | MIT OR Apache-2.0 | crates.io |
| socket2 | 0.6.5 | MIT OR Apache-2.0 | crates.io |
| softbuffer | 0.4.8 | MIT OR Apache-2.0 | crates.io |
| sonic-number | 0.1.3 | Apache-2.0 | crates.io |
| sonic-rs | 0.5.10 | Apache-2.0 | crates.io |
| sonic-simd | 0.1.4 | Apache-2.0 | crates.io |
| soup3 | 0.5.0 | MIT | crates.io |
| soup3-sys | 0.5.0 | MIT | crates.io |
| specta | 2.0.0-rc.28 | MIT | crates.io |
| specta-macros | 2.0.0-rc.28 | MIT | crates.io |
| specta-serde | 0.0.15 | MIT | crates.io |
| specta-typescript | 0.0.15 | MIT | crates.io |
| specta-util | 0.0.15 | MIT | crates.io |
| spin | 0.9.9 | MIT | crates.io |
| sqlx | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-core | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-macros | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-macros-core | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-mysql | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-postgres | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| sqlx-sqlite | 0.9.1 | MIT OR Apache-2.0 | crates.io |
| stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 | crates.io |
| static_vcruntime | 3.0.0 | MIT OR Apache-2.0 OR Zlib | crates.io |
| string_cache | 0.11.0 | MIT OR Apache-2.0 | crates.io |
| string_cache | 0.9.0 | MIT OR Apache-2.0 | crates.io |
| string_cache_codegen | 0.11.2 | MIT OR Apache-2.0 | crates.io |
| string_cache_codegen | 0.6.1 | MIT OR Apache-2.0 | crates.io |
| stringprep | 0.1.5 | MIT/Apache-2.0 | crates.io |
| strsim | 0.11.1 | MIT | crates.io |
| strum_macros | 0.28.0 | MIT | crates.io |
| subtle | 2.6.1 | BSD-3-Clause | crates.io |
| swift-rs | 1.0.9 | MIT OR Apache-2.0 | crates.io |
| syn | 1.0.109 | MIT OR Apache-2.0 | crates.io |
| syn | 2.0.119 | MIT OR Apache-2.0 | crates.io |
| syn | 3.0.9 | MIT OR Apache-2.0 | crates.io |
| sync_wrapper | 1.0.2 | Apache-2.0 | crates.io |
| synstructure | 0.14.0 | MIT | crates.io |
| system-deps | 6.2.2 | MIT OR Apache-2.0 | crates.io |
| tao | 0.37.3 | Apache-2.0 | crates.io |
| tao-macros | 0.1.4 | MIT OR Apache-2.0 | crates.io |
| tap | 1.0.1 | MIT | crates.io |
| target-lexicon | 0.12.16 | Apache-2.0 WITH LLVM-exception | crates.io |
| target-lexicon | 0.13.5 | Apache-2.0 WITH LLVM-exception | crates.io |
| tauri | 2.12.7 | Apache-2.0 OR MIT | crates.io |
| tauri-build | 2.7.6 | Apache-2.0 OR MIT | crates.io |
| tauri-codegen | 2.7.6 | Apache-2.0 OR MIT | crates.io |
| tauri-macros | 2.7.6 | Apache-2.0 OR MIT | crates.io |
| tauri-runtime | 2.12.4 | Apache-2.0 OR MIT | crates.io |
| tauri-runtime-wry | 2.12.5 | Apache-2.0 OR MIT | crates.io |
| tauri-specta | 2.0.0-rc.29 | MIT | crates.io |
| tauri-utils | 2.10.4 | Apache-2.0 OR MIT | crates.io |
| tauri-winres | 0.3.7 | MIT | crates.io |
| tempfile | 3.27.0 | MIT OR Apache-2.0 | crates.io |
| tendril | 0.5.1 | MIT OR Apache-2.0 | crates.io |
| termcolor | 1.4.1 | Unlicense OR MIT | crates.io |
| text-size | 1.1.1 | MIT OR Apache-2.0 | crates.io |
| thiserror | 1.0.69 | MIT OR Apache-2.0 | crates.io |
| thiserror | 2.0.21 | MIT OR Apache-2.0 | crates.io |
| thiserror-impl | 1.0.69 | MIT OR Apache-2.0 | crates.io |
| thiserror-impl | 2.0.21 | MIT OR Apache-2.0 | crates.io |
| thread_local | 1.1.10 | MIT OR Apache-2.0 | crates.io |
| time | 0.3.55 | MIT OR Apache-2.0 | crates.io |
| time-core | 0.1.9 | MIT OR Apache-2.0 | crates.io |
| time-macros | 0.2.32 | MIT OR Apache-2.0 | crates.io |
| tinystr | 0.8.5 | Unicode-3.0 | crates.io |
| tinyvec | 1.13.3 | Zlib OR Apache-2.0 OR MIT | crates.io |
| tokio | 1.54.1 | MIT | crates.io |
| tokio-macros | 2.7.2 | MIT | crates.io |
| tokio-stream | 0.1.19 | MIT | crates.io |
| tokio-util | 0.7.20 | MIT | crates.io |
| toml | 0.8.2 | MIT OR Apache-2.0 | crates.io |
| toml | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | crates.io |
| toml_datetime | 0.6.3 | MIT OR Apache-2.0 | crates.io |
| toml_datetime | 1.1.2+spec-1.1.0 | MIT OR Apache-2.0 | crates.io |
| toml_edit | 0.19.15 | MIT OR Apache-2.0 | crates.io |
| toml_edit | 0.20.2 | MIT OR Apache-2.0 | crates.io |
| toml_edit | 0.25.17+spec-1.1.0 | MIT OR Apache-2.0 | crates.io |
| toml_parser | 1.1.5+spec-1.1.0 | MIT OR Apache-2.0 | crates.io |
| toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | crates.io |
| tower | 0.5.3 | MIT | crates.io |
| tower-http | 0.6.11 | MIT | crates.io |
| tower-layer | 0.3.3 | MIT | crates.io |
| tower-service | 0.3.3 | MIT | crates.io |
| tracing | 0.1.44 | MIT | crates.io |
| tracing-attributes | 0.1.31 | MIT | crates.io |
| tracing-core | 0.1.36 | MIT | crates.io |
| tracing-log | 0.2.0 | MIT | crates.io |
| tracing-serde | 0.2.0 | MIT | crates.io |
| tracing-subscriber | 0.3.23 | MIT | crates.io |
| tray-icon | 0.25.1 | MIT OR Apache-2.0 | crates.io |
| try-lock | 0.2.5 | MIT | crates.io |
| typeid | 1.0.3 | MIT OR Apache-2.0 | crates.io |
| typenum | 1.20.1 | MIT OR Apache-2.0 | crates.io |
| unarray | 0.1.4 | MIT OR Apache-2.0 | crates.io |
| unicase | 2.10.0 | MIT OR Apache-2.0 | crates.io |
| unicode-bidi | 0.3.18 | MIT OR Apache-2.0 | crates.io |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | crates.io |
| unicode-normalization | 0.1.26 | (MIT OR Apache-2.0) AND Unicode-3.0 | crates.io |
| unicode-properties | 0.1.4 | MIT/Apache-2.0 | crates.io |
| unicode-segmentation | 1.13.3 | MIT OR Apache-2.0 | crates.io |
| unicode-width | 0.2.3 | MIT OR Apache-2.0 | crates.io |
| unty | 0.0.4 | MIT OR Apache-2.0 | crates.io |
| url | 2.5.9 | MIT OR Apache-2.0 | crates.io |
| urlpattern | 0.6.0 | MIT | crates.io |
| utf16-simd | 0.2.0 | MIT OR Apache-2.0 | crates.io |
| utf8_iter | 1.1.0 | Apache-2.0 OR MIT | crates.io |
| utf8parse | 0.2.2 | Apache-2.0 OR MIT | crates.io |
| utf_types | 1.0.0 | Apache-2.0 OR MIT | crates.io |
| uuid | 1.29.2 | Apache-2.0 OR MIT | crates.io |
| valuable | 0.1.1 | MIT | crates.io |
| vcpkg | 0.2.15 | MIT/Apache-2.0 | crates.io |
| version-compare | 0.2.1 | MIT | crates.io |
| version_check | 0.9.5 | MIT/Apache-2.0 | crates.io |
| virtue | 0.0.18 | MIT | crates.io |
| vswhom | 0.1.0 | MIT | crates.io |
| vswhom-sys | 0.1.3 | MIT | crates.io |
| wait-timeout | 0.2.1 | MIT/Apache-2.0 | crates.io |
| walkdir | 2.5.0 | Unlicense/MIT | crates.io |
| walrus | 0.27.3 | MIT/Apache-2.0 | crates.io |
| walrus-macro | 0.26.0 | MIT/Apache-2.0 | crates.io |
| want | 0.3.2 | MIT | crates.io |
| wasi | 0.11.1+wasi-snapshot-preview1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasip2 | 1.0.4+wasi-0.2.12 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasm-bindgen | 0.2.129 | MIT OR Apache-2.0 | crates.io |
| wasm-bindgen-futures | 0.4.79 | MIT OR Apache-2.0 | crates.io |
| wasm-bindgen-macro | 0.2.129 | MIT OR Apache-2.0 | crates.io |
| wasm-bindgen-macro-support | 0.2.129 | MIT OR Apache-2.0 | crates.io |
| wasm-bindgen-shared | 0.2.129 | MIT OR Apache-2.0 | crates.io |
| wasm-encoder | 0.245.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasm-encoder | 0.254.2 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasm-streams | 0.5.0 | MIT OR Apache-2.0 | crates.io |
| wasmparser | 0.245.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasmparser | 0.254.2 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasmprinter | 0.254.2 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| wasmtime | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-environ | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-component-util | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-core | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-cranelift | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-fiber | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-jit-debug | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-jit-icache-coherence | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-unwinder | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| wasmtime-internal-versioned-export-macros | 48.0.9 | Apache-2.0 WITH LLVM-exception | crates.io |
| web-sys | 0.3.106 | MIT OR Apache-2.0 | crates.io |
| web-time | 1.1.0 | MIT OR Apache-2.0 | crates.io |
| web_atoms | 0.2.6 | MIT OR Apache-2.0 | crates.io |
| web_atoms | 0.3.0 | MIT OR Apache-2.0 | crates.io |
| webkit2gtk | 2.0.2 | MIT | crates.io |
| webkit2gtk-sys | 2.0.2 | MIT | crates.io |
| webview2-com | 0.39.1 | MIT | crates.io |
| webview2-com-macros | 0.8.1 | MIT | crates.io |
| webview2-com-sys | 0.39.1 | MIT | crates.io |
| whoami | 2.1.3 | Apache-2.0 OR BSL-1.0 OR MIT | crates.io |
| winapi | 0.3.9 | MIT/Apache-2.0 | crates.io |
| winapi-i686-pc-windows-gnu | 0.4.0 | MIT/Apache-2.0 | crates.io |
| winapi-util | 0.1.11 | Unlicense OR MIT | crates.io |
| winapi-x86_64-pc-windows-gnu | 0.4.0 | MIT/Apache-2.0 | crates.io |
| window-vibrancy | 0.8.1 | Apache-2.0 OR MIT | crates.io |
| windows | 0.62.2 | MIT OR Apache-2.0 | crates.io |
| windows-collections | 0.3.2 | MIT OR Apache-2.0 | crates.io |
| windows-core | 0.62.2 | MIT OR Apache-2.0 | crates.io |
| windows-future | 0.3.2 | MIT OR Apache-2.0 | crates.io |
| windows-implement | 0.60.2 | MIT OR Apache-2.0 | crates.io |
| windows-interface | 0.59.3 | MIT OR Apache-2.0 | crates.io |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | crates.io |
| windows-numerics | 0.3.1 | MIT OR Apache-2.0 | crates.io |
| windows-result | 0.4.1 | MIT OR Apache-2.0 | crates.io |
| windows-strings | 0.5.1 | MIT OR Apache-2.0 | crates.io |
| windows-sys | 0.45.0 | MIT OR Apache-2.0 | crates.io |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | crates.io |
| windows-targets | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows-threading | 0.2.1 | MIT OR Apache-2.0 | crates.io |
| windows-version | 0.1.7 | MIT OR Apache-2.0 | crates.io |
| windows_aarch64_gnullvm | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_aarch64_msvc | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_i686_gnu | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_i686_msvc | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_x86_64_gnu | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_x86_64_gnullvm | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| windows_x86_64_msvc | 0.42.2 | MIT OR Apache-2.0 | crates.io |
| winnow | 0.5.40 | MIT | crates.io |
| winnow | 1.0.4 | MIT | crates.io |
| winreg | 0.56.0 | MIT | crates.io |
| winstructs | 0.3.2 | MIT/Apache-2.0 | crates.io |
| wit-bindgen | 0.57.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | crates.io |
| writeable | 0.6.4 | Unicode-3.0 | crates.io |
| wry | 0.57.4 | Apache-2.0 OR MIT | crates.io |
| wyz | 0.5.1 | MIT | crates.io |
| x11 | 2.21.0 | MIT | crates.io |
| x11-dl | 2.21.0 | MIT | crates.io |
| yara-x | 1.22.1 | BSD-3-Clause | crates.io |
| yara-x-macros | 1.22.1 | BSD-3-Clause | crates.io |
| yara-x-parser | 1.22.1 | BSD-3-Clause | crates.io |
| yoke | 0.8.4 | Unicode-3.0 | crates.io |
| yoke-derive | 0.8.4 | Unicode-3.0 | crates.io |
| zerocopy | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | crates.io |
| zerocopy-derive | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | crates.io |
| zerofrom | 0.1.8 | Unicode-3.0 | crates.io |
| zerofrom-derive | 0.1.8 | Unicode-3.0 | crates.io |
| zeroize | 1.9.2 | Apache-2.0 OR MIT | crates.io |
| zerotrie | 0.2.5 | Unicode-3.0 | crates.io |
| zerovec | 0.11.9 | Unicode-3.0 | crates.io |
| zerovec-derive | 0.11.7 | Unicode-3.0 | crates.io |
| zlib-rs | 0.6.8 | Zlib | crates.io |
| zmij | 1.0.23 | MIT | crates.io |
