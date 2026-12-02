<!-- doc-type: review | status: current -->
# Avaliação de timeline agregada

## Decisão desta avaliação

**ADIAR** uma timeline agregada por evidência, incidente ou global. A implementação atual por job já oferece leitura completa, filtrada e paginada. Não foi demonstrada uma necessidade de operador que compense redefinir identidade, seleção de jobs e ordenação entre fontes.

Esta é uma avaliação estática em HEAD `caa811a635b911e140f72980075e607e63df8b34`, não uma ADR, requisito, mudança de roadmap ou declaração de estado. Nenhuma das alternativas futuras é adotada por este documento. Não foram executados Cargo, benchmark ou testes de runtime.

## Comportamento atual confirmado

| Dimensão | Fato no código/contrato atual | Consequência para agregação |
|---|---|---|
| Escopo | `timeline_page(services, job_id, offset, limit, filter, want_total)` consulta um único job. `latest_timeline_job` seleciona o job EVTX/JSONL concluído mais recente **de uma evidência**. | Não existe união de jobs, evidências ou incidentes no serviço de timeline. “Agregar” precisa primeiro definir quais jobs entram e por quê. |
| Identidade | `TimelineEvent.id` é `evidence_id:raw_reference`, mas a chave física é `(job_id, sort_ts, ord)`. A reindexação apaga e reconstrói somente as linhas do mesmo job. | O ID apresentado não basta como identidade global. Reanálises podem representar a mesma origem em jobs distintos e não devem ser deduplicadas por timestamp, conteúdo, host ou `raw_reference`. |
| Ordenação e página | A consulta usa `ORDER BY sort_ts, ord` e `OFFSET/LIMIT`, com limite de página restrito a 200. `ord` preserva a posição dos itens no resultado do job, inclusive em empates de timestamp. | Empates são resolvidos dentro de um job. União entre jobs exige nova chave total e política para páginas quando um job novo surge entre leituras. |
| Total e filtros | O total sem filtro vem de `timeline_index`; com filtro, `COUNT(*)` e a página aplicam o mesmo predicado ao mesmo `job_id`. | Um agregado deve manter total, grupos e drilldown sob o mesmo escopo e filtro, sem somar escopos incompatíveis. |
| Relacionamentos | Candidatos preservam `event_refs` como referências brutas, por exemplo `record:N`. Linhagem analítica usa `correlation_key` e valida escopo por evidência ou incidente, sem grafo global. | Uma referência de evento não pode ser resolvida apenas por texto em uma união global. Evidência, job e escopo precisam acompanhar o drilldown; linhagem analítica não deve ser fundida com eventos cronológicos. |
| Gramática | `ref`, `event`, `user`, `host`, `ip`, `src`, `dst`, `proc`, `action`, `outcome`, `provider`, `channel`, `from` e `to` combinam termos por E e valores por OU. Datas inválidas/intervalo vazio falham. Texto livre cobre título, descrição, provedor e canal. | Uma agregação não pode reduzir a gramática nem transformar erro em lista vazia. Contagem agregada e eventos detalhados precisam compartilhar o parser e a semântica temporal. |
| Não ocultação | ADR-0020 proíbe truncamento silencioso. Tetos opcionais de análise falham explicitamente. ADR-0021 pagina no SQLite e registra itens sem timestamp válido como avisos, não como desaparecimento silencioso. | Paginação é uma janela de leitura, não remoção. `top N`, `other`, deduplicação semântica ou amostragem sem sinal e drilldown seriam mudanças de significado, não otimizações neutras. |
| Logs e IDs | A página registra `job_id`, offset, limite, flag de filtro, total, linhas e duração. A política permite IDs, contagens, durações e códigos, mas não nome de evidência nem conteúdo de eventos. | Logs futuros devem conservar somente IDs de escopo, contagens, durações e códigos. Chaves de grupo, valores de usuário/host/IP, filtros com conteúdo e eventos não podem virar diagnóstico. |

## Comparação dos escopos propostos

### Por evidência

É o menor escopo possível, mas ainda há duas semânticas diferentes:

- **somente o job concluído mais recente**, coerente com a restauração atual da shell; nesse caso a agregação resume uma única fonte já paginada e seu valor adicional precisa ser demonstrado;
- **todos os jobs concluídos da evidência**, que responde histórico de reanálises, mas apresenta registros repetidos da mesma origem. Removê-los por similaridade apagaria histórico legítimo.

Adiar é apropriado enquanto a pergunta do operador e a seleção de job não estiverem explícitas. Uma futura implementação deveria começar por agregados de contagem sobre o job atual, com drilldown à página existente, em vez de criar uma união implícita.

### Por incidente

Um incidente pode reunir várias evidências e jobs. É necessário definir pertencimento vigente, evidências destruídas/removidas, seleção de jobs e identidade composta. `evidence_id + raw_reference` pode colidir entre jobs, enquanto `(job_id, sort_ts, ord)` só ordena dentro do job.

Também é necessário preservar o escopo das relações analíticas. Um achado vinculado ao incidente não autoriza tratar todos os eventos de todas as evidências como se tivessem a mesma origem. Sem um contrato de snapshot e drilldown por evidência/job, a agregação por incidente permanece prematura.

### Global

Não há atualmente contrato de timeline global nem fronteira de caso que defina o que entraria nessa visão. Misturar incidentes ampliaria colisões de identidade, mudanças de páginas e risco de expor valores nos logs. A falta de uma necessidade concreta torna esse escopo o menos justificável. Não adotar.

## Gatilhos objetivos para reavaliar

Uma futura lane só deve propor implementação quando todos os itens abaixo estiverem satisfeitos, sem converter estes gatilhos em requisitos vigentes:

1. **Pergunta operacional reproduzível:** uma tarefa sanitizada, com escopo e jobs nomeados logicamente, não puder ser respondida pela página/filtro atual ou pela linhagem analítica sem agregação. Deve ficar explícito se a resposta esperada usa o job mais recente ou todos os jobs.
2. **Contrato de identidade e completude:** uma ADR e a especificação definirem identidade composta, deduplicação limitada à reindexação física, seleção de jobs, drilldown e como nenhum evento será ocultado. Similaridade de conteúdo não pode ser critério de remoção.
3. **Ordenação e concorrência decididas:** o contrato escolher snapshot imutável ou cursor com chave total e demonstrar o comportamento quando um job novo aparece entre páginas. `OFFSET` sobre uma união mutável não basta.
4. **Benefício medido:** um protótipo compara a jornada atual com a agregada no mesmo corpus sintético multi-evidência, registrando latência, memória e páginas lidas. O resultado deve mostrar benefício material para a pergunta do item 1, sem números universais nem threshold criado por esta avaliação.
5. **Matriz mínima aprovada:** os testes abaixo passam, inclusive completude e política de logs, antes de qualquer promoção a `VERIFIED` ou `ACCEPTED`.

## Testes mínimos de uma futura implementação

1. **Empates e estabilidade:** eventos com o mesmo timestamp mantêm ordem determinística em todas as páginas. A inserção de um job entre páginas não produz duplicata nem omissão no modelo de snapshot/cursor escolhido.
2. **Reindexação idempotente:** reconstruir o índice do mesmo job mantém contagem e identidade física, sem duplicar eventos.
3. **Sem deduplicação semântica:** o mesmo `raw_reference` em evidências ou jobs distintos permanece distinguível e navegável. Reanálise não apaga a anterior.
4. **Completude e drilldown:** a soma dos grupos e o total filtrado correspondem exatamente aos eventos detalhados. Todo grupo permite chegar aos eventos que o formaram; qualquer amostragem é explícita e nunca apresentada como total.
5. **Escopo e pertencimento:** evidência, incidente e global rejeitam registros fora do escopo. Vínculo/remoção de evidência e seleção de um job novo têm comportamento definido e testado.
6. **Paridade de filtros:** todos os operadores atuais, combinações E/OU, aspas, aliases, texto livre, UTC e erros de data produzem o mesmo conjunto no agregado e no drilldown.
7. **Relacionamentos:** `event_refs` resolve somente na evidência/job correto. Linhagem continua validando `correlation_key` e escopo, sem inferir relações cronológicas globais.
8. **Logs sanitizados:** marcadores de usuário, host, IP, chave de grupo, filtro e conteúdo de evento não aparecem nos logs. Somente IDs autorizados, contagens, durações e códigos são emitidos.
9. **Escala delimitada:** a leitura permanece paginada e com memória limitada, sem carregar a união inteira. O benchmark compara páginas equivalentes e não esconde custo de contagem ou ordenação.

## Consequência

Nenhuma mudança de código, esquema, ADR ou roadmap é recomendada agora. A prioridade é preservar a semântica atual e coletar uma pergunta operacional concreta antes de projetar agregação. Se ela surgir, começar por contagens sobre um único job com drilldown é a alternativa de menor risco, ainda condicionada aos gatilhos e testes acima.
