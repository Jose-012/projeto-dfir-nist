<!-- doc-type: reference | status: current -->
# Corpus sintético e benchmark do Workbench

## Natureza

`scripts/benchmark_workbench_corpus.py` gera um corpus sanitizado e reproduzível para exercitar limites provisórios do Workbench. É ferramenta Engineering/QA, não gate, threshold, otimização ou requisito de desempenho. Não usa dados de caso, nomes de evidências nem conteúdo real. O corpus grande é criado somente em um novo diretório `run-*` sob `${JCODE_SCRATCH_DIR}/lume-response/workbench-corpus-benchmark`, nunca no checkout.

## Corpus gerado

A timeline JSONL contém **20.000 eventos**, com permutação determinística da ordem de entrada e distribuição deliberada:

- 10.000 eventos em um burst de 60 segundos, com máximo de 167 eventos no mesmo segundo;
- 8.000 em intervalos horários e 2.000 esparsos a cada três dias;
- 10.060 timestamps distintos e 9.964 inversões temporais na ordem física;
- oito hosts com 2.500 eventos cada, 64 usuários e quatro Event IDs com 5.000 eventos cada;
- Unicode `çãõ`, `中文` e `😀`, além de `<script>`, ênfase e link `.invalid` como texto inerte, sem execução ou fetch.

SHA-256 da timeline: `6ae16b59587d967daddcf1daadce10339b27a178d589f2ce8f1f34c003f5fb16`.

Os cinco Markdown E1–E5 têm **1.047.552 bytes cada**, 1 KiB abaixo do teto provisório individual de 1 MiB. A soma é **5.237.760 bytes**, 5 KiB abaixo do teto total de 5 MiB. O conteúdo Unicode/markup fica dentro de fence `text`, e o gerador valida tamanhos UTF-8 e hashes. Esses arquivos estressam geração e limites estáticos, mas não foram enviados ao parser do Workbench.

## Execução válida

HEAD `0d381db2dccd45e11921b9df0ba8a39155c9e278`, CPython 3.13.5, Linux x86_64. App **0.1.0**, protocolo **1**, schema **5**. SHA-256 do script `7eac94e1eadca8b43556ae43f347893c10c00d85a4fa8520037485cf736701b0`.

- App: `936c3485103b48cd43a16a1342aaf1e593412fa4d6bbe361e76a48a2f24ddb88`.
- Engine: `d2694b18e287663f5644ec6e20a58755cfbf4ca76b6b5d5bcf279b20b46e8d5a`.
- Resultado integral: `/home/jose/.jcode/scratch/lume-response/workbench-corpus-benchmark/run-kdds0lm2/results.json`.

Importação e análise `JSONL_TIMELINE` usaram raiz `DFIR_DATA_ROOT` isolada, engine com sandbox `required` e um job por invocação. Importação: **0,089174 s**. Análise: **124,937365 s**. Foram uma warmup e cinco repetições por filtro. Cada consulta inclui startup do app, verificação de migrations, busca SQLite e validação do JSON.

| Filtro | Total validado | Mediana | Intervalo observado | Throughput pela mediana |
|---|---:|---:|---:|---:|
| `event:4625` | 5.000 | 24,768 ms | 23,043 a 26,962 ms | 40,374 consultas/s |
| `host:SYNTHETIC-HOST-03` | 2.500 | 27,461 ms | 27,243 a 29,215 ms | 36,416 consultas/s |

A primeira execução ficou `BLOCKED` porque HEAD mudou de `8be7560` durante a análise. Ela foi preservada em `run-wbuyseq4/results.json` e seus números não foram promovidos. A tabela usa somente a repetição com HEAD estável em `run-kdds0lm2`.

## Reprodução e controles

Sem Cargo, build ou instalação:

```bash
export JCODE_SCRATCH_DIR=/home/jose/.jcode/scratch
export PYTHONPYCACHEPREFIX="$JCODE_SCRATCH_DIR/lume-response/workbench-corpus-benchmark/pycache"
python3 -m py_compile scripts/benchmark_workbench_corpus.py scripts/test_benchmark_workbench_corpus.py
python3 -m unittest scripts/test_benchmark_workbench_corpus.py -v
python3 scripts/benchmark_workbench_corpus.py --warmup 1 --repetitions 5
```

Os cinco testes unitários passaram e cobrem distribuição/cardinalidade, Unicode/markup inerte, tamanhos próximos dos tetos, determinismo e dois controles negativos de limites. `--generate-only` ou binário ausente produz `GENERATED_RUNTIME_PENDING`, sem tentar compilar. Falhas de pós-condição produzem `BLOCKED` e exit 1.

## Pendências e limites

**Runtime dos Markdown: PENDING.** Os binários headless existentes não aceitam esses Markdown arbitrários como entrada do parser da shell. Não houve conversão `pulldown-cmark`, IPC, WebView ou teste visual dos cinco documentos, e nenhum resultado de parser é inferido dos tamanhos gerados.

Uma execução local com binários debug não é production-realistic nem demonstra significância estatística, latência de instalação, memória, concorrência ou desempenho com dados reais. Não foram medidos EVTX, UI, AT-SPI, exports ou limites de eventos/profundidade do parser. Nenhum threshold novo ou otimização foi proposto.
