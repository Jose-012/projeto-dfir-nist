<!-- doc-type: decision | status: accepted -->
# ADR-0032 — Lume como projeto pessoal e produto real, com o MVP tratado como fase histórica

## Status

ACEITA — 2026-11-26, por decisão explícita do operador na missão overnight iniciada em 2026-11-26. A origem escolar e o MVP permanecem na rastreabilidade histórica, mas deixam de definir identidade, afiliação ou teto de escopo vigente.

## Contexto

O projeto começou vinculado a uma demanda escolar e a uma especificação de MVP. A base atual já executa importação/preservação, análise EVTX, detecção, timeline, NIST, entregáveis assinados, custódia e interface nativa. O operador decidiu transformá-la em um projeto pessoal de utilidade real chamado **Lume**, sem vínculo vigente com SENAI, SESI, escola, banca ou empresa parceira. Também autorizou melhorias além do antigo MVP e exigiu correções objetivas de usabilidade, testes e design.

A demanda original, os tickets e as evidências continuam úteis para rastreabilidade, mas não podem ser reescritos para apagar seu contexto. Ao mesmo tempo, manter esses documentos como autoridade de negócio vigente impediria a evolução solicitada.

## Decisão

### D-1 — Nome e identidade vigente

O produto passa a se chamar **Lume**. README, interface, documentação corrente e demonstrações usam Lume e descrevem uma ferramenta pessoal de análise forense local. Não há afiliação escolar vigente. Menções históricas em ADRs, evidências, changelog e fontes originais permanecem contextualizadas, não apagadas.

A especificação canônica e sua cópia raiz passam a usar identidade Lume e registram a origem escolar somente como histórico. O checkout será movido para `/mnt/hd/projetos/lume` após validação; caminhos dentro do projeto permanecem relativos.

### D-2 — MVP e fases anteriores são histórico

MVP, Fase 0, Fase 1 e demais fases anteriores descrevem a linha do tempo de construção, não uma limitação do produto atual. Novos trabalhos são priorizados por utilidade, risco e evidência, não pela necessidade de satisfazer uma banca ou concluir um MVP.

Requisitos e IDs existentes (`RF-*`, `F1-*`, `EVD-*`, `WVR-*`) permanecem estáveis para não quebrar rastreabilidade. Estados históricos não são promovidos retroativamente, e pendências externas reais continuam pendentes.

### D-3 — Autoridade de negócio vigente

Requisitos explícitos do operador para Lume, formalizados nesta ADR e na especificação corrente, passam a orientar o produto. A demanda escolar original deixa de ocupar precedência vigente e permanece como fonte histórica de requisitos incorporados. Novos requisitos e mudanças de arquitetura continuam exigindo documentação e validação proporcionais.

Nenhuma funcionalidade passa a existir apenas porque esta ADR autoriza evolução. Cada fatia precisa de implementação, testes e critérios de aceite próprios.

### D-4 — Compatibilidade técnica e de dados

Nesta etapa, `dfir-app`, `dfir-engine`, `dfir-protocol`, variáveis `DFIR_*`, alvos de log e caminhos de dados existentes são identificadores técnicos de compatibilidade, não marca visível. Eles não serão trocados globalmente sem uma migração separada que prove compatibilidade de dados, automação, atualização e rollback.

O rebrand não altera o formato do banco, o protocolo, a audit chain ou evidências já preservadas. Não há migração destrutiva nem mudança obrigatória de `data_root`.

### D-5 — Evolução técnica priorizada

As primeiras frentes Lume são:

1. corrigir defeitos objetivos de UX, acessibilidade, animações e utilidade da custódia;
2. ampliar eficácia de testes com mutação, cobertura, fuzzing e benchmarks;
3. avaliar/importar JSONL não confiável por decisão específica, com limites e fuzzing, sem reabrir CSV/rede implicitamente;
4. manter interface nativa e engine separado enquanto não houver evidência que justifique outra decisão.

Uma mudança de framework é permitida somente por ADR posterior, com protótipo e evidência de ganho superior ao risco; não é consequência do rebrand.

## Consequências

A documentação corrente deixa de apresentar o projeto como entrega escolar ou MVP. Documentos históricos continuam disponíveis e não devem ser citados como afiliação vigente. A equipe de desenvolvimento pode implementar funções além do antigo escopo, mas não herda `VERIFIED` nem `ACCEPTED` para elas.

A renomeação de apresentação não quebra binários, dados ou scripts por conveniência estética. A mudança física do diretório exige uma verificação posterior de Git/Cargo/just/Bacon/cache no novo caminho.

## Supersedes

- A autoridade vigente da demanda escolar original e a classificação de MVP como teto de escopo, somente para trabalho atual e futuro.
- Não altera o conteúdo histórico nem as decisões criptográficas, de contenção, persistência ou protocolo das ADRs anteriores.

## Superseded-by

Nenhum até esta decisão.

## Evidência

- Decisão explícita do operador na missão overnight de 2026-11-26.
- Implementação documental, renomeação do checkout e gates serão registrados somente após execução. Esta ADR não antecipa conclusão dessas etapas.
