<!-- doc-type: reference | status: current -->
# Workbench: avaliação de Storybook 8 e drivers WebDriver

## Decisão desta avaliação

**DIFERIR Storybook 8 e DIFERIR `tauri-driver`/WebDriver/Selenium nesta etapa.** Não há, no checkout avaliado, uma lacuna prioritária que justifique os dois novos grafos de tooling e suas superfícies operacionais. A cobertura existente já combina lógica e contratos frontend, fluxos browser, axe e uma vertical nativa com IPC, serviços e engine reais.

Esta decisão operacionaliza a avaliação condicional da ADR-0036 D-4 e preserva D-6. Não cria requisito, não altera ADR/RTM, não promove release e não declara um gate `PASS`. Storybook continua permitido somente para lacunas isoladas complementares. WebDriver continua candidato a complemento do smoke AT-SPI, nunca a substituto dele.

| Candidato | Decisão agora | Lacuna que poderia justificar reavaliação |
|---|---|---|
| Storybook 8 | Não adotar | Catálogo executável de estados isolados que as suítes atuais não representam sem duplicação relevante |
| `tauri-driver` direto + WebDriver | Não adotar | Regressões da WebView nativa e de seu IPC que exigem automação DOM além da vertical AT-SPI atual |
| Selenium | Não adotar | Cliente WebDriver para um piloto aprovado de `tauri-driver`; escolher somente um cliente e nenhum Grid |
| WebdriverIO, servidor WebDriver embutido e plugins auxiliares | Não introduzir como alternativa implícita | Exigiria proposta e análise próprias, pois muda processos, plugins e a fronteira de controle da aplicação |

## Método e fatos do repositório

Avaliação estática de `apps/lume-workbench/package.json`, `vite.config.ts`, `playwright.config.ts`, `tests/`, `src-tauri/`, `justfile`, `scripts/tauri_native_smoke.py`, `docs/NATIVE_UI_ARCHITECTURE.md` e ADR-0036. Nenhuma dependência foi instalada e nenhum driver ou suíte foi executado nesta avaliação.

A cobertura descrita abaixo é **REPO-FACT sobre o código presente**, não uma nova evidência de execução:

| Camada atual | Cobertura observada no código | Limite que permanece |
|---|---|---|
| Vitest em jsdom | Filtros, navegação, adapter `native.ts`, Query, i18n e provider React | Não exercita layout real de browser, WebView nativa, IPC Rust ou engine |
| Playwright em Chromium sobre `vite preview` | Oito destinos, filtros, deep links, bookmarks, diálogos e foco, temas, densidade, reduced motion, reflow, alvos de toque, ações, loading/empty/error e PT-BR/English | Usa outro motor de renderização e outra forma de carregar o frontend; fixtures DEMO não executam o backend |
| Playwright com `__TAURI_INTERNALS__` injetado | Contrato frontend de importação, análise, timeline, paginação, custódia e auditoria, incluindo chamadas e offsets simulados | O `invoke` é uma função de teste; não prova serialização Tauri, capabilities, comandos Rust, `dfir-app`, SQLite ou `dfir-engine` |
| axe via `@axe-core/playwright` | Oito views, temas, diálogos, estados nativos simulados, inglês e estados móveis declarados nas suítes | Regras automáticas no DOM do Chromium não certificam acessibilidade completa nem o comportamento de um leitor de tela |
| Smoke AT-SPI/X11 | Aplicação Tauri real, importação EVTX e JSONL, 12 e 20.000 registros, filtros, paginação, custódia, auditoria, restart, logs e contenção de rede | Vertical delimitada em um ambiente nativo; não cobre todas as views, erros, interações de teclado, plataformas ou aceite humano de acessibilidade |
| Testes Rust da shell e E2E headless | Validação e limites do adapter, contratos e drift Specta; serviços e engine sem WebView no E2E headless | Não provam, isoladamente, a integração visual nem substituem o smoke nativo |

`just workbench-check` reúne formatação, Biome lint, typecheck e Vitest. `just workbench-verify` acrescenta build, validação da configuração Tauri, guardas do smoke e Playwright. O smoke AT-SPI completo tem harness e pré-requisitos próprios. Esses comandos não devem ser tratados como sinônimos nem como prova de que Storybook ou WebDriver já existe: ambos estão ausentes dos manifestos avaliados.

## Storybook 8

### Benefício possível

A documentação oficial da linha 8 descreve stories como ambiente limpo para componentes isolados, com interações, testes visuais, acessibilidade, snapshots e test runner. Para o Lume, o único ganho candidato com necessidade própria seria um **catálogo local e executável de estados compartilhados**, por exemplo combinações de loading, vazio, erro, conteúdo extenso, foco e reduced motion difíceis de alcançar por uma rota completa.

Esse ganho não é automático. Testing Library já está instalada, Vitest executa testes React em jsdom, e Playwright já alcança estados integrados e mede layout, foco e viewport. Adicionar o test runner, interações ou addon de acessibilidade do Storybook sem uma matriz nova repetiria essas camadas. Stories também não tornam uma execução nativa: continuam sendo frontend servido a um browser, com dados e dependências simulados quando aplicável.

### Custo, segurança e offline

- Novo builder, addons e suas dependências ampliam lockfile, atualização, audit e tempo de instalação em um host com recursos limitados.
- Mais um servidor de desenvolvimento e mais um runner criam ciclo de vida, portas e diagnósticos adicionais de QA. Nenhum deles pertence ao runtime instalado.
- Uma adoção futura deve funcionar após fetch controlado e instalação offline reproduzível, sem telemetria, publish, assets remotos ou chamadas de rede durante build/teste.
- Stories só podem usar fixtures sintéticas. Não podem receber dados de caso, nomes de evidências, eventos reais ou exports.
- O build de produção deve permanecer sem Storybook e sem código de stories; aceite visual e acessibilidade humana continuam evidências separadas.
- Revisões visuais coordenadas podem usar capturas exclusivamente sintéticas em lotes autorizados de duas ou três imagens, com análise profunda entre lotes e registro local. Workers e MCPs seguem as restrições de `AGENTS.md` §17; nenhuma captura contém dados de caso ou substitui aceite humano.

### Decisão e gatilhos objetivos

Não adotar agora. Reabrir somente quando houver **as duas condições seguintes**:

1. Uma matriz nomeada de estados isolados, vinculada a componentes compartilhados ou a uma regressão reproduzida, mostrando quais casos Vitest/Testing Library e Playwright não cobrem de forma determinística e econômica.
2. Um piloto mínimo, sem addons duplicados, demonstrar que uma story cobre essa lacuna ou reduz duplicação mensurável em relação à alternativa com as ferramentas atuais.

A promoção do piloto ainda exige manifesto e lockfile revisados, licenças/audit aplicáveis, operação offline, assets locais, nenhum dado sensível, gates da camada e comparação de custo de execução e manutenção. A existência de stories ou de um catálogo visual, sozinha, não satisfaz o gatilho.

## `tauri-driver`, WebDriver e Selenium

### Lacuna potencial real

WebDriver padroniza automação de documentos web. No caminho direto documentado pelo Tauri, `tauri-driver` permite dirigir a aplicação em Windows e Linux; Selenium é uma opção de cliente, não uma obrigação nem uma suíte pronta. Esse caminho poderia acrescentar testes DOM repetíveis **na WebView da aplicação Tauri real**, inclusive com seu invoke handler e backend configurados, em vez de ampliar a vertical AT-SPI com mais ações X11 específicas.

Isso é diferente do smoke AT-SPI. WebDriver observa e opera principalmente o documento da WebView. AT-SPI observa a árvore de acessibilidade exposta ao desktop e executa ações nessa fronteira. Um não valida automaticamente o outro. WebDriver também não prova, por si só, diálogos do sistema, integração com Orca, sandbox, custódia ou engine: cada uma dessas conclusões exige uma pós-condição na camada correspondente.

A documentação oficial consultada também apresenta WebdriverIO e um servidor WebDriver embutido como rota recomendada atual. Essa rota **não é adotada por esta avaliação**. O exemplo oficial de Selenium com `tauri-driver` externo mostra que é possível testar sem modificar a aplicação, ao custo de orquestrar explicitamente build, driver, sessão e encerramento. O projeto não deve incorporar plugins, um listener embutido ou WebdriverIO como efeito colateral de avaliar Selenium.

### Custo, segurança e offline

- Seria necessário versionar e compatibilizar `tauri-driver`, o WebDriver da plataforma/WebKitGTK, a shell e um único cliente, além de display e ciclo de vida dos processos.
- O exemplo oficial de Selenium adiciona cliente, framework de teste/assertions e código manual de setup/teardown. Reutilizar esse conjunto inteiro duplicaria responsabilidades já cobertas por Playwright e pelo harness Python atual. Selenium Server ou Grid não tem necessidade demonstrada.
- Uma porta como `127.0.0.1:4444` pertence ao processo de controle do driver. Ela não deve ser apresentada como listener do aplicativo, mas precisa ser restrita a loopback, ter dono, timeout e encerramento verificáveis e existir somente no harness de QA.
- O smoke atual inicia a shell sob `bwrap --unshare-net` e falha se houver sockets na namespace. Um piloto não pode remover `--unshare-net`, relaxar a contagem de sockets ou declarar a mesma contenção sem demonstrá-la. Se o driver exigir outra topologia, o harness deve separar claramente o canal de controle e manter uma verificação independente de que a aplicação não abre rede.
- WebDriver não deve ser usado para contornar validações de caminho, capabilities, sanitização de erros, supervisão do engine ou limites do backend.
- Logs, traces e capturas continuam locais, com dados sintéticos e sem expor stdout/stderr, caminhos ou conteúdo sensível indevidamente.
- Binários e pacotes de QA exigem versões resolvidas, licenças/audit/deny quando aplicáveis, fetch controlado e repetição offline. Nada disso entra no bundle de produção.

### Decisão e gatilhos objetivos

Não adotar agora. Reabrir somente quando houver **todas as condições seguintes**:

1. Exista um caso nativo concreto e prioritário que o Chromium não representa e cuja automação AT-SPI atual não cobre economicamente, por exemplo uma regressão reproduzida na WebKitGTK ou uma matriz aprovada de erros IPC/foco na shell real.
2. Um spike do caminho `tauri-driver` externo, sem servidor embutido e sem plugin novo, demonstrar esse caso na plataforma suportada, com versões e pré-requisitos registrados.
3. O piloto acrescentar uma pós-condição nativa inequívoca. Um teste com IPC simulado deve ser rotulado apenas como WebView nativa; para complementar a vertical atual, ao menos um fluxo deve atravessar IPC Rust e serviços reais, sem reivindicar engine se ele não for executado.
4. O smoke AT-SPI e suas guardas de rede permanecerem intactos e verdes, e o canal de controle do driver tiver contenção e limpeza próprias.
5. O caso novo passar três vezes consecutivas em árvore limpa, sem retries que ocultem flakiness, seguido da instalação offline e dos gates de supply chain aplicáveis.

Cumpridos esses gatilhos, escolher um único cliente WebDriver compatível com o harness que já tiver menor custo comprovado. Não adotar simultaneamente Selenium JavaScript, outro cliente e WebdriverIO. Se a única solução viável exigir servidor dentro da aplicação, alteração do modelo de rede ou plugin de produção, a decisão volta para ADR e threat model antes de qualquer implementação.

## Por que browser não substitui evidência nativa

1. **Motor e empacotamento:** o Playwright atual abre o build Vite em Chromium via HTTP loopback. A shell de produção usa Tauri, a WebView da plataforma e assets locais com CSP própria.
2. **Fronteira IPC:** injetar `__TAURI_INTERNALS__.invoke` testa o adapter TypeScript contra respostas escolhidas pelo teste. Não executa o invoke handler, capabilities, validações Rust nem erros sanitizados reais.
3. **Processos e persistência:** fixtures e mocks não criam `dfir-app`, `dfir-engine`, banco, cópias de custódia, auditoria ou restauração após restart.
4. **Comportamento de plataforma:** foco, teclado, janela, reflow e renderização no Chromium não provam os mesmos comportamentos na WebKitGTK nem em outra WebView suportada.
5. **Acessibilidade:** axe analisa regras automáticas no DOM testado. Não prova a árvore AT-SPI, ações acessíveis, anúncio por leitor de tela ou aceite humano.
6. **Segurança e operação:** browser DEMO não mede sandbox, sockets da shell, limites de subprocessos, permissões de arquivos ou logs nativos.

A composição correta é manter testes rápidos no frontend, fluxos browser para cobertura ampla e evidência nativa para as fronteiras reais. Um driver futuro só será útil se reduzir o custo dessa última camada sem apagar suas pós-condições.

## Fontes e limites

Autoridade local: ADR-0035, ADR-0036, `AGENTS.md`, `docs/NATIVE_UI_ARCHITECTURE.md` e os arquivos de implementação citados. Fontes oficiais consultadas em 2026-11-30 somente como contexto técnico externo, não como autoridade do projeto:

- Storybook 8, *How to test UIs with Storybook*: <https://storybook.js.org/docs/8/writing-tests>
- Tauri 2, *WebDriver*: <https://v2.tauri.app/develop/tests/webdriver/>
- Tauri 2, *Selenium*: <https://v2.tauri.app/develop/tests/webdriver/example/selenium/>

Não houve instalação, execução de Cargo, execução de suítes ou criação de evidência `EVD-*` nesta avaliação. Compatibilidade exata de versões e viabilidade no host ficam deliberadamente pendentes até que um gatilho autorize um spike. O diferimento evita custo sem lacuna demonstrada e não deve ser interpretado como reprovação permanente das ferramentas.
