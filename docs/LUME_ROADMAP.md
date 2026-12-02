<!-- doc-type: reference | status: current -->
# Roadmap vigente do Lume

## Natureza

Este roadmap orienta o produto pessoal Lume após a fase histórica de MVP. Ele registra prioridades, não estados `IMPLEMENTED`, `VERIFIED` ou `ACCEPTED`. Cada entrega exige implementação, testes e evidência próprios. A autoridade de identidade e escopo é a ADR-0032.

## Prioridades

1. **Confiabilidade da interface.** Corrigir layout compacto, avisos persistentes, flicker, animações, reduced motion e ações assíncronas. O timer de toasts repetidos foi corrigido em `de0a005`, com controle Before/After e clean archive Playwright 80/80 em `EVD-078`; os demais pontos continuam abertos. Validar geometria e comportamento determinístico antes de qualquer alegação visual.
2. **Inspeção útil.** A verificação de custódia e a auditoria persistida estão integradas no Workbench e cobertas por `EVD-073`. A revisão de candidatos reais está integrada em `b05a2cd` e coberta por `EVD-079`. A prévia real E1–E5 está implementada na shell, sem gravação/exportação/assinatura, e `EVD-080` registra clean Rust 552 passed/2 skipped, Playwright 83/83, E2E 141/141 e o workflow AT-SPI com decisões persistidas, reinício e cinco previews. A vertical de Incidentes e análises reais está integrada em `d416167` e coberta por `EVD-081`, incluindo AT-SPI com seleção explícita, contagens de IPC e o quarto job no SQLite. Resposta real somente leitura está integrada e coberta por `EVD-082`, com 13 itens, oito domínios e duas leituras no AT-SPI. O aceite humano permanece pendente. Restam manter contexto/ordenação consistentes entre telas e obter aceite humano.
3. **Eficácia de QA.** Reduzir mutantes sobreviventes relevantes, medir cobertura real, fuzzing de entradas não confiáveis e benchmarks reproduzíveis. `docs/SEARCH_PARALLELISM_BENCHMARK.md` registra uma razão descritiva 1,404x para dois processos em réplicas independentes, sem promover otimização ou requisito de desempenho.
4. **Fechamento da importação JSONL.** A fatia delimitada da ADR-0033 está implementada e com E2E; restam aceite humano e validações externas. CSV, PCAP, rede e detecção automática sobre JSONL não são implicados e exigem decisão própria.
5. **Operação diária.** Melhorar busca, filtragem, salvamento, comparação e revisão de análises com base em problemas reproduzidos e testes de workflow.
6. **Identidade e distribuição.** O checkout já está em `/mnt/hd/projetos/lume`, com Git/Cargo/just e CI exercitados. O inventário de notices está integrado em `dc0e0c2`; `EVD-083` cobre o `.deb` local, inspeção, extração e AT-SPI sem overrides, sem promover release. Restam verificar Bacon/cache nesse caminho, concluir o rebrand residual de apresentação, revisar licenças/formas-fonte MPL e executar instalação normal/aceite humano antes de distribuição final. Renomeações técnicas adicionais exigem migração própria.
7. **Stack tipada e QA.** Strict adicional e Motion/Radix/shadcn local estão integrados e verificados por `EVD-075`. Router `64447c3`, Query `4b1821c` e Specta `f9372b9` estão verificados em clean archive por `EVD-076`. Biome 2.6.9 e Vitest 5.1.2 estão integrados em `49f94df`, a formatação/gates em `acae7e9` e o piso Node em `3854fa3`, verificados por `EVD-077`. Table não tem necessidade demonstrada sobre a paginação/filtragem backend atual; Virtual depende de benchmark e provas de foco, scroll e acessibilidade. Storybook 8 e `tauri-driver`/WebDriver/Selenium foram avaliados e diferidos em `docs/WORKBENCH_QA_DRIVERS.md`, com gatilhos objetivos; `pulldown-cmark =0.13.6` está integrado somente na shell para a prévia real, enquanto demais bibliotecas Rust dependem de cobertura ou benchmark; Zustand, oxlint, redb/fjall e catálogos visuais não são requisitos automáticos.

As avaliações `docs/WORKBENCH_REACT_UTILITY_EVALUATION.md` (`463e551`) e `docs/RUST_SEARCH_GRAPH_LIBRARIES.md` (`2b43320`) mantêm os utilitários já usados e diferem `cmdk`, painéis redimensionáveis, Zustand, `walkdir`, `ignore` e `petgraph`. `docs/WORKBENCH_TAURI_FILE_PLUGINS.md` (`66cef7c`) condiciona Dialog a uma fronteira Rust mínima e difere Fs; `docs/RUST_ARCHIVE_MEMORY_LIBRARIES.md` difere compressão/arquivos e mmap direto. A avaliação histórica de `cross` foi complementada pelo piloto opt-in de `EVD-084`, limitado a `dfir-protocol` em QEMU/Wine e sem promoção a CI, gate ou plataforma nativa. Todos têm gatilhos objetivos e não representam novas integrações, suporte de plataforma ou aceites.

## Decisões de escopo de 2026-12-02

- **Timeline agregada:** adiada por `docs/TIMELINE_AGGREGATION_EVALUATION.md`. A leitura atual por job permanece; uma união por evidência/incidente/global exige pergunta operacional concreta, identidade composta, snapshot/cursor estável, completude e prova de logs sanitizados.
- **Interoperabilidade:** `docs/INTEROPERABILITY_EVALUATION.md` mantém somente os dois envelopes JSONL da ADR-0033 e adia Sigma/parsers nativos. Um spike de uma única exportação Hayabusa só ocorre com amostra, versão, opções, esquema, perdas e resultado esperado identificados; não há incorporação de ferramenta ou regras.
- **YARA-X:** `docs/YARA_X_COST_EVALUATION.md` mantém YARA-X 1.22.1/Wasmtime 48.0.9, features mínimas e quatro regras curadas. Remoção ou substituição exige orçamento explícito, A/B controlado, paridade e revisão do valor funcional; o tamanho do pacote inteiro não isola essa dependência.
- **Distribuição:** `docs/DISTRIBUTION_LEGAL_REVIEW.md` fecha a revisão técnica desta etapa e separa validação local de distribuição futura. Source bundle MPL, cobertura de notices não MPL, pin do fallback frontend e revisão jurídica humana ficam vinculados à futura release, sem criar uma entrega pública agora.

Essas decisões encerram as avaliações, não criam implementações, compatibilidades, thresholds, estados `VERIFIED` ou aceites. Seus gatilhos condicionais não entram automaticamente no ciclo atual.

## Decisões de prioridade de 2026-11-26

Os achados das revisões profissionais já incorporados ao roadmap foram preservados nesta seção. Os relatórios temporários foram removidos pela ADR-0035; esta síntese não cria novos requisitos.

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
