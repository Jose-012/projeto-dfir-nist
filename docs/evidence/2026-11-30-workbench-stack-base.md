<!-- doc-type: evidence | status: current -->
# EVD-075 — Strict adicional e diálogos Radix/Motion no Workbench

> **PASS no escopo local Linux x86_64.** O Workbench adotou strict adicional de TypeScript e um wrapper shadcn/Radix local com Motion, sem recursos remotos. Escape fecha o diálogo e devolve foco ao gatilho. A archive limpa de `638f7c9` passou os gates Rust, documentais e frontend. Esta evidência não cobre TanStack Router, Query, Specta ou Biome.

## Implementação e fronteira

- Strict: commit `fd23cdbbfd5e35a8db52ba912efaffcec86ae115`, com `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitOverride` e `noImplicitReturns`, sem supressões amplas.
- Diálogos: commit `638f7c9397e3f7ccef95f5b2f1583377df9cfc32`, tree `84b66246ba1a755b50110f23c50fc8757811621d`.
- Dependências diretas pinadas: `@radix-ui/react-dialog 1.3.1`, `motion 14.14.0`, `clsx 2.1.1` e `tailwind-merge 3.7.1`. Esses pacotes e a família Radix/Motion usam MIT no inventário executado.
- O componente local controla `open`, usa `AnimatePresence`, `LazyMotion`/`domAnimation` e `useReducedMotion`. A animação dura 140 ms e é reduzida a zero quando solicitado. Não há CLI shadcn, CDN, fonte remota, telemetria ou chamada de rede no runtime.
- `components.json` documenta a convenção local. `src/components/ui/dialog.tsx` e `src/lib/utils.ts` são código revisável do produto, não saída externa opaca.

## Before/After do foco

1. A inspeção browser anterior mostrou que, após Escape em Preferências, o foco ficava em `<body>`.
2. O primeiro teste com seletor ambíguo falhou antes de medir foco e foi corrigido para o nome exato `Fechar diálogo`.
3. Com o seletor correto, `focus-before.log` reproduziu o defeito real: o diálogo fechou, mas o gatilho Preferências permaneceu `inactive` até o timeout.
4. A captura do elemento ativo antes da abertura e `onCloseAutoFocus` restauram esse elemento quando ainda está conectado. `focus-after.log` passou 1/1 no bundle construído.

## Verificação

- Working tree de `638f7c9`: `just workbench-check` com ESLint, strict typecheck e Vitest **50/50**; `just workbench-verify` com build, configuração Tauri/CSP/assets locais, seis guardas Python e Playwright **79/79**.
- `pnpm audit --prod --json`: zero vulnerabilidades em info/low/moderate/high/critical.
- Bundle final do Modal: **485,83 kB**, 154,51 kB gzip, após `LazyMotion`; não restou aviso de chunk acima de 500 kB.
- Archive `git archive 638f7c9` em `/home/jose/.jcode/scratch/lume-clean-638f7c9.rACvzF`, sem `.git`, sem o overlay `Cargo.toml` e com `cmp` dos arquivos da mudança:
  - `just verify`: **531 passed, 1 skipped**, doctests e Clippy verdes; `validate_fase0` com 0 erros/0 warnings.
  - `just doc-gate`: **81 testes**, todos com sucesso.
  - `just workbench-verify`: Vitest **50/50**, seis guardas Python e Playwright **79/79**, incluindo foco, temas, mobile e IPC explicitamente simulado.
- A instalação limpa com lock congelado foi concluída e a repetição `pnpm install --frozen-lockfile --offline` passou. O target externo final foi `/mnt/hd/projetos/lume/target`.

## Falhas preservadas e correção de método

- Um delimitador JSX residual causou TS1381 e foi corrigido antes dos gates.
- A primeira regressão de foco com seletor exato falhou como descrito acima; não foi reescrita como PASS.
- O primeiro precheck apontou para a raiz errada do sysroot e não executou testes. A raiz correta é `/home/jose/.jcode/scratch/lume-native-sysroot/root`, com GDK/GTK 3.24.49.
- A primeira archive falhou em doctest por `No space left on device` depois de nextest 531/531. Somente o target scratch recuperável foi removido com `cargo clean`; a repetição completa passou.
- A primeira instalação offline da archive falhou por `ERR_PNPM_NO_OFFLINE_TARBALL`. O Workbench então não encontrou `eslint` e não executou. Após instalação com o mesmo lock congelado, a repetição offline e todos os gates frontend passaram.
- Os logs brutos não foram higienizados nem rehashed para melhorar sua aparência.

## Artefatos

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-stack-base/clean-verify-enospc.log` | `5b643cd80af602fd713153671a23bc982dcc9f2aa616acb7dbfdefca1bcebcac` |
| `workbench-stack-base/clean-verify.log` | `4f2cac2e5bb06f167d0f647b11f30cc89cb899d0d100872bf19a0f16e8c2a38f` |
| `workbench-stack-base/clean-workbench-setup-failure.log` | `aeec8b4e07269ef7a3ed3a3eb7c76920074ac075cfc4402fa34006a9f0970827` |
| `workbench-stack-base/clean-workbench-verify.log` | `90afef851d66cfaff176380fcca4c97790034c0d3ef3e434c03e6c405efcb7db` |
| `workbench-stack-base/clean-doc-gate.log` | `1b22fb4f1d7659f10ec1fc1cb464e9e93b6c0809ea292f522b1fe6c849f2f9e8` |
| `workbench-stack-base/focus-before.log` | `8bbaf336c110d69f459da7e1c8097e204f9c623a35acfb05ec871baf2a6bfaed` |
| `workbench-stack-base/focus-after.log` | `031bfb1ad11074849f55dace8c5a659ce79e6fd6fe7b1204a809c97c39289c94` |
| `workbench-stack-base/pnpm-offline-before.log` | `975a8c98dbe636e0e940bc195c0589c4561800a465727372c3815291114b1768` |
| `workbench-stack-base/pnpm-offline-after.log` | `2a257a23de2c8523262e277bfd88edb3aa4b59975c8c31122873a17fc23d7638` |
| `workbench-stack-base/pnpm-audit.json` | `78bc4dc055f00b5afbc412e825cb189a730565f6e4705c3772a0654623b532bd` |
| `workbench-stack-base/pnpm-licenses.json` | `842e2ab9c619d1aa9606437815d380847959e8f44254b3f1a8fe268b38c7bd80` |

## Limites

- Não houve novo smoke AT-SPI nativo, E2E headless, supply-chain Cargo, CI remoto, packaging ou release. Os seis testes Python são guardas do harness, não execução nativa da WebView.
- IPC simulado em Playwright não é evidência nativa. Detecções, Resposta, Relatórios e Visão geral continuam DEMO.
- Windows, Linux aarch64, incidente real e aceite visual/humano permanecem pendentes. Nenhum push, publicação ou aceite de produção decorre desta evidência.
