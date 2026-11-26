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

## Revisão profissional de 2026-11-26

As revisões [Detecção Windows e YARA-X](research/WINDOWS_DETECTION_REVIEW.md) e [Workflows profissionais](research/PROFESSIONAL_WORKFLOW_REVIEW.md) usaram Exa, Firecrawl e fontes oficiais. Elas são pesquisa derivada, não novos requisitos.

- **P0:** demonstrar o workflow atual com corpus público representativo, lacunas de fonte explícitas, aceite humano e plataformas pendentes antes de alegar prontidão profissional geral.
- **P1:** priorizar interoperabilidade delimitada por casos reais. Sigma, saídas Plaso/KAPE/Zeek/Hayabusa e detecção sobre JSONL exigem esquema, fixtures, perdas e ADR próprios. Compartilhar a extensão `.jsonl` não é compatibilidade.
- **P1 de workflow:** avaliar uma timeline cronológica agregada pelas evidências de um incidente e uma exportação de eventos filtrados em formato legível por máquina. São lacunas confirmadas pela revisão do repositório, mas ainda não implementadas nem automaticamente autorizadas. Contratos, redação, paginação e escopo exigem decisão própria e ADR quando aplicável.
- **P2:** agentes de frota, servidores colaborativos, suíte de disco e engine de rede continuam fora da prioridade do produto pessoal local.
- **YARA-X:** permanece embutido como complemento de assinaturas no artefato original. As 12 execuções públicas não tiveram match YARA, mas sete eventos e quatro regras não justificam remoção nem provam utilidade ampla. Reavaliar build/opcionalidade somente com corpus e medições de custo representativos.

## Restrições permanentes

- Execução local, offline e sem telemetria remota.
- Evidência e saída do engine tratadas como não confiáveis.
- Nenhum truncamento silencioso, perda de auditabilidade ou aceite retroativo.
- Compatibilidade de dados e automação preservada até migração explícita.
- Windows, outras arquiteturas, incidente real e revisão humana não são promovidos sem execução correspondente.

## Ordem de decisão

Correções reproduzíveis e regressões vêm antes de funções opcionais. O roadmap pode mudar por decisão explícita do operador ou evidência de risco/custo; mudanças arquiteturais continuam exigindo ADR.
