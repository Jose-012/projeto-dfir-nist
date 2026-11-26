<!-- doc-type: research | status: current -->
# Revisão de detecção Windows e utilidade do YARA-X

Data da revisão e dos acessos: 2026-11-26.

## Escopo e método

Este documento é pesquisa derivada. Ele compara o Lume com ferramentas públicas estabelecidas e registra uma medição local reproduzível. Não cria requisito, ADR, aceite de release nem alegação de paridade. Recursos de terceiros só entram no produto por decisão explícita e pelo processo de autoridade do projeto.

Fontes externas foram descobertas com Exa e lidas com Exa e Firecrawl, além dos READMEs oficiais acessados diretamente. Resultados não oficiais retornados pelas buscas foram descartados. Nenhum dado de caso foi enviado. `REPO-FACT` descreve o checkout atual. `EXTERNAL-FACT` descreve a fonte citada. `INFERENCE` identifica recomendação do mantenedor, não fato normativo.

## Linha de base do Lume

- **REPO-FACT:** `engine/src/detect.rs` e `docs/DETECTION_RULES.md` contêm 19 regras EVTX versionadas. Elas produzem candidatos com referências e limitações, não achados automáticos. A confiança automática máxima é MEDIUM.
- **REPO-FACT:** `engine/rules/dfir_mvp_ruleset.yar` contém quatro regras próprias: EICAR, PowerShell codificado com bloco Base64 longo, palavras de nota de resgate e referências a comandos Mimikatz. Não é um ruleset antimalware ou Sigma de cobertura geral.
- **REPO-FACT:** `EVTX_TIMELINE` e `EVTX_DETECTION` interpretam eventos. `YARA_SCAN` varre os bytes do arquivo com regras textuais e binárias. `JSONL_TIMELINE` importa evento Windows JSON ou envelope estrito `{timestamp,data}`, mas não executa automaticamente o catálogo `EVTX_DETECTION` sobre JSONL.
- **REPO-FACT:** a interface agora apresenta YARA como assinatura do arquivo original e indício para revisão. O resultado distingue `ruleset_min_engine_version = yara-x 1.20.0` de `engine_version = yara-x 1.22.1`. O alias legado `engine_compatibility` conserva a versão mínima.

## Comparação com ferramentas públicas

| Ferramenta | EXTERNAL-FACT da fonte oficial | Diferença relevante para o Lume |
|---|---|---|
| Hayabusa [1] | Gerador Rust de timeline forense e threat hunting para logs Windows. O projeto declara suporte Sigma, inclusive regras de correlação v2. | O Lume tem workflow local de revisão e custódia, mas seu catálogo próprio de 19 regras não oferece a amplitude nem a compatibilidade Sigma declarada pelo Hayabusa. |
| Chainsaw [2] | Busca e hunting em artefatos Windows com Sigma e regras Chainsaw. Também documenta MFT, Shimcache, Amcache, SRUM, registry/ESE e saídas CSV/JSON. | O Lume não cobre esses artefatos nem regex/busca Sigma equivalente. Comparar apenas EVTX esconde essa diferença de escopo. |
| Sigma [3] | Formato genérico de assinaturas para logs, com especificações de regras, correlação, filtros, modificadores, tags e taxonomia. | Sigma é um formato e ecossistema, não um engine único. Aceitar YAML não basta: campos, modificadores, agregações, falsos positivos e construções não suportadas precisam de contrato explícito. |
| EvtxECmd [4] | Converte EVTX para layout padronizado, aplica mapas de EventData e exporta CSV, JSON e XML. A fonte também documenta logs em uso e VSS no Windows. | O Lume prioriza evento normalizado e workflow local, não o amplo catálogo de mapas e exports do EvtxECmd. Aquisição de logs em uso/VSS não existe no Lume. |
| YARA-X [5] | Ferramenta de pattern matching baseada em padrões textuais ou binários e condições booleanas. | YARA-X não interpreta semanticamente Event ID, conta, origem ou sequência temporal. É complementar ao parser, não substituto da timeline ou das regras EVTX. |

Não foi feita instalação, benchmark comparativo ou execução dessas ferramentas. A tabela compara capacidades documentadas, não qualidade, precisão ou desempenho relativo.

## Limites de compatibilidade e intercâmbio

- **EXTERNAL-FACT:** a documentação do Hayabusa lista as correlações Sigma 2.0.0 `event_count`, `value_count`, `temporal` e `temporal_ordered`, mas declara `value_sum`, `value_avg` e `value_percentile` de Sigma 2.1.0 como ainda não suportadas [6]. O mesmo projeto recomenda passar regras Sigma por seu conversor para acrescentar Channel/Event ID e mapear campos, reduzindo falsos positivos [7]. Logo, a frase geral "suporte Sigma" do README não significa aceitação universal de toda regra.
- **EXTERNAL-FACT:** a especificação Sigma 2.1.0 exige erro quando uma construção obrigatória não é suportada pelo backend e recomenda aviso para restrições que possam mudar o sentido ou gerar falsos positivos/negativos [8]. Essa é a régua adequada para qualquer adaptador futuro do Lume.
- **EXTERNAL-FACT:** Hayabusa exporta CSV, JSON e JSONL [9]. **INFERENCE:** essa extensão não torna sua saída automaticamente compatível com o JSONL estrito do Lume. É necessário comparar esquema, campos, timezone e perdas antes de prometer intercâmbio.

## Medição reproduzível de utilidade

### Material e execução

Foram usados os dois EVTX públicos já registrados em `EVD-052`, sem dados de caso:

| Dataset lógico | SHA-256 | Bytes |
|---|---|---:|
| credential | `54ff62eff26af588782e066b7b3b1b952bc83e1b75a84d81f9492e654cb5c319` | 69.632 |
| lateral | `af758eb492b6d5ab6665f7e4c44b31490f57be78c37dc0a8b1da714bb0d3d458` | 69.632 |

O harness `scripts/qa/yara_utility_harness.py` chamou `target/debug/dfir-engine` diretamente, um processo novo por requisição, com `DFIR_ENGINE_SANDBOX=off` e raiz de entrada delimitada. Não passou pelo app, banco ou supervisor. Para reproduzir, coloque os dois EVTX públicos com os nomes lógicos acima em uma pasta externa e execute:

```bash
cargo build --locked -p dfir-engine --bin dfir-engine
python3 scripts/qa/yara_utility_harness.py \
  --engine target/debug/dfir-engine \
  --datasets "$PUBLIC_DATASETS" \
  --output "$JCODE_SCRATCH_DIR/yara-utility.json"
```

Os JSONL/texto derivados contêm dados dos datasets públicos e devem permanecer fora do repositório. Cada EVTX gerou duas representações derivadas:

1. JSONL de entrada com exatamente `timestamp` e `data` por evento.
2. Texto simples com identificador, timestamp e JSON de `data`, usado somente no `YARA_SCAN`.

O relatório guarda hashes, contagens, status e tempos, nunca conteúdo de eventos ou mensagens brutas. As 12 execuções terminaram com processo exit 0, um `RESULT COMPLETED`, zero erros de protocolo e zero linhas malformadas. O roundtrip EVTX -> JSONL -> eventos preservou contagem e todos os campos semânticos comparados, excluindo somente identidade da evidência/registro e o `source_type` intencionalmente diferente (`EVTX` versus `JSONL`).

### Resultados

Tempos são milissegundos de wall clock de uma única execução de processo debug, incluindo inicialização. Não são médias nem benchmark estatístico.

| Dataset | Representação e análise | Eventos | Candidatos | Regras YARA com match | Tempo (ms) |
|---|---|---:|---:|---:|---:|
| credential | EVTX timeline | 4 | 0 | 0 | 6,155 |
| credential | EVTX detecção | 0 | 1 (`R-CRED-001`) | 0 | 5,008 |
| credential | EVTX YARA | 0 | 0 | 0 | 29,663 |
| credential | JSONL timeline | 4 | 0 | 0 | 6,603 |
| credential | JSONL YARA | 0 | 0 | 0 | 33,496 |
| credential | texto YARA | 0 | 0 | 0 | 29,775 |
| lateral | EVTX timeline | 3 | 0 | 0 | 4,698 |
| lateral | EVTX detecção | 0 | 3 (`R-PERS-002`) | 0 | 4,416 |
| lateral | EVTX YARA | 0 | 0 | 0 | 33,897 |
| lateral | JSONL timeline | 3 | 0 | 0 | 4,576 |
| lateral | JSONL YARA | 0 | 0 | 0 | 29,413 |
| lateral | texto YARA | 0 | 0 | 0 | 29,344 |

Os scans YARA ficaram entre 29,344 e 33,897 ms, enquanto as demais análises ficaram entre 4,416 e 6,603 ms nesta amostra. Isso mede somente estes processos e arquivos. Não permite projetar desempenho em arquivos grandes, regras numerosas ou builds release.

### O que a amostra não prova

- Zero matches YARA não significa scanner quebrado, arquivo limpo ou regra sem valor exclusivo. Os testes positivos e negativos do ruleset são verificação separada.
- Sete eventos e quatro regras não medem recall, precisão, falsos positivos nem utilidade em incidente real.
- A amostra não compara Lume com Hayabusa/Chainsaw em execução e não testa regras externas, arquivos binários, memória ou notas de resgate.
- Sandbox `off` e chamada direta não reproduzem a contenção nem o custo do workflow supervisionado do app.

## Decisão de produto recomendada

**INFERENCE:** manter YARA-X embutido, por ora, como varredura complementar de assinaturas no artefato original. Não promovê-lo a motor principal de logs. Também não removê-lo ou torná-lo opcional com base apenas nesta amostra nula.

Essa decisão conserva a capacidade positiva já testada e evita uma mudança de build/supply chain sem medir seu benefício. Uma futura opção de compilação ou remoção exige medir tamanho, custo de build, superfície de dependências e utilidade em corpus representativo, além de ADR se mudar arquitetura ou escopo. Avaliação em incidente real continua `PENDING-HUMAN` e autorização separada.

## Lacunas priorizadas

### P0: honestidade e evidência do que já existe

1. Manter a matriz de 19 regras, dependências de auditoria e limitações sincronizada com o catálogo executável.
2. Para cada regra nova ou alterada, exigir positivo, negativo, variações de campo e casos benignos plausíveis. Não alegar cobertura ATT&CK/Sigma a partir de contagem de regras.
3. Preservar a distinção entre match bruto YARA, candidato EVTX e achado confirmado.
4. Construir corpus público maior e rotulado antes de afirmar precisão, recall ou paridade operacional.

### P1: decisões delimitadas por casos de uso

1. Avaliar um adaptador Sigma offline e curado somente se houver demanda concreta. Especificar subconjunto, mapeamento de campos, correlação, modificadores rejeitados, proveniência/licença e fixtures antes da implementação. Recursos obrigatórios não suportados devem falhar fechado, com avisos para perdas parciais. Requer ADR.
2. Priorizar parsers adicionais por evidências realmente usadas. MFT, registry, Shimcache, SRUM e logs em uso/VSS são capacidades de Chainsaw/EvtxECmd, não pendências automáticas do Lume.
3. Se detecção sobre JSONL for desejada, definir separadamente compatibilidade de campos, origem e candidatos. A importação atual não autoriza reutilizar silenciosamente `EVTX_DETECTION`.

### P2: não priorizar agora

1. Atualização remota automática de regras, marketplace ou importação irrestrita de rulesets.
2. Reimplementar ecossistemas Sigma/YARA externos ou perseguir paridade de contagem sem corpus e revisão humana.
3. Expandir para aquisição de endpoint, memória ou todos os artefatos Windows sem uma decisão de produto própria.

## Fontes oficiais

1. Yamato Security, Hayabusa, README: https://github.com/Yamato-Security/hayabusa e https://raw.githubusercontent.com/Yamato-Security/hayabusa/main/README.md
2. WithSecure Labs, Chainsaw, README: https://github.com/WithSecureLabs/chainsaw e https://raw.githubusercontent.com/WithSecureLabs/chainsaw/master/README.md
3. SigmaHQ, Sigma Specification, README: https://github.com/SigmaHQ/sigma-specification e https://raw.githubusercontent.com/SigmaHQ/sigma-specification/main/README.md
4. Eric Zimmerman, EvtxECmd, README: https://github.com/EricZimmerman/evtx e https://raw.githubusercontent.com/EricZimmerman/evtx/master/README.md
5. VirusTotal, YARA-X, README: https://github.com/VirusTotal/yara-x e https://raw.githubusercontent.com/VirusTotal/yara-x/main/README.md
6. Hayabusa, Detection Fields e correlações suportadas: https://yamato-security.github.io/hayabusa/rules/detection-fields/
7. Hayabusa, regras e conversão Sigma: https://yamato-security.github.io/hayabusa/rules/
8. SigmaHQ, especificação de correlação 2.1.0 e compatibilidade de backends: https://sigmahq.io/sigma-specification/specification/sigma-correlation-rules-specification.html
9. Hayabusa, comando `dfir-timeline` e formatos de saída: https://yamato-security.github.io/hayabusa/commands/dfir-timeline/

A busca web genérica foi bloqueada por anti-bot. Exa e Firecrawl foram usados para descoberta e validação das fontes oficiais acima, complementados por acesso direto aos READMEs. Não se afirma revisão exhaustiva das documentações ou das versões mais recentes.
