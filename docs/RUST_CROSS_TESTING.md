<!-- doc-type: reference | status: current -->
# Avaliação de `cross` para testes cruzados em Rust

## 1. Escopo e recomendação

**Recomendação atual: MANTER `cross` somente como piloto complementar opt-in, sem promovê-lo a gate ou CI.** `EVD-084` executou `dfir-protocol` com `cross 0.2.5`/Podman e imagens por digest: aarch64/QEMU passou 52 unitários + 3 propriedades; Windows GNU/Wine passou o mesmo conjunto somente após trocar o target do harness de `x86-64-v3` para `x86-64`. O crash AVX da primeira tentativa e os overrides de `sccache`/`clang`/`lld` estão preservados. Isso não é Windows ou Linux aarch64 nativo, não cobre app/engine/Tauri e não altera os limites das demais seções.

A recomendação histórica abaixo era **DIFERIR** antes do piloto. Ela é mantida como contexto de custo e critérios de promoção, não como descrição do estado atual. O piloto foi delimitado e não executou três repetições, app/engine, sysroot gráfico ou controles nativos; portanto não satisfaz os requisitos de adoção contínua da seção 9.

Base da avaliação original conferida em 2026-11-30: checkout `/mnt/hd/projetos/lume`, HEAD `2b433208c79af99b4f5150b2610ca8e68c2990ce`. O working tree continha mudanças de outras lanes, preservadas. Não foram encontrados `Cross.toml`, referências a `cross-rs` ou comandos `cross` no repositório naquela data.

A avaliação original foi documental e não instalou ferramentas nem executou containers. A atualização de 2026-12-02, registrada em `EVD-084`, usou archive de `19b5965a11efe0b465258b7e52dc1551eb6231d3`, tree `9f2e4e314cd0a6e8697e92f6dafddbc871fea6fa`, tooling somente em scratch e alvos descartáveis. Nenhuma compatibilidade nativa, estado `VERIFIED` de plataforma ou release decorre do piloto.

Marcações: **REPO-FACT** descreve o checkout; **EXTERNAL-FACT** descreve capacidade upstream a confirmar na versão escolhida; **INFERENCE** deriva uma decisão sem criar requisito.

## 2. Necessidade e alternativas atuais

- **REPO-FACT:** `.github/workflows/ci.yml` tem um único job de qualidade em `ubuntu-24.04`, com Rust 1.100.0, GTK/WebKit, frontend, gates Rust, documentação e E2E headless com `DFIR_ENGINE_SANDBOX=required`.
- **REPO-FACT:** não há runner Windows ou aarch64 no workflow atual. `CONVENTIONS.md` registra que Linux x86_64 não prova Windows nem Linux aarch64.
- **REPO-FACT:** `docs/TOOLCHAINS.md` já documenta `cargo check --locked --target x86_64-pc-windows-gnu`; a ADR-0024 limita esse resultado a type-check do engine e registra que Windows nunca foi executado.
- **REPO-FACT:** `just verify`, `just workbench-verify`, o E2E headless e o smoke AT-SPI têm fronteiras distintas. Nenhum deles deve ser rotulado como aceite multiplataforma.

| Alternativa | Valor | Limite decisivo |
|---|---|---|
| `cargo check --target` | Menor caminho para erros de `cfg`, tipos e APIs por alvo, com lock preservado | Não executa testes e não prova link final, runtime, UI ou aceite |
| Runner Windows nativo | Executa Job Object, processos, paths, SQLite e WebView2 no SO real | Exige provisionamento, custo e manutenção próprios |
| Runner Linux aarch64 nativo | Executa kernel, arquitetura, bibliotecas e comportamento real do alvo | Exige hardware/runner e sysroot/desktop apropriados |
| `cross check/build/test` | Padroniza toolchain C/sysroot e pode executar testes sob emulação | Adiciona engine de containers, imagens e emuladores; não substitui plataforma real |

**INFERENCE:** o ganho potencial de `cross` é real para detectar falhas de integração nativa antes de obter runners, mas hoje não há regressão ou matriz prioritária demonstrando que esse custo seja necessário. Para aceite, um runner nativo agrega evidência que `cross` não consegue fornecer.

## 3. O que `cross` acrescentaria

**EXTERNAL-FACT:** `cross` encapsula Cargo em imagens OCI por target, com toolchain C e ambiente de sysroot; em targets suportados, pode executar testes por emulação. A matriz, o runner e as imagens precisam ser confirmados na release fixada, sem presumir suporte pelo nome do target.

1. **Windows:** um piloto só poderia considerar `x86_64-pc-windows-gnu` se a matriz oficial da versão o declarar apto a build/teste. Wine ou outro runner emulado pode exercitar lógica e parte da API, mas não é Windows nativo nem prova MSVC, WebView2, Job Object, installer ou packaging.
2. **Linux aarch64:** `aarch64-unknown-linux-gnu` pode ajudar em build linkado e testes headless sob emulação. QEMU/binfmt, libc e bibliotecas do target precisam ser explícitos. Isso não prova desempenho, kernel, drivers, WebKitGTK ou desktop aarch64 real.
3. **Escopo inicial:** se reavaliado, começar por `dfir-protocol`, `dfir-app` e `dfir-engine`, separadamente da shell Tauri. Compilar o workspace inteiro mistura uma lacuna headless com o sysroot gráfico mais custoso.

Um `cross test` verde deve ser publicado como **teste em container/emulação**, com target, imagem, digest, runner e emulador registrados. Nunca agregá-lo ao smoke nativo nem convertê-lo em `ACCEPTED`.

## 4. Imagens, proveniência e operação offline

- Fixar binário `cross` e `cross-util`, se usado, por versão e checksum/proveniência verificados. Fixar cada imagem por registry, repositório, tag informativa e **digest imutável**; `main`, `latest` ou tag mutável sozinha não é reprodutibilidade.
- Antes do piloto, conferir na documentação da release a imagem exata de cada target e sua política de atualização. Não inventar digest nem reutilizar uma imagem de outra arquitetura/libc.
- Inventariar base OS, toolchain, pacotes e licenças da imagem, SBOM/provenance/assinaturas quando disponíveis, e vulnerabilidades. `Cargo.lock`, `cargo audit` e `cargo deny` não cobrem apt, QEMU, Wine, Docker/Podman ou conteúdo da imagem.
- Fazer fetch controlado fora da verificação, depois repetir sem rede com artefatos já disponíveis. Ausência de cache ou de ferramenta é bloqueio explícito, não `PASS` e não autorização para download implícito.
- Docker/Podman, daemon, registries, mounts e configuração de binfmt são supply chain e superfície operacional de QA, não dependências do produto. Não montar dados de caso, credenciais ou sockets desnecessários; qualquer preparação privilegiada deve ser separada e auditada.
- O container de build não reintroduz container como artefato de produção, removido pela ADR-0007. A aplicação continua local e sem telemetria.

## 5. Lock, cache e `target/`

- Toda invocação futura deve preservar `Cargo.lock` com `--locked` e usar `--offline` na repetição preparada. `cross` é tooling externo ao lock; instalar um binário não deve reescrever manifests ou o grafo do produto.
- A chave de cache deve incluir Rust 1.100.0, target, `Cargo.lock`, versão do `cross` e digest da imagem/sysroot. Registrar hit/miss e nunca restaurar `target/` entre arquiteturas, libc ou sysroots diferentes.
- Usar `CARGO_TARGET_DIR` isolado por target e descartável no piloto. O CI atual cacheia somente registry/git, não `target/`, para evitar ENOSPC; `cross` não deve contornar essa decisão com volumes ilimitados.
- Medir espaço, tempo frio/quente e limpeza. Um cache reutilizado não prova build limpo; ao menos uma repetição deve partir de archive e target vazios, com caches de downloads previamente aprovados.

## 6. GTK/WebKit, sysroot e SQLite

### Shell Tauri

**REPO-FACT:** o CI x86_64 instala GLib, GTK 3, WebKitGTK 4.1 e librsvg; `docs/TOOLCHAINS.md` exige sysroot e `pkg-config` coerentes para gates nativos. Uma imagem genérica de `cross` não comprova esse conjunto.

- Para aarch64, preparar pacotes **arm64** de GTK/WebKit e sysroot compatível, com wrappers de `pkg-config`, `PKG_CONFIG_SYSROOT_DIR` e caminhos que impeçam vazamento de bibliotecas x86_64 do host.
- Conferir linker, certificados, esquemas GLib, loaders e recursos exigidos pelo teste. Build ou link não demonstra inicialização da WebView, renderização ou acessibilidade.
- Windows GNU não é evidência de MSVC nem de WebView2. A shell deve permanecer fora do primeiro piloto até que uma necessidade específica e uma imagem mantida justifiquem esse custo.

### Persistência SQLite

**REPO-FACT:** `dfir-app` usa SQLx/SQLite e o lock resolve `libsqlite3-sys@0.40.0`, com `cc`, `pkg-config` e `vcpkg`. Há migrations, backup por `VACUUM INTO`, verificação de integridade, WAL e testes de concorrência/custódia.

- O ambiente cruzado precisa fornecer o SQLite C correto para o target ou uma decisão explícita sobre bundling, sem mudança silenciosa de features. Confirme a origem e a versão efetiva, sem deduzi-las apenas pelo lock.
- Testes mínimos: migrations em banco vazio e existente, transações/rollback, foreign keys, WAL, backup/restore, `integrity_check`, custódia e reinício. Windows deve incluir paths e locking; aarch64 deve repetir persistência e concorrência.
- Emulação não valida semântica de filesystem, locking e desempenho em hardware real. Usar somente bancos e fixtures sintéticas, sem dados de caso em volumes ou logs.

## 7. Engine, `bwrap` e AT-SPI: limites de prova

- **Linux:** Landlock e seccomp são aplicados pelo engine antes da leitura. Namespaces/seccomp do container e emulação QEMU mudam o ambiente e não provam enforcement no host ou no dispositivo alvo.
- **aarch64:** a ADR-0024 registra ausência do seccomp do Lume nessa arquitetura. Com `DFIR_ENGINE_SANDBOX=required`, o engine deve recusar análise; `best-effort` só pode ser escolha explícita, com `SANDBOX_NOT_FULLY_APPLIED`. O piloto deve testar ambos os resultados, nunca relaxar a política para obter verde.
- **Windows:** apenas Windows nativo pode validar Job Object, limites, processos e o aviso de contenção parcial. Wine, se aplicável, é diagnóstico de compatibilidade, não aceite da sandbox.
- **`bwrap`:** o smoke Tauri usa `bwrap --unshare-net` como contenção do harness. Isso é distinto da contenção interna do engine; falha de `bwrap` por privilégios do container é achado do harness até prova em contrário e não autoriza remover `--unshare-net`.
- **AT-SPI:** foco/ações AT-SPI, X11, WebKit e leitor de tela exigem sessão nativa configurada. Um teste Rust em container não prova árvore acessível, anúncio, teclado, zero sockets da shell ou aceite humano.

Nenhum resultado cruzado deve ser apresentado como prova de packaging, instalação normal, assinatura, updater, sandbox ou acessibilidade. Essas camadas exigem pós-condições nativas independentes.

## 8. Custos e licença

- **Operação:** engine de containers, binfmt/emulador, imagens por target, sysroots gráficos, atualização de CVEs e diagnóstico de falhas em camadas adicionais. O custo é maior que manter o type-check já documentado.
- **Recursos:** imagens, registry e targets multiplicam disco e memória; emulação aumenta tempo e pode introduzir flakiness. O host atual não deve receber downloads ou caches implícitos.
- **Manutenção:** cada atualização de Rust, target ou imagem exige nova revisão de compatibilidade e proveniência. Uma imagem customizada GTK/WebKit vira artefato de QA mantido pelo projeto.
- **Licença:** **EXTERNAL-FACT:** o repositório upstream publica `LICENSE-MIT` e `LICENSE-APACHE`; confirmar textos e notices na revisão efetivamente fixada. Isso não cobre licenças das imagens, pacotes de sistema, emuladores ou toolchains, que exigem inventário próprio.
- `cross` permaneceria ferramenta de Engineering/QA, fora do runtime, do bundle e do `Cargo.lock` do produto. Não deve criar serviço, listener ou download em runtime.

## 9. Gatilhos objetivos e piloto exigido

Reabrir a decisão somente quando existirem **todas** as condições:

1. Requisito aprovado ou regressão reproduzida em Windows/Linux aarch64 que `cargo check --target` e os testes existentes não detectem, com a lacuna nomeada.
2. Comparação mostrar que um runner nativo imediato não atende à mesma lacuna de pré-validação com custo razoável, sem reduzir a obrigação de aceite nativo.
3. Matriz oficial da release fixada suportar o target e o modo pretendido; imagens, digests, licenças, proveniência, emulação e operação offline estiverem revisados.
4. Houver orçamento de disco/tempo e contenção de mounts/rede/credenciais, usando apenas corpus sintético e sem alterar a política do engine.

Se esses gatilhos forem cumpridos, executar **um piloto de um único target**, escolhido pela lacuna, sem adotar simultaneamente toda a matriz:

1. Registrar baseline do `cargo check --target` e o caso que falta cobrir; selecionar somente os pacotes headless necessários e uma imagem por digest.
2. Em árvore limpa, demonstrar build linkado e testes com lock imutável, target isolado, rede desabilitada após preparação e nenhum acesso ao sysroot do host.
3. Incluir controle negativo que prove que o teste detecta a falha nomeada, mais equivalência de resultados, ordenação e logs sanitizados com o runner padrão.
4. Para SQLite, executar migrations, WAL, backup/restore, custódia e reinício; para o engine, verificar o estado de sandbox esperado sem apresentar emulação como enforcement nativo.
5. Repetir três vezes, sem retry que esconda flakiness, incluindo uma execução offline com target vazio. Registrar tempos, espaço, versões, imagens/digests, emulador e todas as falhas de harness.
6. Comparar valor e custo com o runner nativo. Promover a CI somente se acrescentar detecção útil e reproduzível; caso contrário, remover o piloto e manter a decisão de diferir.

Mesmo após promoção, Windows e Linux aarch64 continuam exigindo execução nativa para Job Object/Landlock/seccomp, SQLite em filesystem real, WebView, AT-SPI, packaging e aceite humano. `cross` é complemento de pré-validação, não substituto.

## 10. Fontes oficiais e limites desta lane

Autoridade local: ADR-0007, ADR-0024, `CONVENTIONS.md`, `docs/TOOLCHAINS.md`, `docs/NATIVE_UI_ARCHITECTURE.md`, `docs/OPERATION.md`, `.github/workflows/ci.yml`, `justfile`, manifests e lock. Referências upstream somente como contexto técnico para conferência antes de um piloto:

- Repositório e documentação de `cross`: <https://github.com/cross-rs/cross> e <https://cross-rs.github.io/cross/>.
- Matriz de targets e imagens: <https://cross-rs.github.io/cross/supported-targets.html> e <https://cross-rs.github.io/cross/custom-images.html>.
- Licenças upstream: <https://github.com/cross-rs/cross/blob/main/LICENSE-MIT> e <https://github.com/cross-rs/cross/blob/main/LICENSE-APACHE>.

A avaliação original não consultou a rede; as URLs eram contexto a confirmar. O piloto posterior instalou `cross` em scratch, baixou as imagens fixadas e obteve o `rust-std` inicial dos targets, com logs preservados; `--offline` limitou o Cargo, não toda a preparação. Os comandos consolidados, digests, exits, contagens, falhas e limites estão em `docs/evidence/2026-12-02-scope-cross-cargo.md` e `docs/evidence/scope-cross-cargo/`. A recomendação vigente é **manter somente como complemento opt-in**, sem CI, gate obrigatório, suporte de plataforma, aceite ou release.
