<!-- doc-type: reference | status: current -->
# Avaliação de interoperabilidade forense

## Escopo e recomendação

Esta avaliação compara Sigma, Plaso, KAPE, Zeek, Hayabusa e JSONL por caso de uso, esquema, perdas, prova de compatibilidade e gatilhos objetivos. Não implementa parser, conector, importador de regras ou ADR, não incorpora ferramentas e não certifica compatibilidade com versões externas.

**Recomendação:** preservar o envelope JSONL delimitado pela ADR-0033 e adiar parsers nativos e importação/exportação Sigma. O menor próximo passo candidato é uma avaliação executável de **uma única exportação JSONL de Hayabusa**, condicionada a uma amostra pública ou estritamente sintética, versão e opções de exportação identificadas. Essa avaliação não foi executada nesta lane e permanece **PENDING**.

Hayabusa não entra como componente, binário, ruleset, fixture obrigatória ou dependência. A ADR-0002 continua vigente. Avaliar um arquivo produzido externamente não equivale a incorporar a ferramenta nem a adotar suas regras.

## Fatos do contrato atual

A ADR-0033 aceita dois mapeamentos, e somente eles:

1. envelope Lume `{"timestamp":"RFC3339","data":{...}}`, com campos desconhecidos no envelope rejeitados;
2. objeto Windows JSON com `Event/System/TimeCreated/#attributes/SystemTime` RFC3339, preservando o objeto em `data`.

Cada linha física não vazia representa um evento. A linha determina `event_record_id` e `raw_reference=record:<linha>`, evitando depender de IDs duplicados da fonte. `source_type=JSONL` permanece explícito. Não há inferência de campos ausentes, nem aceitação implícita de arrays, batches, CSV ou formatos Zeek/Wireshark.

O engine aplica limites de linha e profundidade antes de desserializar. Erros de forma, timestamp, UTF-8, tamanho e profundidade são distintos. Mais de 64 linhas inválidas interrompe o job sem publicar resultado parcial; ausência de registros válidos também falha. Arquivo vazio produz aviso explícito, não falsa análise forense. A indexação é atômica.

Esses fatos demonstram compatibilidade com os mapeamentos testados do Lume, não compatibilidade universal com arquivos chamados `.jsonl` ou `.json`.

## Comparação por caso de uso e esquema

| Opção | Caso de uso dominante | Natureza do esquema | Perdas ou incompatibilidades a controlar | Situação recomendada |
|---|---|---|---|---|
| **Sigma** | Descrever regras de detecção compartilháveis | Regras, geralmente YAML, com `logsource`, seleções de campos, operadores e condições. Não é um esquema de eventos nem uma timeline. | Taxonomia e nomes de campos, modificadores, agregações/correlações, condições temporais, semântica de severidade/confiança e diferença entre regra e candidato confirmado. Uma tradução literal pode alterar o significado. | Adiar importação/exportação nativa. `RF-021` permanece na Fase 4. Reavaliar somente com necessidade de intercâmbio e prova semântica. |
| **Plaso** | Extrair e organizar eventos de múltiplos artefatos em uma timeline | Modelo e saídas de processamento próprios, dependentes de parser, formato e versão. Não há evidência de equivalência direta com o envelope Lume. | Identidade do artefato e do evento, timestamps e precisão, tipos de fonte, proveniência do parser, campos específicos e eventos sem equivalente no modelo atual. | Adiar parser específico. Considerar apenas uma exportação concreta quando houver necessidade e amostra reproduzível. |
| **KAPE** | Coletar artefatos e targets para triagem | Configuração e resultados de coleta/processamento, não um fluxo de eventos normalizado Lume. | Arquivos coletados não são automaticamente eventos; timestamps de filesystem não equivalem ao evento investigado; módulos podem gerar formatos diferentes. | Não tratar como formato de importação. Avaliar separadamente o parser do artefato coletado, se houver demanda real. |
| **Zeek** | Telemetria de rede e análise de protocolos | Logs orientados por tipo/protocolo, com campos diferentes entre `conn`, `dns`, `http` e demais fluxos. A forma linha a linha não define compatibilidade. | Ausência de campos Windows, múltiplos esquemas no mesmo produto, timestamps, IPs/portas/protocolos, IDs de conexão e preservação de dados não mapeados. A ADR-0033 não aceita Zeek implicitamente. | Adiar mapeamento nativo. Reavaliar somente com um caso de uso de rede, um tipo de log e uma versão definidos. |
| **Hayabusa** | Analisar EVTX com regras Sigma e apoiar triagem | Resultados podem ser exportados em formas JSON/JSONL, mas o perfil, os campos e a versão precisam ser confirmados para cada amostra. | Regra/severidade/confiança, referências ao evento original, IDs e timestamps, preservação do resultado analítico e distinção entre evento de origem e resultado da análise externa. | Menor candidato a spike de compatibilidade por compartilhar o domínio EVTX, sem adoção do produto ou das regras. Compatibilidade continua PENDING. |
| **JSONL** | Intercâmbio local simples, um valor JSON por linha | Framing, não esquema universal. O Lume aceita apenas os dois envelopes de ADR-0033. | Nome do arquivo não prova esquema; perda de campos desconhecidos, timestamps inválidos, IDs duplicados, batches, profundidade e linhas longas precisam falhar explicitamente. | Manter como fronteira mínima atual. Novos mapeamentos exigem decisão específica e prova de perdas. |

## Perdas que uma compatibilidade não pode ocultar

Uma importação aparentemente bem-sucedida não basta. Cada candidato precisa declarar, por campo e por evento:

- o que é preservado integralmente em `data`;
- o que é normalizado para campos estruturais;
- o que fica somente como metadado da ferramenta exportadora;
- o que não tem representação e é rejeitado;
- o que exigiria uma extensão de modelo e nova decisão de arquitetura.

Também deve distinguir:

1. **evento original**, como um registro EVTX ou Zeek;
2. **resultado analítico externo**, como um match de Hayabusa;
3. **evento normalizado Lume**, que entra na timeline;
4. **candidato/finding Lume**, que continua exigindo revisão do analista.

Importar um match externo como se fosse um evento bruto, ou como um finding confirmado, alteraria sua proveniência e sua força probatória. Nenhuma dessas conversões é autorizada por esta avaliação.

## Prova de compatibilidade exigida

Cada spike deve ser reproduzível e sanitizado, registrando pelo menos:

| Controle | Pós-condição mínima |
|---|---|
| Identidade externa | Ferramenta, versão, sistema, opções de exportação e documentação do esquema identificados. Ausência desses dados impede generalização. |
| Amostra e hashes | Entrada pública/sintética e exportação com SHA-256, sem dados de caso. O arquivo original permanece preservado. |
| Resultado esperado | Contagem de linhas, aceitos, rejeitados e avisos definidos antes da execução. Não usar apenas “importou sem erro”. |
| Tempo e identidade | RFC3339/offset, precisão, linha física, `event_record_id` e `raw_reference` verificados por casos concretos. IDs duplicados da fonte não podem colidir. |
| Mapa de campos e perdas | Campos preservados, normalizados, ignorados e rejeitados listados. Nenhum default inventado nem conversão silenciosa para `null`/objeto vazio. |
| Proveniência | Ferramenta exportadora e versão separadas da evidência original. O resultado externo não é rotulado como EVTX nem como finding Lume confirmado. |
| Fronteira hostil | JSON inválido, forma desconhecida, timestamp inválido, profundidade excessiva, linha longa e mais de 64 erros têm resultado explícito e sem publicação parcial. |
| Operação offline | Nenhum download, conector ou serviço em runtime. A análise usa somente arquivos locais já preservados. |
| Reprodutibilidade | Mesma entrada e contrato produzem a mesma contagem e ordenamento, com logs e diagnósticos identificados. |

Não existe nessa lane amostra de Plaso, KAPE, Zeek ou Hayabusa nem execução dessa matriz. Todas as compatibilidades externas específicas ficam **PENDING**.

## Menor próximo passo: spike Hayabusa condicionado

Hayabusa é o menor candidato porque o domínio EVTX é próximo do fluxo atual e uma exportação local pode ser avaliada sem adicionar runtime. O spike recomendado deve responder apenas: **uma exportação JSONL específica preserva eventos e resultados analíticos suficientes para justificar um mapeamento futuro?**

Antes de executar, devem existir:

1. amostra sintética ou pública e hash;
2. versão e comando de exportação, sem incluir a ferramenta no produto;
3. documentação do esquema usado por essa versão;
4. classificação prévia de cada linha como evento original ou resultado analítico;
5. resultado esperado e critério explícito de parada.

O spike deve ser interrompido sem nova implementação se:

- o arquivo não corresponder a nenhum dos dois envelopes atuais;
- os campos necessários à proveniência não forem estáveis ou estiverem ausentes;
- a conversão exigir inventar timestamps, IDs ou confiança;
- o valor funcional sobre o fluxo EVTX já existente não for demonstrado.

Nesse caso, a decisão permanece **adiar**. Se houver ganho demonstrado, qualquer novo mapeamento ou tipo de resultado analítico exige decisão arquitetural e testes próprios posteriores, não decorre automaticamente deste documento.

## Gatilhos para outras reavaliações

- **Sigma:** necessidade concreta de trocar regras, taxonomia de campos e suíte de equivalência semântica com positivos, negativos, modificadores e condições usados pelo ruleset candidato.
- **Plaso:** necessidade de uma saída específica, com parser/versão e correspondência de timestamps, identidade e proveniência demonstrados.
- **KAPE:** demanda por um artefato coletado específico; avaliar esse artefato, não tratar KAPE como envelope de eventos.
- **Zeek:** caso de uso de rede e um único tipo de log/versionamento definidos, com mapa para IPs, protocolo, IDs e campos não suportados.
- **Novos formatos JSONL:** esquema versionado, perdas documentadas e controles da ADR-0033 verdes sem aceitação implícita de formas desconhecidas.

## Pendências e não objetivos

- Compatibilidade executável com exports de terceiros: **PENDING**.
- Amostras e resultados esperados por ferramenta/versão: **PENDING**.
- Spike Hayabusa e decisão posterior sobre eventual mapeamento: **PENDING**.
- Importação/exportação Sigma, parsers nativos Plaso/KAPE/Zeek e conectores: adiados.
- Aceite humano de qualquer nova interoperabilidade: **PENDING-HUMAN**.

Nenhuma dependência, ferramenta externa, ruleset, serviço, requisito ou ADR foi adicionado por esta avaliação. Não se declara compatibilidade, cobertura de mercado, remoção de capacidade ou release.

## Referências

- ADR-0033: contrato JSONL delimitado, falhas explícitas, proveniência e evidência existente.
- ADR-0018 D-3: Sigma na Fase 4 e regras internas pequenas sobre eventos normalizados.
- ADR-0002: Hayabusa e Chainsaw rejeitados como componentes do produto.
- ADR-0025: evento normalizado, candidatos e escopo de detecção.
