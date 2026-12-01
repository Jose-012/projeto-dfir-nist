<!-- doc-type: reference | status: current -->
# Benchmark descritivo de busca na timeline

## Natureza e decisão

`scripts/benchmark_search_parallelism.py` compara a execução **sequencial e paralela de consultas `dfir-app results`** sobre réplicas JSONL sintéticas e independentes. É ferramenta Engineering/QA, não gate de release, otimização de produto ou requisito de desempenho. A execução descrita abaixo terminou como `MEASURED`; nenhum timing local deve ser generalizado para outro host, corpus ou número de workers.

## Método

- Execução de 2026-12-01, HEAD `6b34c59cafd0e712083bbea76d44a719696c1fe3`, com worktree suja por trabalho concorrente e pelo novo script. O script recusa concluir se HEAD ou um hash dos binários mudar durante a medição.
- `dfir-app` **0.1.0**, obtido por `dfir-app diagnostics`, Linux x86_64. O engine não expõe seu semver pelo binário: sua identidade efetiva é o SHA-256 abaixo, e o envelope emitido na execução informou **protocolo 1, schema 5**.
- SHA-256 do app: `936c3485103b48cd43a16a1342aaf1e593412fa4d6bbe361e76a48a2f24ddb88`.
- SHA-256 do engine: `d2694b18e287663f5644ec6e20a58755cfbf4ca76b6b5d5bcf279b20b46e8d5a`.
- SHA-256 do script medido: `59b27d106af71fc86423306b392165f1f605ff90be9319fcf11521fffecc3d8a`.
- CPython **3.13.5**, plataforma `Linux-6.12.118+deb13-amd64-x86_64-with-glibc2.41`.
- Duas réplicas de **20.000 eventos cada**, 40.000 no total, com o mesmo corpus determinístico e SHA-256 `f24039245666bb41fe49ef6f88e02c1dc4f430e145c1e8d640c770929da76ec6`. O script impõe o teto de 20.000 por réplica e de duas a oito réplicas.
- Raízes isoladas em `/home/jose/.jcode/scratch/lume-response/benchmark/run-irivtog2/replica-00/data` e `.../replica-01/data`. Cada execução cria um diretório `run-*` novo e não apaga execuções anteriores.
- Importação e análise `JSONL_TIMELINE` são preparação sequencial e ficam fora do tempo medido. O engine usa `DFIR_ENGINE_SANDBOX=required` e um job por invocação. As consultas medidas não executam o engine.
- Cada busca é um processo `dfir-app results <JOB_ID> --limit 10 --filter ref:record:N`, sem shell intermediário. A pós-condição exige `total = 1`, um evento, `raw_reference` exato e job `COMPLETED`. O tempo inclui criação do processo, inicialização do app, verificação de migrations, consulta SQLite, JSON e validação da resposta.
- **Warmup:** uma rodada por modo, duas consultas por rodada. **Medição:** cinco repetições por modo, duas consultas por repetição, dez consultas medidas por modo. A ordem dos modos alterna a cada repetição e ambos recebem os mesmos registros-alvo.
- No modo paralelo, duas threads iniciam processos independentes, um por réplica. Throughput é `2 / mediana do wall time`, em consultas/s. Intervalo é o mínimo e o máximo observados, não intervalo de confiança.
- Resultado integral: `/home/jose/.jcode/scratch/lume-response/benchmark/run-irivtog2/results.json`.

## Resultados observados

| Modo | Mediana do wall time | Intervalo observado | IQR | Throughput pela mediana |
|---|---:|---:|---:|---:|
| Sequencial | 58,977 ms | 57,776 a 60,934 ms | 1,627 ms | 33,912 consultas/s |
| Paralelo, dois processos | 42,020 ms | 36,079 a 44,418 ms | 6,685 ms | 47,596 consultas/s |

A razão descritiva entre as medianas foi **1,404x** para o paralelo. A latência individual mediana foi **29,174 ms** no sequencial e **37,702 ms** no paralelo, com intervalos respectivos de **27,907 a 33,001 ms** e **31,143 a 43,993 ms**. Assim, nesta amostra pequena, o maior throughput coexistiu com maior latência por consulta e maior dispersão do wall time paralelo.

## Reprodução

Na raiz do checkout, sem Cargo, build ou instalação:

```bash
export JCODE_SCRATCH_DIR=/home/jose/.jcode/scratch
python3 scripts/benchmark_search_parallelism.py --events 20000 --replicas 2 --warmup 1 --repetitions 5
```

Os caminhos padrão dos binários são `target/debug/dfir-app` e `target/debug/dfir-engine`; `--app` e `--engine` permitem selecionar binários já construídos. Timeouts de setup e consulta têm valores explícitos no JSON. Em timeout, o script encerra somente o grupo de processo que criou. Stdout e stderr têm tetos, e toda falha de pós-condição produz `BLOCKED`, sem resumo de desempenho parcial.

Controles executados nesta lane:

```bash
PYTHONPYCACHEPREFIX=/home/jose/.jcode/scratch/lume-response/benchmark/pycache python3 -m py_compile scripts/benchmark_search_parallelism.py
python3 scripts/benchmark_search_parallelism.py --events 20001
# exit 1, status=BLOCKED, sem diretório de medição
```

A primeira tentativa real ficou `BLOCKED` por colisão de diretório entre o diagnóstico e a preparação da réplica. O harness foi corrigido para aceitar a raiz já inicializada e fixar o cwd do Git no checkout. Essa tentativa não produziu números e foi preservada em `run-fhaic2ad`; a execução medida é somente `run-irivtog2`.

## Limites

Cinco repetições e dois workers não demonstram significância estatística, escalabilidade, desempenho production-realistic nem comportamento com dados de caso. Réplicas independentes não medem contenção de consultas paralelas sobre o mesmo banco. Não foram medidos parsing, ingestão, WebView, IPC Tauri, engine durante as buscas, memória, disco, latência de instalação ou concorrência com writers. Não houve alteração de produto, Cargo, instalação, download ou otimização decorrente destes números.
