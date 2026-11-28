# Auditoria do Lume Workbench

⚠️ DEGRADED: single-context (o contrato overnight reserva workers a implementação, não a reviewers ou auditors)

Data: 2026-11-28. Escopo: mockup React em `design/lume-workbench`, comparado ao produto Rust atual e ao roadmap. Esta é uma nova avaliação, não uma confirmação do antigo `disposition: ship`.

## Método e limites

- Leitura de `PRODUCT.md`, `DESIGN.md`, `TAURI_HANDOFF.md`, `docs/LUME_ROADMAP.md`, `docs/NATIVE_UI_ARCHITECTURE.md` e das implementações React/Rust.
- Inspeção das três capturas existentes, seguida de auditoria viva com MCP Playwright 0.0.86 e Chromium.
- Medidas em 1440×960 e 720×900, snapshot de acessibilidade e fluxos de histórico e plano de resposta.
- Dados inteiramente sintéticos. Nenhum caso real, banco operacional ou segredo foi aberto.
- Axe, detector final, contraste dos novos temas e testes nativos ainda não foram executados nesta rodada. Eles pertencem às etapas posteriores.
- Aceite estético humano, leitor de tela real, dispositivos físicos e compatibilidade WebKitGTK continuam pendentes.

## Veredito

A base é específica do Lume e visualmente disciplinada. A route spine, a proximidade entre evento e fonte, a linguagem DEMO e a exigência de confirmação humana impedem que ela vire um dashboard intercambiável. O problema não é falta de identidade. É a distância entre um bom desktop de demonstração e um fluxo confiável em diferentes contextos.

A pontuação estimada é **24/40, Acceptable**. Não deve ser comparada a uma suposta nota anterior: esta é a primeira pontuação registrada nesta auditoria.

| # | Heurística | Nota | Evidência principal |
|---|---|---:|---|
| 1 | Visibilidade de estado | 3 | DEMO, seleção, toasts e estados são claros. Não há progresso real de jobs neste mockup. |
| 2 | Correspondência com o mundo real | 3 | Vocabulário DFIR é adequado. Siglas e estados exigem mais orientação para um usuário comum. |
| 3 | Controle e liberdade | 2 | Escape funciona, mas Voltar quebra, saved views não podem ser gerenciadas e resposta perde edições. |
| 4 | Consistência e padrões | 3 | Componentes são coesos. Filtro tem dois comportamentos de aplicação e mobile muda a navegação sem nomes. |
| 5 | Prevenção de erros | 2 | Motivo de decisão é obrigatório. Filtro inválido apaga o resultado anterior e exports não têm confirmação de escopo vazio. |
| 6 | Reconhecimento, não memória | 2 | Comandos e bookmarks ajudam. Ícones móveis ficam sem nome e oito destinos aparecem no mesmo nível. |
| 7 | Flexibilidade e eficiência | 3 | Ctrl+K, densidade e vistas salvas existem. Faltam agrupamento, navegação entre eventos e ações sobre conjuntos. |
| 8 | Estética e minimalismo | 3 | Não há decoração gratuita. Rajadas repetidas e metadados muito pequenos prejudicam a varredura. |
| 9 | Recuperação de erros | 2 | Erros nomeiam o campo, mas descartam o último resultado válido e não preservam sempre o trabalho. |
| 10 | Ajuda e documentação | 2 | Há exemplos e limitações. Falta ajuda contextual para sintaxe, atalhos e próximos passos. |
| **Total** | | **24/40** | **Acceptable, melhorias significativas antes do uso feliz** |

## Carga cognitiva

Quatro dos oito checks falham, nível alto pela rubrica:

- **Chunking:** dez falhas de logon quase idênticas ocupam a região mais valiosa sem oferecer uma leitura agregada.
- **Escolhas mínimas:** oito destinos de navegação têm a mesma hierarquia, acima do teto recomendado para uma decisão não agrupada.
- **Memória de trabalho:** no mobile, o usuário seleciona um evento e precisa atravessar a tabela para encontrar seus detalhes.
- **Revelação progressiva:** candidatos apresentam todos os campos e ações de uma vez, inclusive quando não são o foco da revisão.

Passam: foco principal, agrupamento visual, hierarquia e uma decisão principal por região.

## O que deve ser preservado

1. **Chronology first.** A cronologia é o mecanismo de trabalho, não um gráfico ornamental.
2. **Fonte ao lado da decisão.** Evidência, parser, record ID e candidatos relacionados permanecem ligados.
3. **Observação não é conclusão.** Candidatos continuam exigindo interpretação e motivo do analista.
4. **Densidade sem cartões flutuantes.** Bordas, alinhamento e espaço organizam o trabalho sem bento, glow ou dashboard filler.
5. **DEMO explícito.** Fixtures e ações locais nunca se apresentam como custódia ou verificação criptográfica real.

## Findings priorizados

### P1: a navegação móvel perde todos os nomes acessíveis

**Evidência:** em 720×900, os oito links aparecem como `link` sem nome no snapshot. `innerText`, `aria-label` e `title` são vazios ou nulos.

**Para o analista:** destinos frequentes ficam dependentes da memorização de ícones. Para leitor de tela e controle por voz, a navegação deixa de ser identificável.

**Para uma pessoa comum:** uma fileira de símbolos sem texto não explica o que acontece ao tocar.

**Correção:** `aria-label` e `title` em todo link, texto visualmente oculto de forma acessível no rail, navegação inferior nomeada no phone e menu textual para os destinos secundários.

**Teste:** oito nomes distintos em desktop, tablet e phone, mais axe nos quatro temas.

### P1: o mobile é uma tabela desktop comprimida, não um fluxo próprio

**Evidência:** overflow interno de 148 px, 19 linhas antes do inspector e inspector iniciando em `y=1356.5` numa área visível de 826 px.

**Para o analista:** selecionar e comparar evento, fonte e candidato exige scroll horizontal e vertical. O contexto se perde.

**Para uma pessoa comum:** tocar numa linha parece não produzir resultado porque os detalhes ficam muito abaixo.

**Correção:** eventos como lista compacta no phone, detalhes em sheet com foco e Escape, quatro destinos principais na barra inferior e Menu para os demais. Tablet mantém master-detail, sem impor o padrão de phone.

**Teste:** nenhum overflow de página ou da lista, detalhes visíveis após seleção, alvos de 44 px, retorno de foco e último evento alcançável.

### P1: Voltar e deep links mudam a URL sem mudar a tela

**Evidência:** após Timeline > Evidências > Timeline > Voltar, a URL é `#/evidence` e o heading continua `Timeline de eventos`.

**Para o analista:** links compartilháveis e histórico deixam de ser uma fonte confiável de contexto.

**Para uma pessoa comum:** Voltar parece quebrado.

**Correção:** uma única função de resolução de rota alimenta estado inicial e `hashchange`. A escrita de hash não deve criar loop ou entrada duplicada.

**Teste:** Voltar, Avançar, carga direta de cada hash e hash desconhecido com fallback para Timeline.

### P1: edições do plano de resposta são descartadas

**Evidência:** `IN_PROGRESS` vira `VERIFIED`, mas retorna a `IN_PROGRESS` depois de Timeline > Resposta.

**Para o analista:** perda silenciosa de trabalho destrói confiança, mesmo numa demonstração.

**Para uma pessoa comum:** a interface confirma uma ação e depois a desfaz sem explicação.

**Correção:** elevar o estado ao shell e usar persistência DEMO versionada. Em produção, o mesmo contrato chamará comando Rust e só confirmará após sucesso.

**Teste:** ida e volta, reload, erro de escrita simulado e preservação do valor anterior em falha.

### P2: dados recorrentes são pequenos demais para leitura prolongada

**Evidência:** tabela 12 px, cabeçalho e metadados 11 px, badges 10 px.

**Para o analista:** horários, IDs e severidade exigem esforço visual durante sessões longas. Para uma pessoa comum, badges parecem ruído.

**Correção:** tabela 13 px, labels 12 px, badges 11 px, linha compacta em torno de 36 px e confortável em torno de 46 px. Não usar fluid type em controles de produto.

**Teste:** medidas computadas, zoom de texto, truncamento e ausência de colisão em 1024, 1280 e 1440 px.

### P2: o filtro mistura rascunho e estado aplicado

**Evidência estática:** canal e gravidade alteram `visible` imediatamente; o texto só entra após Aplicar. Um filtro inválido retorna zero eventos e também mostra o estado genérico de vazio.

**Para o analista:** não há um escopo estável para comparar ou exportar. Para uma pessoa comum, o botão Aplicar parece opcional.

**Correção:** três estados explícitos de filtro: rascunho, aplicado válido e último válido preservado sob erro. O resumo de resultados identifica o escopo aplicado.

**Teste:** mudança de select sem Aplicar não altera resultados, erro preserva a última lista válida e Limpar restaura o conjunto.

### P2: revisar candidato não leva ao candidato relacionado

**Evidência estática:** o botão do inspector apenas navega para a lista inteira de Detecções.

**Para o analista:** o caminho evento > hipótese perde o foco exatamente na decisão de maior risco. Para uma pessoa comum, é preciso procurar de novo.

**Correção:** rota com `candidate` selecionado, destaque e scroll ao cartão, lista filtrável por situação e retorno ao evento de origem.

**Teste:** `record:420` abre `cand-auth-002`, não o primeiro candidato da lista.

### P2: rajadas repetidas ocupam a região principal

**Evidência:** dez linhas de falha de logon com a mesma descrição.

**Para o analista:** o padrão da rajada é relevante, mas dez linhas escondem a transição para o sucesso. Para uma pessoa comum, a repetição parece conteúdo duplicado.

**Correção:** agrupamento opcional de sequências equivalentes, com contagem, intervalo, maior severidade e expansão acessível. Exportação mantém todos os eventos, nunca só o resumo visual.

**Teste:** dez eventos viram um grupo, Expandir revela os dez, filtro pode quebrar o grupo e exportar preserva os registros originais.

## Gaps entre mockup, produto atual e roadmap

| Área | Estado real no repositório | Mockup | Decisão para o redesign e o port |
|---|---|---|---|
| Seleção de incidente | Incidentes podem ser carregados, criados, excluídos e têm muitas áreas de análise | Um único incidente DEMO fixo no header | Manter contexto visível e transformar o incidente em seletor real quando houver backend. Não fingir troca no mockup. |
| Importação e análise | EVTX, JSONL limitado, YARA, jobs e cancelamento existem | Aviso correto de ausência de backend | A shell Tauri deve começar por leitura real e um vertical slice. Botões sem comando continuam fora da UI integrada. |
| Timeline | SQLite, paginação, filtros estruturados e cache de páginas existem | 19 fixtures renderizadas de uma vez | Separar `TimelineQuery`, página e seleção. Virtualização só com benchmark e dados grandes. |
| Timeline agregada | Recomendação P1 de workflow, ainda não implementada | Já mistura EVTX e JSONL na mesma sequência DEMO | Tratar como proposta de UX, não claim de produção. O contrato deve aceitar várias evidências sem inventar compatibilidade. |
| Custódia | Verificação real existe no serviço e na GUI | Estado DEMO verificado, corretamente rotulado | IPC deve distinguir `Verified`, `Tampered`, `Pending` e `Failed`. Nunca mapear falha para íntegro. |
| Detecções | Candidatos, confirmação, rejeição, ATT&CK, IOCs e limitações existem | Decisões locais sem persistência entre reloads | Preservar motivo e regras no backend. Deep link evento > candidato é prioridade de workflow. |
| Resposta | Plano de fortalecimento com pré/pós-condição, fonte e confiança existe | Quatro itens simplificados e estado local que se perde | Não reduzir o modelo de produção ao select atual. A UI final precisa estados de save, retry e erro. |
| Relatórios | Cinco documentos, manifest, redaction, hashes e assinatura existem | Quatro prévias textuais DEMO | Manter formato real explícito. Integração deve chamar o serviço, não gerar texto com extensão trocada. |
| Auditoria | Cadeia e custódia verificáveis | Lista DEMO e botão informativo | Verificação assíncrona real deve mostrar running, resultado específico e erro sem apagar o histórico. |
| NIST, lacunas e linhagem | Áreas reais na GUI atual | Apenas uma lacuna Sysmon resumida na visão geral | Não colocar 13 abas na rail. Agrupar em contexto do incidente e criar rotas futuras com navegação real. |
| Exportação filtrada legível por máquina | Recomendação de roadmap | JSON das fixtures visíveis | Preservar o vertical slice e declarar esquema, escopo e origem. Sem paginação invisível ou truncamento silencioso. |
| Interoperabilidade Sigma/Plaso/KAPE/Zeek/Hayabusa | Pesquisa P1, não escopo implementado | Não apresentada | Não criar ícones ou menus de integrações inexistentes. |
| Operação offline | Requisito permanente | Sem recursos externos no baseline | CSP restrita, fonts locais, nenhum CDN ou telemetria. Medir novamente no build Tauri. |
| Plataformas | Linux local validado em outras evidências, Windows e ARM não promovidos | Chromium apenas | Nenhum claim de compatibilidade nativa até executar cada target. |

## Personas e sinais de alerta

### Alex, analista experiente

O fluxo de filtro e Ctrl+K é útil, mas a rajada repetida e a falta de agrupamento atrasam a leitura. O salto do evento para a lista inteira de candidatos quebra continuidade. A ausência de atalhos para próximo/anterior evento limita a eficiência, sem justificar atalhos inventados para ações que não existem.

### Jordan, primeira experiência em DFIR

O aviso DEMO e a distinção entre candidato e conclusão ajudam. Em contrapartida, ícones sem texto, siglas sem explicação e oito destinos no mesmo nível exigem conhecimento prévio. O phone não mostra onde os detalhes foram parar. Empty states devem ensinar a próxima ação real, não apenas dizer que não há dados.

### Sam, usuário de tecnologia assistiva

A falha dos links sem nome é bloqueadora de navegação compreensível. O foco visível e os diálogos nativos são uma boa base, mas é necessário testar a sheet, tabs por setas, feedback de clipboard, loading anunciado e zoom de 200%. Axe não substitui NVDA/Orca.

### Casey, usuário móvel distraído

Os alvos de 44 px passam, mas as ações principais ficam no topo e o inspector exige uma longa viagem. Uma interrupção durante Resposta perde a edição. A barra inferior e a persistência resolvem problemas reais, não preferências estéticas.

### Riley, testador de bordas

Voltar, reload, filtro inválido e perda de estado já revelam falhas. Ainda faltam textos longos, Unicode, milhares de eventos, filtros sem resultado, dados fora de ordem e respostas atrasadas de IPC. Esses casos entram no plano como testes, não como expectativa de funcionamento.

## Pequenas observações

- A confirmação de clipboard ocorre sem `await` e sem tratamento de rejeição. O toast pode afirmar sucesso falso.
- `loading` é selecionado manualmente e não representa uma operação real. Isso é adequado para fixture, mas deve ficar fora do build integrado.
- A lista de saved views pode crescer sem renomear, duplicar, excluir ou tratar nomes repetidos.
- Tabs têm `role=tab`, mas não implementam navegação por setas nem relação `aria-controls`/`tabpanel`.
- `tr` tem clique, enquanto a ação equivalente por teclado existe apenas no botão de descrição. A implementação final deve manter uma ação semântica clara e evitar eventos duplicados.
- A visão geral repete métricas que são verdadeiras apenas no fixture. No app integrado, cada número precisa de fonte e período explícitos.
- Não há animação funcional no CSS atual além do fallback reduced motion. Adicionar movimento não deve elevar o dial do produto: ele continua MOTION 1.

## Direção escolhida após a crítica

**Refinamento estrutural, não substituição do mundo visual.** O timetable forense continua. O foco passa a ser "uma mesa de passagem clara": a sequência é resumida quando há repetição, o evento abre sua proveniência sem trocar de contexto e cada destino secundário fica fora do caminho até ser necessário.

Dials permanentes: **ENERGY 1 / RHYTHM 1 / MOTION 1**.

Temas planejados: **Sinal** escuro, **Porcelana** claro, **Vento Áureo** herdado da GUI e **Alto contraste** para legibilidade reforçada. Cada tema altera superfície e seleção, nunca o significado de erro, aviso ou sucesso.

Motion planejado: 120 a 180 ms para tema, seleção, toast e diálogos. Transição de conteúdo usa no máximo opacidade e deslocamento de 4 px após ação do operador. Não há loop, entrada orquestrada, parallax ou animação de espera.

Questions skipped: execução overnight autônoma com delegação explícita de decisões; as dúvidas de gosto e aceite ficam registradas como `PENDING-HUMAN`.
