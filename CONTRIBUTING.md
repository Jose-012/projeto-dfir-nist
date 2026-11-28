<!-- doc-type: procedure | status: current -->
# Contribuindo

## Princípios

1. Alterações pequenas e rastreáveis.
2. Nenhuma arquitetura nova sem necessidade demonstrada.
3. Código sensível deve permanecer fácil de localizar e revisar.
4. Documentação e RTM mudam junto com o código quando afetados.

## Camadas

- Rust: serviços headless, engine e shell Tauri (`apps/lume-workbench/src-tauri/`).
- React/TypeScript: interface local (`apps/lume-workbench/src/`), sem parsers ou regras forenses duplicadas.
- Python/Shell: QA/tooling.

## Antes de mudar

Leia `AGENTS.md`, `docs/DOCUMENT_AUTHORITY.md` e `docs/PROJECT_SPEC_v6_5_1.md`.

## Verificação local

```bash
just validate-fase0
just fmt
just check
just test
just clippy
just workbench-verify
```

Quando o ambiente oferecer as ferramentas de supply chain, execute também `just supply-chain`. Para feedback contínuo não interativo durante desenvolvimento, use `just watch-headless`; ele permanece observando e não substitui os gates finais. Clippy nega warnings, `dbg!`, `todo!` e `unimplemented!`.

## Pull requests / revisão

Quando CI com proteção de merge existir, os gates configurados ali devem refletir `just verify`, `just workbench-verify` e os gates de supply chain definidos pelo projeto. Até lá, `justfile` e `docs/RELEASE_GATE.md` são a referência operacional.


Toolchains de referência: `toolchains.toml`.
