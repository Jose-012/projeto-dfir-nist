<!-- doc-type: reference | status: current -->
# Workbench: plugins Tauri para seleção e acesso a arquivos

## Decisão desta avaliação

| Plugin | Recomendação | Recorte |
|---|---|---|
| Dialog | **ADOTAR** | Seleção nativa de um arquivo, preferencialmente por comando Rust dedicado |
| Fs | **DIFERIR** | Nenhuma API de filesystem para a WebView nesta etapa |

Para Dialog, a opção primária é `tauri-plugin-dialog` atrás de um comando IPC delimitado. O pacote `@tauri-apps/plugin-dialog` é uma alternativa, não uma dependência obrigatória nessa opção. O objetivo é melhorar a escolha do caminho sem dar à WebView acesso direto aos bytes.

`tauri-plugin-dialog` declara `tauri-plugin-fs` entre suas dependências. Portanto, diferir Fs significa não adotar seu pacote JavaScript, não registrar `tauri_plugin_fs::init()` e não conceder permissões `fs:*`. Não significa que o crate nunca apareça como dependência transitiva de Dialog, cujo grafo também precisa ser auditado.

## Fatos do repositório

- **REPO-FACT:** os manifests atuais não declaram os pacotes ou crates Dialog/Fs. O Modal Radix existente é um componente visual, não o diálogo nativo de arquivos.
- **REPO-FACT:** `capabilities/default.json` concede somente `core:default` à janela `main` e declara explicitamente ausência de filesystem e dialog. O builder da shell não registra esses plugins.
- **REPO-FACT:** a importação pede um caminho absoluto digitado, com limite de tamanho e rejeição de NUL. O adapter canonicaliza, exige arquivo regular e passa argumentos separados ao `dfir-app`.
- **REPO-FACT:** o serviço volta a consultar metadata, aplica limite de bytes e copia com hash para a custódia. A escolha de um arquivo não dispensa proveniência nem inicia importação sozinha.
- **REPO-FACT:** `deliverable_preview` recebe `incident_id` e um seletor de documento. O `dfir-app` renderiza os dados atuais e a shell converte Markdown em blocos tipados, sem caminho de export, leitura pela WebView ou envio de HTML/URL.

Esses fatos não provam toda a contenção de origem exigida por `AGENTS.md` §6. Em particular, `canonicalize().is_file()` não rejeita por si só o componente original symlink, não verifica genericamente reparse points no Windows e não demonstra contenção em uma raiz de origem autorizada.

## Dialog: ganho de UX sem confiança implícita

Um seletor nativo reduz erros de digitação, permite filtros de extensão e mantém o campo visível para revisão. O filtro é somente auxílio de UX, nunca validação de formato ou conteúdo. A primeira fatia usa seleção única de arquivo, sem diretórios, múltipla seleção, mensagens ou confirmações pelo plugin.

Cancelar retorna `null` no helper JavaScript e `None` no builder Rust. O fluxo deve tratar isso como ausência de ação: preservar o formulário, não importar, não limpar proveniência e não apresentar erro. Falha ao abrir o seletor é diagnóstico distinto de cancelamento.

O caminho devolvido continua **não confiável**, mesmo quando escolhido pelo operador. Após a seleção e novamente na importação, a fronteira Rust deve:

1. validar tipo, tamanho, NUL e caráter absoluto do caminho;
2. canonicalizar a raiz de origem autorizada e o arquivo escolhido, exigindo contenção;
3. rejeitar componente final symlink antes da canonicalização e, no Windows, qualquer reparse point, inclusive junction;
4. exigir arquivo regular e repetir metadata, limite e formato no serviço antes da cópia;
5. manter destino e referências lógicos sob a raiz de custódia, sem atravessar links;
6. devolver erros sanitizados, sem registrar nome ou conteúdo da evidência.

Canonicalizar e consultar metadata antes de abrir apenas estreita a janela TOCTOU, não a elimina. O risco residual segue o modelo local da ADR-0007. Uma mudança para host com processo hostil co-residente exige novo threat model e mecanismo de abertura mais forte, não outro seletor.

### Fronteira e capabilities mínimas

**Opção recomendada, Rust dedicado:** registrar `tauri_plugin_dialog::init()` e usar o builder não bloqueante atrás de um comando versionado que apenas seleciona. O comando não lê o arquivo, e a importação existente continua sendo a ação explícita seguinte. Nenhuma permissão `dialog:*` é necessária para chamadas feitas internamente pelo Rust. Capabilities restringem a exposição à WebView, não validam código Rust.

**Alternativa JavaScript:** instalar também `@tauri-apps/plugin-dialog`, chamar `open({ multiple: false, directory: false })` e conceder somente `dialog:allow-open` à janela `main`. Não usar `dialog:default`, que também habilita save e message. `fs:default` não é necessário para obter o caminho.

A referência oficial informa que os comandos JavaScript `open` e `save` acrescentam a seleção aos escopos temporários de filesystem e asset protocol e recomenda comando dedicado quando segurança prevalece. Essa mutação não persiste após reiniciar, mas é privilégio ambiente desnecessário para o fluxo proposto e justifica a preferência Rust. Não adotar `tauri-plugin-persisted-scope`.

`dialog:allow-save` só entra quando existir exportação nativa real que precise escolher destino. Selecionar destino não autoriza escrever por si só e não deve virar permissão ampla de filesystem.

## Fs: superfície sem necessidade demonstrada

O pacote `@tauri-apps/plugin-fs` e o crate `tauri-plugin-fs` oferecem leitura, escrita, criação, remoção, cópia, rename, metadata e watch. Expor esses comandos à WebView aumentaria o impacto de um comprometimento do frontend e criaria uma segunda rota de acesso a evidências, banco, exports e arquivos do operador.

Os escopos são globs de caminhos e podem ser aplicados por comando. `fs:default` já permite leitura recursiva de diretórios específicos do aplicativo e criação desses diretórios, portanto não é sinônimo de acesso vazio nem escolha mínima para este caso. Patterns amplos como `$HOME/**`, raízes recursivas ou escrita e remoção não são aceitáveis para justificar conveniência.

A importação não precisa de Fs porque o adapter e o serviço Rust já fazem a leitura limitada e a custódia. O preview também não precisa: recebe blocos estruturados pela IPC, não Markdown cru nem arquivos exportados. Dar Fs à WebView contornaria essa separação, ampliaria XSS para exfiltração local e dificultaria impor limites e erros sanitizados em um único ponto.

Downloads DEMO continuam sendo blobs sintéticos de browser, sem ganho nativo. Uma exportação real deve usar Dialog apenas para escolher a pasta ou destino e um comando Rust/`dfir-app` para gerar. O serviço canonicaliza e valida o destino, mantém a saída fora do armazenamento interno, rejeita links/reparse points e preserva escrita atômica, manifest, hashes e auditoria. Não se deve ler ou regravar os artefatos pelo frontend.

**Gatilho para reavaliar Fs:** somente uma funcionalidade concreta que não caiba em IPC Rust delimitada, com matriz de comandos e escopos por operação, menor diretório possível, read-only quando bastar, nenhum watch/remove/write implícito e testes positivos e negativos. Uma capability não substitui canonicalização, validação de domínio ou contenção.

## Licenças, supply chain e offline

- **EXTERNAL-FACT:** os manifests oficiais dos pacotes JavaScript e o workspace dos crates declaram licença dual `MIT OR Apache-2.0`. Isso favorece compatibilidade, mas não dispensa revisar licenças do grafo efetivamente resolvido, incluindo backend nativo de diálogo.
- Confirmar compatibilidade entre `@tauri-apps/api`, Tauri, toolchain Rust e o backend GTK/XDG Portal escolhido. Features defaults e dependências transitivas precisam ser decisão explícita, não efeito de um instalador automático.
- Toda adoção atualiza manifests e lockfiles, seguida de metadata/tree/duplicatas, `cargo deny`, `cargo audit` e as verificações pnpm/licenças aplicáveis. A política do projeto continua exigindo necessidade demonstrada.
- Após fetch controlado, repetir instalação e build/testes offline com locks congelados. Em runtime, seleção e importação permanecem locais, sem telemetria, download de asset ou abertura de servidor.

Nesta avaliação não houve instalação, alteração de manifest/lock, execução de Cargo ou resolução de advisories. As fontes foram consultadas sem fixar versões. `ADOTAR` é recomendação condicionada, não estado `IMPLEMENTED`, `VERIFIED` ou aceite.

## Testes exigidos para adotar Dialog

1. **Contrato e UX:** seleção única preenche o campo sem importar, cancelamento preserva estado, erro de seletor é específico e sanitizado, e proveniência permanece obrigatória.
2. **Caminhos hostis:** relativo, NUL, excesso de bytes, diretório, arquivo ausente, fuga da raiz, symlink original e reparse point/junction são rejeitados. Testes Windows devem cobrir o bit genérico, não apenas o tag de symlink.
3. **Corrida e custódia:** troca entre validação e abertura falha fechado ou permanece no risco residual documentado, sem gravar fora da raiz. Limite, hash, transação e logs sem caminho/conteúdo continuam íntegros.
4. **Capabilities:** na opção JavaScript, open é permitido somente em `main`, enquanto save, message e todos os comandos Fs permanecem negados. Na opção Rust, o helper IPC de Dialog não fica exposto à WebView.
5. **Frontend:** Vitest e Playwright cobrem seleção, cancelamento, erro, teclado, foco, loading e dupla submissão com IPC explicitamente simulada. Isso não substitui smoke nativo.
6. **Nativo e plataforma:** fixtures sintéticas exercitam seletor, importação real e contenção no Linux e Windows suportados. Confirmar também backend de diálogo, fechamento da janela e ausência de rede.
7. **Fechamento:** bindings sem drift, `just workbench-check`, `just workbench-verify`, gates Rust/supply chain aplicáveis, E2E e `just doc-gate` na árvore identificada, mais instalação offline repetível.

A opção JavaScript só deve substituir a recomendação Rust se houver benefício demonstrado e os efeitos de escopo forem revistos nesses testes. A permissão save e uma nova avaliação de Fs são mudanças posteriores separadas, nunca efeito colateral da importação.

## Fontes e limites

Autoridade local: `AGENTS.md` §3/§6, ADR-0007, ADR-0035, ADR-0036, `docs/NATIVE_UI_ARCHITECTURE.md`, manifests/capability da shell e os fluxos atuais de importação, preview e entregáveis.

Contexto técnico oficial consultado em 2026-11-30, sem autoridade sobre o projeto:

- Dialog e permissões: <https://v2.tauri.app/plugin/dialog/>
- API JavaScript Dialog, retorno e efeitos de escopo: <https://v2.tauri.app/reference/javascript/dialog/>
- Filesystem, defaults e permissões: <https://v2.tauri.app/plugin/file-system/>
- Segurança e escopos JavaScript Fs: <https://v2.tauri.app/reference/javascript/fs/>
- Capabilities e permissões: <https://v2.tauri.app/security/capabilities/> e <https://v2.tauri.app/security/permissions/>
- Fontes dos manifests e implementação Dialog/Fs: <https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins>
