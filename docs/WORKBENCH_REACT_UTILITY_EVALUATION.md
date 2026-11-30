<!-- doc-type: reference | status: current -->
# Avaliação de utilitários React do Workbench

## 1. Escopo e método

Avaliação documental solicitada pelo operador em 2026-11-30. Base conferida: checkout `/mnt/hd/projetos/lume`, HEAD `859361cc15b83868efe69d6540431f69d5ef35f7`. O working tree continha mudanças alheias, preservadas; nenhuma dependência, manifesto, lockfile ou código foi alterado nesta avaliação.

A autoridade permanece na especificação, AGENTS.md e ADR-0036. Documentação oficial dos projetos é somente contexto, não requisito nem prova de comportamento no Lume. Não houve benchmark, instalação, execução de Cargo, teste de acessibilidade novo ou evidência `EVD-*` nesta lane.

Marcações usadas:

- **REPO-FACT:** fato lido no manifesto, lockfile, código, testes ou pacote já instalado no checkout.
- **EXTERNAL-FACT:** informação de fonte oficial externa, ainda não validada contra uma versão candidata resolvida pelo Lume.
- **INFERENCE:** conclusão decorrente desses fatos, sem criar requisito novo.

### Decisões resumidas

| Item | Situação no repositório | Recomendação |
|---|---|---|
| `clsx` | Dependência de produção, `2.1.1` no manifesto e lock | **ADOTAR como já integrado; manter, não duplicar** |
| `tailwind-merge` | Dependência de produção, `3.7.1` no manifesto e lock | **ADOTAR como já integrado; manter, não duplicar** |
| `@tailwindcss/vite` | `devDependency`, `4.3.5` resolvida no lock | **ADOTAR como já integrado no build; manter** |
| `cmdk` | Candidato ausente do manifesto e do lock | **DIFERIR** |
| `react-resizable-panels` | Candidato ausente do manifesto e do lock | **DIFERIR** |
| `zustand` | Candidato ausente do manifesto e do lock; recusado nesta etapa pela ADR-0036 | **DIFERIR** |

“ADOTAR como já integrado” não é pedido de nova instalação nem autorização para upgrade. “DIFERIR” não declara o pacote inadequado; significa ausência de necessidade demonstrada suficiente no estado atual.

## 2. Inventário efetivo

- **REPO-FACT:** `apps/lume-workbench/package.json` declara `clsx` e `tailwind-merge` em `dependencies`, e `@tailwindcss/vite` em `devDependencies`.
- **REPO-FACT:** `pnpm-lock.yaml` resolve exatamente `clsx@2.1.1`, `tailwind-merge@3.7.1` e `@tailwindcss/vite@4.3.5(vite@7.3.8...)`.
- **REPO-FACT:** a busca literal por `cmdk`, `react-resizable-panels` e `zustand` no manifesto/lock não encontrou entradas. O controle positivo encontrou os três pacotes já integrados. Isso significa “não declarado/não resolvido”, não uma auditoria de arquivos estranhos em `node_modules`.
- **REPO-FACT:** o nome real é **`@tailwindcss/vite`**, não `tailwind-css/vite`. O pacote instalado confirma nome, versão e repositório oficial.
- **REPO-FACT:** os três pacotes instalados declaram licença MIT em seus `package.json` locais.

## 3. Pacotes já integrados

### 3.1 `clsx@2.1.1`

**Recomendação: ADOTAR como já integrado; manter.**

- **REPO-FACT, necessidade:** `src/lib/utils.ts` usa `clsx(inputs)` dentro de `cn`, e os componentes locais consomem esse helper. Há uso efetivo, não dependência ociosa nem proposta de duplicação.
- **REPO-FACT, custo:** o pacote instalado se descreve como utilitário pequeno para construir `className`. Não foi medido nesta lane seu custo isolado no bundle; o número do README local não substitui análise do bundle do Lume.
- **Segurança e licença:** o pacote local declara MIT. A transformação é local e não exige rede. `clsx` não sanitiza texto não confiável nem transforma valores em classes permitidas; classes derivadas de dados devem continuar passando por mapas/allowlists quando houver impacto de estilo ou segurança.
- **Acessibilidade:** não fornece foco, ARIA, contraste ou teclado. Essas propriedades continuam responsabilidade dos componentes e dos testes. Composição condicional não pode remover indicadores de foco, nomes acessíveis ou estados visíveis.
- **Reavaliar somente se:** surgir regressão reproduzível atribuída ao helper, necessidade de remover o uso efetivo ou advisories/compatibilidade que exijam mudança. Qualquer upgrade exige lock revisado, grafo/licenças e gates, não instalação automática.

### 3.2 `tailwind-merge@3.7.1`

**Recomendação: ADOTAR como já integrado; manter.**

- **REPO-FACT, necessidade:** o mesmo `cn` chama `twMerge(clsx(inputs))`, e `DialogHeader`/`DialogContent` usam `cn` para compor classes locais. O utilitário resolve conflitos entre classes Tailwind em vez de introduzir outro framework CSS, coerente com ADR-0036 D-1/D-2.
- **INFERENCE:** retirar `tailwind-merge` sem remover a necessidade de composição poderia reintroduzir precedência acidental de classes; substituí-lo por código caseiro não demonstraria ganho.
- **Segurança e licença:** o pacote local declara MIT. Não há serviço remoto. Assim como `clsx`, merge de classes não é validação de conteúdo nem proteção contra estilos semanticamente indevidos.
- **Acessibilidade:** conflitos resolvidos podem afetar apresentação, mas não criam comportamento acessível. Mudanças relevantes continuam exigindo contraste, foco, reflow e interação por teclado.
- **Reavaliar somente se:** um conflito concreto mostrar comportamento incompatível com o Tailwind em uso, houver advisory ou upgrade coordenado do Tailwind. Validar a versão resolvida e suas regras de merge com build e testes visuais/funcionais aplicáveis; não adicionar segundo merger.

### 3.3 `@tailwindcss/vite@4.3.5`

**Recomendação: ADOTAR como já integrado no build; manter.**

- **REPO-FACT, necessidade:** `vite.config.ts` importa `tailwindcss` de `@tailwindcss/vite` e registra `plugins: [tailwindcss()]`. É integração efetiva, não pacote apenas presente no lock. `tailwindcss@4.3.5` também permanece declarado, sem segundo framework.
- **Classe de runtime:** é `devDependency` da Build Toolchain. Node/pnpm não viram serviço de produção. Os assets finais continuam locais, sem servidor HTTP introduzido por este plugin.
- **Segurança e licença:** o pacote local declara MIT e depende de `@tailwindcss/node`, `@tailwindcss/oxide` e `tailwindcss` na mesma versão. Componentes nativos/plataforma e o grafo transitivo precisam permanecer pinados e revisados; MIT do pacote direto não substitui revisão do grafo.
- **Offline/supply chain:** a instalação após fetch controlado precisa continuar reproduzível offline com lock e cache preparado. Não se deve baixar binário ou asset em runtime. Mudanças de plataforma exigem conferir os pacotes opcionais/nativos correspondentes.
- **Acessibilidade:** o plugin gera CSS, não comportamento. Reflow, foco, contraste e reduced motion continuam exigindo testes do produto.
- **Reavaliar somente se:** build, compatibilidade Vite/Tailwind, advisory ou suporte de plataforma falhar de forma reproduzível. Preservar uma única integração Tailwind e medir impacto no build/bundle antes de upgrades.

## 4. Candidatos não adotados

### 4.1 `cmdk`

**Recomendação: DIFERIR.**

**Comparação com a palette atual:**

- **REPO-FACT:** Ctrl/Cmd+K abre `commandsOpen`; o mesmo `Modal` Radix usado pelas demais janelas contém título, input com `autoFocus`, botões nativos e restauração de foco no fechamento. Escape e seleção por clique têm cobertura Playwright.
- **REPO-FACT:** a filtragem é síncrona sobre oito destinos mais uma ação de tema. O `onChange` percorre `[data-command-label]` com `document.querySelectorAll` e altera `hidden`. Não há carregamento assíncrono nem mensagem própria de resultado vazio. Os testes atuais não demonstram navegação por setas na lista.
- **EXTERNAL-FACT:** o README oficial de `cmdk` oferece filtro/ordenação, combobox com ARIA, itens selecionáveis por teclado, `Empty`, `Loading`, composição com Radix Dialog e atributos de estilo. O atalho Ctrl/Cmd+K continua responsabilidade da aplicação. `Loading` só é útil se houver itens assíncronos; hoje não há esse fluxo.
- **INFERENCE:** `cmdk` pode reduzir manipulação manual de DOM se a palette evoluir para uma combobox completa. Para apenas corrigir “nenhum resultado”, um estado local e uma mensagem seriam uma mudança menor que adotar uma dependência. Não foi reproduzida nesta lane uma falha que exija a biblioteca.

**Custo/bundle, segurança e licença:**

- Não houve benchmark nem comparação de bytes. O pacote acrescentaria código e transitivos, embora o diálogo Radix já exista e parte do grafo possa ser compartilhada. Um badge de tamanho oficial não é medição do bundle do Lume. Antes de qualquer adoção, medir build atual versus candidato com a mesma versão resolvida.
- A licença oficial lida é MIT (`LICENSE.md`). A versão candidata, peers e todo o grafo ainda precisariam ser pinados, auditados e validados offline. Nenhuma versão foi escolhida nesta análise.
- A lista de comandos deve permanecer uma allowlist estática de ações locais. Filtrar ou selecionar texto não pode executar comandos arbitrários, abrir rede ou tratar dados de evidência como código.

**Acessibilidade exigida para reavaliar:** falha reproduzível em setas/seleção ativa, filtro ou empty que uma correção local não resolva com complexidade menor; preservar `role=dialog`, foco inicial e restauração, Tab/Escape, Ctrl/Cmd+K, nomes traduzidos, empty/loading quando aplicável, alvos de 44 px, axe e reduced motion. Se a necessidade for apenas o empty, corrigir primeiro localmente e registrar esse teste.

### 4.2 `react-resizable-panels`

**Recomendação: DIFERIR.**

**Comparação com o layout atual:**

- **REPO-FACT:** `.work-area` é grid com `minmax(0, 1fr) 350px`; `.workspace` e `.inspector` têm `min-width: 0`, e o inspector tem overflow próprio. Breakpoints transformam o layout compacto e o inspector em sheet. Não existe handle de redimensionamento nem persistência de largura; o único `resize` encontrado é `resize: vertical` de textarea.
- **REPO-FACT:** os testes cobrem viewport estreita, telefone, zoom efetivo de 200%, overflow e alvos móveis de pelo menos 44 px. Não há falha reproduzida nesta lane que demonstre necessidade de alterar a proporção dos painéis.
- **EXTERNAL-FACT:** a documentação oficial oferece restrições min/max, callbacks `onLayoutChanged`, layouts serializáveis e `resizeTargetMinimumSize`. `Separator`/`Gridline` é recomendado, não obrigatório, para melhorar acessibilidade por teclado; portanto, adicionar somente `Panel`/`Group` não bastaria para o requisito Lume.
- **INFERENCE:** a biblioteca seria útil se o operador precisasse escolher a divisão timeline/inspector. Em viewport pequena, porcentagens persistidas podem piorar overflow e reflow se aplicadas indiscriminadamente. A implementação precisaria separar layout desktop de sheet móvel e definir limites em pixels, não apenas porcentagens.

**Persistência, touch e segurança:**

- Persistir somente dimensões/versão de schema, sem eventos, IDs de evidência ou conteúdo do caso. `onLayoutChanged` é o ponto documentado adequado para salvar após a interação, evitando escrita a cada movimento de `onLayoutChange`.
- A documentação discute eventos de ponteiro e alvos para entradas coarse, mas isso não prova touch no Workbench. Um handle precisa ter pelo menos 44×44 CSS px, foco visível, operação por setas e alternativa ao arrasto; testar touch, zoom e orientação.
- A licença oficial lida é MIT (`LICENSE.md`). A versão e o grafo precisariam de lock, licenças, auditoria e instalação offline reproduzível. Não houve benchmark de código, memória ou interação.

**Gatilho objetivo para reavaliar:** requisito reproduzível de largura ajustável, acompanhado de medida mostrando que 350 px e os breakpoints atuais impedem leitura/tarefa em desktop suportado. O protótipo deve provar min/max sem overflow, persistência apenas geométrica, teclado por `Separator`, touch com 44 px, reflow móvel e foco após resize. Preferência estética ou disponibilidade da biblioteca não basta.

### 4.3 `zustand`

**Recomendação: DIFERIR, conforme ADR-0036 D-3.**

- **REPO-FACT:** estado local usa `useState`; preferências limitadas usam `usePersistentState`; idioma/dicionário usa um Context memoizado; navegação/search params usa TanStack Router; IPC, cache, loading, erro, cancelamento e invalidação usam TanStack Query. A ADR determina reavaliar Zustand apenas se restar estado local compartilhado que essas camadas não representem com menor complexidade.
- **EXTERNAL-FACT:** Zustand oferece store por hooks, selectors e middleware `persist`, sem exigir provider. Essas facilidades não eliminam a necessidade de definir propriedade do estado nem tornam adequado duplicar Router/Query.
- **INFERENCE:** não foi identificado estado compartilhado residual que justifique outra store. Migrar o Context de i18n ou o cache Query por preferência de API criaria duas fontes de verdade e risco de divergência.

**Segurança, licença e offline:** a licença oficial lida é MIT. Uma adoção futura precisaria pinar versão/grafo e passar pelos controles habituais. Não usar `persist` para eventos, candidatos, custódia ou conteúdo de evidências; ADR-0036 proíbe persistir o cache Query em storage adicional. Devtools/telemetria não devem expor dados do caso, e a aplicação não ganha rede por usar a store.

**Acessibilidade:** Zustand não fornece ARIA, foco ou teclado. Atualizações mais amplas podem alterar foco e live regions; selectors não substituem testes de interação.

**Gatilho objetivo para reavaliar:** documentar um estado síncrono compartilhado por árvores distintas que não seja rota nem dado remoto, com profundidade de prop drilling ou renders desnecessários reproduzidos e uma comparação mostrando que Context/React não resolve de forma menor. Primeiro registrar proprietário, schema, ciclo de vida e prova de que nenhum dado do caso será persistido. A ADR não adota Zustand automaticamente.

## 5. Condições comuns para qualquer mudança futura

1. Registrar falha ou requisito reproduzível e a alternativa local considerada; catálogo e popularidade não são autoridade.
2. Demonstrar necessidade, versão exata, manifesto/lock, peers, licenças do grafo e ausência de duplicação de responsabilidade.
3. Executar revisão de supply chain/advisories e instalação offline reproduzível após fetch controlado, sem instalação global nem downloads em runtime.
4. Medir bundle/build quando aplicável e executar `workbench-check`, testes da camada e Playwright com foco, teclado, empty/loading, reflow, 44 px, reduced motion e axe conforme o componente.
5. Atualizar ADR se a decisão mudar. Esta avaliação não altera ADR-0036, dependências, código, estados de release ou evidências.

## 6. Fontes oficiais consultadas como contexto

- `cmdk`: [README](https://github.com/pacocoursey/cmdk#readme) e [licença MIT](https://github.com/pacocoursey/cmdk/blob/main/LICENSE.md).
- `react-resizable-panels`: [documentação/README](https://github.com/bvaughn/react-resizable-panels#readme) e [licença MIT](https://github.com/bvaughn/react-resizable-panels/blob/main/LICENSE.md).
- `zustand`: [README](https://github.com/pmndrs/zustand#readme) e [licença MIT](https://github.com/pmndrs/zustand/blob/main/LICENSE).
- Pacotes instalados: metadados locais de `clsx`, `tailwind-merge` e `@tailwindcss/vite`; [guia oficial Tailwind/Vite](https://tailwindcss.com/docs/installation/using-vite) como referência do nome do plugin.

A documentação oficial de `cmdk` teve `LICENSE` inicialmente indisponível e `LICENSE.md` confirmado; o mesmo ocorreu com `react-resizable-panels`. Nenhuma conclusão foi tirada do 404. Não se consultaram dados de caso, nomes de evidências ou conteúdo sensível.
