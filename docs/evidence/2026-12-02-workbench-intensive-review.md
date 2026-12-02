<!-- doc-type: evidence | status: current -->
# EVD-086 - Remediação da revisão intensiva do frontend

> **PASS no escopo frontend local e nos controles Before/After.** O commit `1656481` corrige FR-01 a FR-11, mantém FR-12 sem alteração visual e separa favoritos REAL do storage DEMO. A clean archive desse commit passou Vitest 77/77 e Playwright 101/101. Instalação offline, validação nativa e aceite humano não são promovidos por esta evidência.

## Implementação e fronteira

- Commit `1656481b7bd8fe93cae114c30e5b7e5718d52796`, tree `ba5931a906a78cc098315b3dfc685ccae73d7828`, com oito arquivos de produção e cinco arquivos de testes.
- Placeholders usam o token definido e opacidade integral. Deep links ausentes são comunicados e reconciliados; paginação REAL não gera aviso falso. O status pendente não apresenta dados DEMO ou REAL.
- Favoritos REAL ficam em memória, agrupados por job e sessão, com total do job e recorte da página explícitos. Nenhum identificador de evento REAL é persistido no frontend nem misturado aos favoritos DEMO.
- A paleta é controlada por React, com vazio e teclado. O filtro tem prévia e diagnóstico associado. Justificativas de confirmação/rejeição são independentes, Overview informa truncamento, preferências descrevem fechamento e vistas nomeadas exigem confirmação.
- FR-12 passou como controle positivo: a linha 820×32 comporta um quadrado 24×24 e o botão funciona por teclado. A interpretação foi cotejada com a página oficial W3C de WCAG 2.5.8.
- Não houve mudança de IPC, Rust, engine, persistência, dependências ou lockfiles. PB-02, PB-03/PB-04, PB-05 e A-05 permanecem sem patch.

## Controles Before/After e falhas preservadas

- A árvore Before `f1a5566aa505a3d9b2a8619ecc8d0d82a8cbafaa` falhou nos sete testes browser destinados aos achados e passou FR-12. O teste de tokens também falhou com `--text-muted`; sua fixture mínima prova o diagnóstico negativo.
- O After focado passou 8/8 após build fresco. `just workbench-check` passou formatação, lint, typecheck e Vitest 77/77.
- A primeira suíte completa teve 100/101 e `workbench_verify_exit=1`: a paleta passou a expor `searchbox`, enquanto um teste existente procurava `textbox`. A consulta acessível foi corrigida sem reduzir a asserção; o focado passou 1/1 antes do gate completo ser repetido.
- O gate final na working tree terminou `workbench_verify_exit=0`, com Vitest 77/77, doctor 6/6, guards 18/18, três PASS de configuração e Playwright 101/101.
- As razões de placeholder medidas após estabilização são 8,70:1, 5,54:1, 7,60:1 e 21,00:1 nos temas Sinal, Porcelana, Vento Áureo e Alto contraste.

## Clean archive e limite offline

- `git archive HEAD` materializou o commit acima sem `.git`; os 13 arquivos do changeset foram comparados por `cmp`. O gate da archive terminou `clean_linked_workbench_verify_exit=0` em 2026-12-02T17:32:01Z, repetindo Vitest 77/77, doctor 6/6, guards 18/18, três PASS de configuração e Playwright 101/101.
- A instalação `pnpm install --frozen-lockfile --offline` falhou antes dos testes com `ERR_PNPM_NO_OFFLINE_TARBALL` para `cross-spawn@7.1.0`, usando o store default dessa invocação. Não houve download nem alteração de lock/configuração para contornar a falha.
- A archive usada no gate recebeu um symlink explícito para o `node_modules` já resolvido no checkout com o mesmo lock. Portanto, o gate limpo isola o código e os artefatos de build, mas **não** comprova uma instalação offline nova nem independência das dependências locais. Instalação offline permanece `PENDING` para este commit.

## Tooling e limites

- jcodemunch resolveu o repositório sem índice carregável; não houve reindexação implícita. Firecrawl consultou somente a página pública W3C. A chamada com ZDR falhou por recurso não habilitado e foi repetida sem esse flag, sem dados do projeto.
- Playwright usa Chromium e IPC explicitamente simulado. Não houve smoke Tauri/AT-SPI novo, backend nativo nesta remediação, Firefox/WebKit, leitor de tela, aceite estético ou revisão humana final.
- Não houve novo `just verify`, E2E com engine, supply chain, CI, packaging, push ou release. O estado de aceite não foi promovido.

## Artefatos

`workbench-intensive-review/execution-exits.log` resume os resultados e `workbench-intensive-review/SHA256SUMS` cobre os logs brutos dos controles, das falhas e dos gates working/clean. A revisão e suas decisões por achado estão em `docs/FRONTEND_INTENSIVE_REVIEW.md` §11.
