<!-- doc-type: decision | status: accepted -->
# ADR-0036 - Stack tipada do Workbench, componentes acessíveis e QA delimitado

## Status

ACEITA em 2026-11-30 por pedidos explícitos do operador. Complementa a ADR-0035 sem substituir Tauri, React, TypeScript, SQLite, IPC versionado, engine separado ou operação offline. Esta decisão autoriza etapas de implementação e avaliação; não é evidência de que todas as bibliotecas estejam integradas ou verificadas.

## Contexto

O Workbench já usa TypeScript com `strict`, Tailwind CSS 4, fontes locais, Lucide, Vitest, Playwright e axe. A navegação hash, os DTOs TypeScript e parte da coordenação assíncrona são manuais. O operador solicitou avaliar e usar Motion, shadcn/ui, Radix, TanStack Router/Query, tauri-specta, Biome/oxlint, Storybook 8, WebDriver e bibliotecas Rust, além de MCPs de componentes.

A lista de tecnologias não elimina a regra de necessidade demonstrada. Duas stores de caso, duas ferramentas de lint sobre as mesmas regras, geração externa de componentes ou animações decorativas aumentariam risco sem benefício comprovado.

## Decisão

### D-1 - Baseline estrita e local

1. TypeScript permanece com `strict` e passa a exigir, por etapas, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitOverride` e `noImplicitReturns`. Erros encontrados serão corrigidos sem supressão ampla nem casts que escondam ausência de dados.
2. Tailwind CSS 4, Source Sans 3, IBM Plex Mono e Lucide permanecem. Não haverá segundo framework CSS, download de fontes ou pacote de ícones duplicado.
3. Todo asset de produção continua local. Node.js, pnpm, MCPs e ferramentas de QA não entram no runtime instalado.

### D-2 - Motion, Radix e shadcn local

1. Motion é autorizado para transições discretas de entrada, saída e mudança de estado, com `useReducedMotion` e sem animação ambiente. Movimento não pode atrasar leitura, foco, IPC ou tarefas do operador.
2. Radix primitives é a base de componentes cujo comportamento de foco, teclado, portal e dismiss seja melhor que a implementação manual. A primeira migração prevista é o Modal.
3. shadcn/ui será usado como código local revisável no padrão dos componentes oficiais, com utilitário `cn` quando necessário. A CLI `shadcn` não entra nas dependências: seu grafo inclui tooling e rede sem necessidade no produto.
4. Magic UI, Aceternity UI, 21st.dev, fragment-ui e catálogos MCP são fontes opcionais de referência, não fornecedores automáticos de código. Nenhuma geração externa, pagamento, upload de código ou adoção por aparência está autorizada por este item.

### D-3 - Router, estado assíncrono e contratos

1. TanStack Router usará `createHashHistory` para preservar deep links locais e substituir parsing/navegação manual por rotas e search params tipados.
2. TanStack Query pode coordenar chamadas IPC, cancelamento, deduplicação, refresh e estados obsoletos. Seu cache não será persistido e não copiará eventos, custódia ou conteúdo de evidências para storage adicional.
3. Zustand não é adotado nesta etapa. Será reavaliado somente se restar estado local compartilhado que React, Router e Query não representem com menor complexidade.
4. `tauri-specta`, `specta` e `specta-typescript` usarão versões exatas, incluindo o prefixo `=` exigido para a linha RC. Bindings serão gerados e conferidos por teste, eliminando duplicação manual de DTOs sem mudar comandos, transporte, validação ou erros sanitizados.
5. O contrato Rust continua autoridade da IPC. Bindings gerados não autorizam `any`, `unknown` convertido sem validação ou exposição de tipos internos não pertencentes ao contrato.

### D-4 - Lint, Storybook e drivers de QA

1. Biome será usado inicialmente para formatação e organização mecânica. ESLint permanece para regras React e hooks ainda não equivalentes. Oxlint não será adicionado como terceiro lint sobre o mesmo código.
2. Storybook 8 pode ser adicionado somente como QA para estados isolados e testes de interação que complementem Vitest/Playwright. Não entra no bundle de produção nem substitui fluxos completos.
3. Playwright MCP é ferramenta de inspeção local com dados sintéticos. Browser DEMO não é smoke nativo nem execução real do engine.
4. `tauri-driver` e WebDriver/Selenium serão avaliados como complemento padronizado ao smoke AT-SPI. O driver precisa de prova própria, e sua porta de controle não pode ser confundida com listener do aplicativo. A aplicação continua sem abrir sockets.

### D-5 - Bibliotecas Rust e persistência

1. `pulldown-cmark` pode ser usado para preview de entregáveis reais. Markdown e campos de evidências continuam não confiáveis; HTML bruto e URLs perigosas não serão enviados à WebView sem validação ou renderização estruturada segura.
2. Tantivy e Rayon exigem benchmark representativo antes de entrar em produção. Busca e paralelismo precisam demonstrar benefício sobre SQLite e execução atual sem aumentar contenção, memória ou risco de dados.
3. SQLite + SQLx permanece o único banco do caso. `redb` e `fjall` não serão adicionados como segunda persistência nem substituirão SQLite sem benchmark, migração, threat model e ADR específica.

### D-6 - Supply chain e fechamento

1. Cada adoção exige manifesto e lockfile, licenças, audit/deny quando aplicável, instalação offline reproduzível depois do fetch controlado e testes da camada correspondente.
2. Commits serão temáticos e separarão decisão, implementação, formatação mecânica e evidência. Nenhuma dependência será instalada globalmente como efeito colateral.
3. `just workbench-check`, `just workbench-verify`, `just verify`, `just supply-chain`, `just doc-gate` e E2E serão selecionados conforme a mudança. Clean archive é necessário antes de promover evidência final.
4. Nenhuma etapa promove release, packaging, aceite visual, acessibilidade completa, plataforma externa ou produção sem evidência específica.

## Sequência prevista

1. Strict adicional, Motion e Modal Radix/shadcn.
2. Router e Query com compatibilidade de deep links e ciclo de vida IPC.
3. Specta com bindings gerados e testes de deriva.
4. Biome, Storybook/WebDriver e MCPs de QA onde agregarem cobertura.
5. Preview Markdown e benchmarks Rust antes de qualquer nova adoção de busca ou paralelismo.

## Consequências

- A stack melhora tipagem, foco, rotas e coordenação assíncrona, mas aumenta temporariamente o grafo de build e exige medição de bundle e supply chain.
- A recusa atual de Zustand, oxlint, redb/fjall e catálogos visuais evita duplicação; não é proibição permanente nem prova de inadequação futura.
- ADR, lockfiles e testes descrevem níveis diferentes. Esta ADR não altera estados da RTM nem promove evidências anteriores.
