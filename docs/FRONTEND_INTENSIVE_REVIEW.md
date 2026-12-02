<!-- doc-type: review | status: current -->
# Revisão intensiva do frontend Lume

> Revisão pontual de design, UX e QA. Este documento não altera requisitos, escopo, ADRs, RTM nem estados de release. Prioridades abaixo são triagem técnica, não compromissos de implementação.

## 1. Identidade e escopo

- **Data:** 2026-12-02.
- **Checkout:** `/mnt/hd/projetos/lume`.
- **HEAD revisado:** `b3dbd1b907fccf3b304b1f3c47ff56d8bbaaa418`.
- **Alvo:** `apps/lume-workbench`, React/TypeScript e assets locais da shell Tauri.
- **Superfícies:** oito rotas, temas, densidades, Timeline, Detecções, Favoritos, Comandos e Preferências.
- **Dados:** somente DEMO e fixtures IPC sintéticas. Nenhum dado de caso, nome de evidência real ou conteúdo de evento real foi usado.
- **Produto alterado:** não. A revisão produz achados e próximos passos, não correções.

## 2. Resultado executivo

| Classe | Resultado da triagem |
|---|---|
| Defeito de acessibilidade confirmado | **PB-01:** placeholders abaixo de 4,5:1 nos temas escuro, claro e dourado |
| Candidatos funcionais/UX reproduzidos | deep link inválido, Favoritos REAL por página, Comandos sem vazio, transição DEMO/REAL e Preferências com copy ambígua |
| Candidatos estáticos para triagem | filtro sem prévia, justificativa compartilhada, fila truncada, token `--text-muted` e navegação da paleta |
| Falsos positivos ou claims não sustentados | **PB-03/PB-04** após estabilização de tema e **PB-05** após habilitar os botões |
| Resultado condicional | **PB-06:** geometria interna medida, mas o veredito WCAG não é automático porque a linha inteira recebe clique |
| Aceite visual humano | **PENDING-HUMAN** |

O achado mais objetivo é o contraste dos placeholders. A suposta falha sistêmica dos botões e links no tema claro não se manteve quando a leitura foi feita depois da transição CSS. Ela não deve gerar uma correção de produto.

## 3. Método e isolamento

1. **Assessment A, design/UX:** revisão das heurísticas, jornada, carga cognitiva, personas e código. Seis capturas DEMO, uma por vez, e probes Chromium. Resultado: 29/40 no recorte DEMO, valor heurístico e não normativo.
2. **Assessment B, técnico:** detector `impeccable`, scans de URL, oito rotas, quatro temas, viewport desktop/mobile e probes de foco, contraste e geometria. Chromium apenas.
3. **Root:** leu A antes de B, revisou arquitetura/Motion, reproduziu cinco fluxos e executou um novo `pnpm build`. Os achados prioritários foram então medidos contra o `dist` reconstruído.
4. **Controle de transição:** uma primeira leitura imediata reproduziu cores antigas. Uma segunda leitura esperou 300 ms após cada troca de tema, acima da transição de 120 ms, e refutou PB-03/PB-04. As duas execuções ficaram preservadas.

### Limite de coordenação

Os artefatos A e B usados aqui vieram de sessões isoladas `session_badger_1796212060661_439e4f27912d8ba7` e `session_bear_1796212060785_f652bcec31e25078`, com escritas separadas e sem leitura cruzada durante a produção. As swarms externas `session_microbe_1796123452244_ee359812fc0e6e81` e `session_penguin_1796115066178_0d1c4a0ca9cf3ed1` foram contactadas para uma validação adicional, mas não deixaram `cross-report.md` ou `cross-validation.md`. Essa validação cross-swarm adicional não é reivindicada como evidência.

## 4. Achados confirmados ou reproduzidos

### FR-01 / PB-01, P1: contraste insuficiente de placeholders

**Status: reproduzido no build fresco.** O probe compôs a cor `::placeholder` sobre o fundo efetivo e calculou a razão WCAG para texto normal. O resultado não depende da leitura de tokens durante uma transição.

| Tema | Cor composta / fundo | Razão medida | Referência AA |
|---|---|---:|---:|
| Escuro | `rgb(94,106,111)` / `rgb(19,26,31)` | **3,15:1** | 4,5:1 |
| Claro | `rgb(163,169,161)` / `rgb(243,239,231)` | **2,09:1** | 4,5:1 |
| Dourado | `rgb(106,98,85)` / `rgb(28,26,23)` | **2,89:1** | 4,5:1 |
| Contraste | `rgb(128,128,128)` / `rgb(0,0,0)` | 5,32:1 | 4,5:1 |

O relatório B havia medido 3,2:1 no escuro. O controle root confirmou o valor e ampliou a cobertura para os demais temas. É um defeito de legibilidade de texto de entrada, não uma preferência estética. A correção ainda não foi implementada.

### FR-02 / R-01, P2: deep link inválido não é reconciliado

**Status: reproduzido em DEMO.** Abrir `#/timeline?event=not-present` conserva o parâmetro inválido na URL, não seleciona uma linha e mantém o inspetor do evento padrão `evt-420`. Não há mensagem de evento ausente. A URL, a seleção e o conteúdo exibido passam a representar estados diferentes.

### FR-03 / R-02, P2: Favoritos REAL depende da página IPC carregada

**Status: reproduzido com IPC sintética em modo REAL.** Um favorito da página 0 desaparece ao navegar para a página 200 e reaparece ao retornar. A view recebe somente `displayEvents`, isto é, a página atual, e aplica `events.filter(...)` em `TimelineView`. O armazenamento `lume-demo-bookmarks` também aceitou IDs DEMO e REAL no mesmo conjunto. O comportamento de coleção global de favoritos precisa ser decidido antes de uma correção. Este probe não é evidência de backend nativo.

### FR-04 / R-03, P2: pesquisa de Comandos sem estado vazio

**Status: reproduzido em DEMO.** Uma pesquisa sem correspondência deixa `.command-list` vazia, sem texto de “nenhum resultado”. O filtro é aplicado por `document.querySelectorAll` e `button.hidden` em `App.tsx`, sem renderizar um estado vazio. A mesma revisão estática não encontrou navegação por setas ou semântica combobox na paleta, ponto separado para triagem de teclado.

### FR-05 / R-05, P2: transição de status REAL começa em DEMO

**Status: reproduzido com `workbench_status` atrasado em 1.500 ms.** Antes da resposta, a interface mostra `DADOS SINTÉTICOS`. Depois, muda para `TIMELINE REAL · MODO MISTO`. O rótulo permanece explícito e não houve evidência de vazamento ou mistura silenciosa. O candidato é definir se o período de status desconhecido deve mostrar loading em vez de dados sintéticos, sem classificar o comportamento como falha de custódia.

## 5. Candidatos de UX e manutenção para triagem

Estes itens têm evidência de código ou de uma lane, mas não devem ser apresentados como requisitos novos ou como defeitos de igual severidade sem uma decisão de produto.

### FR-06 / A-01, P2: filtro exige commit sem prévia nem ensino de sintaxe

`TimelineView` mantém `query` separado de `appliedQuery` e só chama `validateFilter` no submit. Não há contagem ao digitar, indicação de como `event_id:4624` foi interpretado ou `aria-invalid` no campo quando o erro aparece em um `role="alert"` separado. A lane A reproduziu a jornada em DEMO. Candidato: validar/contar durante a edição e associar o diagnóstico ao campo, medindo antes se isso melhora a tarefa sem tornar a busca ruidosa.

### FR-07 / A-02, P2: uma justificativa alimenta decisões opostas

`DetectionsView` usa um único `textarea` para habilitar Confirmar e Rejeitar. A intenção de exigir motivo está implementada, mas o formulário não diferencia a evidência de confirmação da causa de rejeição. Candidato de qualidade da auditoria, não falha de autorização ou de persistência. A lane A classificou como P1. A triagem root reduz para P2 até observar impacto real na qualidade das decisões.

### FR-08 / A-03, P2: Overview mostra quatro de nove sem indicar o recorte

`SecondaryViews.tsx` usa `pending.slice(0, 4)` e cada linha tem um botão para Detecções, mas não há “4 de 9” nem link explícito para o restante. A métrica e o badge informam o total. Candidato: indicar o recorte ou oferecer acesso direto à fila completa. Não há evidência de perda dos cinco candidatos no destino Detecções.

### FR-09 / R-04, P3: “Aplicar e fechar” sugere transação inexistente

**Status: reproduzido em DEMO.** Porcelana é aplicada e persistida imediatamente ao escolher o radio. Escape fecha sem desfazer, embora o botão final diga “Aplicar e fechar”. É uma ambiguidade de copy/expectativa, não perda de dados nem falha de persistência. Decidir entre renomear o botão ou tornar o diálogo transacional.

### FR-10 / A-04, P3: excluir saved view não pede confirmação

`deleteActiveSavedView` remove a view salva de `localStorage` imediatamente. Isso é distinto de limpar o filtro, que é um estado descartável. Candidato limitado a confirmar a exclusão de uma view nomeada ou oferecer desfazer. Não se deve generalizar o achado para todo estado persistido sem um fluxo de perda demonstrado.

### FR-11, P3: `--text-muted` não está definido em `styles.css`

**Status: candidato estático.** `.pagination` usa `color: var(--text-muted)` em `styles.css:1505`, enquanto os tokens definidos são `--text` e `--muted`. `views.css` tem fallback para outras regras, mas essa declaração não tem fallback local. O efeito visual depende da herança e precisa de um probe antes de correção. Não foi promovido a defeito confirmado.

### FR-12 / PB-06, P2 condicional: alvo interno da Timeline mede 132×20 px

**Status: geometria reproduzida, veredito pendente.** No desktop, o botão `.row-select` mede 132×20 px dentro de uma linha de 820×32 px. A linha também tem `onClick={() => selectEvent(event)}` em `TimelineView.tsx`, e o clique do botão propaga para ela. Portanto, a área de ponteiro efetiva não é necessariamente apenas o retângulo interno. A leitura de WCAG 2.5.8 feita pela lane B não é aceita automaticamente como falha. Revisão manual deve separar tamanho do alvo de ponteiro, navegação por teclado da linha e o foco do botão antes de abrir mudança.

## 6. Claims rejeitados, reduzidos ou ainda não demonstrados

### PB-03/PB-04: contraste congelado no tema claro não se confirmou

**Classificação final: falso positivo de medição, não defeito do build fresco.** A leitura imediata de `dataset.theme` produziu `#edf2f3`/`#aab9bf` e razões 1,14:1/1,56:1. Esses valores eram cores da transição de 120 ms, não o estado estável. Depois de 300 ms, o mesmo build apresentou:

- `.topbar .button-secondary`: `rgb(37,49,45)` sobre `rgb(230,226,217)`, **10,44:1**.
- `.nav-link` inativo: `rgb(83,99,91)` sobre o mesmo fundo, **4,92:1**.
- `.nav-link` ativo em Overview: **10,33:1**.
- As oito rotas repetiram os valores estáveis de botão e link inativo.
- A fonte usa `color: var(--text)` e `color: var(--muted)`, que mudam nos quatro temas.

A hipótese de `dist` obsoleto não é mais necessária para explicar o resultado. Não se deve trocar esses tokens nem endurecer regras com base no Before.

### PB-05: ausência de foco nos botões de Detecções não se confirmou

**Classificação final: falso positivo.** No probe original, Confirmar e Rejeitar estavam desabilitados porque o motivo era vazio, e `focusedNow=false`. No build fresco, depois de preencher um motivo sintético, ambos ficaram habilitados, receberam foco e `:focus-visible=true`, com outline de 2 px. O estilo mudou de `outline-style: none` para `solid` nos dois casos. Não há evidência para uma correção de foco nesses dois botões.

### A-05: chevron compacto inerte não é uma falha demonstrada

`EventList` coloca o chevron em um `span aria-hidden="true"`, mas o elemento acionável do burst é o botão `.event-list-main`, com `aria-expanded` e `onClick`. O chevron é decorativo, não um segundo controle. Nos eventos renderizados, o botão principal chama `selectEvent` e abre o inspetor compacto; no burst, o botão principal controla a expansão. Transformar o span em outro botão criaria um controle redundante. Permanece válida apenas a necessidade de teste real com tecnologia assistiva, não o defeito afirmado.

### PB-02: grid de 32 px em `.table-scroll`

O detector e a página servida confirmam o gradiente decorativo. Não há medida de legibilidade, tarefa ou falha funcional que o eleve a defeito. Fica como **advisory** para eventual avaliação visual, sem prioridade de correção.

### Motion e carregamento

`LazyMotion`, `domAnimation`, `strict` e `useReducedMotion` estão concentrados nos diálogos. As entradas das views usam CSS de 180 ms com reduced motion. Não há evidência que exija Motion em todos os componentes. O chunk separado é precarregado por `modulepreload`, o que é uma oportunidade de medição de carregamento, não um defeito provado.

## 7. Forças observadas

1. **Proveniência na superfície principal:** o inspetor separa Event ID normalizado, registro de origem e parser. As regras mostram `ruleId`, versão e limitação por candidato.
2. **Linguagem honesta:** candidatos, confiança e limitações são explícitos. DEMO e custódia sintética permanecem rotulados.
3. **Internacionalização consistente no teste focado:** 407 chaves em PT-BR e EN, zero órfãs, 37 interpoladores por idioma e `i18n.test.ts` com **11/11** testes.
4. **Estrutura acessível em vários pontos:** diálogos com foco de entrada, Escape e retorno ao gatilho; tabs com setas/Home/End; `aria-current`, `aria-pressed` e nomes de botões presentes no DOM. Isso não substitui AT-SPI ou um leitor de tela real.
5. **Temas estáveis nos controles questionados:** após a espera adequada, botões e links medidos passaram nos quatro temas. A afirmação de contraste da lane A era limitada a amostras de texto e não cobria placeholders.

A nota 29/40 da lane A descreve a superfície DEMO e orienta leitura. Não é score de release, aceite de usabilidade ou prova de que todas as oito rotas REAL foram exercitadas.

## 8. Execuções e artefatos

Os logs e JSONs brutos ficam fora do checkout em `/home/jose/.jcode/scratch/lume-frontend-review/`.

| Execução | Exit | Pós-condição/diagnóstico |
|---|---:|---|
| `pnpm build` em `apps/lume-workbench` | 0 | `fresh-build.json`: 24,118 s. `fresh-build.log` preserva warnings conhecidos de `use client`/sourcemaps |
| Detector `impeccable` sobre `src` | 0 | Um advisory de grid em `.table-scroll` |
| Scans B desktop/mobile e oito rotas | 0 | Dois advisories nos scans de URL e cinco achados agregados na leitura da lane B, posteriormente triados aqui |
| `node root/probes.cjs` | 0 | R-01 a R-05 reproduzidos em DEMO/IPC sintética, conforme escopo de cada probe |
| `node root/fresh-probes.cjs` | 0 | `fresh-probes.json`: servidor e browser encerrados, PB-05 refutado e geometria PB-06 medida |
| `node root/stable-probes.cjs` | 0 | `stable-probes.json`: 300 ms por tema, oito rotas, servidor/browser encerrados, PB-01 confirmado e PB-03/PB-04 refutados |
| `vitest run src/i18n/i18n.test.ts` na lane A | 0 | 11/11 testes |
| `just doc-gate` nesta integração | 0 | `documentation gate: PASS`, `coordination playbook gate: PASS`, 81 testes `OK`; quatro warnings estáticos conhecidos de requisitos Cargo não verificáveis |

O build fresco e os probes não são `just workbench-verify`, smoke Tauri, AT-SPI ou aceite visual. A EVD-085 anterior permanece histórica para seu próprio changeset e não foi reutilizada como PASS desta revisão.

## 9. Limitações

- **Browser:** Chromium 1255 somente. Firefox e WebKit não foram executados. O browser tool do harness não tinha Firefox disponível.
- **Nativo:** nenhuma janela Tauri, diálogo nativo ou backend real foi exercitado nesta revisão. REAL significa IPC simulada nos probes root.
- **Acessibilidade prática:** não houve VoiceOver, NVDA, AT-SPI, zoom 200%, forced-colors ou sweep completo de reduced motion.
- **Cobertura de foco:** a lane B examinou Detecções sistematicamente, não todos os elementos de todas as rotas.
- **Responsividade:** mobile foi medido em 390×844 e passou nos probes específicos de contraste/target da lane B. Isso não é um aceite mobile geral.
- **Estética:** não houve overlay anotado nem aceite visual humano. Grid, hierarquia e carga cognitiva permanecem avaliações heurísticas.
- **Performance:** não houve benchmark de preload, Motion ou interação suficiente para criar threshold.
- **Coordenação adicional:** a validação externa cross-swarm não produziu artefato e não conta como verificação.

## 10. Próximos passos propostos

1. **Corrigir FR-01 primeiro:** definir cor de placeholder por tema com pelo menos 4,5:1 no estado composto. Adicionar teste browser que espere transições e valide escuro, claro e dourado, mantendo o tema contraste como controle positivo.
2. **Decidir contratos antes de codificar:** comportamento de deep link ausente, escopo global/por página de Favoritos REAL e estado durante `workbench_status` pendente.
3. **Fechar feedback imediato:** estado vazio da paleta e copy de Preferências são mudanças pequenas candidatas, cada uma com regressão PT/EN.
4. **Triar UX com tarefa observável:** filtro com prévia, justificativas separadas e recorte do Overview precisam de critério de sucesso, não apenas preferência de layout.
5. **Resolver FR-12 manualmente:** revisar WCAG 2.5.8 considerando a linha clicável e testar teclado antes de alterar o alvo.
6. **Repetir depois das correções:** build fresco, probes estabilizados, `just workbench-check`/`just workbench-verify` quando código mudar e uma passada nativa/AT-SPI separada.

Na revisão original, nenhuma dessas propostas havia sido implementada. A remediação posterior está registrada abaixo e não altera os limites da evidência original.

## 11. Remediação de 2026-12-02

O commit `1656481` implementa as correções de produto e as regressões. A revisão original acima permanece como o registro Before; esta seção separa o que mudou do que foi rejeitado por falta de evidência.

| Achado | Resultado da remediação |
|---|---|
| FR-01 | `input::placeholder` e `textarea::placeholder` usam `var(--muted)` com `opacity: 1`. Medição final: Sinal **8,70:1**, Porcelana **5,54:1**, Vento Áureo **7,60:1** e Alto contraste **21,00:1**. |
| FR-02 | Deep link DEMO ausente produz alerta, reconcilia a URL com o evento efetivamente exibido e preserva o inspetor coerente. Na IPC REAL, o aviso fica limitado à carga inicial, sem falso alerta durante paginação. |
| FR-03 | Favoritos REAL não compartilha mais IDs com o storage DEMO. Os identificadores ficam somente em memória, agrupados por job e pela sessão atual. A listagem continua delimitada à página IPC, mas informa o total de favoritos do job e explica o recorte vazio, sem prometer uma coleção global materializada fora da IPC. |
| FR-04 | A paleta usa estado React, apresenta vazio em PT/EN e suporta setas, Home e End com foco visível e ativação por Enter. |
| FR-05 | `workbench_status` pendente apresenta `VERIFICANDO BACKEND LOCAL`, sem tabela e sem rótulo ou conteúdo DEMO/REAL até a resposta. |
| FR-06 | O filtro mostra prévia no conjunto carregado, ensina `campo:valor` e associa erro ao campo por `aria-invalid`/`aria-describedby`. A ação `Aplicar filtro` continua necessária para alterar os resultados. |
| FR-07 | Confirmar e rejeitar têm campos independentes nos fluxos DEMO e REAL, preservando motivo, limites e mutations existentes. |
| FR-08 | Overview informa `Exibindo 4 de 9 candidatos pendentes`; nenhum candidato é removido do destino Detecções. |
| FR-09 | Preferências usa `Fechar e manter alterações`, coerente com aplicação imediata, sem criar transação fictícia. |
| FR-10 | Excluir vista nomeada exige confirmação. Cancelar preserva a vista e confirmar mantém eventos/filtro atual. |
| FR-11 | `--text-muted` foi substituído por `--muted` nas três regras. `styles.test.ts` detecta referências sem definição e tem controle negativo próprio. |
| FR-12 | Nenhum patch visual foi justificado. A linha mede 820×32 px e contém um quadrado de 24×24 px; o botão recebe foco e Enter seleciona o evento. A definição e as exceções de WCAG 2.5.8 foram conferidas na página oficial W3C. |

PB-03/PB-04, PB-05, A-05 e PB-02 permanecem sem alteração de produto. Não houve nova dependência, mudança de IPC, persistência de eventos reais, push ou aceite visual humano.

### Controles e gates da remediação

- O Before isolado em `f1a5566` falhou nos sete testes de regressão destinados aos achados e passou FR-12 como controle positivo. O teste de tokens também falhou com `--text-muted`.
- O After focado passou **8/8** no bundle fresco. `just workbench-check` terminou com **77/77** testes Vitest, formatação, ESLint e typecheck verdes.
- A primeira suíte completa teve **100/101**: o seletor antigo `getByRole("textbox")` não acompanhou `type="search"`. A consulta foi corrigida para `searchbox`, o focado passou e o `workbench_verify_exit=1` foi preservado.
- O gate final na working tree passou `just workbench-verify`: **77/77** Vitest, **6/6** doctor, **18/18** guards, **101/101** Playwright e `workbench_verify_exit=0`. Warnings conhecidos de `use client`/sourcemaps permanecem no build.
- `EVD-086` registra a clean archive de `1656481`, com os 13 arquivos conferidos por `cmp` e as mesmas contagens verdes. A instalação offline falhou por tarball de `cross-spawn` ausente; o gate usou `node_modules` local por symlink explícito, sem downloads, e não comprova uma instalação offline nova.

O jcodemunch resolveu o checkout sem índice carregável e não houve reindexação implícita. Firecrawl consultou somente a página pública W3C; a primeira chamada falhou porque ZDR não está habilitado na conta e foi repetida sem esse flag, sem dados do projeto. Essas limitações de tooling não alteram o resultado dos gates.

A validação continua limitada a Chromium e IPC sintética. Não houve smoke Tauri/AT-SPI novo, backend nativo nesta remediação, Firefox/WebKit, leitor de tela, aceite estético ou revisão humana final.
