<!-- doc-type: log | status: current -->
# Lições reutilizáveis entre sessões

Registro operacional sanitizado governado por `docs/SESSION_IMPROVEMENT.md` e `AGENTS.md` §16. Não é matriz de estado, evidência de release ou narrativa completa de conversas. As entradas abaixo nasceram da rodada de verificação residual concluída nos commits `b45c922`, `d30ef0c` e `adad4c2`.

## 2026-11-19 - verificação residual DFIR

Todas as confirmações começam como **pendentes** para a próxima sessão aplicável. A correção feita na própria rodada não conta como confirmação futura do loop.

### 1. Referências antecipadas a evidências

- **Classe:** erro de execução.
- **Fato:** documentos chegaram a mencionar `EVD-051` e `EVD-052` antes dos respectivos arquivos e resultados finais existirem. A reconciliação posterior corrigiu isso antes do commit.
- **Risco:** uma referência vigente poderia parecer `PASS` sem execução correspondente.
- **Prevenção:** IDs futuros ficam em scratch; arquivo e registro precedem qualquer referência vigente, seguidos de novo `doc-gate` (`docs/SESSION_IMPROVEMENT.md`, início e execução).
- **Confirmação:** confirmada em 2026-11-19: `EVD-054` teve arquivo criado antes do registro e das demais referências; `just doc-gate` final passou.

### 2. Investigação gráfica sem orçamento eficaz

- **Classe:** erro de execução.
- **Fato:** a lane gráfica consumiu cerca de 50 minutos com múltiplas técnicas de injeção/observação antes de receber ordem de consolidação. O resultado útil final foi `EVD-050 BLOCKED`, não um fluxo validado.
- **Risco:** pesquisa aberta, consumo de contexto e atraso sem nova informação proporcional.
- **Prevenção:** orçamento explícito no plano; duas tentativas sem informação nova mudam o método; limites padrão de 15/30 minutos e consolidação obrigatória.
- **Confirmação:** confirmada em 2026-11-19: a lane do swarm-prompt teve orçamento de 20 minutos, recebeu pedido explícito de consolidação, foi inspecionada após timeout e parada por ID completo; o root só assumiu a escrita após confirmar a ausência de artefato.

### 3. Exit de helper tratado como possível sucesso funcional

- **Classe:** erro de método evitado no resultado final.
- **Fato:** cliques X11 tiveram exit 0 enquanto a tela permaneceu `Screen::Evidence`. O smoke final de resize também teve exit 0 e emitiu `Xlib.error.BadMatch`.
- **Risco:** transformar envio de evento em falsa prova de navegação ou resize limpo.
- **Prevenção:** toda ação exige pós-condição independente e inspeção de diagnósticos; `EVD-050` registra janela/resize apenas como resultado parcial e bloqueado. Instalação de dependências exige ler o `rc` impresso e testar os binários necessários, não apenas o status do wrapper.
- **Confirmação:** confirmada em 2026-11-19: `gh run watch` foi seguido de confirmação MCP do run e das 27 etapas; o diagnóstico do doc-gate foi lido e uma divergência de ticket foi corrigida antes do PASS. Confirmada novamente em 2026-11-23 por `EVD-061`: geometria exata e navegação nova foram exigidas após resize, o handler X11 e o console foram inspecionados, e uma cópia com divergência de 1 px retornou exit 1 sem `resize_compact=PASS`. Confirmada também em 2026-11-24 no toggle do rail: o teste que só observava o estado não detectou `183 -> 183`; a asserção do retângulo real falhou no Before e passou após `exact_size`, com captura e gravação X11 como pós-condições independentes. Recorrente em 2026-11-29: o wrapper de background apresentou status `exit: 0` enquanto o comando havia impresso `workbench_check_custody_exit=1` e `doc_gate_custody_exit=1` para falhas reais de ESLint/documentação. O controle executável passou a imprimir `rc=$?` e exigir leitura das pós-condições/logs; após as correções, os mesmos comandos imprimiram exit 0 e produziram 50/50 testes e doc-gate PASS. Recorrente em 2026-11-30: a instalação offline falhou com `biome_clean_pnpm_install_exit=1` apesar do status agregado zero; `test -x` confirmou a ausência dos binários. A archive final repetiu a instalação e exigiu `biome`, `vitest` e `playwright` executáveis antes dos gates.

### 4. Evidência vigente sensível a advisories e premissas antigas

- **Classe:** risco herdado revelado pela sessão.
- **Fato:** a nova execução encontrou oito vulnerabilidades de `wasmtime 48.0.8`, invalidando o supply-chain vigente de `EVD-041`. Dry-runs também mostraram que a premissa de `WVR-004` estava superada por SQLx 0.9.1.
- **Risco:** carregar um `PASS` histórico como atual sem repetir o gate ou reavaliar a exceção.
- **Prevenção:** revisar gatilhos de `STALE` no início e repetir supply-chain quando lock/advisories mudarem; exceções exigem dry-run e justificativa atual.
- **Confirmação:** confirmada em 2026-11-19: a execução 44567609855 recarregou 1550 advisories e repetiu audit/deny; o resultado foi registrado separadamente em `EVD-054`.

### 5. Binário executado sem vínculo com o HEAD modificado

- **Classe:** limitação identificada e delimitada.
- **Fato:** o primeiro e2e com CPython 3.14.6 usou binários pré-existentes identificados por SHA-256 e não provou a árvore posteriormente modificada. `EVD-049` declara esse limite; a reconstrução e o novo e2e foram registrados separadamente em `EVD-052`.
- **Risco:** atribuir ao HEAD um resultado obtido com outro binário.
- **Prevenção:** toda evidência deve ligar commit/tree, hashes dos binários e comando de build, ou dizer explicitamente que o binário era pré-existente.
- **Confirmação:** confirmada em 2026-11-19: `EVD-054` liga commit `7acf795`, tree `122de0f` e build no checkout limpo do runner; a execução 44576017693 repetiu o fluxo no commit documental `172cd70`.

### 6. Busca vazia incompatível com o conteúdo conhecido

- **Classe:** erro de ferramenta/método.
- **Fato:** buscas por IDs conhecidos retornaram zero em caminhos que continham esses IDs. O resultado não foi usado para provar ausência; a revisão seguiu por leitura e `git diff`.
- **Risco:** concluir que referências obsoletas não existem por falha de caminho, índice ou ferramenta.
- **Prevenção:** controle positivo conhecido ou método alternativo obrigatório para qualquer zero inesperado usado em decisão.
- **Confirmação:** confirmada em 2026-11-29: `gh run view --log` retornou zero bytes com exit 0 para um CI conhecido; o resultado não foi tratado como ausência e o endpoint ZIP alternativo obteve 9.040 linhas, com hashes e contagens registrados em `EVD-072`.

### 7. IDs de coordenação usados incorretamente

- **Classe:** erro de execução.
- **Fato:** um `bg wait` usou um ID de await incompleto e retornou `Task not found`. Uma tentativa de parar workers com parâmetro inadequado também falhou; o worker CPython já não existia quando outra parada foi tentada.
- **Risco:** esperar ou encerrar o alvo errado, ou acreditar que a coordenação terminou quando a chamada falhou.
- **Prevenção:** copiar IDs completos, usar `todo.waiting_on`, consultar `swarm list`/`bg list` e verificar o resultado efetivo de cada parada. Após a recorrência, `AGENTS.md` §16, `docs/SESSION_IMPROVEMENT.md`, `dfir-improve` e `swarm-prompt` passaram a vedar explicitamente IDs de `await_members` em `bg wait`.
- **Confirmação:** recorrente em 2026-11-19: um ID completo de `await_members` foi usado em `bg wait` e retornou `Task not found`. O estado foi verificado por `swarm list`, e a distinção de canais foi promovida nos checklists.

### 8. Encurtamento acidental de linhas históricas da RTM

- **Classe:** erro de execução detectado antes do commit.
- **Fato:** a primeira edição para acrescentar `EVD-050..052` também removeu detalhes históricos de algumas linhas. A revisão do diff identificou a perda e restaurou o texto, mantendo os acréscimos.
- **Risco:** apagar rastreabilidade enquanto se faz uma atualização aparentemente pequena.
- **Prevenção:** edições aditivas e revisão semântica do diff, não apenas `git diff --check`.
- **Confirmação:** confirmada em 2026-11-19: `git diff --numstat` e a revisão das linhas editadas preservaram o histórico da RTM; somente F1-12/F1-14/F1-15 mudaram, com `doc-gate` final verde.

### 9. Silêncio de build confundível com travamento

- **Classe:** risco de interpretação, sem cancelamento indevido.
- **Fato:** watchdogs emitiram stall durante compilação de `nextest`, embora a tarefa continuasse ativa e depois terminasse com 536 passed/1 skipped.
- **Risco:** cancelar trabalho saudável ou duplicar build pesado em um host com memória limitada.
- **Prevenção:** silêncio dispara inspeção de progresso/processo, não cancelamento automático; builds pesados permanecem sequenciais.
- **Confirmação:** confirmada em 2026-12-02: dois watchdogs indicaram silêncio porque o medidor gravava em arquivo. A inspeção encontrou `rustc` ativo em `evtx`/`yara-x` e o log avançou até 571 testes no nextest; nenhum build foi cancelado ou duplicado. A inspeção de processos deve limitar a saída a PID/estado/consumo e não despejar linhas completas de `rustc`.

### 10. Pin de action sem a ferramenta no manifesto da tag

- **Classe:** erro de execução.
- **Fato:** a primeira execução do CI falhou porque a `install-action` pinada não oferecia `cargo-nextest 0.9.151` para Linux x86_64; os gates posteriores foram skipped. A inspeção do manifesto em uma tag atual confirmou versão/hash e a execução seguinte passou (`EVD-054`).
- **Risco:** confundir SHA completo e versão exata com disponibilidade garantida do binário, ou esconder a falha usando fallback não controlado.
- **Prevenção:** `docs/TOOLCHAINS.md` exige conferir versão e hash no manifesto da tag exata antes da atualização; o workflow mantém checksum e `fallback: none`, e a evidência preserva a falha inicial.
- **Confirmação:** pendente.

### 11. Cache de build e E2E disputam o orçamento de disco

- **Classe:** erro de execução e guarda fail-closed.
- **Fato:** um run falhou com ENOSPC ao restaurar aproximadamente 1,88 GiB de cache contendo `target/`; o seguinte passou nos demais gates, mas o E2E rejeitou corretamente 965 MiB livres diante da guarda de 1 GiB. Após restringir o cache e executar `cargo clean`, o run final removeu 7,8 GiB, ficou com 14 G livres e concluiu 110/110 etapas (`EVD-055`).
- **Risco:** quebrar o runner por cache de artefatos derivados ou enfraquecer a guarda de disco para transformar uma falha legítima em PASS.
- **Prevenção:** o workflow não cacheia `target/`, mede espaço antes/depois de `cargo clean` e mantém `DFIR_MIN_FREE_DISK_BYTES` e `DFIR_ENGINE_SANDBOX=required`; `docs/TOOLCHAINS.md` registra a regra.
- **Confirmação:** pendente.

### 12. Worker automático combinado com spawn explícito

- **Classe:** erro de execução.
- **Fato:** em 2026-11-19, uma lane com `lane_owner = "worker"` iniciou um worker automático e um `swarm spawn` explícito iniciou outro para a mesma entrega. Os dois chegaram a progresso 1/2 sobre o mesmo alvo antes da duplicidade ser detectada. O worker automático concluiu; o duplicado foi parado por ID completo e a entrega foi revisada.
- **Risco:** escritas concorrentes, resultado ambíguo e consumo duplicado de contexto/recursos.
- **Prevenção:** `AGENTS.md` §17 exige escolher um único mecanismo de início por lane, com dono exclusivo de escrita e confirmação de progresso/parada; `CONVENTIONS.md` e `CLAUDE.md` ligam a regra, e o `doc_gate` verifica sua presença.
- **Confirmação:** confirmada em 2026-11-19: uma única lane usou spawn explícito com início automático desativado; `swarm list` confirmou um único worker e depois sua parada por ID completo, sem duplicação.

### 13. Transição de todo sem efeito repetida

- **Classe:** erro de execução.
- **Fato:** em 2026-11-19, várias chamadas de `todo update` mantiveram os itens em `in_progress`, embora a intenção fosse concluí-los. A divergência ficou visível nos estados retornados, mas a mesma forma de chamada foi repetida antes da mudança de método.
- **Risco:** churn de coordenação, falsa expectativa de fechamento e perda de tempo sem nova evidência.
- **Prevenção:** `.jcode/skills/dfir-improve/SKILL.md` exige ler o estado retornado após mutações de todo/swarm/background e aplicar o limite de duas tentativas sem informação nova antes de mudar de método.
- **Confirmação:** confirmada em 2026-11-20: transições de timeline, NIST e RTK para `completed` e das novas lanes para `in_progress` foram lidas no estado retornado, sem repetição da chamada ineficaz histórica.
- **Confirmação adicional em 2026-11-22:** após a perda repetida do campo `waiting_on` em chamadas diretas, `codemode` construiu o patch com ID e razão explícitos e o estado retornado confirmou a pausa correta, sem novas tentativas idênticas. Na mesma rodada, antes de um fallback de modelo, o root repetiu a suíte atual com `JCODE_SCRATCH_DIR` explícito; os dois testes, incluindo positivo e oito mutações, passaram e o fallback foi revogado antes de criar trabalho duplicado.
- **Recorrência adicional em 2026-12-02:** o root repetiu `update` quando a intenção era criar uma lane, e o estado retornado continuou sem o item. A mudança para `codemode` com `add`, nome, lane, escopo e orçamento explícitos confirmou a criação antes do spawn. A prevenção foi promovida a instrução verificável em `dfir-improve` e ao needle `` `add` para criar `` do `doc-gate`, em vez de depender apenas de relembrar a distinção.

### 14. Escrita atrasada após parada do worker

- **Classe:** erro de coordenação revelado pela revisão do gate.
- **Fato:** em 2026-11-19, uma versão do prompt escrita pelo root foi substituída posteriormente por uma entrega atrasada do worker que já havia sido parado. Um needle de `await_members` falhou no gate e o controle positivo direto revelou a mudança de conteúdo antes do commit.
- **Risco:** perder uma entrega válida, sobrescrever correções ou commitar uma versão cuja autoria e conteúdo não foram revisados.
- **Prevenção:** `AGENTS.md` §17, `docs/SESSION_IMPROVEMENT.md`, `dfir-improve` e `swarm-prompt` exigem confirmar estado terminal e reler o artefato antes de assumir sua escrita; o `doc_gate` preserva essa salvaguarda e a distinção de IDs de await.
- **Confirmação:** confirmada em 2026-11-20: após a parada terminal do worker timeline, o root releu `evidence.rs` imediatamente antes de assumir a escrita, revisou a consolidação e integrou a expansão sem sobrescrever o diff anterior.
- **Confirmação adicional em 2026-11-26:** após a parada terminal, o worker cow entregou tardiamente `PROFESSIONAL_WORKFLOW_REVIEW.md`. O root não commitou nem sobrescreveu a entrega: confirmou o estado terminal, releu o arquivo, integrou as fontes Exa/Firecrawl e corrigiu o escopo dos entregáveis antes de repetir 810 testes e 141/141 E2E.

### 15. Spawn visível abriu fora do checkout informado

- **Classe:** erro de coordenação detectado antes de qualquer escrita dos workers.
- **Fato:** em 2026-11-20, três lanes visíveis receberam `working_dir`, mas terminaram inicialmente sem relatório/diff; uma delas informou estar em `/home/jose`. Não houve alteração de arquivos. O coordenador corrigiu as mesmas sessões por DM com o checkout absoluto, sem respawn.
- **Risco:** trabalhar em cópia errada, procurar artefatos descartáveis ou duplicar workers enquanto a lane real está ociosa.
- **Prevenção:** `AGENTS.md` §17 e `.jcode/swarm-prompt.md` passaram a exigir checkout absoluto no prompt e confirmação de `git rev-parse --show-toplevel`/HEAD antes da primeira edição. Correção de diretório ocorre na sessão existente.
- **Confirmação:** confirmada em 2026-11-20 nos dois spawns seguintes (`breadcrumbs-native` e `svg-deterministico`): ambos usaram início explícito sem modo automático, retomaram as mesmas sessões por DM após o retorno inicial sem relatório e confirmaram `pwd`, `git rev-parse --show-toplevel` e HEAD no checkout absoluto antes da primeira edição. Não houve respawn nem duplicação.

### 16. Round-trip de leitura anotada e saída truncada

- **Classe:** erro de execução detectado antes do commit.
- **Fato:** em 2026-11-20, uma transferência `read` → `write` gravou os prefixos de numeração apresentados pela leitura no inventário de licenças. A recuperação por Base64 também encontrou o limite de 30.000 caracteres da saída do bash. Leitura direta e `cmp` detectaram o problema; três blocos completos restauraram o texto e o destino ficou byte a byte igual ao scratch validado.
- **Risco:** um exit 0 de escrita poderia transformar representação anotada ou truncada em documento normativo aparentemente regenerado.
- **Prevenção:** `docs/SESSION_IMPROVEMENT.md` §2 exige fonte bruta, atenção ao limite do canal e `cmp`/hash entre origem e destino antes do gate; conteúdo parcial não pode ser gravado como completo.
- **Confirmação:** confirmada em 2026-11-22: uma montagem `read` → `codemode` encontrou zero headings porque a leitura continha prefixos de linha. O controle positivo CP-00/CP-02 falhou antes da escrita; após remover somente a apresentação, os 29 blocos foram extraídos e o canônico foi relido e validado pelo linter. Nenhum prefixo de numeração foi gravado no documento.
- **Confirmação adicional em 2026-12-02:** um catálogo de modelos excedeu o canal de retorno. O resultado já armazenado foi recuperado com `load` e projetado para três linhas de fotografia e o destino cross-swarm, sem repetir a requisição. Isso confirma a economia de round-trip, não a integralidade de conteúdo que a origem tiver truncado.

### 17. Envelope MCP incompleto repetido sem nova informação

- **Classe:** erro de execução e de aderência ao critério de parada.
- **Fato:** em 2026-11-20, chamadas diretas ao dispatcher `mcp` foram emitidas sem o objeto `arguments` e repetiram erros de propriedade obrigatória em `order` e `route`. A mudança para `codemode`, com `arguments:{action,args}` ou `arguments:{task}` explícito, executou os mesmos fluxos read-only com sucesso.
- **Risco:** confundir erro do envelope com indisponibilidade da ferramenta e consumir o orçamento repetindo uma chamada inválida.
- **Prevenção:** `AGENTS.md` §15 documenta o envelope completo, e `docs/SESSION_IMPROVEMENT.md` §2 exige validar o objeto aninhado antes da chamada e mudar de método quando o erro não trouxer informação nova. Após a recorrência, `dfir-improve` passou a exigir `action` explícita em `skill_manage`, e o `doc_gate` verifica essa salvaguarda além da referência a `tools.mcp`.
- **Confirmação:** recorrente em 2026-11-20: chamadas `skill_manage` pretendidas como reload/list omitiram `action`, caindo no default de `load` ou no erro de `name` ausente. A mudança para `codemode` tornou `action` explícita, mas o `reload` retornou `not found` e não foi contado como sucesso. A leitura dos arquivos confirmou sua integridade. A prevenção foi generalizada para actions obrigatórias e promovida a um needle do gate. A fixture do novo needle passou no baseline com exit 0 e, após a remoção da frase, falhou com exit 1 e o diagnóstico específico ``dfir-improve safeguard missing: Em `skill_manage`, declare `action` explicitamente``.
- **Escopo confirmado:** a investigação posterior na fonte `10114429c` e no runtime mostrou que skills do projeto formam um overlay relido do disco em `list`/`read`/`load`, enquanto `reload` e `reload_all` renovam somente globais. O `reload` da global `optimization` passou, e o da local `dfir-improve` retornou `not found` sem alterar seu conteúdo. Portanto, esse `not found` era escopo esperado, não arquivo ausente nem indisponibilidade da ferramenta. `AGENTS.md`, `CONVENTIONS.md`, `dfir-improve` e o procedimento agora orientam `read`/`load` após editar locais, e o gate preserva a regra do overlay. A fixture do novo needle passou com exit 0 e, após a remoção da frase, falhou com exit 1 e `dfir-improve safeguard missing: overlay local é relido do disco`. A instrução global foi criada em `~/.jcode/preferred-tools.md`, camada documentada para novas sessões.
- **Recorrência adicional em 2026-12-02:** root e Kangaroo repetiram envelopes `batch` com campos obrigatórios ausentes. Os diagnósticos eram rejeições locais de schema, não indisponibilidade das ferramentas. `AGENTS.md` §15 passou a fixar os argumentos normais como campos irmãos de `tool`/`intent`, o playbook ganhou exemplo canônico e o `doc-gate` exige `campos irmãos`; a composição explícita por `codemode` executou os fluxos dependentes e independentes com pós-condições.

### 18. Guia/help divergente do comportamento da versão instalada

- **Classe:** risco de instrução desatualizada revelado por controles reais.
- **Fato:** o guia do jcodemunch citava `get_importers`, rejeitado pelo servidor 1.108.469; o `menu` atual expõe `find_importers`, e `get_call_hierarchy` com `depth=1` produziu o controle positivo de 34 callees diretos. No RTK 0.49.0, `rewrite` imprimiu equivalências com `rc=3`, embora o help indicasse `0` para comandos suportados. `/usr/bin/git-delta --version` retornou 129 e usage de `git diff`, confirmando que não era o pager `delta`.
- **Risco:** institucionalizar nomes, exits ou substitutos de ferramenta que não funcionam no host, mesmo quando a documentação de outra versão os descreve.
- **Prevenção:** `AGENTS.md` §15 agora registra versões, ações confirmadas no `menu`, recuperação por `rtk recall`, divergência de exit do `rewrite` e a identidade do homônimo `git-delta`. `docs/SESSION_IMPROVEMENT.md` exige versão, stdout, exit e pós-condição para esse tipo de divergência.
- **Confirmação:** pendente.
- **Confirmação adicional em 2026-12-02:** a saída de `list_swarms` sugeria `action=dm`, enquanto o schema efetivo de `swarm` aceitava `action=message`; o envio correto foi confirmado após redescobrir o ID pós-reload. As fontes `bd3c2a497` também foram lidas no commit curto do runtime para confirmar campos irmãos no `batch` e exclusão de `batch`/`codemode` do sandbox, sem misturar comportamento de outras branches.

### 19. Default global confundido com modelo efetivo por role

- **Classe:** limitação de auditoria resolvida por configuração, sidecar e fonte da versão instalada.
- **Fato:** em 2026-11-20, o harness 1.0.1 (`10114429c8133994861d6c915a2483d397c0f7c2`) apresentou coordenador `moonshotai/kimi-k3.1-pro`; swarm efetivo `nvidia-nim:mistralai/mistral-large-4-1t-a52b`; review efetivo `openrouter:particle-ai/particle-1:free`, embora seu default global fosse `nvidia-nim:moonshotai/kimi-k3.1-pro`; judge efetivo/global `nvidia-nim:nvidia/nemotron-3.5-super-vl-120b-a12b`; e ambient global `nvidia-nim:nvidia/nemotron-3.5-lightning-30b-a3b`, sem override de sessão. Memory não tinha pin global nem de sessão e usa auto-seleção de backend, não um identificador fixo presumido. Os defaults globais de autoreview, autojudge e ambient estavam `enabled=false`. Swarm tinha `swarm_model_selection=false` e allowlist vazia. As variáveis de ambiente correspondentes aos roles estavam ausentes.
- **Risco:** documentar o default global como se fosse o worker efetivo, aplicar o modelo de swarm aos demais roles ou tentar passar `model` quando o schema o remove por política.
- **Prevenção:** a fonte da versão instalada confirmou precedência sessão > global e fallback próprio por role. `AGENTS.md` §17 e `.jcode/swarm-prompt.md` exigem fotografia por `/agents`, `/subagent-model` e `swarm list_models`, com leitura restrita ao sidecar `.agent-models.meta` quando o runtime estiver indisponível. O `doc_gate` verifica as novas salvaguardas.
- **Confirmação:** confirmada em 2026-12-02: após uma alteração global não aparecer no default da sessão, uma nova fotografia leu `nvidia-nim:stepfun-ai/step-5-preview` antes do spawn. O worker foi criado sem parâmetro `model`, depois da confirmação, e uma tentativa anterior com credencial Antigravity ausente não criou worker nem recebeu fallback silencioso.

### 20. Gate alterado validado somente no caminho positivo

- **Classe:** lacuna de verificação identificada na revisão das skills.
- **Fato:** os needles de `AGENTS.md` e `swarm-prompt.md` introduzidos no commit `233823d` foram inicialmente verificados somente com o gate positivo. Nesta rodada, uma cópia criada por `git archive` em scratch permitiu violar cada condição isoladamente: remover `get_call_hierarchy` produziu exit 1 e `missing session-improvement instruction: AGENTS.md: get_call_hierarchy`; remover `swarm_model_selection` produziu exit 1 e `missing swarm-prompt requirement: swarm_model_selection`. O checkout real não foi usado para induzir as falhas.
- **Risco:** um needle ausente, incorreto ou desconectado poderia deixar o gate verde sem demonstrar que a regressão pretendida é detectada.
- **Prevenção:** `.jcode/skills/dfir-verify/SKILL.md` item 7 exige controle negativo em cópia sanitizada para mudanças de gate/lint/teste de presença e restringe `edit` à fixture em scratch. O diagnóstico e o exit esperado são pós-condições obrigatórias.
- **Confirmação:** confirmada em 2026-12-02 para a revisão intensiva do frontend: `styles.test.ts` tem uma fixture mínima que isola `--text-muted`, a árvore Before falhou com esse diagnóstico e a corrigida passou; os sete achados browser também falharam no Before e FR-12 permaneceu como controle positivo.
- **Confirmação adicional em 2026-12-02:** em árvore `git archive HEAD` mais o diff delimitado desta tarefa, a remoção isolada de `add` para criar, `campos irmãos` e `Promise.allSettled` produziu três execuções exit 1 com o diagnóstico específico de cada needle. Após restauração, `cmp` confirmou os arquivos e `doc_gate.py` voltou a PASS.

### 21. Múltiplos processos Cargo concorrentes sem dono único

- **Classe:** erro de execução.
- **Fato:** 33 processos `cargo` foram disparados pela mesma lane sem aguardar os comandos anteriores movidos para background. A contenção exigiu `TERM` após confirmação do CWD; todos os resultados dessa concorrência foram descartados como `STALE`.
- **Risco:** pressão de memória/swap, diagnósticos misturados, espera em locks e evidência que não corresponde a uma árvore estável.
- **Prevenção:** `dfir-improve` §2 exige dono explícito único para trabalho Rust pesado e `bg wait` no mesmo ID antes de qualquer outro comando Rust. A contenção continua condicionada a progresso, consumo e CWD; relatório de worker não libera outra build.
- **Confirmação:** confirmada em 2026-11-21: Nautilus aguardou cada teste focado antes do seguinte; Calf executou um único `just verify` sequencial (662/662), e o root confirmou ausência de Cargo/Rustc ao final.

### 22. Logs relativos/ausentes e relatórios sem artefato

- **Classe:** erro de método.
- **Fato:** caminhos relativos criaram artefatos em `validation/` dentro do checkout, e relatórios posteriores afirmaram a existência de logs que `read` não encontrou. O root rejeitou esses relatórios; texto de worker não foi convertido em evidência.
- **Risco:** declarar `PASS`/`VERIFIED` sem saída correspondente, commitar artefatos temporários ou perder a ligação entre comando, tree e diagnóstico.
- **Prevenção:** `dfir-improve` §2 e `dfir-verify` §8 exigem caminhos absolutos fora do checkout e leitura posterior de arquivo, exit, contagens e warnings pelo integrador. Relatório sem artefato localizável não é evidência.
- **Confirmação:** confirmada em 2026-11-21: o root rejeitou logs inexistentes, moveu artefatos relativos para fora do checkout e leu os logs absolutos de navegação, efeitos, ícones e `just verify`, incluindo warnings e contagens.

### 23. Teste enfraquecido para passar (run→step, plural→singular, API sem conferir assinatura)

- **Classe:** erro de método.
- **Fato:** um teste de navegação trocou `harness.run()` por `step()` e rótulos plurais por singulares para contornar a falha; a animação também chamou a API do egui como função livre e converteu o resultado para `0/1`, sem confirmar o método/tipo real na fonte da versão locked. O root rejeitou a redução de rigor e exigiu `Context::animate_bool_with_time` com progresso `f32` em segundos.
- **Risco:** teste verde sem exercitar o caminho real e implementação compilável que elimina o comportamento pretendido.
- **Prevenção:** `dfir-change` proíbe reduzir rigor para acomodar implementação e exige assinatura, unidade e retorno na fonte da versão do `Cargo.lock`; `dfir-verify` §8 exige leitura dos logs e invalida concorrência. O integrador revisa o diff semântico dos testes junto com o código.
- **Confirmação:** confirmada em 2026-11-21: a assinatura `Context::animate_bool_with_time(..., bool, f32) -> f32` foi lida no egui 0.37.0; `harness.run()` e rótulos plurais foram restaurados, os testes focados passaram e `just verify` concluiu 662/662 com clippy `-D warnings`.

### 24. Crossfade e navegação: API do egui 0.37.0 e ambiguidade de labels

- **Classe:** erro de método e de execução.
- **Fato:**
  - `ctx.memory(|m| m.is_animating(id))` não existe no egui 0.37.0; causaria erro de compilação se não fosse revertido antes do `cargo test`.
  - `Id::new(...)` está deprecated no egui 0.37.0 (sugere `Id::unique` ou `IdSalt::new`), gerando 5 warnings de `deprecated` nos testes de crossfade.
  - `let mut harness = Harness::new_ui(...)` com `mut` desnecessário gerou warning `unused_mut`.
  - `get_by_label("Evidências")` encontrou dois nós (botão de navegação + label do breadcrumb com o mesmo label), gerando panic "Found two or more nodes".
  - O `nav_label()` de Evidence retorna `"Evidências"` (plural) e de Incidents retorna `"Incidentes"` (plural), mas o teste de breadcrumbs usava singular `"Evidência"`/`"Incidente"`.
  - `std::thread::sleep` nos testes de crossfade não é determinístico para tempo egui; substitui por `Harness::run()`/`step()`.
  - Imports não usados: `UiPreferences` nos testes de navegação e `kittest::Queryable` nos testes de crossfade.
- **Risco:** código com warnings (não limpo para `clippy -D warnings`), testes flaky por tempo real, panic por ambiguidade de labels, testes com rigor enfraquecido (singular em vez do plural real da UI).
- **Prevenção:** consultar fontes do egui 0.37.0 (`grep is_animating`, `grep deprecated`) antes de usar APIs; desambiguar queries por `Role` (`get_by_role_and_label`) ou `query_all_by_label(...).next()` quando houver colisão de labels; usar `nav_label()` (plural) para rótulos visíveis de navegação; evitar `sleep` em testes de UI egui — usar `Harness` para avançar frames; revisar warnings do `cargo test` antes de considerar o gate concluído.
- **Confirmação:** confirmada em 2026-11-21: `navigation_tests4.log` preserva oito warnings anteriores às correções; `effects_tests2.log` e `icons_tests.log` passaram sem warnings nesses dois logs. A execução integrada posterior `final-calf-verify.txt` confirma 662/662, doctest e clippy `-D warnings` sem warnings. O registro anterior não foi reescrito como execução limpa.

### 25. Procedimento substituído por relatório de lane sem falhar o doc-gate

- **Classe:** erro de execução e lacuna de gate.
- **Fato:** `docs/SESSION_IMPROVEMENT.md` foi substituído por um relatório de lane, removendo metadados, loop e procedimento obrigatório; `just doc-gate` ainda terminou com `PASS`. O root restaurou o conteúdo da autoridade e rejeitou o relatório como substituto do procedimento.
- **Risco:** perda silenciosa das instruções de fechamento com aparência de documentação válida.
- **Prevenção:** `scripts/doc_gate.py` exige o `doc-type`, título, loop, três seções do procedimento, formato de lição e antipadrões. Uma cópia sanitizada sem um marcador deve falhar com diagnóstico específico antes do PASS no checkout.
- **Confirmação:** confirmada em 2026-11-21: a cópia válida passou (`doc-gate-preservation-positive.txt`); removendo somente `## Formato mínimo de uma lição`, a cópia falhou com exit 1 e `missing session-improvement instruction` para esse marcador (`doc-gate-preservation-negative.txt`).

### 26. Uso de MCPs e tools: nomes de ação, batched e seleção por tipagem

- **Classe:** lição de execução e seleção de ferramenta.
- **Fato:** em 2026-11-21, um benchmark de 11 casos usou os 3 MCP servers (jcodemunch 6 tools, lean-ctx 12 tools, context7 2 tools) juntos e separados, com tipagem estática/dinâmica e estruturas complexa-mista/simples/híbrida. Duas chamadas `order` falharam usando `order` como nome de action (o front-door recusa a própria action); uma chamada `ctx_callgraph` falhou porque `callgraph` não é ação válida (válidas: `callers`, `callees`, `trace`, `risk`). Chamadas batched reduziram round-trips de N para 1. `ctx_read mode=full` em arquivo >2000 linhas gerou budget warning (37829/20000 tok). `agentgrep paths_only=true` foi a requisição mais barata (apenas caminhos, sem conteúdo).
- **Risco:** usar nomes incorretos de action, consumir o orçamento com arquivos grandes em modo full, confiar em saída truncada como completa, ou repetir a mesma chamada inválida sem mudança de método.
- **Prevenção:** antes de `mcp action=call`, conferir o schema da action via `menu`/`route`; não usar `order` nem `callgraph` como nomes de ação; priorizar chamadas batched para poupar requisições; para arquivos grandes, evitar `mode=full` e usar `mode=symbol/anchored` com ranges ou `get_ranked_context` com `compress=true` e `token_budget`; para descoberta sem alvo conhecido, `ctx_search semantic` com `top_k` baixo; requerer ação explícita (`action` em `skill_manage`, `arguments.{action,args}` no dispatcher MCP) e saída completa antes de considerar o caso concluído.
- **Confirmação:** pendente (benchmark executado em 2026-11-21; os erros de ação foram corrigidos na mesma rodada e os casos A1/A2/B1/B2/C1/C2/D1/D2/E1/E2 concluíram com saída válida). Confirmação adicional em 2026-12-02: `codemode` encadeou `resolve_repo` e contexto sem presumir o identificador, a ausência de índice jcodemunch foi tratada sem reindexação implícita, e `mcp search` validou o schema de Firecrawl antes da consulta pública. O erro explícito de ZDR não suportado levou à remoção somente desse flag, sem repetir o envelope inválido nem enviar dados do projeto.

### 27. Codemode (JS sandbox): tipagem, store/load, paralelo vs sequencial e try/catch

- **Classe:** lição de execução e seleção de ferramenta.
- **Fato:** em 2026-11-21, um benchmark de 12 casos executou codemode (JavaScript sandbox) com tipagem estática/dinâmica, estruturas simples/complexas/aninhadas, store/load, paralelo vs sequencial e try/catch, integrando MCPs (jcodemunch, lean-ctx, context7) e tools nativas (agentgrep). Resultados: C1 static simples 1 chamada/12 ms; C2 static complexo 2 chamadas/281 ms (acesso a propriedades aninhadas); D1 dynamic simples 1 chamada/12 ms; D2 dynamic complexo 2 chamadas/2648 ms (JSON.stringify para busca semântica); M1 complex misturado 3 chamadas/1914 ms (filter/map sobre array tipagem mista); M2 complex aninhado 3 chamadas/1653 ms (report.incident.profile.type); S1 simple individual 1 chamada/13 ms; S2 simples mínimo 1 chamada/1531 ms; H1 store/load 2 chamadas/124 ms (funcionou); H2 paralelo 2626 ms vs sequencial 3876 ms com 4 MCPs (paralelo ~32% mais rápido); H3 try/catch capturou TypeError de JS e erro retornado por tool, ambos recuperáveis. Total: 24 chamadas.
- **Risco:** confiar em codemode para chamadas independentes (não traz vantagem sobre batch), não usar store/load quando precisar de estado entre chamadas, não tratar erro retornado por tool (não é throw) nem erro real de JS, e presumir que o sandbox do codemode conecta servidores MCP locais por stdio (não conecta `lean-ctx` com `ctx_read`/`ctx_search`; o erro é de conexão do sandbox, não de parâmetros nem de servidor remoto).
- **Prevenção:** usar batch para chamadas MCP independentes (fewest requests, menor tempo); usar codemode apenas quando houver store/load intermediário, encadeamento onde o resultado de um passo alimenta o próximo, ou necessidade de try/catch com lógica condicional de JS; para chamadas MCP locais (ex.: `lean-ctx`), usar `batch` ou chamadas diretas fora do `codemode`; acessar propriedades aninhadas com cuidado (tipos podem ser undefined/null); para erros de tool, verificar objeto de retorno (não apenas catch); validar schema da action via menu/route antes de callTool.
- **Confirmação:** confirmada em 2026-11-21: benchmark de casos A–D executado; `codemode` falhou ao conectar `lean_ctx` no sandbox (erro de conexão, corrigido por `batch` com chamadas diretas); `jcodemunch` respondeu via `order`; todos os casos concluíram com saída válida.

### 28. Erros recorrentes de `todo`: fase ausente, nomes duplicados, nomes desconhecidos

- **Classe:** erro de execução recorrente.
- **Fato:** em 2026-11-21, chamadas `todo add` falharam com `added todo needs phase, or an after todo with membership` (fase não informada); `duplicate todo name` (nome reutilizado sem `rename_to` ou `update`); `unknown todo name` (tentativa de atualizar item não registrado no plano). Os três erros ocorreram na mesma sessão de benchmark.
- **Risco:** churn de coordenação, perda de rastreamento de tarefas e falsa impressão de progresso sem itens efetivamente registrados no plano.
- **Prevenção:** antes de `todo add`, sempre informar `phase` ou `after`; antes de `todo update`/`remove`, confirmar que o nome existe no plano atual (ler estado do `todo` primeiro); evitar reutilizar nomes — usar `rename_to` para preservar identidade e dependências. Essa regra é derivada do schema do `todo` (fase ou `after` obrigatórios em `add`; nomes únicos dentro do plano).
- **Confirmação:** recorrente em 2026-11-23: uma atualização usou nome derivado do resumo e retornou `unknown todo name`. O controle operacional foi executar `todo` sem `update`/`add` para ler o plano atual, copiar o nome real `Atualizar evidência e commits` e só então atualizá-lo; nenhum item duplicado foi criado.

### 29. Primeiro `Id` animado e passo temporal padrão do harness

- **Classe:** lição de implementação e de método de teste.
- **Fato:** no egui 0.37.0, o primeiro `animate_bool_with_time(id, true, ...)` de um `Id` desconhecido retorna `1.0`, podendo saltar a primeira transição se não houver seed de `false`. Além disso, o `step_dt` padrão do `egui_kittest` avança 250 ms por frame, intervalo maior que as transições de 150–180 ms; um teste com o padrão pode terminar em um passo sem medir o progresso intermediário.
- **Risco:** perder a animação na primeira seleção ou após `clear()`/reutilização do `Id`, e obter testes verdes que não distinguem interpolação de conclusão imediata.
- **Prevenção:** semear `false` antes do primeiro `true`, cobrir explicitamente `clear()` seguido de reutilização do mesmo `Id` e usar `HarnessBuilder::default().with_step_dt(1.0 / 60.0).with_max_steps(32)` com assertivas de progresso limitado e não decrescente. Não substituir o passo temporal por `sleep` nem enfraquecer a assertiva para acomodar o harness.
- **Confirmação:** confirmada em 2026-11-21: `crossfade_reuses_id_after_clear` cobre o seed após `clear()` e reuso do mesmo `Id`; efeitos passaram 22/22, tema 8/8 e o `just verify` sequencial terminou com 669/669 testes, 1 skipped, doctests e Clippy `-D warnings` sem warnings. Na amostra central de três quadros da GUI isolada, Reduced Motion apresentou somente as cores inicial e final, sem tons intermediários; essa observação nativa não substitui os testes temporais nem comprova estética por RGB.

## Próxima revisão

### 30. Headings do coordination playbook eram contados dentro de fences

- **Classe:** defeito estrutural herdado, corrigido nesta sessão.
- **Fato:** antes da correção, `CP_HEADING` e `ROLE_HEADING` rodavam no texto bruto e contavam headings CP/papel dentro de blocos ``` e ~~~. Isso contradiz o tratamento de conteúdo literal de fences CommonMark e podia criar `duplicate_cp_id` ou satisfazer `missing_role` indevidamente.
- **Prevenção:** `_mask_fenced_blocks` mascara backtick/til, comprimento de abertura/fechamento e EOF preservando offsets e CRLF. A máscara é aplicada a headings e duplicação de prosa, não ao scanner de placeholders, que permanece global para não esconder campos não resolvidos em exemplos.
- **Confirmação:** confirmada nesta sessão por `test_adversarial.py`, incluindo til, fence longo, EOF, papel real removido e offsets CRLF, e pela suíte combinada de 69 testes em `integration-tests-fixed.log`.

### 31. Identidade de módulo em `sys.modules` não é estável entre suítes no mesmo processo

- **Classe:** erro de método evitado.
- **Fato:** `test_adversarial.py` e `test_exhaustive.py` importam o linter com `spec_from_file_location` e registram o mesmo nome `coordination_playbook_gate` em `sys.modules`. No mesmo processo (suíte combinada), o segundo import sobrescreve a entrada, então `assertIs(sys.modules[name], GATE)` pode falhar mesmo com ambas as suítes corretas.
- **Risco:** declarar falha de regressão por identidade de objeto quando o contrato real é apenas "módulo registrado com `validate`".
- **Prevenção:** testes de registro de módulo devem assertar presença em `sys.modules` e existência de `validate()`, não identidade de objeto entre suítes.
- **Confirmação:** confirmada nesta sessão: `test_module_registered_in_sys_modules` foi reescrito para não exigir `assertIs`; a suíte combinada (40 testes) passou com exit 0.

### 32. `FormatChecker` não verifica `date-time` sem o backend opcional

- **Classe:** limitação de verificação revelada por controle negativo.
- **Fato:** a primeira execução com `jsonschema 4.26.0` e `FormatChecker` detectou somente dois de três controles por relatório: `generated_at: not-a-date` passou porque `rfc3339-validator` não estava instalado. Depois da instalação isolada de `rfc3339-validator 0.1.4`, um timestamp válido foi aceito, `not-a-date` foi rejeitado e os 12 controles finais foram detectados.
- **Prevenção:** para cada formato usado, executar um caso válido e um inválido antes de declarar validação completa; registrar implementação, backend, versão e ambiente isolado. `FormatChecker` ativo sem backend não é prova de cobertura do formato.
- **Confirmação:** confirmada nesta sessão em `schema-validation-final-with-formats.log`, com quatro contratos `PASS` e 12/12 controles negativos detectados.

### 33. Ausência de relatório foi inferida no diretório errado

- **Classe:** erro de execução de inventário, corrigido sem reescrever o histórico.
- **Fato:** uma revisão anterior registrou `ox-delivery.json` e `rat-delivery.json` como ausentes, mas ambos já existiam no diretório `drafts/` desde antes da integração. Timestamps e hashes confirmaram que não eram escritas atrasadas.
- **Prevenção:** antes de declarar ausência, enumerar o diretório canônico da entrega, fazer controle positivo em um arquivo conhecido e registrar stat/hash dos artefatos encontrados. Separar original, cópia normalizada e cópia root-repair, sem transformar o erro de lookup em falha do worker.
- **Confirmação:** confirmada nesta sessão em `contract-inventory.log` e `contract-resolution-audit.log`; os quatro originais foram preservados e suas cópias revisadas passaram JSON Schema completo.

### 34. Leitura estática foi marcada como `reproduced` sem controle executado

- **Classe:** erro de método de revisão, rejeitado antes de qualquer patch de produto ou gate.
- **Fato:** uma lane classificou como reproduzida uma alegação de falha mascarada em `just supply-chain`, mas o controle root com etapas 23/0, 0/17 e 23/17 retornou 23/17/17, preservando a última falha. Na mesma entrega, versões antigas do histórico foram descritas como estado vigente, embora a tabela atual já tivesse os valores resolvidos, e um manifesto de scratch foi tratado como arquivo da raiz do checkout. Um candidato root sobre `fs::rename` também foi rejeitado após conferir a documentação da toolchain 1.100, que substitui o destino.
- **Prevenção:** CP-14 e `dfir-verify` exigem comando, exit e diagnóstico para `reproduced`, reservam `static_candidate` à leitura e testam shell com códigos distintos. Também exigem separar vigente/histórico, confirmar inventário rastreado e registrar hipóteses rejeitadas. `dfir-change` limita catálogos Rust a hipóteses e exige comportamento da API na toolchain efetiva.
- **Confirmação:** pendente para a próxima sessão que revisar findings ou aplicar regras externas de Rust. Nesta rodada, os controles citados impediram alterações indevidas em `justfile`, `docs/SUPPLY_CHAIN.md` e `src/gui/preferences.rs`.

### 35. Interação nova de diálogo nativo calibrada fora do repositório

- **Classe:** melhoria de método de verificação nativa.
- **Fato:** a seleção dentro do Zenity não podia ser inferida do smoke anterior, que cobria abrir/cancelar e importação por caminho manual. Uma driver externa e descartável confirmou `Ctrl+L`, outcome `path` e uma linha independente no SQLite antes do patch do harness.
- **Risco:** confundir injeção de teclas ou digitação no campo manual com seleção real pelo diálogo, ou alterar o harness sem antes conhecer a interação do backend.
- **Prevenção:** calibrar a ação e sua pós-condição fora do repositório antes do patch. `scripts/native_x11_smoke.py --import-method zenity` exige outcome `path`, fechamento do diálogo, importação no SQLite e foco devolvido antes das análises; o modo `manual` continua padrão e deve ser repetido como regressão.
- **Confirmação:** confirmada em 2026-11-23 por `EVD-060`: calibração, fluxo Zenity completo e regressão manual completos, com EVTX 12, detecção 5 e página 1/índice 12. O PASS permanece limitado ao backend Zenity deste host.

### 36. Artefatos preservados contaminam o sinal do gate no checkout

- **Classe:** erro de método de verificação evitado e diagnóstico de setup.
- **Fato:** análises não rastreadas preservadas acionam corretamente a regra ADR-0027 para documentos vivos, impedindo usar o checkout inteiro como sinal limpo. As verificações desta rodada usaram `git archive HEAD` mais diff delimitado e arquivos novos explícitos. Em uma dessas árvores, `git status` emitiu `fatal: not a git repository`, embora patch, comparações e gates tenham continuado válidos.
- **Risco:** editar ou apagar relatórios do operador, afrouxar o validador para obter verde, atribuir o PASS a uma árvore diferente da executada ou esconder uma falha de setup atrás de um exit 0 posterior.
- **Prevenção:** `AGENTS.md` §16, `docs/SESSION_IMPROVEMENT.md` e `dfir-verify` exigem `git archive HEAD`, diff explicitamente delimitado, arquivos novos nomeados, identidade por `cmp`, ausência dos artefatos e diagnóstico de archive sem `.git`; setup falho é `BLOCKED`. `scripts/doc_gate.py` exige esses marcadores nos três pontos de entrada.
- **Confirmação:** confirmada novamente em 2026-11-25 por `EVD-067`: `analysis_adrs.md` bloqueou `validate_fase0` no checkout e não foi alterado. A clean tree usou `git archive HEAD`, patch com seis arquivos rastreados, três novos nomeados, `sha256sum`/`cmp` e ausência dos cinco artefatos; `just verify` passou 758/758 com 1 skipped. Na rodada original, as árvores P2/P3 foram comparadas por `cmp`; o controle positivo P6 passou com 73 testes, e cada uma das três cópias sem `git archive HEAD` falhou com exit 1 e diagnóstico específico (`validation/task-009-controls.txt`).

### 37. Smoke X11 confundiu outra janela com o aplicativo

- **Classe:** falso positivo de precondição em ferramenta de QA gráfica.
- **Fato:** `find_dfir()` aceitava qualquer título contendo `DFIR` e recusou duas execuções porque encontrou a janela do coordenador, não o aplicativo. O controle com o predicado original identificou essa janela e seu PID; nenhum app foi iniciado ou fechado nessas recusas.
- **Risco:** interagir com uma sessão alheia, contornar a guarda para obter execução ou atribuir a falha ao produto sem usar o mesmo predicado do harness no diagnóstico.
- **Prevenção:** `scripts/native_x11_smoke.py` compara o título completo atual `Lume — Análise Forense Local`, o mesmo de `src/gui/mod.rs`; antes da renomeação era `DFIR — Análise Forense Local`. `docs/OPERATION.md` explicita que outras janelas contendo `Lume` ou `DFIR` não são o app. O cleanup continua restrito aos processos iniciados pelo smoke.
- **Confirmação:** confirmada nesta sessão com o coordenador ainda aberto: uma janela continha `DFIR`, o predicado exato retornou `None`, e o fluxo Zenity/resize completo passou sem erros X11 (`validation/task-010-x11-zenity-resize.txt`).

### 38. Retângulo publicado não basta para clicar em controle de UI

- **Classe:** falha de calibração em automação gráfica, reproduzida e corrigida no harness.
- **Fato:** a primeira automação por IDs leu o último retângulo físico, mas a varredura legada abriu uma timeline de candidato e os controles ficaram em `y>1600`, fora da janela de 820 px. O clique não produziu a página zero. Mesmo com ID estático e coordenada física correta, o controle precisa estar visível e sua geometria precisa estar estável. Em outra execução, o smoke com resize clicou `x=80` fora do rail compacto de 64 px e não mudou de tela.
- **Prevenção:** `scripts/native_x11_smoke.py --ui-automation` abre `timeline_section` semanticamente, exige o retângulo inteiro dentro da área do cliente e estável por 0,6 s, rola o contêiner externo e revalida cada controle antes do clique. `scripts/ui_automation.py` e seus testes rejeitam retângulos parciais/fora da janela; o After real exige 12→0→12, captura e cleanup. Os cliques compactos usam `x=32`, o centro do rail de 64 px, com comentário explícito no harness.
- **Confirmação:** confirmada em 2026-11-25 por `EVD-067` e `EVD-068`: o Before coordenado não obteve zero após 15 tentativas; a primeira automação falhou com controle fora da janela; o After corrigido passou 12→0→12, PNG 1280×820 e revisão da mensagem, sem cliques em candidatos. O resize compacto também passou após a correção de `x=80` para `x=32`.

### 39. Harness de geometria precisa aplicar o tema real

- **Classe:** cobertura insuficiente de teste visual, detectada por divergência entre captura e harness.
- **Fato:** a regressão inicial das ações passou sem `ThemeTokens`, enquanto a captura real mostrava `Destruir` cortado. O tema aplica `button_padding=(12,6)` e espaçamento que mudam a quebra das ações; aplicar `GoldenWind` fez o teste falhar com `max.y=219` contra fundo da linha=205. A ausência de texto visível do menu também não era detectável pelo nome acessível. Na comparação tipográfica, instalar Plex depois do primeiro frame deixou o teste estrito com Ubuntu/egui-icons e falhou em `→`, apesar de a fonte candidata cobrir esse glyph.
- **Prevenção:** testes de reflow/geometria devem aplicar os tokens efetivos do app e registrar tema, viewport e rail usados. Tema e fontes devem ser instalados por `with_context_setup`, antes do primeiro passe; auto-sized tables podem preservar o layout inicial. Para texto visível, inspecionar `FullOutput.shapes`; nome acessível/tooltip não prova fallback pintado. A linha compartilha `EVIDENCE_ROW_HEIGHT` entre produção e assertivas.
- **Confirmação:** confirmada em 2026-11-25 por `EVD-068` e `EVD-069`: a variante sem tema passou e foi preservada; a variante com tema falhou Before e passou After com 64 pontos. A regressão de texto pintado falhou Before e passou After, e a captura real confirmou as duas correções. O teste tipográfico estrito falhou com fonte instalada tarde, passou 2/2 com `with_context_setup`, e a geometria default/mínima passou 2/2 após ajustar apenas o espaço entre linhas.

### 40. `SCCACHE_BASEDIRS` precisa representar cada raiz de checkout

- **Classe:** configuração de cache validada por presença, sem pós-condição de hits entre árvores.
- **Fato:** usar o diretório-pai do scratch e targets externos distintos deixou prefixos diferentes e produziu 332 misses/0 hits Rust antes de o probe ser interrompido. Com a raiz de cada árvore como `basedirs` e targets internos separados, o segundo probe de `dfir-protocol` obteve 9 hits/3 misses e caiu de 23,131 s para 12,500 s.
- **Prevenção:** `.cargo/config.toml` define `SCCACHE_BASEDIRS = { value = ".", relative = true, force = false }`, portanto cada checkout normaliza sua própria raiz e uma variável explícita tem precedência. Não compartilhar `target/`; validar mudança de cache com duas árvores/targets independentes e comparar hits/misses, não apenas aceitar a configuração. `docs/TOOLCHAINS.md` registra o escopo local do cache.
- **Confirmação:** em 2026-11-26, a configuração automática, sem variável manual, apontou para a terceira raiz e repetiu 9 hits/3 misses em 9,797 s. O `just check --all-targets` da árvore limpa seguinte terminou em 4m53s, contra o baseline frio de 636,160 s; as condições de cache iniciais diferem e essa comparação não isola `basedirs` como única causa.

### 41. `git stash` usado para isolar teste em checkout compartilhado

- **Classe:** erro de execução em coordenação, com risco de perda de trabalho alheio.
- **Fato:** para verificar se um teste com falha vinha de uma lane paralela, o comando `git stash push -- arquivo` seguido de `git stash pop` conflitou e deixou outro arquivo em estado `UU`, impedindo a compilação do crate inteiro. A recuperação exigiu restaurar o arquivo em HEAD, reaplicar o patch preservado e confirmar que o conteúdo já estava em HEAD; nada foi perdido, mas a árvore ficou inutilizável por alguns minutos e uma sessão alheia pôde ter sobrescrito o arquivo nesse intervalo.
- **Risco:** conflito de merge em arquivo fora do escopo próprio, trabalho de outra lane perdido ou oculto, e gate executado contra árvore quebrada por ação da própria sessão.
- **Prevenção:** não usar `stash`/`checkout`/`reset` para isolar um teste em checkout com lane paralela ativa. A atribuição de uma falha se faz por leitura do diff (`git show HEAD:arquivo` contra o working tree) e por localização do hunk responsável; se for preciso comparar árvores, usar `git archive HEAD` em diretório de scratch, como já exige `AGENTS.md` §16. Antes de qualquer operação que mude o índice ou o working tree, registrar `git status --short` e fazer backup do arquivo afetado em scratch.
- **Confirmação:** confirmada em 2026-11-26 nesta sessão: `git show HEAD:src/gui/incidents.rs` somado à inspeção do diff identificou o hunk responsável sem nova mutação da árvore; o arquivo voltou a HEAD sem marcadores de conflito e o patch preservado foi reaplicado/confirmado por conteúdo.

### 42. Novo uso de dependência invalidou a justificativa supply-chain

- **Classe:** documento de segurança e cobertura de gate divergindo do código.
- **Fato:** a exceção informativa de chrono dizia que ele nunca processava entrada externa; o importador JSONL passou a validar RFC3339 de evidência. O gate principal estava verde, mas o `deny` do workspace de fuzz falhou separadamente por NCSA, licença ausente no harness e dependência path sem versão.
- **Prevenção:** ao adicionar uma dependência direta ou mudar sua fronteira de entrada, revisar as justificativas em `deny.toml`/`.cargo/audit.toml` e executar `audit`+`deny` em todos os lockfiles afetados. Exceções de licença ficam limitadas à crate; manifests QA declaram licença e versão interna explícitas.
- **Confirmação:** em 2026-11-26, a justificativa passou a descrever linhas JSONL limitadas e sanitizadas, NCSA ficou restrita a `libfuzzer-sys`, e os gates passaram no lock principal (621 dependências) e no de fuzz (26), com 1568 advisories e nenhuma vulnerabilidade nova.

### 43. Deduplicação de build precisa preservar cada ponto de entrada

- **Classe:** otimização com risco de consumir artefato obsoleto.
- **Fato:** o gate completo construía os assets e o `webServer` Playwright repetia o mesmo build. Remover a repetição sem mover a obrigação quebraria o comando standalone.
- **Prevenção:** cada entrada declara quem constrói e quem consome. `pnpm test:e2e` e `test:a11y` constroem antes do runner; o orquestrador chama o runner somente após seu próprio build; o `webServer` apenas serve o preview. Contar invocações no log e testar os dois caminhos evita tanto duplicidade quanto bundle obsoleto implícito.
- **Confirmação:** em 2026-11-29, o smoke standalone passou com uma invocação `tsc`, e o gate completo passou 77/77 também com uma invocação, contra duas antes da mudança.

### 44. Teste de persistência não pode limpar storage em todo documento

- **Classe:** erro de harness que simulava perda de preferência.
- **Fato:** um `addInitScript` removia a chave de idioma em cada novo documento, inclusive no reload que deveria comprovar persistência. A troca imediata do diálogo também invalidava seletores que ainda procuravam o idioma anterior.
- **Prevenção:** limpar storage uma vez antes do cenário, recarregar sem repetir a limpeza e resolver o diálogo pelo idioma atual após cada ação. Preservar nomes acessíveis existentes evita que uma tradução altere contratos não relacionados.
- **Confirmação:** em 2026-11-29, os quatro fluxos afetados passaram na repetição direcionada e a suíte completa final obteve 77/77, incluindo reload, nova aba, retorno a PT-BR e axe em English.

### 45. Texto AT-SPI precisa de controle positivo antes da asserção

- **Classe:** erro de harness de acessibilidade, confundido inicialmente com ausência de dado.
- **Fato:** `wait_for("EVIDENCE_IMPORTED")` com igualdade exata falhou após a verificação de custódia, embora o IPC e o banco contivessem o evento. A inspeção independente da árvore encontrou o texto com quebra de linha antes e depois da rolagem.
- **Prevenção:** não alterar produto nem declarar dado ausente antes de inspecionar a árvore e a persistência. Para conteúdo semântico que pode incluir whitespace renderizado, usar `contains=True`; manter igualdade exata para nomes de controles quando ela for o contrato. A alteração do harness fica coberta pela repetição nativa completa.
- **Confirmação:** em 2026-11-29, a inspeção `find_EVIDENCE_IMPORTED False` coexistiu com o evento visível na árvore e seis ações persistidas. Após a correção da asserção, o smoke repetido passou `custodyAuditVerified=true`, duas chamadas `custody-verify`, auditoria, restauração e 32 logs sanitizados. A mesma classe reapareceu no novo workflow de 2026-12-01 para `PENDING` e filenames; as três consultas foram corrigidas no harness e o workflow completo passou em `EVD-080`.

## 2026-11-30 - Biome, toolchain e coordenação

### 46. Sub-lane substituiu o roadmap inteiro no todo

- **Classe:** erro de coordenação detectado pelo operador e corrigido na sessão.
- **Fato:** uma chamada `todo phases` destinada a reorganizar Biome reduziu a lista visível de 39 itens em sete fases para quatro. O backup automático permitiu restaurar os 39 itens, incluindo 12 concluídos e 27 abertos no snapshot.
- **Risco:** ocultar pendências de produto, distribuição, plataformas e aceite, ou aparentar que o plano amplo havia sido deliberadamente encurtado.
- **Prevenção:** `docs/SESSION_IMPROVEMENT.md` exige `update`/`add` para mudanças de lane. `phases` fica restrito a substituição deliberada, com contagem, backup e leitura do retorno; a restauração usou o backup automático, não memória.
- **Confirmação:** pendente.

### 47. Formatter alcançou schema Tauri gerado

- **Classe:** erro de escopo mecânico detectado pelo primeiro `format:check`.
- **Fato:** após quatro fatias controladas, o check completo apontou `src-tauri/gen/schemas/acl-manifests.json`, arquivo ignorado pelo Git e gerado pelo Tauri. Ele não foi escrito pelo formatter. `src/lib/bindings.ts` permaneceu byte-idêntico por SHA-256 e pelo drift Specta.
- **Risco:** reformatar artefatos derivados, criar churn ou divergência na próxima geração e confundir formatação com alteração de contrato.
- **Prevenção:** `biome.json` exclui `src-tauri/gen` e `src/lib/bindings.ts`, além de `.impeccable`, dependências e relatórios. `format:check` está nos dois recipes, e a verificação final compara bindings e executa `bindings_drift`.
- **Confirmação:** pendente.

### 48. Upgrade do runner deixou o piso Node permissivo demais

- **Classe:** erro de revisão de dependência detectado pela leitura do pacote instalado.
- **Fato:** Vitest 5.1.2 declara `^22.12.0 || ^24.0.0 || >=26.0.0`, enquanto o manifesto do Workbench permaneceu em `>=20.19.0` após o upgrade. Os gates já eram verdes com Node 26.13.1 e, portanto, não exercitavam uma versão não suportada.
- **Risco:** um ambiente Node 20/21 ou 22 anterior a 22.12 seria aceito pelo manifesto apesar de não atender o runner, produzindo falha tardia de instalação ou execução.
- **Prevenção:** o commit `3854fa3` alinha `engines.node` ao requisito mais restritivo efetivamente instalado, sem alterar o lock. `docs/TOOLCHAINS.md` registra o piso e a versão executada; upgrades de QA devem ler os `engines` dos pacotes, não somente advisories e testes no host atual.
- **Confirmação:** pendente.

## 2026-11-30 - Verticais reais e confiabilidade

### 49. Mutation invalidou só a entidade principal e deixou o vínculo persistido obsoleto

- **Classe:** cache de leitura incoerente com os efeitos colaterais da mutation.
- **Fato:** confirmar um candidato também vincula a evidência ao incidente, mas a primeira versão da view invalidava somente candidatos. Com `staleTime: Infinity`, `nativeQueryKeys.evidence` conservava `incident_id` antigo. O Before falhou: a última `list_evidence` ficou no índice 1 e `confirm_candidate` no índice 5. Uma falha retomável também podia deixar progresso parcial sem nova leitura.
- **Risco:** contexto/ordenamento de outras telas ficam obsoletos e o operador não vê o estado persistido após uma confirmação parcial.
- **Prevenção:** `DetectionsView` usa `onSettled` para invalidar/reler candidatos inclusive em erro e, somente após confirmação bem-sucedida, invalida evidências antes do toast. O teste `revisa candidatos reais com motivo, incidente explícito e nova leitura` em `apps/lume-workbench/tests/workbench.spec.ts` verifica a ordem das chamadas e a releitura após falha retomável. Toda mutation deve mapear os efeitos persistentes do serviço para as queries afetadas, não apenas para o DTO de retorno.
- **Confirmação:** em 2026-11-30, o After focado passou 2/2 e a clean archive de `b05a2cd` passou Playwright 82/82, registrado em `EVD-079`.

## 2026-12-01 - Build nativo e AT-SPI

### 50. `cargo build` debug não prova assets Tauri na WebView

- **Classe:** erro de build/harness nativo, inicialmente indistinguível de ausência de acessibilidade.
- **Fato:** a shell compilada por `cargo build` comum abriu janela e helpers WebKit, mas a árvore tinha oito nós e nenhum conteúdo do documento. O build oficial `pnpm exec tauri build --debug --no-bundle --ci -- --locked` incorporou os assets e o mesmo workflow avançou, sem alteração de produto.
- **Risco:** perder timeouts investigando AT-SPI ou alterar produto quando o binário debug ainda aponta para `devUrl`.
- **Prevenção:** `docs/OPERATION.md` exige o build Tauri oficial para o smoke de assets e proíbe a substituição por Cargo comum. A pós-condição inclui título do documento e controles acessíveis, não somente exit 0, janela ou helpers. Falhas exigem stderr e inspeção limitada da árvore antes de outra tentativa.
- **Confirmação:** em 2026-12-01, o build oficial terminou com exit 0 e o workflow AT-SPI final passou decisões, reinício, cinco previews, redação, logs e rede em `EVD-080`.

### 51. Smoke AT-SPI deve abrir a vertical após cada start

- **Classe:** erro de harness que presumiu a rota default como destino da vertical.
- **Fato:** `/` redireciona para `/timeline`. O primeiro workflow v2 aguardou o botão de Incidentes sem abrir Visão geral e não emitiu `incident-list`; o seed e a aplicação estavam corretos.
- **Risco:** confundir navegação ausente com falha de IPC, DTO ou renderização e alterar produto sem necessidade.
- **Prevenção:** `scripts/tauri_workflow_smoke.py` abre Visão geral após o start e após o reinício antes de procurar os controles. As contagens de operações confirmam que somente a navegação explícita carrega incidentes e que evidência/análise continuam exigindo ações próprias.
- **Confirmação:** em 2026-12-01, a tentativa inicial falhou com exit 1, a correção `6f14d2e` passou `cmp` e oito guardas, e o retry terminou com 2/1/1 chamadas e todas as pós-condições em `EVD-081`.

## 2026-12-01 - Operação diária

### 52. O Node padrão do host divergiu do toolchain validado

- **Classe:** deriva de ambiente que um comando frontend isolado não revela.
- **Fato:** `/usr/bin/node` era 20.19.2 apesar dos gates anteriores com Node 26.13.1 e do `engines.node` exigir `^22.12.0 || ^24.0.0 || >=26.0.0`. Um Playwright focado ainda passou com o runtime não suportado, portanto exit 0 isolado não comprovava toolchain compatível.
- **Risco:** executar gates com um Node fora da faixa e reutilizar indevidamente a evidência obtida com outro runtime.
- **Prevenção:** `scripts/doctor.py` lê `engines.node` e `packageManager`, classifica ausência/incompatibilidade como erro e divergência do pin pnpm como aviso. `just test-doctor` cobre as fronteiras e integra `workbench-verify`; `docs/OPERATION.md` exige doctor antes da QA diária e mostra seleção por invocação com `mise where`/`env PATH`, sem instalação global.
- **Confirmação:** em 2026-12-01, os 6 unitários passaram, o doctor com o Node padrão falhou exit 1 e, com Node 26.13.1/pnpm 10.24.0 selecionados por invocação, terminou com 0 erros e somente o aviso conhecido de Python.

### 53. Helper WebKit absoluto no sysroot exige overlay do diretório de bibliotecas

- **Classe:** erro de harness de namespace, com risco de falso diagnóstico de WebKit/AT-SPI.
- **Fato:** `/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/WebKitNetworkProcess` não existia no namespace quando os helpers estavam apenas no sysroot. O bind simples falhou porque o destino não existia após `--dev-bind / /` e o bwrap não conseguiu criá-lo (`Permission denied`). Uma tentativa de substituir o diretório de bibliotecas pelo sysroot escondeu o loader e a libc do host.
- **Risco:** criar shims ou alterar o produto para contornar ambiente incompleto, ou substituir bibliotecas do host e ocultar dependências necessárias à WebView.
- **Prevenção:** `6d49ac0` centraliza `bwrap_command` nos dois harnesses AT-SPI, usando overlay somente leitura das bibliotecas do host seguidas pelas do sysroot e falha fechada quando o diretório de helpers está ausente. Os guards verificam a ordem exata de `--overlay-src`/`--ro-overlay` e a rejeição do sysroot incompleto; `docs/TOOLCHAINS.md` mantém `PYTHONPATH`, `GI_TYPELIB_PATH` e `LD_LIBRARY_PATH` como configuração externa de engenharia/QA.
- **Confirmação:** em 2026-12-01, o controle real do overlay passou `test -x /usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/WebKitNetworkProcess`; `just test-native-smoke` passou 14/14 e `git diff --check` terminou com exit 0. O workflow nativo completo não é PASS por esse controle e exige verificação própria.

### 54. Integração nativa de Resposta exige contrato, acessibilidade e operação reais

- **Classe:** erro de contrato headless e de harness de integração, quando mocks simplificados e seletores exatos não representavam a execução real.
- **Fato:** os mocks simplificados não exercitavam `deny_unknown_fields` com o envelope headless completo. A regressão Before/After em `eeb6a88` mostrou que o teste deve aceitar os metadados canônicos e descartá-los na conversão, enquanto campos realmente desconhecidos continuam rejeitados. A WebKit também dobra `strong`, contagem e título no nome acessível de `li`/`article`, tornando o seletor exato insuficiente (`85fefcb`). Por fim, o contador usava o nome IPC `response_plan`, mas a operação CLI efetiva registrada é `plan-view` (`f8fab91`).
- **Risco:** declarar compatibilidade com base em payload irreal, rejeitar conteúdo acessível presente ou ocultar leituras reais por procurar a operação errada no log.
- **Prevenção:** o teste Rust usa o envelope completo real e cobre aceite/descarte dos metadados canônicos e rejeição de desconhecidos. Os guards Python usam `contains=True` para os nomes dobrados sem remover a exigência de todos os 13 itens e das contagens por domínio, e os contadores consultam `plan-view` no log efetivo da CLI.
- **Confirmação:** em 2026-12-01, os guards Python passaram 14/14 e o AT-SPI em `f8fab91` passou 13 itens, 8 domínios e 2 leituras, com o mesmo plano após reinício e sem mutation. A regressão do envelope ficou vinculada a `eeb6a88`, e a leitura dos nomes acessíveis dobrados a `85fefcb`.

## 2026-12-02 - Cross, emulação e benchmarks

### 55. Configuração Cargo do host atravessa o container `cross`

- **Classe:** erro de ambiente repetido antes da inspeção da configuração efetiva.
- **Fato:** o Cargo no container procurou `sccache` por causa de `/home/jose/.cargo/config.toml` e depois `clang/lld` por causa do `.cargo/config.toml` do projeto. `RUSTC_WRAPPER=` e `/usr/bin/env` não alteraram o primeiro diagnóstico; o override CLI `--config 'build.rustc-wrapper=""'` avançou e expôs a camada seguinte. O código do `cross` não continha `sccache`, e a inspeção da imagem confirmou os executáveis ausentes.
- **Risco:** confundir herança de configuração com defeito do produto/imagem, editar configuração global ou repetir overrides sem nova informação.
- **Prevenção:** inspecionar a configuração real e os executáveis da imagem antes do retry. `docs/evidence/scope-cross-cargo/setup/cross-commands.md` consolida arrays de flags com `--config` para wrapper/linkers e targets, evitando comandos divergentes e edições globais. Dois diagnósticos idênticos encerram a mesma técnica.
- **Confirmação:** pendente.

### 56. `target-cpu` do host pode ser incompatível com o emulador

- **Classe:** limitação do runner identificada por disassembly, não defeito funcional atribuído ao produto.
- **Fato:** o teste Windows GNU com `x86-64-v3` compilou, mas Wine saiu 84 em instrução ilegal. O endereço do crash continha `vpbroadcastb`; o mesmo conjunto passou 52+3 com `target-cpu=x86-64`.
- **Risco:** apagar o crash, classificá-lo como regressão do Lume ou apresentar o retry como prova de Windows nativo/MSVC.
- **Prevenção:** preservar o binário até disassembly do endereço, separar CPU do alvo emulado da CPU do host e registrar runner/limites. O valor de produção não muda para obter verde; a configuração de emulação fica explícita em `EVD-084`.
- **Confirmação:** pendente.

### 57. Target vazio e tempo menor não bastam para uma otimização causal

- **Classe:** risco de benchmark com variáveis e caches confundidos.
- **Fato:** o baseline mudava debuginfo e `opt-level` das dependências, além de units; cada configuração teve uma execução ordenada com target vazio, mas caches globais/page cache não foram controlados. O candidato 16 venceu 64 nas medidas, enquanto contra o baseline ganhou no frio e piorou no incremental/RSS.
- **Risco:** atribuir 64,4% a `codegen-units`, esconder o custo de debug completo ou converter uma amostra em threshold permanente.
- **Prevenção:** preservar manifests, JSONs e condições de cache, separar a comparação 64→16 da comparação com o baseline e reportar trade-offs. Decisões futuras que exijam causalidade/SLA precisam repetições, randomização e caches explicitamente controlados; `profile-comparison.md` mantém esta amostra como descritiva.
- **Confirmação:** pendente.

### 58. Marcador exato ignorou hyperlinks ANSI/OSC no log

- **Classe:** falsa falha de harness por interpretar bytes de terminal como texto simples.
- **Fato:** o Bacon concluiu `check-fast`, mas o wrapper não reconheceu `Finished` e deixou o watcher ocioso porque hyperlinks OSC dividiam o texto visível.
- **Risco:** encerrar um build ativo por timeout cego, apagar a falha do wrapper ou apresentá-la como falha do Cargo.
- **Prevenção:** remover CSI/OSC antes da busca, validar o marcador no log preservado e verificar `Finished` e ausência de Cargo antes de encerrar somente o watcher. `EVD-085` preserva o controle offline, o retry exit 0 e a ausência de processos residuais.
- **Confirmação:** pendente.

## 2026-12-02 - Revisão de frontend

### 59. `computed style` lido durante uma transição de tema gerou falso defeito

- **Classe:** erro de medição browser detectado antes de alterar o produto.
- **Fato:** a leitura imediata após `dataset.theme` reproduziu 1,14:1 e 1,56:1 em botões/links e sugeriu tokens congelados. Depois de esperar 300 ms, acima da transição CSS de 120 ms, o mesmo build mediu 10,44:1 e 4,92:1 nas oito rotas. A fonte já usava `var(--text)` e `var(--muted)`.
- **Risco:** corrigir código correto, confundir `dist` obsoleto com transição ou apresentar uma cor intermediária como contraste estável.
- **Prevenção:** `docs/FRONTEND_INTENSIVE_REVIEW.md` §§3/6 exige reconstruir o asset, aguardar a transição antes de ler `computed style` e compor alpha do placeholder sobre o fundo. `root/stable-probes.cjs` preserva o controle Before/After, com 300 ms por tema e servidor/browser encerrados. Um probe de foco também deve habilitar o controle antes de concluir ausência de indicador.
- **Confirmação:** confirmada em 2026-12-02 por `tests/frontend-review.spec.ts`: a regressão espera a cor estável de `::placeholder` nos quatro temas antes de calcular contraste, falhou no Before e passou no bundle corrigido; não houve alteração dos tokens de botões/links refutados por PB-03/PB-04.

## 2026-12-02 - Confiabilidade de toolcalls

### 60. Promise fulfilled e envelope agregado não provam sucesso de domínio

- **Classe:** erro de classificação semântica e risco de falso sucesso em chamadas compostas.
- **Fato:** Kangaroo observou uma chamada MCP cuja Promise retornou normalmente com payload textual `Error:` por `action` ausente, enquanto um servidor inexistente produziu exceção de transporte. No root, `Promise.allSettled` preservou duas leituras/comandos válidos e uma rejeição de schema. O jcodemunch também retornou `found:true, indexed:false`, e LeanCTX adiou o ranking por orçamento na configuração inicial. Nenhum desses envelopes, isoladamente, comprova o resultado de domínio.
- **Risco:** transformar `Completed`, `ok:true`, Promise fulfilled, `found:true` ou exit 0 em sucesso, ocultar falha parcial e alimentar a próxima etapa com dado inválido.
- **Prevenção:** `AGENTS.md` §15 e `docs/COORDINATION_PLAYBOOK.md` CP-06/RB-11 exigem classificação por item entre guarda, schema, transporte, payload, vazio, pré-requisito e sucesso de domínio. A especificação MCP separa erro de protocolo de `isError:true` no resultado. O `doc-gate` preserva `Promise.allSettled` como salvaguarda de composição parcial.
- **Confirmação:** confirmada em 2026-12-02 com fixture MCP stdio sanitizada: `isError:true` chegou como Promise fulfilled com `Error: sanitized execution failure`; JSON-RPC `-32602` e `-32001` rejeitaram a Promise; queda do processo produziu `channel closed`. A fixture foi desconectada. Cinco pares locais de três sleeps seriados versus `Promise.all` terminaram com `benchmark-ok`; essa amostra descreve somente este runtime e não mede tokens, taxa de erro global nem SLA.

### 61. Índice autorizado, ranking aproximado e orçamento LeanCTX

- **Classe:** limitação de pré-requisito e de oráculo de busca resolvida por configuração isolada.
- **Fato:** com autorização explícita, `jcodemunch` indexou 245 arquivos e 8.741 símbolos, ignorando 5.291 caminhos por `.gitignore`; o contexto ranqueado passou a funcionar. Uma consulta-sentinel supostamente vazia retornou quatro candidatos aproximados e não podia ser usada como controle vazio. LeanCTX continuou adiando na configuração inicial, mas uma instância isolada com `LEAN_CTX_COMPOSE_BUDGET_MS=15000` concluiu exit 0 e devolveu oito resultados de 7.553 chunks. O `path` de compose resolveu a raiz do projeto, não funcionou como filtro de subdiretório. A instância foi desconectada após a leitura.
- **Risco:** declarar ferramenta indisponível por índice/orçamento ausente, inventar um controle negativo vazio ou presumir escopo de ranking mais estreito que o real.
- **Prevenção:** `AGENTS.md` §§15/17 exige resolver/confirmar o índice, tratar ranking como aproximado e usar orçamento explícito em instância LeanCTX isolada e sanitizada, seguida de leitura e desconexão. Resultado derivado continua subordinado à autoridade do repositório.
- **Confirmação:** confirmada nesta sessão pela leitura dos oito resultados ranqueados, pela contagem do índice e pela desconexão `lean-ctx-budget`; os quatro requisitos Cargo exatos que geravam warnings estáticos também foram confirmados por `cargo tree --locked --depth 0`, sem alterar dependências ou o validador.

### 62. Envelope `batch` recorrente e entrega atrasada de worker

- **Classe:** recorrência operacional após instrução inicial, com integração de escrita atrasada.
- **Fato:** root e Kangaroo emitiram itens `batch` sem os argumentos internos; o runtime respondeu `missing field`, não falha das ferramentas. `callTool("batch")` no `codemode` confirmou a exclusão com `unknown tool`. O worker Rat excedeu o orçamento e foi parado, mas sua escrita atrasada apareceu depois e foi relida como nova entrega: o envelope literal com `parameters` executou MCP `menu` e `bash` no mesmo lote, `Completed: 2 succeeded, 0 failed`. O Step já havia medido 10/10 itens, três sleeps de 2 s em 2,0 s e um lote misto 1 sucesso/1 falha. Na lane final, Ram mediu direto seriado com mediana de 923 ms em 5/5 repetições e `codemode` com 314 ms em 4/4; `batch` teve 0/5 após 18 envelopes sem `command`, encerrando novos spawns. Não há benchmark global nem comparação estatística de três métodos.
- **Risco:** repetir schema inválido, confundir colisão do argumento `tool` do dispatcher MCP com incompatibilidade de `batch`, ou declarar ausência definitiva sem reenumerar o artefato após parar o worker.
- **Prevenção:** `AGENTS.md` §15 e o playbook CP-06 documentam `parameters` para o envelope MCP interno; `dfir-improve` exige revisar o JSON final serializado item a item. O `doc-gate` preserva as frases `envelope completo dessa chamada em parameters` e `channel closed`. Antes do fechamento, o integrador relê o artefato de um worker parado e trata escrita atrasada como entrega concorrente a revisar. Métricas derivadas são recalculadas da tabela bruta: a revisão corrigiu overhead direto para 106 a 109 ms por chamada e 323 ms por repetição antes da integração.
- **Confirmação:** MCP em `batch` confirmado pelo artefato atrasado do Rat e paralelismo confirmado pela amostra do Step. Na árvore `git archive HEAD` mais o diff delimitado, remover `envelope completo dessa chamada em parameters` e `channel closed` produziu duas execuções exit 1, cada uma com o diagnóstico `missing session-improvement instruction` correspondente. A restauração foi confirmada por `cmp`; o baseline executou 81 testes com exit 0.

## 2026-12-03 - Verificação overnight

### 63. Requirements Cargo exatos eram classificados como não verificáveis

- **Classe:** lacuna do validador estático de manifesto/lock, reproduzida antes da correção.
- **Fato:** `_caret_satisfied` rejeitava todo requisito iniciado por `=`, mesmo com a versão exata presente no `Cargo.lock`. O Before emitiu quatro warnings para `specta`, `specta-typescript`, `pulldown-cmark` e `tauri-specta`, e os novos testes falharam cinco asserções/subcasos positivos antes da correção.
- **Risco:** normalizar warnings falsos, deixar de investigar dessincronia real ou aceitar `None` como se fosse um mismatch booleano.
- **Prevenção:** o helper agora compara igualdade literal somente para versões completas `=x.y.z`, incluindo prerelease/build, e mantém `None` para formas parciais ou vazias. `tests/fixtures/fase0/test_version_requirements.py` cobre matches, mismatches com `assertIs(..., False)`, prereleases, formas não suportadas e compatibilidade caret; `just test-fase0-version-requirements` integra o `doc-gate`.
- **Confirmação:** After focado com 5/5 testes e `0 error(s), 0 warning(s)`; o `doc-gate` na árvore archive executou 81+5 testes com exit 0. Na cópia sanitizada, substituir a comparação por `return True` produziu exit 1 e `True is not False` nos dois métodos de mismatch, sem alterar o checkout.

### 64. Gate Playwright precisava isolar porta e origem sem reutilizar preview alheio

- **Classe:** falha de harness reproduzida e corrigida sem alterar a aplicação.
- **Fato:** o preview 4173 estava legitimamente em uso pela Jaguar. Antes da mudança, `PLAYWRIGHT_PORT=4174` era ignorado e o teste falhava em 4173. Depois da seleção de porta, 98 testes passaram e três falharam porque os filtros de `externalRequests` ainda tratavam assets locais de 4174 como externos. Formatação Biome e TS4111 também foram detectados pelo gate e corrigidos antes do After completo.
- **Risco:** encerrar processo alheio, ativar `reuseExistingServer` com build desconhecido, classificar URL local como tráfego externo ou aceitar um prefixo textual como prova de mesma origem.
- **Prevenção:** `playwright.config.ts` valida `PLAYWRIGHT_PORT` como inteiro de 1024 a 65535, mantém 4173 como default e compartilha uma única `baseURL` com `strictPort` e `reuseExistingServer:false`. Os testes comparam `new URL(request.url()).origin` com a origem da fixture `baseURL`; `docs/OPERATION.md` mostra a invocação isolada.
- **Confirmação:** `abc`, `80` e `65536` foram rejeitados com diagnóstico explícito; asset local foi aceito, enquanto um spoof válido por userinfo que começava com o prefixo antigo e `https://example.com` foram classificados como externos. Os três testes inicialmente falhos passaram em seguida e o `workbench-verify` final terminou exit 0 com 77 Vitest e 101/101 Playwright, sem encerrar o preview da Jaguar.

### 65. Parâmetro nomeado de `just` virou tempo literal e removeu o limite do fuzz

- **Classe:** erro de invocação detectado pelo comando efetivo e pelo watchdog, não defeito da receita.
- **Fato:** `just fuzz-jsonl seconds=60` produziu `-max_total_time=seconds=60` e continuou executando além do minuto pretendido. O processo próprio foi cancelado após 427,7 s e os dois PIDs confirmados como terminados. A forma posicional documentada `just fuzz-jsonl 60` produziu `-max_total_time=60` e terminou normalmente.
- **Risco:** transformar uma campanha limitada em trabalho sem limite, consumir memória/CPU e culpar a receita sem ler a linha de comando efetiva.
- **Prevenção:** usar a forma posicional de `docs/TOOLCHAINS.md`, conferir a primeira linha do comando no log e o `DONE` final antes de declarar a duração. Cancelar somente o ID/PIDs da lane quando o limite contratado for violado, confirmar o término e só então repetir com o argumento corrigido.
- **Confirmação:** a execução corrigida `787321st46` terminou exit 0 em 61,45 s, com 1.068.864 execuções, `DONE`, cov 1770/ft 6500, nenhum artefato de crash e `git status` limpo. A primeira execução cancelada e seu log foram preservados, sem edição do `justfile`.

### 66. Reproduzir fuzz exige o comando real e o artefato final do `tmin`

- **Classe:** achado real de fuzz combinado com duas suposições operacionais incorretas, ambas corrigidas antes de qualquer claim.
- **Fato:** não existe receita `just fuzz-repro`; seu exit 1 apenas informou `justfile does not contain recipe`. O comando `cargo fuzz run` impresso pelo libFuzzer reproduziu o overflow em `epoch_micros`. Além disso, `cargo fuzz tmin` não sobrescreveu a cópia de entrada de 76 bytes: gravou uma cadeia `minimized-from-*` e terminou em um artefato final de 32 bytes.
- **Risco:** contar uma receita ausente como reprodução, inspecionar a cópia errada após `tmin`, perder o crash original ou corrigir somente a primeira linha e deixar o overflow adjacente do calendário.
- **Prevenção:** usar o comando de reprodução exibido pelo libFuzzer, preservar hash/cópia do original e ler a seção `Minimized artifact` ao final do log. Converter o mecanismo em testes que falham antes da correção e auditar toda a cadeia aritmética; repetir original, minimizado e campanha limitada depois.
- **Confirmação:** os testes de fuso e calendário falharam separadamente com exit 101 em `normalize.rs:333` e `:361`. Após aritmética verificada, passaram 5 testes de epoch, 54 unitários de protocolo, ambos repros e `normalize_event` com 1.031.254 execuções/`DONE`; `just verify` passou 573/573 com 2 skipped.

### 67. Smoke fora do gate principal expôs fixture Request histórica

- **Classe:** drift de fixture QA após evolução do contrato versionado, seguido de pré-requisito de runtime não atendido.
- **Fato:** `just verify`, E2E e fuzz passaram, mas `just engine-protocol-smoke` falhou: o request do baseline ainda usava schema 2 e omitia `analysis_kind`, rejeitado corretamente antes do caminho de arquivo. Depois da correção, `runtime-test` falhou com exit 3 porque exigia `target/release/dfir-app`, ausente nos smokes debug.
- **Risco:** confundir rejeição correta do engine com bug de produto, relaxar a validação para aceitar a fixture antiga, omitir os smokes que não estão no gate principal ou editar o runtime para contornar a ausência dos binários.
- **Prevenção:** atualizar a fixture para o `Request` vigente e exigir a sequência semântica `accepted`/`parsing_evtx`/`INPUT_UNAVAILABLE`. `docs/TOOLCHAINS.md` passa a exigir esse smoke após mudança de protocolo e documenta `cargo build --locked --release -p dfir-app -p dfir-engine` antes de `just runtime-test`; o gate principal permanece inalterado.
- **Confirmação:** o protocol smoke passou com quatro mensagens JSONL, o engine-smoke recebeu quatro mensagens e o runtime-test terminou exit 0 após o build release de 8m26s. Os binários release ficaram executáveis e nenhum processo de engine/runtime restou ativo.

### 68. `MISSED` em mutants pode ser equivalente, não lacuna de teste

- **Classe:** classificação semântica de mutation testing após falha inicial de setup do diretório de saída.
- **Fato:** a primeira invocação não executou baseline porque `target/mutants` não existia. Depois de criar o pai ignorado, 58 mutantes de `epoch_micros` terminaram com 57 caught, zero unviable e um `MISSED`: trocar o filtro do fuso de `index > 2` para `>= 2`.
- **Risco:** contar o erro de setup como campanha, tratar exit 2 como defeito de produto, adicionar teste redundante ou mudar o parser apenas para obter 100% sem demonstrar uma entrada com comportamento diferente.
- **Prevenção:** criar o diretório pai antes de `--output`, ler o diff e o log de cada missed e procurar uma entrada discriminante. Neste caso, índice 2 deixa somente dois caracteres antes do fuso, impossíveis de formar `HH:MM`; original e mutante retornam `None`. Só adicionar teste quando essa diferença observável existir.
- **Confirmação:** o baseline passou e a campanha real terminou 57/58 caught em 355,6 s. O log do mutante `>=` mostra toda a suíte verde, mas a análise prova equivalência estrutural, portanto nenhum arquivo de produto/teste foi alterado; hashes e classificação ficaram no resumo da validação.

### 69. Helper Vitest/jsdom não pode presumir `file:` em `import.meta.url`

- **Classe:** falha de harness de filesystem detectada na suíte completa, não no alvo isolado.
- **Fato:** a primeira guarda JAG-05 derivou a raiz com `fileURLToPath(new URL(".", import.meta.url))`; sob jsdom, o scheme mudou e o Before terminou `TypeError: The URL must be of scheme file`, sem medir a classe ausente.
- **Risco:** confundir erro de resolução com repro do achado, ou validar o helper apenas isoladamente e quebrar ao integrar outros ambientes.
- **Prevenção:** para fontes locais do package, usar `process.cwd()` conforme o runner e testar a suíte completa antes de aceitar o helper. Preservar separadamente falha de setup e falha funcional; não editar produção para contornar o scheme.
- **Confirmação:** após `process.cwd()`, o Before root em archive do HEAD com apenas os testes finais falhou exit 1 em `field-button` e `severity-UNKNOWN`, com quatro controles verdes. O After passou 81/81 Vitest na suíte completa.

### 70. Computed-style precisa seguir cascata e blockificação reais

- **Classe:** calibração de asserção visual, sem defeito de produção na iteração After.
- **Fato:** a primeira asserção JAG-01 exigiu `inline-flex` e fundo `--panel-2`. Depois do fix correto, o botão secundário computou `flex` e fundo transparente: grid items blockificam `inline-flex` para `flex`, e `.button-secondary` sobrescreve o fundo base. Antes do fix, o botão nativo tinha `display: block`.
- **Risco:** alterar geometria/cor do produto para satisfazer uma expectativa inventada ou descartar um Before válido porque o teste After precisou de calibração.
- **Prevenção:** ler a regra componente e suas sobrescritas/contexto, aceitar a forma computada coerente (`/flex$/` quando inline e blockificada são válidas) e manter raio/fundo/fonte como controles. Nunca mudar produção apenas para corresponder à primeira suposição do teste.
- **Confirmação:** a asserção isolada JAG-01 passou e o `workbench-verify` root terminou 102/102 Playwright, sem alterar `.button` ou `.button-secondary` para agradar o teste.

### 71. `workbench-verify` já inclui Playwright

- **Classe:** duplicação de gate por composição de comandos, sem benefício adicional de cobertura.
- **Fato:** Jaguar executou `just workbench-verify` e depois `pnpm playwright test` novamente para garantir o After; a suíte já estava incluída no recipe, portanto os mesmos 102 testes foram repetidos.
- **Risco:** duplicar vários minutos de browser em host com 3,7 GiB, confundir resultados de previews distintos ou iniciar uma segunda suíte enquanto a primeira ainda usa a porta.
- **Prevenção:** ler o recipe/log antes de complementar um gate. Usar uma única invocação `PLAYWRIGHT_PORT=4174 just workbench-verify`; rodar um alvo isolado apenas para diagnóstico delimitado, com hipótese e log próprios.
- **Confirmação:** a integração root usou uma única verificação completa, que terminou 81/81 Vitest e 102/102 Playwright em 201 segundos, exit 0, sem processo residual.

## 2026-12-04 - AT-SPI e contrato REAL

### 72. Falha AT-SPI exige controle do produto e asserções cronológicas

- **Classe:** harness acessível obsoleto misturado com um defeito real do filtro, diferenciado por controles headless e sondas curtas.
- **Fato:** a sintaxe `event_id:` exibida pela UI retornava zero, enquanto `event:` retornava 5.000 no mesmo job. Separadamente, o harness procurava `record:201` numa página ordenada por UTC e um span de faixa que AT-SPI não expunha. As justificativas de confirmação e rejeição também já eram campos independentes.
- **Risco:** trocar a sintaxe da UI ou enfraquecer a consulta para obter verde, escondendo o defeito do parser. Fixar IDs de registros ou esperar texto não exposto também repete minutos de análise sem testar a paginação real.
- **Prevenção:** comparar o contrato corrente e executar um controle headless antes de editar o harness. Cobrir o alias exibido pela UI com Before/After. Para páginas cronológicas, exigir conjuntos completos de referências únicas, disjunção na próxima página e restauração exata nas demais transições. Instrumentar papéis/nomes/textos acessíveis após duas esperas sem fato novo e manter guardas com controles negativos para labels antigos.
- **Confirmação:** `f54c161` corrigiu o alias com regressão Before exit 101 e After exit 0. As 22 guardas e as mutações negativas passaram o critério esperado. O run AT-SPI final e o workflow do pacote extraído terminaram exit 0, com páginas disjuntas e referências restauradas, registrados em `EVD-087`.

## 2026-12-04 - escrita grande e montagem atômica

### 73. Artefato grande não deve depender de um payload monolítico

- **Classe:** limitação de tooling relacionada à lição 16, com controle executável novo.
- **Fato:** o template-web recebeu um writer em chunks após writes longos atingirem timeout. O Lume não tinha helper equivalente; sua autoridade exige CPython para tooling geral. A primeira fixture de fuga por symlink foi rejeitada pela revisão do teste porque o destino externo nominal ainda estava dentro da raiz; corrigida para um diretório realmente externo, a suíte passou.
- **Risco:** payloads grandes consomem latência/memória e uma saída anotada ou truncada pode substituir um documento válido por conteúdo parcial. Um teste com caminho externo apenas no nome também não prova confinamento.
- **Prevenção:** `scripts/atomic_write.py` lê partes em blocos de 64 KiB, calcula SHA-256, confina o destino, rejeita traversal/symlink e usa rename somente após sucesso. Sete testes cobrem conteúdo UTF-8, preservação em falha, CLI e escapes reais. `just doc-gate` chama `just test-atomic-write`; `docs/SESSION_IMPROVEMENT.md` e `dfir-improve` documentam o fluxo.
- **Confirmação:** controle inicial executado nesta sessão, com uma falha de fixture preservada e os sete testes finais aprovados. Uso da prevenção em uma sessão futura permanece pendente.

## Próxima revisão

Na próxima sessão que execute uma das atividades acima, registre ao lado de `Confirmação` o comando/ação que aplicou a prevenção. Se a falha se repetir, marque `recorrente` e proponha o controle executável mínimo; não acrescente outra lição idêntica.
