# Lume Workbench

Mockup React/TypeScript isolado para revisão da futura interface nativa do Lume. Não é uma aplicação forense operacional e não se conecta ao engine Rust.

## Estado

- Interface implementada com Vite, React, TypeScript, Tailwind CSS e Lucide React.
- Dados inteiramente sintéticos e identificados como DEMO.
- Oito destinos, Timeline com inspector, filtros, bookmarks, vistas salvas, preferências e downloads locais.
- Temas escuro/claro, densidades compacta/confortável e estados ready/loading/empty/error.
- Tauri 2 é a direção futura. Nenhuma migração foi iniciada.
- Aceitação estética humana e verificação nativa continuam pendentes.

## Executar

Use somente pnpm:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra `http://127.0.0.1:5173`. O app não exige serviços externos, backend ou telemetria.

## Validar

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm exec playwright test
```

O runner Playwright constrói o app e abre preview em `127.0.0.1:4173`. Não inicie outro servidor nessa porta durante a suíte.

Resultado final em 2026-11-27:

- Typecheck, produção e ESLint: aprovados.
- Vitest: 20 testes aprovados.
- Playwright: 35 testes aprovados, incluindo os oito headings, filtros, bookmarks, persistência, foco, pressed, Escape, reflow, alvos mobile e downloads.
- axe-core: zero violações na Timeline escura, Timeline clara e diálogo de Preferências.

## Revisão visual

A revisão final usa três recapturas do estado implementado:

1. [Timeline escura, desktop](review/timeline-dark-desktop.png)
2. [Timeline escura, mobile](review/timeline-dark-mobile.png)
3. [Timeline clara, desktop](review/timeline-light-desktop.png)

As recapturas substituem os checkpoints iniciais e correspondem ao estado final. O veredito Impeccable está em [FINISH_REVIEW.md](FINISH_REVIEW.md), com escopo limitado ao mockup. Aceitação humana e validação nativa continuam pendentes.

## Handoff

Leia [TAURI_HANDOFF.md](TAURI_HANDOFF.md) antes de qualquer integração. Não copie fixtures DEMO para produção e não trate localStorage como armazenamento de custódia.
