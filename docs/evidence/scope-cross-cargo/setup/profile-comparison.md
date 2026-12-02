<!-- doc-type: evidence | status: current -->
# Perfil Cargo medido em 2026-12-02

Escopo: somente `cargo build --locked --offline -p dfir-engine`, Rust/Cargo 1.100.0, Linux x86_64, um target vazio por configuração e uma execução fria seguida de uma execução incremental sem mudança de fonte. `/usr/bin/time` não existia; `measure_command.py` usou `subprocess`/`resource` e preservou stdout/stderr, exit, duração e RSS máximo. O target foi medido com `du -sh`.

## Configurações

Baseline local preservado:

```toml
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
opt-level = 1
```

Candidato de 64 units:

```toml
[profile.dev]
debug = true
incremental = true
codegen-units = 64
```

Candidato escolhido, 16 units:

```toml
[profile.dev]
debug = true
incremental = true
codegen-units = 16
```

Nenhum `[profile.release]`, manifest de dependência ou lockfile foi alterado pelo benchmark.

## Resultados observados

| Configuração | Frio, s | RSS frio, KiB | Incremental, s | RSS incremental, KiB | Target `du -sh` |
|---|---:|---:|---:|---:|---:|
| Baseline, line tables + dependências opt 1 | 750,113 | 777.692 | 3,313 | 779.812 | 1,6 GiB |
| Debug completo, 64 units | 579,945 | 1.738.796 | 13,643 | 1.739.000 | 2,4 GiB |
| Debug completo, 16 units | 267,007 | 1.560.020 | 12,765 | 1.561.476 | 2,3 GiB |

Todos os seis builds terminaram exit 0. Os JSONs contêm também user/system seconds, argv e cwd. O primeiro attempt com `/usr/bin/time` falhou porque o executável não existe e está preservado como `baseline-time-missing.log`.

## Interpretação delimitada

- Entre 64 e 16 units, com o mesmo debug completo, 16 foi melhor nas três medidas de parede, RSS e disco nesta amostra. Foi a configuração escolhida.
- Contra o baseline, 16 reduziu a duração fria observada em 64,4%, mas aumentou a duração incremental de 3,313 s para 12,765 s e aproximadamente dobrou o RSS. O target cresceu de 1,6 para 2,3 GiB na medida arredondada do `du`.
- A comparação com o baseline muda simultaneamente debuginfo, o `opt-level` das dependências e codegen units. Ela não atribui o resultado frio a uma única variável e não prova uma aceleração geral.
- “Frio” significa target vazio, não cache global/page cache frio. Houve uma observação por configuração, em sequência no mesmo host, sem randomização ou controle completo de caches e carga. Os números são descritivos, sem intervalo de confiança ou significância estatística.
- O baseline reduz informações de debug. A escolha de 16 preserva debug completo para agentes e mantém incremental explícito, aceitando o custo medido de memória/disco e de no-op incremental. Não se declara paridade de experiência de debugger a partir do build; somente a configuração `debug = true` é fato.

A verificação funcional do workspace e o commit da configuração são registrados separadamente em EVD-084. Este arquivo não é evidência de release, benchmark production-realistic ou suporte de plataforma.
