<!-- doc-type: evidence | status: current -->
# Comandos do piloto `cross`

Fonte: `git archive` de `19b5965a11efe0b465258b7e52dc1551eb6231d3`, tree `9f2e4e314cd0a6e8697e92f6dafddbc871fea6fa`, mais o `Cross.toml` deste diretório. Não havia mudança de código no checkout aproveitada pela archive. Tooling: `cross 0.2.5`, Podman 5.4.2, Rust/Cargo 1.100.0; binário instalado somente em scratch. As imagens estão pinadas por digest em `Cross.toml`.

`--locked --offline` vale para o Cargo e seus crates. Não significa ausência de rede na preparação: a instalação do `cross`, os pulls OCI e o primeiro `rust-std` de Windows foram obtidos antes/durante a preparação e ficam nos logs. Não houve mount de dados de caso ou credenciais.

## Flags comuns

O Cargo herdou `rustc-wrapper = "sccache"` de `/home/jose/.cargo/config.toml`, mas a imagem não tem `sccache`. O projeto também configura `clang/lld`, ausentes nas imagens. O override CLI foi necessário; `RUSTC_WRAPPER=` e `RUSTC_WRAPPER=/usr/bin/env` não bastaram nos attempts preservados.

```bash
export CROSS_CONTAINER_ENGINE=podman
COMMON=(
  --config 'build.rustc-wrapper=""'
  --config 'target.x86_64-unknown-linux-gnu.linker="cc"'
  --config 'target.x86_64-unknown-linux-gnu.rustflags=["-C","target-cpu=x86-64-v3","-C","link-arg=-Wl,-z,noexecstack"]'
)
```

Esses overrides pertencem somente ao harness. Não alteram o `.cargo/config.toml` do produto nem promovem remoção de `clang/lld` dos builds normais.

## Linux aarch64 emulado

```bash
export CARGO_TARGET_DIR=target/aarch64
AARCH64=(
  --config 'target.aarch64-unknown-linux-gnu.rustflags=["-C","target-cpu=generic","-C","link-arg=-Wl,-z,noexecstack"]'
)
cross check "${COMMON[@]}" "${AARCH64[@]}" --locked --offline \
  --target aarch64-unknown-linux-gnu -p dfir-protocol
cross test "${COMMON[@]}" "${AARCH64[@]}" --locked --offline \
  --target aarch64-unknown-linux-gnu -p dfir-protocol
```

Resultados: check exit 0, 17,049 s; test exit 0, 56,547 s, 52 unitários + 3 propriedades + 0 doctests. O runner é QEMU `/linux-runner aarch64`, não Linux ARM nativo.

## Windows GNU com Wine

O check usou `x86-64-v3` e passou em 93,807 s. O primeiro test com essa CPU saiu 84 no Wine. O disassembly no endereço do crash mostra `vpbroadcastb`; o test foi repetido com `x86-64`, sem alterar o produto.

```bash
export CARGO_TARGET_DIR=target/windows
WINDOWS_V3=(
  --config 'target.x86_64-pc-windows-gnu.rustflags=["-C","target-cpu=x86-64-v3"]'
)
WINDOWS_BASELINE=(
  --config 'target.x86_64-pc-windows-gnu.rustflags=["-C","target-cpu=x86-64"]'
)
cross check "${COMMON[@]}" "${WINDOWS_V3[@]}" --locked --offline \
  --target x86_64-pc-windows-gnu -p dfir-protocol
cross test "${COMMON[@]}" "${WINDOWS_V3[@]}" --locked --offline \
  --target x86_64-pc-windows-gnu -p dfir-protocol
cross test "${COMMON[@]}" "${WINDOWS_BASELINE[@]}" --locked --offline \
  --target x86_64-pc-windows-gnu -p dfir-protocol
```

Resultados: test v3 exit 84 após iniciar 52 testes, com crash AVX e log completo preservado; test baseline exit 0 em 47,610 s, 52 unitários + 3 propriedades + 0 doctests. Warnings de `XDG_RUNTIME_DIR`, Vulkan, display, tray e Bluetooth do Wine ficaram visíveis e não foram filtrados.

Wine não é Windows nativo. Este piloto não cobre MSVC, WebView2, Job Object, installer, app/engine/Tauri, sandbox ou packaging. Também não cobre kernel ARM, Landlock/seccomp, YARA-X/Wasmtime, GUI, AT-SPI ou desempenho. Não houve três repetições nem promoção a CI/gate.
