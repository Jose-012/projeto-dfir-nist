<!-- doc-type: evidence | status: current -->
# EVD-083 - Pacote Debian local e workflow instalado do Workbench

> **PASS no escopo local de build, inspeção, extração e smoke AT-SPI sintético.** O `.deb` foi construído no HEAD `3a0f708`, inspecionado, extraído sem instalação privilegiada e exercitado sem overrides de backend. A archive passou Rust 571/571 com 2 skipped, Vitest 75/75, Playwright 93/93, E2E 149/149 e os demais gates descritos. Isso não é release, assinatura, updater, revisão jurídica ou aceite humano.

## Implementação e fronteira

- `0d381db` faz a shell resolver app/engine em `resource_dir()/bin` e dados/logs em `app_data_dir()` quando nenhum override existe. Qualquer override presente exige configuração explícita completa e válida, sem fallback silencioso.
- `cb63371` registra a ADR-0037. `81a9947` corrige o desenho para packaging opt-in: a configuração base continua com `bundle.active: false` e sem `resources`; somente `just workbench-package` aplica `tauri.package.conf.json`. `04af0ae` documenta o overlay e `256892f` apenas formata seu guard.
- `f923355` adiciona o inspetor Debian, com oito testes. `0579253` e `5172c74` adicionam o modo instalado ao workflow AT-SPI, removendo cinco overrides somente da shell; o seed continua explícito. `3a0f708` fecha as conexões SQLite dos guards sem filtros de warning.
- O inventário de `dc0e0c2` acompanha o pacote. A decisão de `40470aa` mantém updater e assinatura de pacote desativados. Revisão jurídica e formas-fonte MPL continuam `PENDING-HUMAN`.

## Clean archive e gates

- Commit `3a0f7082aa706b2bdb50afdcda2f21b29254a4a1`, tree `0cc08d0ad7c14198df7f486d5cf0334aa4dd3aa1`. O tarball SHA-256 é `e9a566ae0f42c6c207a300bdcc9b52b590ab1599e6dba6d10f8bd3968a8ed775`. Todos os **817 arquivos rastreados** na archive de gates foram conferidos por `cmp`, com zero divergências; o `Cargo.toml` local sujo não entrou.
- A instalação frontend offline reutilizou **316 pacotes, com zero downloads**. `just verify`: **571 testes executados e aprovados, 2 skipped**, doctests e Clippy pela receita.
- O Workbench final passou Biome em 59 arquivos, **Vitest 75/75**, doctor 6/6, guards Python **18/18** e **Playwright 93/93**, sem `ResourceWarning`. `verify-bindings.py` confirmou nove checks.
- `just doc-gate`: **81/81**, com os quatro warnings estáticos conhecidos de requisitos não resolvidos pelo validador preservados. O gate foi repetido após a documentação desta evidência.
- `just supply-chain`: 1.594 advisories e 655 dependências, quatro warnings permitidos no audit e `advisories ok, bans ok, licenses ok, sources ok`. `cargo check --workspace --locked --offline --all-targets` e o build Tauri oficial `--debug --no-bundle --ci -- --locked` terminaram exit 0.
- O E2E headless terminou **149/149 etapas** com app/engine explícitos da archive.

## Pacote Debian final

- `just workbench-package` terminou exit 0. O arquivo `Lume Workbench_0.1.0_amd64.deb` tem **17.821.830 bytes** e SHA-256 **`3cddf819cd147c039bd2e7bcf870200812e8cb4782027187fca7cbf79ade895b`**. O pacote não é versionado no Git.
- O controle declara `libwebkit2gtk-4.1-0` e `libgtk-3-0`. O layout contém `usr/bin/lume-workbench-shell` e `usr/lib/Lume Workbench/{bin,licenses}`.
- O inspetor confirmou **20 entradas e seis componentes**, três executáveis `0755`, três notices `0644`, JSON de inspeção `0600`, ausência de links/traversal e oito testes aprovados.
- Shell extraída: `dffab44f938bbf06ca88210955bf1fe9106a59077b4daa03ae66b1212e29c378`; app: `876899d83779c7b80a92830c40380f1a0ec457889595eae9d5ad1966513500ad`; engine: `267014e629ff3c1a572bc551671273be5abf8e3ca110c16977e6cbc90dc6f4a9`.
- App, engine e os três notices são byte a byte idênticos aos artefatos de origem. A shell difere do binário antes do bundle pelo patch de recursos informado pelo Tauri. `ldd` não encontrou biblioteca ausente e `readelf` não encontrou `RPATH`/`RUNPATH`; buscas vazias tiveram controles positivos.

## Workflow AT-SPI do pacote extraído

- Linux x86_64, Xorg `:0`, sysroot GTK 3.24.49, overlay host+sysroot, `pyatspi` e typelib Atspi validados antes do run, `bwrap --unshare-net` e sandbox `required`. O workflow usou a shell e os binários extraídos, sem instalar o pacote no sistema.
- Resultado em 61,4 segundos: `installedMode=true`, `backendOverridesAbsent=true`, quatro jobs, duas timelines com 12 itens, 13 itens de Resposta, oito domínios e duas leituras com reinício. `readOnly=true`, sem execução de ações ou mutação da view.
- As decisões persistiram, os cinco previews foram abertos com redação, exports e auditoria de geração ficaram inalterados. Foram validados 42 eventos de log `0600` e sanitizados, quatro contadores de sockets em zero e seis capturas sintéticas.
- Os dados ficaram sob `xdg/dev.lume.workbench`, a raiz solicitada ficou vazia e não restaram processos próprios. O arquivo de log tem 69 linhas; as 42 entradas verificadas pelo harness são o subconjunto previsto pelo contrato.

## Falhas preservadas e correções

- Declarar recursos na configuração base fez `just verify` exigir binários release e falhar com exit 101. O overlay opt-in corrigiu o desenho; o After não exige recursos no build `--no-bundle`.
- O primeiro Workbench final parou no Biome com exit 1; `256892f` corrigiu somente formatação. Os guards tinham 14 `ResourceWarning` antes de `3a0f708`; o teste focado e o gate completo posteriores ficaram sem warnings, mantendo 18/18.
- O primeiro E2E desta consolidação procurou app no target externo errado e saiu 2 após o build. O retry usou os binários efetivamente construídos e passou 149/149, sem recompilação redundante.
- O primeiro wrapper do supply chain saiu 1 apesar dos resumos `ok`. Audit e licenses isolados saíram 0, e o wrapper repetido sem pipeline saiu 0. A primeira saída permanece registrada sem explicação inventada.
- As tentativas da archive anterior, incluindo ausência de `pyatspi`, configuração de typelib, fixture incompleta e asserção do rótulo de escopo, estão em `attempts/` e não contam como PASS do pacote final.

## Limites

- Não houve instalação por `apt`/`nala`, instalação privilegiada, assinatura, updater, push, release, distribuição final ou aceite humano/estético. Hash local não é autenticidade.
- Playwright usa IPC simulado. O AT-SPI cobre somente a fixture sintética e o workflow descrito, não incidente real nem aceite com leitor de tela. Resposta continua estritamente read-only.
- Revisão jurídica, disponibilização das formas-fonte MPL, Windows, Linux aarch64 e corpus production-realistic continuam pendentes. Sysroot, overlay e shims são tooling local, não deployment.

## Artefatos

`workbench-deb-package/` separa `gates/`, `package/`, `native-final/` e `attempts/`. `execution-exits.log` registra exits e pós-condições. `SHA256SUMS` cobre todos os arquivos do diretório, exceto ele próprio. O `.deb`, bancos, corpus e dados operacionais não foram commitados.
