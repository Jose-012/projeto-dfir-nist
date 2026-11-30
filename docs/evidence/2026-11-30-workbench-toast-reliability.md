<!-- doc-type: evidence | status: current -->
# EVD-078 - Timer de notificações repetidas no Workbench

> **PASS no escopo frontend local.** Repetir uma notificação com o mesmo texto passou a reiniciar seu tempo de exibição. O Before falhou com o App do commit-pai e o mesmo teste After. A clean archive de `de0a005` passou Vitest 54/54 e Playwright 80/80. Esta evidência não fecha toda a confiabilidade visual nem substitui aceite humano.

## Implementação e fronteira

- Commit `de0a0056021089366e16dd39497d60ebb6aa28cc`, tree `4b5533be36a49fed41ae438c62b41bb9de334977`, somente `App.tsx` e `workbench.spec.ts`.
- O estado do toast agora contém `{ id, message }`. Cada chamada de `notify` incrementa a identidade, inclusive quando o texto é igual. O efeito depende do novo objeto e reinicia o timeout de 3,5 s.
- O callback do timer só remove o estado se o ID atual ainda for o seu. Um timer antigo não pode apagar uma notificação mais recente.
- Não houve nova dependência, alteração de layout, foco, IPC, contratos Rust, engine, SQLite ou regras forenses.

## Controle Before/After

- O Before usou `App.tsx` do pai `ea083681266b62d83747ce1c7d496787a904ca79` e o teste exato do After, ambos confirmados por `cmp` em archive sem `.git`.
- Após 2,0 s, repetição por Enter e mais 1,6 s, `role=status` estava ausente. Playwright falhou com **exit 1 esperado** na linha 806, provando que a segunda ação herdava o timer da primeira.
- O After direcionado passou **1/1**, sem retry. O foco permaneceu no botão, o aviso continuou presente e só saiu após mais 1,9 s.
- Os quatro fluxos relacionados passaram **4/4**: Escape/foco, copiar ID, downloads/verificação DEMO e falha de clipboard.

## Verificação

- Working tree: `just workbench-check` com Biome em 48 arquivos, ESLint, typecheck e Vitest **54/54**. `just workbench-verify` passou build, configuração, seis guardas Python e Playwright **80/80**.
- Archive `git archive de0a005`, sem `.git` nem target interno. O root `Cargo.toml` corresponde ao HEAD e os dois arquivos do changeset foram comparados a `git show de0a005:<path>`.
- `pnpm install --offline --frozen-lockfile` e os três binários necessários passaram, com Node 26.13.1 e pnpm 10.24.0.
- Na archive, `just workbench-verify` repetiu Biome em 48 arquivos, Vitest **54/54**, seis guardas e Playwright **80/80**, incluindo a regressão de toast.
- `execution-exits.log` separa a falha Before esperada dos gates After. Não houve alteração de teste para reduzir o rigor nem retry para esconder flakiness.
- Após a redação e as referências, `just doc-gate` passou **81 testes**; seu log bruto integra os artefatos.

## Limites

- Layout compacto, flicker, animações, reduced motion e demais ações assíncronas continuam na tarefa ampla de confiabilidade. Não houve aceite visual humano.
- Não houve novo gate Cargo/Rust, smoke AT-SPI nativo, E2E headless, CI, packaging, push ou release. Playwright usa browser e, nos demais fluxos nativos, IPC explicitamente simulado.
- Windows, Linux aarch64 e incidente real permanecem pendentes.

## Artefatos

| Arquivo | SHA-256 |
| --- | --- |
| `workbench-toast-reliability/after-build.log` | `b2b39331694584da31675b4abb31993226b64b70e38517283f476c50e671caf1` |
| `workbench-toast-reliability/after.log` | `a34b7582bf1dd899c0036f47de7fde8813f08631d46bd5e4692c69b23efabfb3` |
| `workbench-toast-reliability/archive-identity.log` | `1d8bedd79fffe34570bac12437eb08c442b921a7756f0708d3e292dbb22ab2b3` |
| `workbench-toast-reliability/before-control-identity.log` | `b7e584837a4fc8709ccb5e22154e750bff8f10b1ba100593551023e611c0cf05` |
| `workbench-toast-reliability/before-final.log` | `18b68f1da53bca0ffd8f08ed8820ebff604d444d8ff9d151b7264fa199195afa` |
| `workbench-toast-reliability/clean-workbench-verify.log` | `04f71e59b750c8022f0ca06e454d9fd0c72c46fdac3260c2b2bde52ba9f7a34e` |
| `workbench-toast-reliability/doc-gate.log` | `a36595dc09fdf118f9d7d28a971e359d7fc1a6a5e8f89374f51de1a846fc3529` |
| `workbench-toast-reliability/execution-exits.log` | `f34b8f994f6dbf84f32e112c590c386f8fc97b0612cf11d32fc229b4a3746226` |
| `workbench-toast-reliability/pnpm-offline.log` | `4e81e56d0fccc0a46cb714a3dcab43c5443b5989322cc4aa960509ff67de1ec0` |
| `workbench-toast-reliability/related-playwright.log` | `82fae085c56ada058ba8469d8a921ae7987da15cd3e659a890e9335b2beb8002` |
| `workbench-toast-reliability/workbench-check.log` | `c0d49882d35dff6d43f1ddba32be36a8a2bd8ec94bffbc4696850ede0c6a6c71` |
| `workbench-toast-reliability/working-workbench-verify.log` | `1fe409f78591c8ea894abf0967f731a75e3a6ebe24e2d18814d7d5e2c0e88c76` |
