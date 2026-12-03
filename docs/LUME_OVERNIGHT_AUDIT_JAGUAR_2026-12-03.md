<!-- doc-type: review | status: current -->
# Auditoria overnight do frontend Lume — sessão jaguar (2026-12-03)

> Revisão pontual de código, design e QA. Este documento não altera requisitos, escopo, ADRs, RTM nem estados de release. Achados são triagem técnica, não compromissos de implementação. Nenhum arquivo de produto foi modificado por esta sessão.

## 1. Identidade e escopo

- **Sessão:** jaguar (coordenador overnight da lane de frontend).
- **Modelo:** `moonshotai/kimi-k3.1-pro`.
- **Run:** `overnight_1796260301915_5502285061410057009`.
- **Checkout:** `/mnt/hd/projetos/lume`.
- **HEAD no fechamento desta análise:** `e7d6265` (inclui commits de tooling de Unicorn: `bf25445`, `6a86f2c`, `b886adf`, `54d8e38`, `bc7fd59`, `00cfc31`, `d17124b`, `e7d6265`).
- **Baseline de análise do frontend:** `7e689d9`. Verificado: `git diff 7e689d9..e7d6265 -- apps/lume-workbench/src/` está **vazio**; o src do frontend não mudou durante a análise.
- **Alvo:** `apps/lume-workbench/src` (React/TypeScript, 8.061 linhas em `.ts`/`.tsx`, mais `styles.css` com 1.577 linhas e `views.css`), com leitura leve da shell Tauri (`src-tauri/src/backend.rs`, `contracts.rs`, `tauri.conf.json`, `capabilities/default.json`).
- **Lanes irmãs:** Gorilla (backend Rust/docs) e Unicorn (Fase 0 tooling/QA). Sem sobreposição de escrita; esta sessão foi read-only no código de produto.
- **Dados:** somente DEMO e fixtures IPC sintéticas (`tests/support/demo-tauri-ipc.ts`). Nenhum dado de caso, nome de evidência real ou conteúdo de evento real foi usado.

## 2. Método

1. Leitura estática completa de `src/` (views, componentes, hooks, i18n, lib, router, estilos) e da superfície pública da shell Tauri.
2. Revisão visual com Playwright (Chromium) em lotes de **no máximo 2–3 screenshots**, 24 capturas no total, cobrindo as 8 rotas, 4 temas, viewport móvel 390×844, locale `en`, deep link inválido, paleta de comandos e modal de preferências. Artefatos em `/home/jose/.jcode/scratch/jaguar-ui/ui-01..24-*.png`.
3. Sondas instrumentadas no browser: contraste efetivo de placeholders por tema, overflow horizontal em 1440×960 / 720×900 / 390×844, smoke das 8 rotas com coleta de `console`/`pageerror`.
4. Verificações mecânicas: paridade i18n por AST TypeScript, cobertura de tokens CSS usados vs. definidos, varredura de higiene (`TODO`/`FIXME`, `console.*`, `: any`, `innerHTML`, `eval`, `fetch`), cobertura de classes utilitárias no CSS buildado.
5. Cross-check dos achados FR-01 a FR-12 de `docs/FRONTEND_INTENSIVE_REVIEW.md` contra o estado atual do código.

O Playwright MCP do host estava quebrado (esperava Chrome em `/opt/google/chrome/chrome`, sem sudo para symlink). A revisão usou scripts CJS próprios com o `@playwright/test` do `node_modules` do workbench (`ui_shots.cjs`, `contrast2.cjs`), sem instalar nada e sem alterar o produto.

## 3. Resultado executivo

| Classe | Resultado |
|---|---|
| Defeitos de apresentação confirmados | **JAG-01:** botões `field-button` sem nenhuma regra CSS (ResponseView); **JAG-03:** severidade `UNKNOWN` sem tratamento visual dedicado |
| Gap de stack/build | **JAG-02:** Tailwind 4 importado, mas o CSS buildado (34.113 bytes) contém apenas preflight + tokens `--tw-*`; zero classes utilitárias em uso |
| Resultado condicional | **JAG-04:** geometria desktop de alvos da Timeline (FR-12) — alvos de 44px só existem na media query ≤640px |
| Gap de QA | **JAG-05:** nenhum teste detecta classe CSS inexistente nem cobre o badge `UNKNOWN`; 101 testes Playwright passaram com JAG-01 presente |
| Remediações anteriores confirmadas | FR-01 (contraste), FR-02 (deep link), FR-03 (favoritos REAL) verificadas no código e/ou no browser |
| Aceite estético humano e AT | **PENDING-HUMAN** (inalterado; esta sessão não substitui aceite humano) |

O frontend está em bom estado geral: higiene de código limpa, i18n íntegro, tokens completos nos 4 temas, zero erros de console nas 8 rotas e superfície de segurança da shell Tauri mínima e coerente com as ADRs. Os achados são localizados e de baixo risco de correção.

## 4. Verificações positivas (claims confirmados)

| Item | Evidência obtida nesta sessão |
|---|---|
| FR-01 contraste de placeholders | Medição no browser contra o fundo efetivo: Sinal **8,70:1**, Porcelana **5,54:1**, Vento Áureo **7,60:1**, Alto contraste **21,00:1**. Todos ≥ 4,5:1 (WCAG AA). Remediação confirmada; teste `@a11y` existe em `tests/frontend-review.spec.ts:114`. |
| FR-02 deep link inválido | `#/timeline?event=not-present-xyz` reconcilia para o evento `evt-420` com aviso `role="alert"` e sem `pageerror` (captura `ui-22`). Implementação em `App.tsx:166-180` (fallback + `navigateWithRouter` com `replace`) e aviso em `TimelineView.tsx:177-181`. |
| FR-03 favoritos REAL | `nativeBookmarksByJob` indexa favoritos por `jobId` (`App.tsx:107-110`), eliminando a dependência da página IPC carregada. |
| Rotas e console | Smoke das 8 rotas (`/overview`, `/evidence`, `/timeline`, `/detections`, `/bookmarks`, `/response`, `/reports`, `/audit`, com `/` redirecionando para `/timeline`): todos os `h1` esperados presentes, **zero erros de console** e zero `pageerror`. |
| Overflow horizontal | **0px** de overflow de página em 1440×960, 720×900 e 390×844, confirmando o claim de `docs/LUME_WORKBENCH_DESIGN.md` §Validation evidence. |
| i18n | Paridade exata por AST: **407/407 chaves-folha** pt-BR vs. en (23 nós-objeto por dicionário), zero chaves exclusivas de qualquer lado. Teste de paridade existe em `src/i18n/i18n.test.ts:33`. |
| Tokens CSS | 18 custom properties usadas, 18 definidas; diff por bloco de tema mostra os 4 temas completos (`--row` só muda por `data-density`, o que é intencional). O susto anterior com `--muted` foi falso positivo de varredura. |
| Higiene de código | Zero ocorrências de `TODO`/`FIXME`, `console.*`, `: any`/`as any`, `innerHTML`/`dangerouslySetInnerHTML`, `eval`, `fetch`/`XMLHttpRequest`/`WebSocket` em `src/` e `src-tauri/src/`. |
| Navegação móvel | Bottom navigation ≤640px com 4 destinos primários (Visão geral, Timeline, Detecções, Resposta) + "Mais destinos", conforme contrato do teste `tests/workbench.spec.ts:524` e CSS `styles.css:1456+`. |
| Shell Tauri — CSP | `tauri.conf.json:15`: `default-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`; sem origens remotas. |
| Shell Tauri — capabilities | `capabilities/default.json`: somente `core:default`. Sem `fs`, `shell`, `dialog`, `http` ou `updater`. Superfície mínima coerente com ADR-0034/0035. |
| Shell Tauri — erros IPC | `contracts.rs:60-61`: contrato documentado de mensagens sanitizadas, sem paths, payloads de evento, filenames, SQL ou stderr do engine. |
| Shell Tauri — importação | `backend.rs:366-382`: `import_evidence` exige path absoluto, `canonicalize`, rejeita não-arquivo; `run_json_bounded` lê stdout em chunks de 8.192 bytes com teto (`MAX_STDOUT_BYTES`) e stderr limitado. |

## 5. Achados

### JAG-01 (P2, confirmado): botões de ação da Resposta sem nenhum estilo

**Fato.** `src/views/ResponseView.tsx:90` (submit "Carregar plano") e `:111` (retry em estado de erro) usam `className="field-button"`. Não existe **nenhuma** regra `.field-button` em `styles.css`, `views.css` ou em qualquer outro arquivo do projeto. Como o Tailwind não gera utilitários (JAG-02), esses botões renderizam com o estilo nativo do browser: fundo cinza-padrão, borda padrão, tipografia do sistema — quebrando a identidade visual, os tokens de tema e a hierarquia de ação da view. No tema escuro, o botão nativo claro destoa de toda a paleta.

**Por que passou despercebido.** Nenhum teste verifica computed style ou aparência de ações primárias; a suíte Playwright valida comportamento (habilitar/desabilitar, submit, retry), não apresentação. Ver JAG-05.

**Recomendação.** Substituir por `className="button button-secondary"` (padrão já usado nas demais views) ou definir `.field-button` com os tokens do tema. Correção de 2 linhas, risco baixíssimo. Adicionar asserção de computed style no teste da Resposta.

### JAG-02 (P3, confirmado): Tailwind 4 presente sem nenhum utilitário em uso

**Fato.** `styles.css:3` tem `@import "tailwindcss"` e o build usa `@tailwindcss/vite` (`package.json`: `tailwindcss@^4.3.5`, `@tailwindcss/vite@^4.3.5`). O CSS buildado (`dist/assets/index-*.css`, 34.113 bytes) contém apenas o preflight e variáveis `--tw-*` de tema; nenhuma classe utilitária. Todas as ~90 classes usadas nos `.tsx` são cobertas por CSS hand-written — exceto `field-button` (JAG-01).

**Consequência.** Custo de build e de dependências (plugin Vite + pacote) sem benefício atual; o preflight aplica resets globais que podem divergir silenciosamente do CSS autoral em upgrades de major; e há um risco de falsa sensação de cobertura ("o Tailwind resolve") — exatamente o mecanismo que escondeu JAG-01.

**Recomendação.** Decisão consciente, registrada: (a) adotar utilitários de fato no caminho shadcn/ui previsto pela ADR-0036 D-2.3, ou (b) remover o `@import` e as dependências e registrar a saída na ADR-0036 D-1.2 (que hoje diz "Tailwind CSS 4 permanece"). O que não se justifica é o estado intermediário indefinido. Não é urgente; é higiene de stack e de supply chain.

### JAG-03 (P3, confirmado): severidade `UNKNOWN` sem cor semântica

**Fato.** `src/lib/native.ts:156-174` (`nativeSeverity`) retorna `"UNKNOWN"` no branch `default` — alcançável com qualquer severidade de evento fora do conjunto mapeado. O CSS estiliza apenas `.severity-HIGH` (`styles.css:709`), `.severity-MEDIUM` (`:712`), `.severity-LOW` e `.severity-INFO` (`:715-716`), além do destaque de linha `:has(.severity-HIGH)` (`:509-510`). `UNKNOWN` cai no `.status-badge` base, sem diferenciação.

**Consequência.** Viola o brand commitment de "rigorous color semantics" e o princípio de produto nº 3 (estados visivelmente distintos): um evento com severidade não reconhecida fica visualmente idêntico a um estado neutro qualquer, sem sinalizar ao analista que a proveniência do dado é degradada.

**Recomendação.** Definir `.severity-UNKNOWN` com tratamento deliberado (ex.: `var(--muted)` com borda tracejada ou ícone de incerteza) e um teste Vitest/Playwright que instancie um evento com severidade fora do mapa e valide o badge.

### JAG-04 (P2 condicional, mantido): alvos da Timeline no desktop

**Fato.** No desktop, `.icon-button` mede 32×32 (`styles.css:397-399`) e `.row-select` é texto de 12px com `padding: 0` (`:685-695`). Os alvos de 44px existem apenas na media query ≤640px (`:1448-1454`, incluindo comentário sobre arredondamento fracionário). A linha inteira da tabela recebe clique, o que mitiga o caso.

**Avaliação.** 32×32 satisfaz WCAG 2.5.8 (mínimo 24×24 CSS px, nível AA). O texto `.row-select` (~20px de altura efetiva) fica abaixo de 24px, mas a exceção de espaçamento/alvo equivalente provavelmente se aplica por causa da linha clicável — veredito condicional, coerente com a triagem FR-12/PB-06 já registrada. **Não há defeito AA automático no desktop.**

**Recomendação.** Manter como revisão manual com teclado (foco visível + ativação) antes de qualquer mudança de geometria; se alterado, medir densidade resultante para não degradar o "controlled density" exigido pelo produto.

### JAG-05 (P2 de processo, confirmado): suíte não detecta classe CSS inexistente

**Fato.** JAG-01 e JAG-03 coexistem com Vitest 77/77 e Playwright 101/101 verdes (rodados por Unicorn em `6a86f2c`). Existe `styles.test.ts` que rejeita token CSS sem definição, mas nada que valide a relação inversa: `className` usado em `.tsx` sem regra correspondente.

**Recomendação.** Teste Vitest barato: extrair `className` estáticos dos `.tsx` (regex ou AST), extrair seletores de classe de `styles.css` + `views.css` e falhar para classes sem regra (com allowlist para classes condicionais conhecidas). Isso teria capturado `field-button` e `severity-UNKNOWN` estaticamente, sem browser. Complementar com 1 asserção de computed style na ação primária de cada view no Playwright.

## 6. Observações de design e UX (revisão visual)

Base: 24 capturas em lotes de ≤3, com análise por parte (cabeçalho, filtros, coleção, inspetor, estados vazios, navegação). Dados sempre DEMO.

**Forças observadas.**

1. **Hierarquia e densidade.** A espinha cronológica (Timeline como rota inicial, `/` → `/timeline`) e a densidade controlada estão coerentes com `LUME_WORKBENCH_PRODUCT.md`. A grade não tem filler de dashboard genérico; números e estados têm rótulo e próximo passo.
2. **Temas.** Sinal (escuro), Porcelana (claro), Vento Áureo e Alto contraste mantêm a mesma arquitetura de painéis e tokens; a alternância não quebra layout nem contraste (medido). O tema dourado preserva legibilidade de badges e seleção.
3. **Estados explícitos.** Loading, vazio, vazio-por-filtro e erro são inspecionáveis e rotulados (`role="status"`/`role="alert"` nos pontos certos, ex. `TimelineView.tsx:294,299`). O aviso de deep link inválido é informativo sem bloquear a leitura.
4. **Móvel.** A 390×844 não há overflow de página; o inspetor vira sheet, a bottom navigation nomeia os 4 destinos primários e agrupa o restante em "Mais destinos", e os alvos móveis seguem o mínimo de 44px do CSS.
5. **Modal e paleta.** Preferências e paleta de comandos têm foco contido, Escape funcional e copy coerente com a remediação FR-09.

**Ressalvas.**

- A revisão visual é em browser (DEMO). Não é execução nativa Tauri nem prova de comportamento com IPC real; as camadas de evidência permanecem separadas conforme `LUME_WORKBENCH_PRODUCT.md`.
- Aceite estético humano, teste com tecnologia assistiva (AT-SPI/leitor de tela) e validação nativa continuam **PENDING-HUMAN/PENDING**, como já registrado em `docs/LUME_WORKBENCH_DESIGN.md`.
- JAG-01 é a única quebra visual objetiva encontrada nas capturas da view de Resposta; as demais views não apresentaram defeito de apresentação nos estados exercitados.

## 7. Sugestões de projeto, ferramentas e alternativas

Sugestões do operador foram solicitadas para esta seção. Nada aqui é requisito; adoção segue a regra de necessidade demonstrada (AGENTS.md §8, ADR-0036).

1. **Guarda estática de classes CSS (curto prazo, maior valor).** Implementar JAG-05 como Vitest puro, sem dependência nova. Alternativa com dependência: Stylelint com `no-unknown-custom-properties` já coberto parcialmente por `styles.test.ts`; não justifica nova ferramenta por si só.
2. **Resolver a posição do Tailwind (JAG-02).** Se a escolha for removê-lo, o Vite já minifica CSS com Lightning CSS/esbuild; nenhum substituto é necessário. Se for adotá-lo de fato, fazer junto com shadcn/ui local (ADR-0036 D-2.3) e medir o CSS final.
3. **Cobertura visual mínima sem regressão de screenshots.** Em vez de um sistema pesado de visual regression, 1 asserção de computed style por ação primária (cor de fundo não-nativa + fonte herdada) pega a classe inteira de defeitos de JAG-01 com custo quase zero e sem flakiness de pixel.
4. **Bindings IPC.** `src/lib/bindings.ts` mantém DTOs manuais alinhados a `contracts.rs`. A geração via `tauri-specta` já está prevista na ADR-0036 D-3.4; esta auditoria não encontrou divergência de contrato, mas a duplicação manual continua sendo o ponto frágil estrutural. Priorizar a geração elimina uma classe inteira de drift frontend/backend.
5. **Ferramentas de sessão (não-produto).** O host se beneficiaria de corrigir o caminho do Chrome esperado pelo Playwright MCP (ou apontar `CHROME_PATH` para o Chromium já instalado). Os scripts CJS em `/home/jose/.jcode/scratch/jaguar-ui/` são reutilizáveis para futuras revisões visuais em lote e podem ser portados para `scripts/` se o projeto quiser, sem entrar no runtime.
6. **Crates.** Nenhuma troca de crate Rust é recomendada por esta lane; a shell está enxuta e coerente com o threat model de operador local único (ADR-0007). O overflow de `epoch_micros` encontrado por Unicorn (`protocol/src/normalize.rs`) já foi corrigido com aritmética verificada — sem necessidade de dependência nova.

## 8. Limitações

- Revisão somente DEMO/fixtures; nenhum dado de caso real, nenhum IPC real, nenhum smoke nativo Tauri executado por esta sessão.
- Nenhum gate Rust executado por jaguar (divisão de carga com Gorilla/Unicorn no host de 3,7 GiB); `just workbench-check`/`workbench-verify` completos foram executados por Unicorn, não re-rodados por esta sessão, que validou o frontend por sondas próprias.
- Contraste medido apenas para placeholders (FR-01) e verificado visualmente para demais textos; o teste axe `@a11y` existente cobre as 8 views, mas não foi re-executado aqui.
- Aceite estético e AT permanecem humanos e pendentes.

## 9. Próximos passos propostos (ordem de valor)

1. **JAG-01:** corrigir `field-button` (2 linhas) + asserção de computed style na Resposta.
2. **JAG-05:** guarda Vitest de `className` sem regra CSS — previne a recorrência de JAG-01/JAG-03.
3. **JAG-03:** estilo deliberado para `.severity-UNKNOWN` + teste com severidade fora do mapa.
4. **JAG-02:** decisão registrada sobre Tailwind (adotar no caminho shadcn ou remover com nota na ADR-0036).
5. **JAG-04:** revisão manual de teclado da Timeline no desktop antes de qualquer mudança de alvo; manter densidade.
6. **Médio prazo:** geração de bindings com `tauri-specta` (ADR-0036 D-3.4) para eliminar drift manual de DTOs.

## 10. Artefatos e rastreabilidade da sessão

- Capturas: `/home/jose/.jcode/scratch/jaguar-ui/ui-01..24-*.png` (8 rotas × temas + móvel + en + deep link + paleta + preferências).
- Scripts de sonda: `/home/jose/.jcode/scratch/jaguar-ui/ui_shots.cjs`, `contrast2.cjs` e probes inline (Node + `@playwright/test` local).
- Estado do run: `/home/jose/.jcode/overnight/runs/overnight_1796260301915_5502285061410057009/` (`review-notes.md`, `task-cards/task-jaguar-frontend-static-audit.json`, `validation/`).
- Coordenação: DMs cross-swarm com Unicorn (porta 4173 liberada após o término das capturas; `PLAYWRIGHT_PORT` validado em `6a86f2c`) e Gorilla (divisão de lanes sem sobreposição).
- Produto alterado por esta sessão: inicialmente nenhum; após delegação explícita do root Unicorn (task-017), a sessão implementou o fix bounded JAG-01+JAG-03+JAG-05 descrito na §11. Integração (revisão/commit) fica com o root Unicorn; jaguar não commita nem faz push.

## 11. Remediação de 2026-12-03 (fix bounded delegado)

Escopo ACK com Unicorn: somente `ResponseView.tsx`, `styles.css`, `styles.test.ts` e `tests/e2e/smoke.spec.ts`. Sem JAG-02 (decisão ADR), sem JAG-04 (condicional), sem dependências, sem redesign. Gorilla foi abandonada pelo operador às 10:25Z e substituída por Kangaroo (read-only, sem frontend); nenhuma coordenação com Gorilla foi necessária.

| Achado | Correção | Before (repro) | After (gate) |
|---|---|---|---|
| JAG-01 | `ResponseView.tsx:90,111`: `field-button` → `button button-secondary` | Novo teste Playwright de computed style falhou com `display: block` nativo em `field-button` (exit 1) | Asserções calibradas para o contrato real do `.button-secondary` passam nos dois botões (Carregar plano e Tentar novamente): display flexível (`inline-flex` blockifica para `flex` dentro do form), raio 5px, fundo transparente, fonte Source Sans |
| JAG-03 | `styles.css`: `.severity-UNKNOWN { color: var(--muted); border-style: dashed; }` — distingue proveniência degradada de LOW/INFO sem quinta cor | Novo teste de família `severity-*` falhou para UNKNOWN (exit 1) | Família HIGH/MEDIUM/LOW/INFO/UNKNOWN coberta e verde |
| JAG-05 | `styles.test.ts`: guarda AST de `className` estáticos sem regra CSS (com allowlist documentada de ganchos semânticos e controle de falsos positivos de arrays/prefixos dinâmicos) | Guarda falhou apontando `field-button` (exit 1) | Guarda verde; fixture mínima prova que o detector falha para classe sem regra |

**Evidências no run:** `validation/jaguar-fix-before-vitest.txt` (exit 1, 2 failed/4 passed), `validation/jaguar-fix-before-playwright.txt` (exit 1), `validation/jaguar-fix-after-check.txt` (exit 0, 81/81 Vitest), `validation/jaguar-fix-after-verify.txt`, `validation/jaguar-fix-after-playwright.txt`, `validation/jaguar-fix-after-jag01-single.txt` (exit 0). Comandos e exits na seção de validação do cartão `task-jaguar-jag01-jag03-jag05-fix`.

**Ajustes de execução (2).** (1) A primeira versão da guarda usou `import.meta.url` para localizar `src/`; a suíte completa em ambiente jsdom altera o scheme e quebrou o helper — corrigido para `process.cwd()` antes do gate final. (2) A primeira versão das asserções computed-style esperava `inline-flex` e fundo `--panel-2`; o contrato real do `.button-secondary` é display flexível blockificado e fundo transparente. A falha After resultante foi tratada como **calibração do teste**, não defeito de produção (orientação explícita do root Unicorn: não alterar produção para satisfazer asserção). O Before dos achados permanece válido: a falha original era o botão nativo sem regra, não o helper nem a calibração.

Os próximos passos 1–3 da §9 ficam **implementados e verificados nesta working tree** (não commitados por jaguar); restam JAG-02 (ADR), JAG-04 (revisão manual) e a geração de bindings como trabalho futuro.

**Sem nova lição de repositório além das já registradas** (a lição operacional sobre Playwright MCP quebrado e sondas CJS fica registrada nas notas do run; se recorrente, promover a controle executável conforme AGENTS.md §16).
