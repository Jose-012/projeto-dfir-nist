# Fuzzing de engenharia/QA

Workspace separado do runtime de produção. Usa nightly e `cargo-fuzz`; não integra o gate `just verify` nem altera o `Cargo.lock` principal. A receita `just fuzz-protocol` seleciona `x86_64-unknown-linux-gnu` explicitamente, pois o default musl do cargo-fuzz 0.13.2 é incompatível com ASan e libc estática neste host.

Campanhas curtas reproduzíveis:

```bash
just fuzz-protocol protocol_jsonl 60
just fuzz-protocol protocol_items 60
just fuzz-protocol normalize_event 60
```

Os seeds são sintéticos e não contêm dados de caso. Novos crashes ficam em `fuzz/artifacts/`, ignorados pelo Git, e precisam ser minimizados/revisados antes de qualquer fixture permanente. Uma campanha sem crash prova apenas execução naquele orçamento, não ausência de defeitos.
