# Validação nativa da vertical slice

> **Registro histórico.** Esta execução ocorreu antes da consolidação, quando a shell ainda era isolada e Egui era mantido. A ADR-0035 posterior tornou Tauri definitivo. Os resultados abaixo não foram reexecutados nem promovidos por esta mudança de caminho.

Data da execução principal: 2026-11-28. Execução limpa identificada como `v6`.

## Resultado e escopo

PASS para a vertical slice delimitada de importação, análise e timeline na shell Tauri 2 isolada. Egui permanece a interface de produção. As demais visões do workbench continuam DEMO.

| Fluxo | Resultado |
| --- | --- |
| Shell com assets locais, sem Vite | PASS |
| Importação e análise EVTX pela UI nativa | PASS, 2 eventos |
| Importação e análise JSONL pela UI nativa | PASS, 20.000 eventos |
| Página inicial com 200 registros | PASS |
| Filtro `event_id:4624` na página | PASS, 100 registros e nenhum 4625 |
| Próxima página | PASS, `record:201` |
| Página anterior | PASS, `record:1` |
| Restauração após reinício real do processo | PASS, 20.000 eventos, 200 registros e `record:1` |
| Preservação byte a byte das fontes | PASS por SHA-256 e tamanho |
| Operação em namespace sem rede | PASS no harness e snapshot de sockets |
| Smoke AT-SPI | PASS para os controles e registros exercitados |

Este resultado não é paridade com Egui, aceitação completa de acessibilidade, avaliação forense de um incidente ou aprovação de release.

## Método

- Build debug da shell com `pnpm exec tauri build --debug --no-bundle --ci`.
- Frontend servido de `dist`, sem servidor Vite na execução validada.
- `dfir-app` e `dfir-engine` debug existentes, invocados pelo adapter Tauri.
- `DFIR_ENGINE_SANDBOX=required` e `bwrap --unshare-net`.
- Entrada de texto por `xdotool` somente após foco AT-SPI, com leitura e comparação de cada campo.
- Ações e asserções por AT-SPI. `record:1` e `record:201` comprovam os offsets porque o texto genérico do `<span>` de paginação não apareceu na interface AT-SPI consultada.
- A restauração foi medida separadamente após encerrar e iniciar novamente a aplicação com o mesmo data root.

O teste Playwright `modo Tauri com IPC simulado` é outra camada de evidência. Ele injeta `__TAURI_INTERNALS__` e não executa a shell nem o engine. Nenhum resultado desta página foi derivado desse mock.

## Fontes

### EVTX

`CA_hashdump_4663_4656_lsass_access.evtx`, 69.632 bytes. A análise `EVTX_TIMELINE` concluiu dois eventos, 4656 e 4663, sem warnings.

- Evidence ID v6: `ev_0eba76ad-ad3f-4ed2-9be4-97ce50143a1c`.
- Job ID v6: `a14ce9d5-070b-479d-80bf-893890527c3d`.
- SHA-256 da fonte e da cópia: `05fc4e1cf2a55b2b0c1623e4404e42f281dc68e0f024503527d19f3c065d39ac`.

### JSONL de escala

Fonte JSONL válida e sintética, 20.000 registros e 7.643.181 bytes. O dado é sintético, mas importação, engine, índice, IPC e renderização são reais. Não representa um incidente.

- Evidence ID v6: `ev_9a263876-d80c-4732-ac83-114f1df4b5d5`.
- Job ID v6: `dedb01d6-5d54-46ac-aa72-29e0b76215f5`.
- SHA-256 da fonte e da cópia: `1b84906dbac85867c1588b84e890c5df7599609221fa0416bbb839dc8aa0c8f8`.
- A análise `JSONL_TIMELINE` concluiu 20.000 itens sem warnings.

## Medições do harness

| Medição | Tempo |
| --- | ---: |
| Início da shell até documento acessível | 31,047 s |
| Clique em importar EVTX até Timeline acessível | 0,761 s |
| Análise EVTX registrada pelo serviço | 0,503 s |
| Clique em importar JSONL até Timeline acessível | 161,179 s |
| Análise JSONL registrada pelo serviço | 159,947 s |
| Filtro 4624 até 100 eventos acessíveis | 1,364 s |
| Próxima página até `record:201` | 2,548 s |
| Página anterior até `record:1` | 2,626 s |
| Reinício até job e primeira página restaurados | 34,095 s |

As medições incluem o harness AT-SPI e helpers locais quando indicado. A shell, o engine e os serviços estavam em build debug. O sysroot era extraído em scratch e o engine executava em namespace sem rede. Esses números são smoke delimitado, não benchmark de release, não desempenho esperado de instalação normal e não comparação com Egui.

### Memória instantânea

Snapshot após a paginação da timeline grande:

- Shell: 161.536 KiB RSS.
- WebKitNetworkProcess: 65.960 KiB RSS.
- WebKitWebProcess: 272.456 KiB RSS.
- Soma: 499.952 KiB RSS.

A soma de RSS inclui páginas potencialmente compartilhadas. Não é PSS, não representa memória única e não sustenta conclusão comparativa de consumo.

## Custódia e offline

As cópias no data root tiveram o mesmo tamanho e SHA-256 das fontes. Isso comprova preservação byte a byte nesta execução. A interface continua correta ao informar `Custódia registrada, não verificada`; o teste não é uma certificação de cadeia de custódia.

O snapshot do namespace da shell apresentou zero entradas TCP, TCP6, UDP e UDP6. O runner usou `--unshare-net` e os assets eram locais. O resultado cobre esta execução, não uma auditoria universal de todos os fluxos futuros.

## Acessibilidade exercitada

AT-SPI expôs documento, navegação, headings, formulários, botões, tabela, registros e inspetor. `grabFocus` foi usado antes da entrada de texto. A importação, o filtro e a paginação foram concluídos por ações acessíveis.

Isso não substitui uma avaliação com leitor de tela, anúncio de atualizações, navegação por teclado em todos os fluxos, zoom, temas e targets. Aceitação completa com tecnologia assistiva permanece pendente.

## Problemas isolados durante o harness

### `proot` e SIGSYS

A composição `bwrap + proot` fez o engine terminar com `SIGSYS` neste host. `PROOT_NO_SECCOMP=1` não resolveu. A política do engine não foi enfraquecida no código de produção.

A execução final removeu `proot` do caminho do app e do engine, manteve `DFIR_ENGINE_SANDBOX=required` e conservou o namespace sem rede. Um shim `LD_PRELOAD` scratch redirecionou apenas helpers e injected bundle WebKit ao sysroot por `execve`, `posix_spawn` e `dlopen`. O shim não pertence ao produto e não é recomendação de deployment.

### Reload inline

`Ctrl+R` não recarregou a WebView nesta shell e harness. Não foi contado como sucesso. A restauração foi validada por encerramento e reinício reais do processo, com o mesmo data root. Reload inline permanece fora das evidências aprovadas.

### Asserções AT-SPI

Textos dinâmicos de parágrafos exigiram a interface de texto AT-SPI. O `<span>` genérico da paginação não forneceu a asserção esperada, embora a captura mostrasse `Registros 201–400 de 20000`. As asserções finais usam os registros acessíveis, sem alterar o produto para agradar ao teste.

## Capturas revisadas

1. [Formulário de importação e escopo real](workbench-v6/review/native-evidence-form.png)
2. [EVTX real com eventos 4656 e 4663](workbench-v6/review/native-real-evtx.png)
3. [Página 201–400 da timeline de 20.000 eventos](workbench-v6/review/native-real-large-page-1.png)

## Artefatos

- [Resultado temporal v6](workbench-v6/validation/native-e2e-v6/result.json)
- [Restauração após reinício](workbench-v6/validation/native-e2e-v6/restore-result.json)
- [Comparação de hashes e tamanhos](workbench-v6/validation/native-e2e-v6/custody.json)
- [Eventos de importação e análise do serviço](workbench-v6/validation/native-e2e-v6/backend-events.json)
- [Snapshot de processos, RSS e sockets](workbench-v6/validation/native-e2e-v6/process-snapshot.json)
- [Log dos gates finais](workbench-v6/validation/native-e2e-v6/final-gates.log)

## Regressão final

A suíte final terminou com exit code 0:

- Typecheck, ESLint, build frontend, validação de configuração Tauri e rustfmt: PASS.
- Vitest: 29/29 testes em dois arquivos.
- Playwright: 59/59 testes, incluindo browser, axe e IPC nativo explicitamente simulado.
- Crate Tauri isolado: 8/8 testes Rust.
- Build oficial Tauri debug sem bundle: PASS na etapa de build anterior à execução v6.

O log completo está em [final-gates.log](workbench-v6/validation/native-e2e-v6/final-gates.log). A suíte completa do workspace Rust raiz não foi executada.

## Gates não demonstrados

- Suíte completa do workspace Rust raiz.
- Packaging, instalação normal, assinatura e updater.
- Cancelamento, jobs concorrentes e todos os formatos de evidência.
- Paridade funcional com Egui.
- Avaliação completa com leitor de tela e em todos os targets.
- Benchmark comparável de release ou desempenho em hardware de referência.
- Remoção ou substituição de Egui, que exige paridade e aprovação humana explícita.
