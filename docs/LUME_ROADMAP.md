<!-- doc-type: reference | status: current -->
# Roadmap vigente do Lume

## Natureza

Este roadmap orienta o produto pessoal Lume após a fase histórica de MVP. Ele registra prioridades, não estados `IMPLEMENTED`, `VERIFIED` ou `ACCEPTED`. Cada entrega exige implementação, testes e evidência próprios. A autoridade de identidade e escopo é a ADR-0032.

## Prioridades

1. **Confiabilidade da interface.** Corrigir layout compacto, avisos persistentes, flicker, animações, reduced motion e ações assíncronas. Validar geometria e comportamento determinístico antes de qualquer alegação visual.
2. **Inspeção útil.** Expor verificação de custódia com resultado explícito e manter contexto/ordenação consistentes entre telas.
3. **Eficácia de QA.** Reduzir mutantes sobreviventes relevantes, medir cobertura real, fuzzing de entradas não confiáveis e benchmarks reproduzíveis.
4. **Importação JSONL delimitada.** Avaliar e, se aprovada por ADR específica, implementar uma única modalidade JSONL com limite de bytes/profundidade, transação atômica, avisos, falha fechada e fuzzing. CSV e rede não são implicados.
5. **Operação diária.** Melhorar busca, filtragem, salvamento, comparação e revisão de análises com base em problemas reproduzidos e testes de workflow.
6. **Identidade e distribuição.** Concluir rebrand de apresentação, mover o checkout para `/mnt/hd/projetos/lume` e verificar Git/Cargo/just/Bacon/cache no novo caminho. Renomeações técnicas adicionais exigem migração própria.

## Restrições permanentes

- Execução local, offline e sem telemetria remota.
- Evidência e saída do engine tratadas como não confiáveis.
- Nenhum truncamento silencioso, perda de auditabilidade ou aceite retroativo.
- Compatibilidade de dados e automação preservada até migração explícita.
- Windows, outras arquiteturas, incidente real e revisão humana não são promovidos sem execução correspondente.

## Ordem de decisão

Correções reproduzíveis e regressões vêm antes de funções opcionais. O roadmap pode mudar por decisão explícita do operador ou evidência de risco/custo; mudanças arquiteturais continuam exigindo ADR.
