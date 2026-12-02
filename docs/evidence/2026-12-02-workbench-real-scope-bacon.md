<!-- doc-type: evidence | status: current -->
# EVD-085 - Escopo real PT/EN no Workbench e validação do Bacon

> **PASS no escopo frontend local e no job Bacon executado.** O texto REAL de Evidências deixou de classificar as demais visões como DEMO e passou a enumerar as capacidades reais vigentes, mantendo DEMO separado. O Before falhou na nova asserção; a clean archive de `0240652` passou Vitest 75/75 e Playwright 93/93. `bacon --headless check-fast` executou `cargo check --workspace --locked` até `Finished`, sem substituir `just verify`.

## Implementação e fronteira

- Commit `024065280cc4db57518bcfcce6506e398071b4d5`, tree `e71bd8677bee54c825d8ee1b31a75623f70c0409`, somente `pt-BR.ts`, `en.ts` e `workbench.spec.ts`.
- PT-BR e English agora citam importação, análise, timeline, incidentes, detecções, Resposta somente leitura, previews de entregáveis, custódia e auditoria. A frase não promove Visão geral, execução de resposta, exportação assinada ou distribuição a REAL.
- A regressão do cenário Tauri com IPC simulado exige o texto completo em PT-BR e English, sem novas chamadas IPC na troca de idioma, e conserva as verificações axe existentes.
- Não houve mudança de IPC, contratos Rust, engine, persistência, regras forenses, dependências ou lockfiles.

## Before, After e clean archive

- O Before terminou **exit 1 esperado** em 19,199 s porque a nova frase PT-BR não existia. O diagnóstico e o locator completos estão preservados.
- O primeiro After também falhou na mesma asserção porque o comando Playwright direto reutilizou o preview Vite anterior. Essa tentativa não conta como PASS nem como regressão do texto corrigido.
- `pnpm test:e2e` reconstruiu TypeScript/Vite e terminou exit 0. O `--` encaminhado pelo script executou a suíte inteira, **93/93**, incluindo o caso corrigido.
- A clean archive de `0240652` não continha `.git`, `target`, `node_modules` ou `dist`. Os três arquivos modificados foram comparados por `cmp` a `git show HEAD:<path>`.
- A primeira instalação offline da archive falhou com `ERR_PNPM_NO_OFFLINE_TARBALL` para `cross-spawn@7.1.0`, antes dos testes. O retry com o store efetivo `/mnt/hd/.pnpm-store/v10` reutilizou **316 pacotes, zero downloads**, com lockfile congelado.

## Gates frontend

- Working tree: `just workbench-check` passou Biome em 59 arquivos, ESLint, typecheck e Vitest **75/75**.
- Working tree, sem concorrência com Bacon: `just workbench-verify` terminou exit 0 em 170,487 s, com Vitest **75/75**, doctor **6/6**, guardas **18/18**, três PASS de configuração e Playwright **93/93**.
- Clean archive: `just workbench-verify` terminou exit 0 em 172,646 s, repetindo Vitest **75/75**, doctor **6/6**, guardas **18/18**, três PASS de configuração e Playwright **93/93**.
- Os warnings conhecidos de Rollup/Vite sobre diretivas e sourcemaps de dependências e o aviso pnpm sobre o build script de esbuild permanecem nos logs brutos. Não foram convertidos em ausência de diagnóstico.
- `just doc-gate` executou **81/81 testes**, com PASS documental, playbook e repo audit, mantendo somente os quatro warnings estáticos conhecidos de requirements do Workbench.

## Bacon e término do watcher

- A primeira execução chegou a `Finished dev profile` em **1m10s**. O wrapper procurava uma substring exata no log bruto, mas hyperlinks ANSI/OSC separavam o marcador; o watcher ficou ocioso após o Cargo terminar.
- Após confirmar `Finished` e ausência de Cargo/rustc, somente o Bacon ocioso recebeu SIGTERM. O wrapper terminou 241 com `marker=false` e `watcherReturncode=-15`; essa falha do harness está preservada.
- O wrapper foi corrigido para remover sequências CSI/OSC antes da comparação. Um controle offline sobre o log inicial confirmou o novo marcador sem repetir Cargo.
- O retry terminou wrapper exit 0 em **14,020 s**, `marker=true`, Cargo `Finished` em **11,97 s** e encerramento intencional do watcher. Não restaram processos Bacon, Cargo ou rustc.
- Isso comprova o job `check-fast` e o encerramento controlado nesse host, não desempenho universal nem a cobertura de `--all-targets`, testes, Clippy ou doctests.

## Limites

- Playwright usa browser e IPC explicitamente simulado. Não houve novo smoke AT-SPI nativo, aceite visual humano, gate Rust completo, E2E com engine, supply chain, CI, packaging, push ou release.
- A correção de texto não amplia capacidades do produto. Windows, Linux aarch64 nativo e incidente real permanecem não promovidos.

## Artefatos

`workbench-real-scope-bacon/execution-exits.log` separa falhas Before, preview obsoleto, harness Bacon e setup offline dos gates After. `workbench-real-scope-bacon/SHA256SUMS` cobre os logs e JSONs brutos, o wrapper corrigido, a identidade da archive e o gate documental final.
