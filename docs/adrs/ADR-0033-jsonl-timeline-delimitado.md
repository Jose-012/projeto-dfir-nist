<!-- doc-type: decision | status: accepted -->
# ADR-0033 — Importação JSONL delimitada para a timeline Lume

## Status

ACEITA — 2026-11-26, por decisão explícita do operador na missão Lume. Supersede ADR-0025 D-4 somente quanto a JSONL. CSV, PCAP, fontes remotas e detecção automática sobre JSONL não são reabertos por esta decisão. Implementação e verificação têm evidência própria, não decorrem desta aceitação.

## Contexto

RF-049 foi adiado quando o produto era um protótipo EVTX. ADR-0032 removeu o MVP como teto e priorizou uma fatia JSONL completa, local e offline. O caminho de menor risco reutiliza importação/preservação, engine separado, `NormalizedEvent`, jobs, índice SQLite e filtros da timeline. Não haverá parser de evidência no processo privilegiado do app.

## Decisão

### D-1 — Um único novo tipo de análise

`JSONL_TIMELINE` analisa uma evidência já importada e preservada. O arquivo físico, hashes, proveniência e custódia usam o fluxo genérico existente. O engine emite `NormalizedEvent` e o app conclui o job e indexa a timeline na mesma transação usada por EVTX.

A CLI aceita `dfir-app analyze <id> --kind JSONL_TIMELINE`. A GUI mostra **Analisar JSONL** somente em evidências `jsonl`. YARA continua disponível como varredura independente do arquivo original. Não há CSV, PCAP, conectores, rede ou importador headless paralelo.

### D-2 — Mapeamento declarativo e pequeno

O mapeamento vive em `dfir-protocol::jsonl`, é chamado pelo engine e aceita somente:

1. **Envelope Lume:** `{"timestamp":"RFC3339","data":{...}}`. `timestamp` é string RFC3339 válida e `data` é objeto. Campos desconhecidos no envelope são rejeitados para não perder dados por interpretação silenciosa.
2. **Evento Windows JSON:** objeto com `Event`, contendo `System/TimeCreated/#attributes/SystemTime` RFC3339. O objeto inteiro é preservado em `data`.

Cada linha física não vazia representa um evento. Seu número, começando em 1, é `event_record_id` e gera `raw_reference=record:<linha>`, único e estável sem depender de IDs duplicados da fonte. `source_type=JSONL`; os demais campos estruturais são extraídos pelo `normalize` existente quando presentes. Não há inferência de campos ausentes.

Protocol batches `RESULT`, arrays, JSON concatenado, CSV e formatos específicos de Zeek/Wireshark não são aceitos implicitamente. Novos mapeamentos exigem ADR ou revisão desta.

### D-3 — Fronteira não confiável e falhas explícitas

Antes de desserializar, o engine aplica `MAX_LINE_BYTES` e `MAX_JSON_DEPTH` do protocolo. A leitura descarta o restante de uma linha longa sem acumulá-la integralmente. UTF-8/JSON inválido, forma não mapeada, timestamp inválido, profundidade e tamanho são categorias distintas, sem conteúdo do evento nos erros.

- Linha inválida: `JSONL_RECORD_INVALID` com número da linha e categoria, contada no job, e o registro não entra na timeline.
- Mais de 64 linhas inválidas: `JSONL_RECORD_ERROR_LIMIT`, falha do job sem publicar resultado parcial.
- Linhas inválidas sem nenhum evento válido: `JSONL_NO_VALID_RECORDS`, falha do job.
- Arquivo vazio ou somente linhas vazias: zero eventos com aviso `JSONL_EMPTY_INPUT`, não falso sucesso de análise forense.
- `max_items` continua fail-closed antes do fim da evidência; não há truncamento silencioso.

Cancelamento e falha não publicam eventos parciais. A conclusão/indexação é atômica como nos jobs EVTX.

### D-4 — Compatibilidade de persistência e apresentação

Migration **0016** recria `analysis_jobs` apenas para incluir `JSONL_TIMELINE` no `CHECK`, preservando todos os campos/jobs/cancelamentos e a cópia verificada anterior. Migrations antigas não são editadas.

`latest_timeline_job`, leitura preguiçosa e índice aceitam os dois tipos de timeline. A apresentação usa “JSONL record” para itens sem título específico, nunca “EVTX record” para essa origem. `source_type=JSONL` permanece consultável.

### D-5 — Verificação exigida

- Testes do mapeamento, envelope, evento Windows, formas inválidas, timestamp, limites e identidade por linha.
- Fuzz `jsonl_import` no workspace QA existente, com roundtrip do evento aceito e sem panic.
- Testes do engine real, job, migration 0016, rollback, ausência de publicação parcial e filtros.
- E2E headless com JSONL sintético versionado e smoke GUI delimitado.
- Antes/depois para o novo botão e para o caminho que antes rejeitava o tipo.

Detecção por regras sobre JSONL não é ativada automaticamente. Se for desejada depois, usará os mesmos eventos normalizados por decisão separada.

## Consequências

Lume passa a ter uma fatia JSONL útil para investigação local, sem fingir compatibilidade universal com exports de mercado. O escopo pequeno torna o contrato testável e permite evolução posterior sem reescrever persistência ou UI.

## Supersedes

- ADR-0025 D-4 somente quanto ao adiamento de JSONL. O adiamento de CSV permanece.

## Superseded-by

Nenhum até esta decisão.

## Evidência

- Decisão explícita do operador na missão Lume de 2026-11-26.
- **Before/After causal:** o mesmo teste da ação visível falhou na árvore limpa `572575b` porque `Analisar JSONL` não existia e passou no After enviando `Analyze { kind: "JSONL_TIMELINE" }`. O binário Before também rejeitou a análise CLI de uma fixture sintética com `unsupported analysis_kind: JSONL_TIMELINE`; o After integrado aceita e conclui o fluxo.
- Protocolo 50/50 e engine 89 testes unitários + 7 sandbox. A suíte final do workspace registrou **806 passed / 1 skipped**, doctests, fmt e Clippy `-D warnings` verdes. A migration 0016 preservou os 18 campos de jobs e o cancelamento.
- `jsonl_import` executou **1.110.515 entradas em 31 s sem crash**. O E2E real fechou **141/141** após a primeira execução 139/141 expor e permitir corrigir a perda de diagnósticos fatais do engine.
- `audit`+`deny` passaram no lock principal (621 dependências) e no lock QA de fuzz (26), com 1568 advisories; chrono já estava no grafo principal.
- Smoke X11 real com dados isolados: Zenity, EVTX, detecção, timeline, filtro 12→0→12, geometrias 960×600/1024×640/1280×820 e seletor/cancelamento, sem erro X11 ou panic.
- Logs da execução: Overnight `validation/task-008-*`, incluindo Before/After e primeira tentativa preservados. RF-049 permanece **IMPLEMENTED / PENDING-HUMAN** para a fatia delimitada; aceite estético, release, Windows e formatos fora de D-2 não são promovidos por estes resultados.
