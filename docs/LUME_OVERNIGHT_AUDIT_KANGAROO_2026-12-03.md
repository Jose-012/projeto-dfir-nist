<!-- doc-type: review | status: current -->
# Auditoria Kangaroo — 2026-12-03

## Escopo, árvore e método

- **Checkout:** `/mnt/hd/projetos/lume`.
- **HEAD auditado:** `e7d62657e5d772342b95bda55df1a525d552b66c` (`main`). O HEAD conferido antes da escrita era idêntico ao informado pelo root.
- **Escopo efetivo:** leitura estática dirigida de `App.tsx`, timeline principal, cliente IPC, adapter Tauri, serviço backend de timeline e documentação vigente relacionada.
- **Fronteiras preservadas:** nenhuma edição de produção; nenhuma inspeção das secondary views atribuídas a Jaguar; nenhum uso do preview 4173, GUI, dados de caso, secrets ou ações externas. Nenhum build/teste Rust foi executado.
- **Natureza dos resultados:** `REPO-FACT` estático, com reproduções `Before` propostas mas não executadas nesta lane. Estes IDs `KAN-*` são locais deste relatório, não IDs normativos nem evidências de release.

## Resultado

Foram identificados **dois findings de alta confiança**. Não se afirma ausência de outros defeitos fora dos arquivos e hipóteses inspecionados.

### KAN-01 — P1: o filtro REAL da timeline ignora o filtro SQLite e pode produzir falso vazio/incompletude

**Evidência**

1. `apps/lume-workbench/src/App.tsx:186-223` carrega cada página com `getNativeTimeline(jobId, offset, 200)` (`:192`), sem argumento de filtro. A busca por `getNativeTimeline(` encontrou somente esta chamada de produção, a definição e um teste do cliente.
2. `apps/lume-workbench/src/lib/native.ts:104-105` já expõe o quarto argumento `filter` e o encaminha ao comando `timelinePage`; portanto a capacidade existe na fronteira, mas a composição principal não a utiliza.
3. `apps/lume-workbench/src/views/TimelineView.tsx:57-65` aplica `filterEvents` somente ao array `events` já carregado. A paginação em `:446-475` continua usando `nativePage.total` e os offsets da consulta sem filtro.
4. `apps/lume-workbench/src/lib/filter.ts:18-68` implementa uma segunda gramática local. Ela rejeita campos documentados como `event`, `ref`, `user`, `ip`, `from` e `to`, não implementa a sintaxe de aspas/vírgulas e usa igualdade para termos estruturados.
5. O backend faz o comportamento esperado: `src/service/mod.rs:2224-2250` faz parse do filtro e aplica o mesmo predicado ao `COUNT(*)` e à página SQLite. A ADR-0021, `docs/adrs/ADR-0021-timeline-no-banco-guarda-de-disco-e-avisos.md:12-16`, decide explicitamente que a GUI lê páginas com filtro no SQLite. `docs/OPERATION.md:140-161` documenta a gramática estruturada para o operador.

**Impacto**

Em jobs com mais de 200 eventos, uma ocorrência fora da página carregada pode parecer inexistente. O total e a paginação permanecem os da consulta sem filtro, e a exportação do conjunto visível também pode ficar incompleta. Além disso, filtros válidos segundo a operação vigente são rejeitados ou interpretados com outra semântica pela UI. Em uma triagem forense, isso é um falso negativo de apresentação, não apenas uma diferença cosmética.

**Before/repro proposta (não executada nesta lane)**

1. Criar fixture sintética de um job com 201 eventos ordenados e um marcador único somente no evento de offset 200.
2. Na UI REAL, abrir offset 0/limit 200 e aplicar o marcador. Pelo fluxo atual, `filterEvents` vê apenas os primeiros 200 e apresenta vazio, embora `timeline_page(..., filter=Some(marcador), want_total=true)` retorne o evento e total 1.
3. Aplicar `event:4625`, exemplo válido em `docs/OPERATION.md`. `validateFilter` rejeita o campo porque `FIELD_MAP` só contém `event_id` e os demais nomes locais.
4. Como controle positivo do contrato, o teste existente `apps/lume-workbench/src/lib/native.test.ts:101` já chama `getNativeTimeline(..., "event:4624")`; falta cobrir a integração `App`/`TimelineView` que deveria fornecer esse argumento.

**Delimitação necessária antes de correção**

Root deve delimitar uma mudança em `App.tsx`, `TimelineView.tsx`, filtros/testes de integração e, se necessário, documentação afetada. A correção precisa definir o envio do filtro, reset de offset, total filtrado, ordenação de respostas tardias e o escopo dos seletores severity/channel. O backend já oferece a consulta filtrada; esta auditoria não editou nenhum desses arquivos.

### KAN-02 — P2: a timeline descarta o diagnóstico IPC sanitizado e mostra apenas erro genérico

**Evidência**

1. `apps/lume-workbench/src/App.tsx:215-217` converte a falha de `getNativeTimeline` com `nativeErrorMessage` e preserva o resultado em `nativeError`.
2. `App.tsx:375-407` calcula `visibleNativeError`, mas o entrega somente às secondary views. A instanciação da timeline em `:562-599` não recebe `nativeError` nem `visibleNativeError`.
3. `apps/lume-workbench/src/views/TimelineView.tsx:12-36` não possui prop de erro e `DataPanel`, em `:564-602`, escolhe somente textos estáticos. Em PT-BR, `apps/lume-workbench/src/i18n/pt-BR.ts:203-208`, a falha real vira `Falha ao carregar a fonte` / `Tente novamente para restaurar a última fonte válida.`
4. O adapter emite diagnósticos seguros e úteis, por exemplo timeout em `apps/lume-workbench/src-tauri/src/backend.rs:223-239` (`local service exceeded its time limit`). Não é necessário expor stdout, stderr ou caminhos para preservar essa mensagem já sanitizada.
5. `AGENTS.md` §13 exige não reduzir timeout, indisponibilidade ou validação a mensagem genérica quando houver diagnóstico útil disponível.

**Impacto**

O operador não consegue distinguir timeout, backend indisponível, resposta inválida ou rejeição da consulta, apesar de a UI já possuir a mensagem sanitizada. O retry genérico pode ser inadequado e o diagnóstico útil é perdido justamente na superfície principal da timeline.

**Before/repro proposta (não executada nesta lane)**

1. No teste da UI com IPC simulado, configurar `timelinePage` para rejeitar com o `CommandError` sanitizado de timeout durante a restauração de uma sessão REAL.
2. Confirmar que `nativeErrorMessage` produz a mensagem específica, enquanto a árvore renderizada apresenta somente o texto estático de `DataPanel` e não contém essa mensagem.
3. Repetir com backend indisponível como controle de que os estados não são confundidos. Nenhum path, stdout ou stderr deve aparecer.

**Delimitação necessária antes de correção**

Root pode delimitar uma mudança pequena em `App.tsx`, `TimelineView.tsx`, dicionários e testes da timeline para renderizar o erro sanitizado existente. Não há necessidade demonstrada de alterar o backend neste finding; nenhuma correção foi aplicada nesta lane.

## Verificações e comandos

| Comando | Exit | Pós-condição/diagnóstico |
|---|---:|---|
| `git -C /mnt/hd/projetos/lume rev-parse --show-toplevel` | 0 | `/mnt/hd/projetos/lume` |
| `git -C /mnt/hd/projetos/lume rev-parse HEAD` | 0 | HEAD esperado `e7d62657e5d772342b95bda55df1a525d552b66c` |
| `git -C /mnt/hd/projetos/lume status --short` | 0 | Inicialmente vazio; antes da escrita mostrou somente `?? docs/LUME_OVERNIGHT_AUDIT_JAGUAR_2026-12-03.md`, arquivo de outra lane preservado |
| `git -C /mnt/hd/projetos/lume branch --show-current` | 0 | `main` |
| `git -C /mnt/hd/projetos/lume log -8 --oneline --decorate` | 0 | Contexto recente obtido; nenhuma alteração |
| `git -C /mnt/hd/projetos/lume show --stat --oneline --summary HEAD` | 0 | HEAD documental confirmado; nenhuma alteração |
| `test ! -e docs/LUME_OVERNIGHT_AUDIT_KANGAROO_2026-12-03.md` | 0 | O alvo exclusivo não existia antes desta entrega |

Leituras e buscas estruturais confirmaram os caminhos e linhas citados. O `cargo build --workspace --locked --release` relatado por Unicorn não é evidência desta lane e não foi repetido.

## Limitações e pendências

- Revisão estática bounded; os `Before` acima são reproduções propostas, não resultados de runtime. Não se declara `VERIFIED`, aceite de UI ou cobertura integral.
- Não foram executados Cargo, Vitest, Playwright, GUI, browser ou preview. Os gates de fechamento deste relatório, quando executados, devem ser registrados pelo integrador com seus próprios exits.
- Backend e documentação foram amostrados nas fronteiras diretamente ligadas aos findings; engine/protocolo/tooling e secondary views ficaram fora desta lane.
- Correções de KAN-01/KAN-02 ficam **PENDING** até delimitação do root e testes `Before` correspondentes.
