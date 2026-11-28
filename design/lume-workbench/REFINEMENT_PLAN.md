# Plano de refinamento e migração para Tauri

## Resultado pretendido

Transformar o mockup validado em uma interface de trabalho legível, responsiva e específica do Lume, depois servir essa mesma build em Tauri 2 com contratos Rust explícitos. O produto continua local, offline, sem telemetria e sem apresentar candidatos como conclusões.

O aceite não é "ficou bonito". Cada etapa termina com comportamento reproduzido, teste, captura válida quando visual e um cartão Before/After. A interface integrada não será declarada nativa ou em paridade até essas provas existirem.

## Regras de execução

1. Trabalhar em fatias pequenas, com leitura e validação entre elas para reduzir latência e retrabalho.
2. Capturar e analisar no máximo duas ou três screenshots por lote. Uma nova decisão visual exige terminar a análise do lote atual.
3. Conferir o manifest overnight antes de cada bloco principal e verificar memória antes de builds ou browsers.
4. Preservar `Cargo.toml` e os cinco artefatos preexistentes fora da tarefa. Nenhum stash, reset ou checkout para isolar trabalho.
5. Apenas um comando Rust pesado por vez. Testes de frontend podem ocorrer separadamente, sem competir com outra build pesada.
6. Nenhum worker como reviewer, auditor ou verificador. Workers só recebem implementação independente, com escopo exclusivo e verificação posterior pelo coordenador.
7. Nenhum push, envio, publicação ou efeito externo. Commits locais pequenos somente após gates.
8. Não instalar dependência para resolver efeito possível com plataforma existente. Toda dependência nova exige justificativa e supply chain.
9. Não enfraquecer teste para acomodar a implementação. Se uma asserção estiver errada, provar a mudança de contrato e registrar a razão.
10. Todo dado novo permanece DEMO explícito. Nenhum número, claim ou integração futura é apresentado como fato de produção.

## Decisões de arquitetura e tooling

### Stack principal

**React 19 + TypeScript + Vite + CSS de tokens + Tauri 2 + serviços Rust existentes.** É o menor caminho que conserva o frontend já testado, o ecossistema de acessibilidade e a lógica de domínio. O engine permanece processo separado com stdin/stdout JSONL.

### Alternativas avaliadas

| Alternativa | Ganho possível | Custo neste projeto | Decisão |
|---|---|---|---|
| Svelte ou Solid + Tauri | Menos runtime e outra ergonomia de componentes | Rewrite, novos testes e perda do trabalho validado, sem gargalo React medido | Não migrar |
| Dioxus, Iced ou Slint | UI em Rust/DSL sem React | Reescrever toda a interface e testes, novo sistema de acessibilidade e assets | Não migrar |
| Electron | Ecossistema web semelhante | Mais runtime e memória sem necessidade demonstrada | Rejeitar |
| Neutralino ou WebView direta | Shell menor | Menos contratos, tooling e padrões de segurança já escolhidos para Tauri | Não desviar da decisão |
| Framer Motion ou GSAP | Coreografia complexa | Dependência e runtime para transições que CSS/WAAPI resolvem | Não adicionar |
| Zustand/Redux/XState | Estado global formal | Complexidade extra antes de haver grafo de estado que a exija | `useReducer` e contratos tipados primeiro |
| TanStack Virtual | Janelas para grandes timelines | Dependência útil apenas quando volume real ou benchmark a justificar | Adiar até benchmark representativo |
| `ts-rs` ou Specta | Bindings Rust/TS gerados | Novas crates e macros, mas reduz drift em contratos grandes | Avaliar no vertical slice; começar com DTOs Serde e roundtrip tests |
| Tauri plugins genéricos de FS/shell/dialog | Implementação rápida | Capabilities amplas e superfície desnecessária | Negar por padrão, habilitar apenas por necessidade demonstrada |

### Fronteiras de módulos

```text
React views
  -> adapter WorkbenchRepository
     -> DemoRepository no mockup, claramente identificado
     -> TauriRepository no app integrado
        -> comandos Tauri e eventos tipados
           -> biblioteca dfir-app e camada src/service
              -> persistence/application existentes
                 -> engine separado por JSONL
```

Egui continua disponível durante a migração. Só será removido após paridade funcional, testes e decisão explícita. Não haverá duas implementações de parser, regra, custódia ou relatório.

## Direção visual e motion

- Manter o timetable forense e a route spine.
- Desktop: rail, timeline e inspector fixos por zonas, com 13 px nos eventos e labels de 12 px.
- Tablet: rail compacto com nomes acessíveis, master-detail preservado e filtros em duas linhas quando necessário.
- Phone: barra inferior com Visão geral, Timeline, Detecções, Bookmarks e Menu; eventos em lista; detalhes em sheet.
- Temas: Sinal, Porcelana, Vento Áureo e Alto contraste. Erro, aviso e sucesso mantêm significado estável.
- Motion: 120 ms para feedback, 160 ms para rotina e no máximo 180 ms para overlays. Sem loops ou entrada orquestrada.
- Reduced motion: remover deslocamento e reduzir duração, preservando mudança de estado e foco.

## Fase 0: baseline e contratos de aceite

**Arquivos:** `UX_AUDIT.md`, `REFINEMENT_PLAN.md`, notas e task cards overnight.

1. Registrar HEAD, branch, status e arquivos alheios.
2. Medir desktop e mobile no browser, não apenas no código.
3. Reproduzir navegação, perda de estado, overflow e nomes acessíveis.
4. Ligar cada finding a um teste de aceite e cada dependência a um gate.
5. Reservar IDs de evidência somente depois que logs e arquivos existirem.

**Saída:** findings P1/P2 e plano rastreável. **Status:** concluído.

## Fase 1: confiabilidade funcional antes de estética

### 1A. Roteamento e estado do shell

- Criar `routeFromHash` e usar no estado inicial e em `hashchange`.
- Manter `aria-current` sincronizado com URL e heading.
- Elevar o plano de resposta ao shell e persistir somente em armazenamento DEMO identificado.
- Corrigir clipboard para confirmar sucesso apenas após `await`; erro orienta cópia manual.
- Adicionar `aria-label` e `title` a cada destino em qualquer largura.

**Testes:** Voltar, Avançar, deep link, hash inválido, reload do plano, clipboard rejeitado e oito nomes móveis.

**Parada:** qualquer divergência URL/view ou perda de edição impede a fase seguinte.

### 1B. Filtro previsível

- Separar rascunho de query, canal e gravidade do filtro aplicado.
- Aplicar os três valores na mesma ação, por clique ou Enter.
- Mostrar erro sem apagar o último resultado válido.
- Manter contagem e exportação ligadas ao último filtro válido.
- Impedir saved view vazia ou nome apenas com espaços.
- Oferecer Limpar como ação explícita quando houver filtro aplicado.

**Testes:** select sem Aplicar não altera lista, Enter aplica tudo, erro preserva lista, Limpar restaura, exportação coincide com o conjunto mostrado.

### 1C. Continuidade evento > candidato

- Incluir o ID do candidato na seleção de revisão.
- Destacar e rolar o cartão correto, sem escolher pelo índice.
- Manter estado e motivo ao navegar.
- Adicionar filtro por situação e retorno ao evento relacionado quando houver origem.

**Testes:** `record:420` seleciona `cand-auth-002`; decisão exige motivo; ida e volta preserva a seleção e a decisão DEMO.

## Fase 2: redesign responsivo e legibilidade

### 2A. Shell em três contextos

**Desktop, acima de 1100 px:** rail textual, timeline e inspector lado a lado.

**Tablet, 761 a 1100 px:** rail de 64 px com nomes acessíveis e tooltip, inspector mais estreito, filtros quebrando por grupos.

**Phone, até 760 px:**

- Remover a rail do fluxo e liberar toda a largura.
- Fixar barra inferior compacta, com altura reservada e safe-area.
- Quatro destinos primários nomeados e Menu com todos os oito.
- Mostrar incidente/DEMO sem competir com os comandos.
- Lista de eventos com timestamp, Event ID, resumo, host, severidade e bookmark.
- Selecionar abre sheet de detalhes, com foco preso, Escape e retorno ao evento.
- Nenhuma funcionalidade existe só no desktop.

**Testes de viewport:** 390×844, 720×900, 768×1024, 1024×768, 1280×800 e 1440×960. Medir overflow global e interno, áreas fora da viewport, alvos e último item.

### 2B. Escala tipográfica e densidade

- Eventos: 13 px. Cabeçalhos e labels secundários: 12 px. Badges: 11 px.
- Compacta: aproximadamente 36 px. Confortável: aproximadamente 46 px.
- Monospace somente para dados que precisam de alinhamento.
- IDs longos e descrições quebram ou elidem com acesso ao valor completo, sem clipping acidental.
- Zoom de texto a 200% não remove ações essenciais nem corta campos.

### 2C. Rajadas e carga cognitiva

- Criar agrupamento somente para vizinhos com assinatura equivalente.
- Exibir contagem, intervalo, host, descrição e maior severidade.
- Expandir/colapsar com `aria-expanded`, sem esconder registros da exportação.
- Desativar agrupamento quando o filtro ou a ordenação tornar sua semântica ambígua.
- Preferência permanece opcional e persistente no DEMO.

**Testes unitários:** grupos de 1, 2, 10, severidades diferentes, filtros que quebram sequência e exportação integral.

## Fase 3: temas, motion e estados completos

### 3A. Sistema de temas

| Tema | Cena de uso | Superfície | Acento funcional |
|---|---|---|---|
| Sinal | Sessões longas em baixa luz | Slate frio escuro | Azul de rota e ação |
| Porcelana | Ambiente iluminado e leitura técnica | Cinza frio claro | Azul profundo |
| Vento Áureo | Preferência já presente no produto | Marrom mineral escuro, não cream/terracotta | Dourado controlado, separado do warning por texto |
| Alto contraste | Baixa visão e maior separação de bordas | Preto azulado e branco | Azul claro, bordas reforçadas |

- Um seletor por radio, com nome e descrição, não apenas amostras de cor.
- Persistência DEMO versionada e fallback seguro para valor desconhecido.
- Contraste calculado para texto, muted, accent, danger, warning, success, seleção e foco em cada tema.
- Axe na Timeline, Preferências e uma view secundária em cada tema.
- Capturas dos quatro temas em dois lotes de no máximo duas imagens, mais mobile em lote separado.

### 3B. Motion com tese

**Tese:** a rota continua visível quando o estado muda. O movimento explica origem e destino, nunca decora a espera.

- Tema: transição limitada de cor nas zonas, sem animar o documento inteiro.
- View: opacidade e no máximo 4 px após ação do operador.
- Seleção: background e route node indicam o novo evento sem deslocar a tabela.
- Sheet/modal: entrada curta, saída mais rápida e foco devolvido ao gatilho.
- Toast: pequeno deslocamento e saída automática, também dispensável por ação se necessário.
- Loading: skeleton com texto, sem spinner perpétuo e sem animação quando reduced motion estiver ativo.

**Medição:** motion capture da mesma ação em normal e reduced, com antes, primeiro quadro, meio, último e settled. Inspecionar filmstrip e relatório, não declarar smoothness por CSS.

### 3C. Estados e acessibilidade

- Loading com texto e estrutura estável.
- Empty inicial orienta importação real quando conectado, ou explica a fixture quando DEMO.
- Filtered-empty oferece Limpar.
- Error preserva dados e trabalho, com retry específico.
- Tabs usam `aria-controls`, `tabpanel`, Home/End e setas.
- Sheet fecha por Escape e devolve foco.
- Live regions não repetem contagem a cada tecla.

## Fase 4: validação e duas rodadas de refinamento

### Rodada A, função e geometria

1. `pnpm typecheck`, `pnpm lint`, `pnpm test`.
2. Playwright completo com navegação, histórico, downloads, persistência, filtros e candidatos.
3. Axe em todos os temas e viewports principais.
4. Até três capturas: desktop Sinal, phone Sinal e desktop Porcelana.
5. Corrigir em um lote todos os problemas materiais observados.

### Rodada B, temas e motion

1. Até duas capturas: Vento Áureo e Alto contraste.
2. Motion normal e reduced da sheet e da mudança de tema.
3. Zoom de texto, teclado, empty/loading/error, textos longos e Unicode.
4. Detecção Impeccable uma vez sobre os alvos alterados, depois correções mecânicas.
5. Reexecutar o mesmo conjunto de testes e comparar com Before.

### Performance medida, não presumida

- Medir bundle inicial e assets por tipo no build.
- Medir requests remotos: meta zero em produção e DEMO.
- Medir render inicial e interação com 19 fixtures apenas como smoke, não como benchmark.
- Se houver dataset grande sintético e sanitizado, medir 1.000 e 10.000 eventos antes de escolher virtualização.
- Observar memória do browser e da WebView quando nativo estiver disponível.
- Não publicar Core Web Vitals sem campo real nem chamar uma medida local de desempenho de benchmark representativo.

**Saída da fase:** frontend aprovado nos gates objetivos e pronto para ser congelado como fonte da shell. Aceite estético humano permanece separado.

## Fase 5: decisão Tauri e shell mínima

### 5A. Autoridade e inventário

- Registrar ADR-0034 ou próximo ID livre, superseding apenas as partes de ADR-0017/0029 afetadas.
- Atualizar documentos de arquitetura e toolchain somente onde a decisão mudar.
- Preservar o histórico Egui, sem apagar evidências antigas.
- Confirmar `cargo metadata --locked`, `cargo tree --locked -e features` e duplicados antes de alterar dependências.
- Consultar a documentação Tauri 2 da versão efetiva por Context7/fonte oficial.

### 5B. Reutilizar o domínio

- Extrair `src/lib.rs` com os módulos compartilháveis, mantendo `src/main.rs` como CLI/Egui fino.
- Criar crate `src-tauri` no workspace, sem duplicar `src/service`.
- Definir DTOs Serde em camelCase e erros com `code`, `message`, `retryable`, sem paths ou dados sensíveis.
- Implementar `WorkbenchRepository` no TypeScript antes de substituir chamadas DEMO.
- Manter `DemoRepository` disponível apenas no modo explicitamente DEMO.

### 5C. Configuração segura

- `frontendDist` aponta para a build local do workbench.
- `devUrl` usa Vite loopback somente em desenvolvimento.
- `beforeDevCommand` e `beforeBuildCommand` usam pnpm, nunca npm.
- CSP sem origens remotas, sem `unsafe-eval` e com o mínimo exigido pela build.
- Capabilities vazias ou mínimas. Nenhum shell, filesystem, updater, HTTP ou dialog até o fluxo exigir.
- Fonts e ícones locais. Nenhum CDN, analytics ou request externo.

**Gate:** metadata/config válidos, testes de DTO e frontend build. Ausência de WebKitGTK impede declarar execução nativa, não impede revisar a configuração.

## Fase 6: vertical slices Rust, sem big bang

### Slice 1: saúde da shell e contexto

- Comando `workbench_bootstrap` retorna modo, versão de esquema, incidentes disponíveis e capabilities seguras.
- Frontend mostra loading real, erro e retry.
- Nenhum fixture é carregada silenciosamente em produção.

**Aceite:** modo nativo confirmado por `window.__TAURI_INTERNALS__`, ausência de recursos externos e erro de IPC tratado.

### Slice 2: evidências e timeline real

- Listar evidências do banco através de `src/service`.
- Consultar página de timeline por job, offset, limit e filtro, preservando limites existentes.
- Mapear evento para DTO com evidence ID, parser e record ID.
- Respostas atrasadas carregam request ID e são descartadas se a consulta mudou.
- Seleção preserva contexto e nunca confunde job de outra evidência.

**Aceite:** fixture pública sanitizada percorre evidência > job > página > evento, com 12 eventos conhecidos quando essa for a fixture usada. Logs sem nome de arquivo ou conteúdo de evento.

### Slice 3: candidatos e decisões

- Listar candidatos reais por evidência e situação.
- Confirmar/rejeitar somente após motivo e incidente válidos.
- Usar estados `saving`, `confirmed`, `rejected` e `failed`.
- Resposta atrasada não altera candidato atualmente selecionado.
- Erro mantém motivo no campo e não muda status otimista para estado definitivo.

**Aceite:** candidato nasce PENDING, decisão persiste no SQLite e auditoria, deep link abre o candidato correto.

### Slice 4: custódia, plano e exportação

- Verificação de custódia retorna íntegra, adulterada ou erro, sem booleano ambíguo.
- Plano lê/grava o modelo real de fortalecimento, não o DTO reduzido do mockup.
- Exportação usa destino escolhido pelo operador e recusa overwrite acidental.
- Prévia DOCX/PDF só é anunciada quando o serviço realmente gerar esse formato.

**Aceite:** testes de custódia existentes continuam verdes, exportação filtrada preserva todos os registros do escopo e falha de escrita é específica.

### Fora do port desta rodada, salvo tempo e evidência

- As 13 áreas de incidente completas, updater, assinatura de pacote, Windows, ARM e remover Egui.
- Integrações Sigma/Plaso/KAPE/Zeek/Hayabusa e colaboração em rede.
- Virtualização antes de dataset grande e medição.

## Fase 7: gates e fechamento

### Frontend

```text
pnpm install --frozen-lockfile --offline
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
pnpm test:a11y
```

Cada comando grava log absoluto no diretório overnight e lê contagens/warnings depois. E2E inclui os quatro temas, seis viewports e todos os fluxos clicados.

### Rust e documentação

```text
cargo fmt --all -- --check
cargo check --workspace --locked --all-targets
cargo nextest run --workspace --locked
cargo test --workspace --locked --doc
cargo clippy --workspace --locked --all-targets --all-features -- -D warnings
just doc-gate
just supply-chain
```

Executar o E2E com fixture sanitizada quando o fluxo do engine for afetado. Se WebKitGTK ou ferramenta estiver ausente, o gate fica `BLOCKED` ou `PENDING`, nunca `PASS`.

### Revisão final

- `git diff --check`, diff semântico e status.
- Capturas finais válidas em lotes de até três, sem imagem preta, stale ou estado errado.
- Detector e quality gate, com evidência por item.
- Atualizar `DESIGN.md`, sidecar, handoff, README e `TAURI_HANDOFF.md` apenas para fatos reais.
- Atualizar task cards e notas com comandos, arquivos, riscos e pendências.
- Commit temático do frontend, commit separado da shell e outro da documentação se isso reduzir risco de revisão.
- Fechar browser, servidores e workers. Verificar `swarm list` e `bg list`.

## Riscos e respostas

| Risco | Sinal | Resposta |
|---|---|---|
| Build nativo impossível | pkg-config não encontra GTK/WebKitGTK | Continuar contratos e browser, registrar bloqueio, não fingir execução |
| Memória no host de 3,7 GiB | swap ou load crescente | Suspender builds paralelos, fechar browser, usar jobs sequenciais |
| Drift entre DTOs | TypeScript e Rust divergem | Roundtrip JSON e fixtures de contrato, avaliar geração ts-rs/Specta |
| Regressão de segurança | capability ampla ou CSP permissiva | Negar por padrão e revisar cada origem/plugin |
| Perda de trabalho | reload ou resposta atrasada | Request IDs, estado elevado e testes de navegação/erro |
| Tema bonito mas ilegível | contraste ou foco abaixo de AA | Ajustar tokens e repetir todo o conjunto, sem exceção por tema |
| Motion caro ou incômodo | frames ruins, CPU, vestibular | Remover efeito, usar opacidade/estado e reduced motion |
| Virtualização prematura | complexidade sem ganho | Benchmark antes de dependência |
| Escopo explode | novas views/integrações | Voltar à fila P1/P2 e adiar trabalho não necessário ao vertical slice |

## Critérios de conclusão honesta

A missão estará tecnicamente concluída quando o frontend refinado passar seus gates e estiver servido por uma shell Tauri com pelo menos um vertical slice real validado. Se as bibliotecas nativas continuarem ausentes, a entrega poderá estar **integrada em código e parcialmente verificada**, mas não será chamada de aplicação desktop validada. Paridade total, aceite estético humano, leitor de tela externo e demais plataformas permanecem itens explícitos de continuação.
