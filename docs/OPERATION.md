<!-- doc-type: reference | status: current -->
# Operação: instalação de referência, backup e atualização manual (F1-12, RF-030, RF-032)

Documento do operador. **Os comandos abaixo são de referência e não foram executados neste ambiente de desenvolvimento**; confira a sintaxe na documentação da sua versão do sistema.

## 1. Instalação de referência

1. Compile (ou receba) `dfir-app` e `dfir-engine` e deixe-os **na mesma pasta**; sem `DFIR_ENGINE_PATH`, o app procura o engine ao lado de si.
2. Escolha uma pasta de dados num volume **protegido** (seção 2) e aponte `DFIR_DATA_ROOT` para ela. A partida registra a pasta efetiva (`resolved evidence/data storage root`).
3. A aplicação não abre porta de rede (ADR-0017) e não precisa de Internet para operar. O que usa Internet é só obter as dependências e as ferramentas, antes.
4. Confira com `dfir-app diagnostics` (versões, contagens, disco; sem nomes de arquivo) e `dfir-app audit-verify`.

Em desenvolvimento, use `just run` ou `just engine-smoke`: ambos compilam `dfir-app` e `dfir-engine` antes da execução. `cargo run` sozinho compila só o app e não prepara o processo separado. Se o engine estiver ausente, o erro informa o caminho procurado e a remediação; um `DFIR_ENGINE_PATH` explícito deve apontar para um executável existente. No Windows o nome resolvido é `dfir-engine.exe`.

### 1.0 Pacote Debian local em validação (ADR-0037)

A configuração base `tauri.conf.json` mantém `bundle.active: false` e não declara `resources`, assim `just verify` e `pnpm exec tauri build --debug --no-bundle --ci` não exigem binários release. O empacotamento é opt-in: somente `just workbench-package` aplica `src-tauri/tauri.package.conf.json` com `--config`, ativando `bundle.active: true`, target `deb` e os recursos. A receita continua compilando `dfir-app` e `dfir-engine` em release antes do Tauri CLI. Os dois binários são recursos em `bin/`, e `LICENSE`, `LICENSES_THIRD_PARTY.md` e `DISTRIBUTION_NOTICES.md` ficam em `licenses/` dentro do `resource_dir` instalado. Não há launcher shell, updater ou assinatura.

Sem `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT`, a shell usa `resource_dir()/bin` e `app_data_dir()`. Para desenvolvimento/QA, os três overrides continuam disponíveis e precisam ser completos e válidos quando qualquer um estiver definido. O caminho de log explícito tem precedência; no modo instalado, o log rotativo fica sob a mesma `app_data_dir()`.

Para inspeção sem instalação privilegiada, `dpkg-deb -x <pacote.deb> <raiz-de-scratch>` extrai o conteúdo. Esse comando, o build e a eventual execução instalada são etapas distintas: nenhum deles, isoladamente, comprova atualização, release ou aceite. As instruções desta seção não autorizam instalar o pacote no sistema nem publicar o artefato.

O controle do pacote de `EVD-083` declara somente `libwebkit2gtk-4.1-0` e `libgtk-3-0` como dependências diretas; o gerenciador resolve as transitivas. Para preparar somente o runtime ou instalar um `.deb` local já obtido, respectivamente:

```bash
sudo nala install libwebkit2gtk-4.1-0 libgtk-3-0
sudo nala install "./Lume Workbench_0.1.0_amd64.deb"
# Equivalente com apt para o pacote local:
sudo apt install "./Lume Workbench_0.1.0_amd64.deb"
```

Essas dependências de runtime não incluem o toolchain de build nem os drivers de QA. Em Debian 13, uma referência para compilar a shell com GTK/WebKit e o linker configurado é:

```bash
sudo nala install build-essential clang lld pkg-config libgtk-3-dev libwebkit2gtk-4.1-dev
```

Para o smoke AT-SPI opcional, as ferramentas externas são `bubblewrap`, `xdotool`, `scrot`, `python3-pyatspi`, `gir1.2-atspi-2.0` e `at-spi2-core`, além de uma sessão X11 com AT-SPI ativo. Nenhum desses comandos foi executado para `EVD-083`; sysroot e overlays de engenharia não são dependências adicionais do pacote instalado.

Verificação somente leitura deste host em 2026-12-02: `pkg-config` resolveu `webkit2gtk-4.1=2.54.3`, `gtk+-3.0=3.24.49` e `atspi-2=2.56.2`; `scrot`, `bwrap`, `xdotool` e `python3-pyatspi` estão disponíveis. Os pacotes Debian instalados incluem `libwebkit2gtk-4.1-0`/`libwebkit2gtk-4.1-dev` 2.54.3, `libgtk-3-dev`/`libgtk-3-0t64` 3.24.49, `scrot` 1.12.1 e os seis pacotes de QA acima. No Debian 13, `libgtk-3-0t64` é o nome concreto do runtime GTK e declara `Provides: libgtk-3-0 (= 3.24.49-3)`; o nome virtual usado no controle do `.deb` continua resolvendo para esse fornecedor. Em outras versões do Debian/Ubuntu, use o nome de runtime oferecido pela distribuição. Essa inspeção não instalou, removeu ou alterou pacotes.

### 1.1 Logs locais da CLI e da interface

A CLI grava JSON em `<DFIR_DATA_ROOT>/logs/dfir.log`. A shell Tauri grava JSON em `<LUME_WORKBENCH_DATA_ROOT>/logs/workbench.log` quando essa raiz absoluta está configurada, ou sob `app_data_dir()/logs` no modo instalado da ADR-0037, além do stderr. O arquivo do workbench usa permissão `0600` em Unix e rotaciona por tamanho, com cinco arquivos de até 5 MiB. Sem raiz absoluta ou se a abertura falhar, o workbench informa a condição e usa somente stderr; não envia telemetria.

Os eventos Tauri contêm somente contrato, modo DEMO/real, nome interno da operação, código público de erro, flag `retryable`, duração e flags de cleanup. Não contêm paths, IDs de evidência/job, nomes de arquivo, proveniência, eventos, argumentos completos nem stderr do subprocesso. Targets de terceiros ficam desativados nesse arquivo para não introduzir dados fora dessa política. Compartilhar um log continua sendo uma decisão explícita do operador.

### 1.2 Diagnóstico das ferramentas de desenvolvimento

Antes do build ou da QA diária, `just doctor` verifica as ferramentas disponíveis sem instalar nem alterar nada. Além do toolchain Rust, ele lê `apps/lume-workbench/package.json` e exige Node.js dentro de `engines.node` e pnpm disponível. Ausência de Node.js/pnpm ou Node.js fora da faixa é erro; divergência do pin `packageManager` do pnpm é aviso. Um `WARN` não prova reprodutibilidade, e um `ERROR` impede tratar o ambiente como pronto mesmo que algum comando isolado ainda funcione.

`just test-doctor` testa as fronteiras e as classes de diagnóstico com comandos fake e também integra `just workbench-verify`. Esse unitário não consulta nem valida o host: a pós-condição do ambiente continua sendo a saída real de `just doctor`.

Se o `node` padrão divergir e uma versão compatível já estiver instalada pelo `mise`, selecione-a somente para a invocação, sem `mise install` nem alteração global. Exemplo com a versão verificada em `EVD-077`:

```bash
env PATH="$(mise where node@26.13.1)/bin:$PATH" just doctor
```

`mise where` apenas localiza a instalação existente. Registre as versões efetivas no gate; não reutilize o resultado obtido com outro Node.

Quando a porta padrão 4173 já estiver em uso por outro preview, selecione uma porta Playwright isolada em vez de encerrar o processo alheio ou reutilizar um servidor de build desconhecido. `PLAYWRIGHT_PORT` aceita somente inteiros de 1024 a 65535; o default continua 4173, `strictPort` e `reuseExistingServer:false` permanecem ativos, e testes/preview usam a mesma origem.

```bash
env PATH="$(mise where node@26.13.1)/bin:$PATH" PLAYWRIGHT_PORT=4174 just workbench-verify
```

## 2. Proteção do volume (RF-030)

O aplicativo **não criptografa a pasta de dados por conta própria**: evidências, banco e exportações ficam em arquivos comuns. A proteção em repouso vem do volume.

- **Linux (LUKS2):** `cryptsetup luksFormat --type luks2 /dev/<partição>`, `cryptsetup open /dev/<partição> dfir-dados`, `mkfs.ext4 /dev/mapper/dfir-dados`, montar e usar uma pasta dentro dele como `DFIR_DATA_ROOT`. Guarde a frase-senha e o cabeçalho LUKS (`cryptsetup luksHeaderBackup`) fora da máquina.
- **Windows (BitLocker):** ligue o BitLocker no volume que contém a pasta de dados (Painel de Controle ou `manage-bde -on <unidade>: -RecoveryPassword`), guarde a chave de recuperação **fora da máquina** e confira com `manage-bde -status <unidade>:`.
- As **exportações** (`deliverables`) saem mascaradas por padrão, mas o arquivo gerado continua sendo dado do caso: grave-o também em volume protegido. Gerar sem máscara (`--no-redaction`) é escolha explícita e fica na auditoria.

## 3. Backup e atualização (RF-032)

### 3.1 O que o aplicativo faz sozinho (ADR-0026)

Ao abrir uma build nova sobre um banco **que já tem dados** e migrations pendentes, o aplicativo, **antes de migrar**:

1. copia o banco com `VACUUM INTO` para `backups/pre-migration-<UTC>-v<de>-to-v<para>/dfir.sqlite`;
2. verifica a cópia (SHA-256, `integrity_check`, chaves estrangeiras, mesmas migrations aplicadas, **mesma contagem de linhas de cada tabela**);
3. grava `manifest.json` ao lado e só então publica a pasta;
4. aplica as migrations e registra `DB_PRE_MIGRATION_BACKUP` na auditoria.

Se a cópia ou a verificação falhar (inclusive por falta de espaço: tamanho do banco mais `DFIR_MIN_FREE_DISK_BYTES`), **a migration não é aplicada** e o aplicativo mostra o erro; o banco original segue como estava. Banco novo e banco já atualizado não geram cópia.

Para reverificar uma cópia depois (hash antes de abrir o arquivo, depois o SQLite):

```bash
dfir-app backup-verify pre-migration-20261027T120000Z-v11-to-v12   # nome da pasta em backups/, ou caminho
```

**O que isto não cobre:** `evidence/` (migrations não tocam) e o resto da pasta de dados; backups antigos **não são apagados** pelo aplicativo; restaurar é manual.

### 3.1.1 Política de retenção de `backups/` (decisão do operador, 2026-11-14)

O aplicativo **nunca apaga** nada de `backups/` sozinho. A política operacional é do operador:

- cada pasta `pre-migration-<UTC>-v<de>-to-v<para>/` fica até o operador removê-la; uma boa regra é manter **as duas últimas** e só apagar depois que `dfir-app backup-verify <pasta>` passar e a nova build tiver rodado `audit-verify` limpo sobre os dados reais;
- antes de apagar, confira o espaço: `du -sh ~/.local/share/dfir/storage/backups/` (cada cópia tem o tamanho aproximado do banco, porque é `VACUUM INTO`);
- a limpeza é sempre manual (`rm -rf` na pasta específica, nunca um glob amplo), depois de `backup-verify`.

### 3.2 Antes de atualizar (continua valendo)

A cópia automática protege o banco **contra a migration**; não substitui o backup da pasta de dados, que protege contra disco, erro humano e o resto.

1. Feche o aplicativo e qualquer comando headless em andamento.
2. `dfir-app audit-verify` (na build antiga): precisa terminar sem erro.
3. Copie a **pasta de dados inteira** (`db/`, `evidence/`, `exports/`, `backups/`...) para outro volume, preservando datas (`cp -a` no Linux). O banco é `db/dfir.sqlite`; se existirem `dfir.sqlite-wal` e `dfir.sqlite-shm`, copie os três juntos.
4. Verifique a cópia: aponte `DFIR_DATA_ROOT` para ela e rode `dfir-app audit-verify` **com a build antiga**; compare também `sha256sum` do `dfir.sqlite` original e da cópia (com o app fechado).
5. Instale a build nova **em outra pasta**, sem sobrescrever a antiga.

Atualizar: abra a build nova com os dados reais (a cópia automática acontece na partida) e rode `dfir-app audit-verify`.

### 3.3 Voltar atrás (rollback)

Migrations **não têm reversão**. Feche o aplicativo e restaure o banco: ou a pasta de dados da cópia do passo 3.2, ou, só o banco, o `dfir.sqlite` de `backups/pre-migration-.../` (apague `dfir.sqlite-wal` e `dfir.sqlite-shm` do banco vivo antes de substituí-lo) e use a build antiga. Rode `dfir-app backup-verify` na cópia **antes** de restaurar. O que foi registrado depois da atualização se perde; exporte antes, se importar.

## 3A. Contenção do engine (ADR-0024)

O engine lê o log, que é entrada hostil. No **Linux** ele se contém sozinho antes de ler a evidência (`no_new_privs`, Landlock, seccomp): só lê o arquivo do job, não abre rede, não executa outro programa. O padrão é `required`: se uma camada não puder ser aplicada, **o engine recusa analisar** (`SANDBOX_UNAVAILABLE`) em vez de rodar sem ela.

| Variável | Efeito |
|---|---|
| `DFIR_ENGINE_SANDBOX=required` | padrão no Linux; falha fechada |
| `DFIR_ENGINE_SANDBOX=best-effort` | padrão no Windows e outros; aplica o que existir, o job registra `SANDBOX_NOT_FULLY_APPLIED` com o estado |
| `DFIR_ENGINE_SANDBOX=off` | só depuração; fica registrado no job |
| qualquer outro valor | **recusa a partida do aplicativo** (um erro de digitação não pode parecer "ligado") |

Quando `required` bloqueia no Linux: kernel sem Landlock (anterior ao 5.13 ou com o módulo desligado; confira `cat /sys/kernel/security/lsm`) ou **aarch64** (o seccomp só existe para x86_64). Escolher `best-effort` é decisão sua, consciente, e o estado real continua aparecendo no job.

**No Windows** há Job Object (limite de memória, nenhum processo filho, sem acesso à interface) e **não há** confinamento de arquivo nem de rede; todo job traz o aviso. Esse caminho **nunca foi executado**: rode `dfir-app engine-smoke` e uma análise de teste antes de confiar nele.

Isto contém uma falha do parser; **não** protege de tudo. Para evidência de origem desconhecida, analise numa **máquina ou VM dedicada, offline** (spec §29.3): é a camada que não depende de nenhum código.

Para ver o estado do último job: o aviso `SANDBOX_NOT_FULLY_APPLIED` aparece em `dfir-app results <JOB_ID>` (campo `warnings`) e o estado está em `ANALYSIS_COMPLETED` na auditoria.

## 3B. Filtro estruturado da timeline

O campo de filtro aceita texto livre (título, descrição, provedor, canal) e termos `campo:valor`, que se combinam por **E**; vírgula num mesmo termo é **OU**; aspas agrupam.

| Termo | Casa com |
|---|---|
| `ref:record:5,record:9` | referência bruta exata do evento de origem |
| `event:4624,4625` ou `event_id:4624` | Event ID exato |
| `user:fsir` | conta contém o texto |
| `host:DC01` | máquina contém o texto |
| `ip:10.0.0.5` | IP de origem **ou** destino, exato (`src:`/`dst:` para um lado só) |
| `proc:powershell` | processo contém o texto |
| `action:logon` | ação normalizada (`logon`, `logon_failed`, `service_installed`...) |
| `outcome:failure` | `success` ou `failure` |
| `severity:HIGH,MEDIUM,LOW,INFO` | gravidade normalizada; vírgula separa valores em **OU** |
| `provider:` / `channel:` | provedor / canal contém o texto |
| `from:2026-03-01` `to:2026-03-02` | intervalo em UTC; `to:` com data inclui o dia inteiro |

Exemplo: `event:4625 user:admin from:2026-03-01`. Uma data inválida é **erro**, não busca de texto. Na linha de comando: `dfir-app results <JOB_ID> --filter "event:4625 user:admin"`.

`severity:` aceita somente `HIGH`, `MEDIUM`, `LOW` e `INFO`, sem distinguir maiúsculas; valor vazio ou desconhecido é erro, não texto livre. Os rótulos cobrem os níveis persistidos equivalentes: HIGH = `1`, `2`, `HIGH`; MEDIUM = `3`, `MEDIUM`; LOW = `5`, `LOW`; INFO = `0`, `4`, `INFO` e a ausência de `Level`, cujo default é INFO. O seletor REAL usa essa mesma consulta no SQLite. `channel:` significa **contém**, inclusive no seletor REAL, e não promete a igualdade exata do filtro DEMO local.

Na interface PT-BR, os indicadores de gravidade, estado, custódia, normalização, decisão e proveniência aparecem em português, como `Alta`, `Pendente`, `Concluído` e `Confirmado`. Essa tradução é somente visual: os enums IPC, classes CSS, filtros como `severity:HIGH` e decisões persistidas continuam usando os tokens técnicos. No idioma English, os labels permanecem em inglês; um estado futuro desconhecido pelo dicionário permanece visível sem conversão silenciosa.

Na interface REAL, texto e seletores são enviados ao serviço e aplicados ao índice completo, não somente aos 200 eventos da página carregada. O total filtrado e a paginação usam o mesmo predicado; mudar o filtro reinicia o offset. **Tentar novamente** repete job, offset e filtro da tentativa que falhou. Respostas fora de ordem não substituem a página mais recente nem apresentam erro tardio, e o erro IPC sanitizado aparece sem stdout, stderr ou caminho sensível.

Em um candidato de detecção com referências preservadas, **Ver eventos na timeline** abre e expande a timeline da mesma evidência com `ref:` e os identificadores exatos. A consulta resolve o último job EVTX concluído, não o job da detecção. Referências truncadas são sinalizadas como seleção parcial; candidato sem referências não oferece a ação. Navegar não confirma nem rejeita o candidato.

**Selecione uma linha da timeline para inspecionar o evento.** Um filtro válido sem correspondências mostra **Nenhum evento corresponde ao filtro aplicado**, sem o prompt de seleção. O painel mostra descrição integral, Event ID, registro/referência, provedor, canal, host, conta, IPs, processo, ação, resultado e tipo de fonte quando esses campos normalizados existem; campos ausentes não são inventados. Em telas largas, o painel usa a lateral com scroll próprio; em telas estreitas, fica abaixo da tabela. **Fechar detalhes** encerra a seleção, e mudar o filtro ou despejar a página do cache descarta a seleção anterior. O cabeçalho usa `1 evento`/`N eventos` e abrevia o job, mantendo o ID completo no tooltip.

A navegação Tauri usa os oito destinos do workbench, deep links locais e o inspetor de evento. Em telas estreitas, o evento abre em diálogo e a navegação principal fica na parte inferior. As preferências de tema, densidade e reduced motion são cobertas por Playwright; isso não substitui AT-SPI, leitor de tela ou aceite humano.

## 3C. Detecção por regras e revisão de candidatos

Na CLI, **Detectar** roda as regras (`docs/DETECTION_RULES.md`) e grava candidatos pendentes. Na shell Tauri, **Detecções** lê os candidatos reais da evidência selecionada e usa os mesmos comandos de revisão. Comandos reais:

```bash
dfir-app detect <EVIDENCE_ID>                       # roda as regras; grava candidatos PENDENTES
dfir-app candidates <EVIDENCE_ID> [--status PENDING]
dfir-app candidate-confirm <CANDIDATE_ID> --incident <INCIDENT_ID> [--note "..."]
dfir-app candidate-reject  <CANDIDATE_ID> --reason "motivo"
```

**Um candidato é uma hipótese.** Ele traz a regra e a versão, a técnica ATT&CK sugerida, os eventos de origem (`record:N`), os IOCs vistos e o que a regra **não** prova. Conta/agregação, singular/plural e instantes são apresentados em texto legível, sem mudar os valores persistidos; chaves desconhecidas e timestamps inválidos não são convertidos silenciosamente. **Confirmar** cria no incidente o mapeamento ATT&CK, o achado e os IOCs; **rejeitar** exige motivo. A decisão é final. Rodar de novo não duplica nem desfaz decisões. O Entregável 1 (§4.3) diz quantos candidatos ficaram **pendentes**: pendente não é achado.

Na shell, informe o motivo com 3 a 4000 bytes após trim. Confirmar exige o ID explícito do incidente e também vincula a evidência a ele; rejeitar não exige incidente. A view relê candidatos após toda decisão e atualiza o cache de evidências após confirmação. Loading, vazio, erro e retry são explícitos. Os testes Playwright desse fluxo usam IPC simulado e não substituem execução nativa ou prova de persistência SQLite.

**A ausência de candidato não prova ausência de ataque.** A regra só enxerga o que o log registrou. Para as regras de processo (linha de comando), de compartilhamento e de conexão de saída existirem, a auditoria correspondente precisa estar **ligada no Windows** (criação de processo com linha de comando — 4688 —, compartilhamento de arquivos — 5140/5145 —, plataforma de filtragem — 5156 — ou Sysmon). Sem elas o log não tem o sinal: isso é **lacuna de fonte**, registre-a na aba "Lacunas".

**Varrer com YARA** procura as quatro assinaturas próprias nos bytes do arquivo original. Não interpreta Event ID, contas ou sequência temporal, não substitui timeline/candidatos e produz indícios para revisão. O resultado informa separadamente a versão mínima compatível do ruleset (`yara-x 1.20.0`) e o engine efetivamente executado (`yara-x 1.22.1` neste lock); `engine_compatibility` permanece como alias legado da versão mínima. A pesquisa e a medição pública delimitada permanecem nas evidências históricas correspondentes, fora do contexto automático.

## 3E. Vínculo evidência↔incidente, custódia e auditoria (F1-19/F1-24, 2026-11-15)

A CLI oferece vínculo evidência-incidente, custódia e auditoria. A visão **Auditoria** da shell Tauri verifica a custódia da evidência selecionada, apresenta entradas e hashes e lista os eventos persistidos. Comandos reais:

```bash
dfir-app link-evidence <EVIDENCE_ID> --incident <INCIDENT_ID>   # idempotente; grava EVIDENCE_LINKED_TO_INCIDENT
dfir-app incident-evidence <INCIDENT_ID>                        # evidências vigentes do incidente
dfir-app custody <EVIDENCE_ID>                                  # cadeia de custódia (append-only)
dfir-app custody-verify <EVIDENCE_ID>                           # entradas + integridade da cadeia e da âncora
dfir-app audit [--limit N]                                      # eventos de auditoria com hash encadeado
```

Confirmar um candidato (`candidate-confirm`) também vincula a evidência ao incidente. A destruição de evidência preserva custódia e auditoria (F1-21).

Na camada de serviço, `delete_incident` faz **exclusão lógica**: o incidente sai da lista e deixa de aceitar vínculos ou edições, mas evidências, resultados analíticos e histórico de auditoria não são apagados. A migration 0015 grava `incidents.deleted_at` e a mesma transação registra `INCIDENT_DELETED` com `deletion_mode=logical`. Uma falha preserva o incidente. Não há restauração nem comando Tauri para esse fluxo nesta versão.

Desde a migration 0013 (F1-36/ADR-0030), `custody_state` mantém por evidência a contagem e o hash da cabeça, atualizados na mesma transação de cada append. A verificação falha fechado se a âncora estiver ausente ou divergir da cadeia, inclusive quando a cauda é removida. O upgrade preenche âncoras a partir das entradas existentes, sem reescrevê-las. Esse backfill não pode descobrir uma remoção que já tenha ocorrido antes da migration; também não impede um atacante com escrita no banco de alterar coordenadamente entradas e âncora de forma consistente. A âncora é uma guarda local adicional, não uma assinatura ou uma âncora externa de confiança.

## 3D. Entrada de arquivos na shell Tauri

O aplicativo não precisa de portal, `zenity` ou `rfd`. O formulário **Importar evidência** recebe um caminho absoluto. A shell canonicaliza o caminho, exige um arquivo regular e o envia ao `dfir-app` como argumento separado, sem shell intermediário. O serviço repete a validação antes de copiar e calcular os hashes.

O modo real exige:

```bash
export LUME_DFIR_APP=/caminho/absoluto/lume/target/debug/dfir-app
export LUME_DFIR_ENGINE=/caminho/absoluto/lume/target/debug/dfir-engine
export LUME_WORKBENCH_DATA_ROOT=/caminho/absoluto/dados-workbench
```

Sem essas configurações, a interface informa DEMO e não apresenta operações como reais. O timeout do adapter é 300 segundos por padrão e pode ser ajustado por `LUME_HEADLESS_TIMEOUT_SECONDS` entre 1 e 3600. Stdout e stderr são limitados, e erros IPC não devolvem paths ou saída sensível.

Não há plugin Tauri de filesystem ou diálogo. As integrações reais cobrem importação, timeline, custódia, auditoria, revisão de candidatos, prévia de entregáveis, seleção de incidentes na Visão geral e leitura do plano de resposta conforme `apps/lume-workbench/README.md`. A operação de Resposta está detalhada na seção 3I.

## 3F. Entregáveis e SVG do caminho crítico (F1-39/ADR-0030)

Além dos cinco documentos Markdown, a geração grava `caminho-critico.svg` e o inclui no `manifest.json`: são seis entradas em `documents` e sete arquivos no total, contando o manifest. O SVG ordena os estágios por sequência e ID, valida as arestas, neutraliza caracteres invisíveis e escapa texto para XML 1.0. Não contém JavaScript nem recursos externos; `<title>` e `<desc>` preservam uma alternativa textual integral, inclusive quando não há estágios. Payload inválido, ID duplicado ou aresta sem origem/destino fazem a geração falhar com diagnóstico, em vez de produzir um grafo incompleto.

A pré-visualização dos cinco Markdown não grava nem assina arquivos. `dfir-app deliverables-preview <INCIDENTE>` devolve os documentos mascarados em JSON, sem exports ou auditoria de geração. Na shell Tauri, Relatórios exige o incidente e converte somente o documento selecionado em blocos tipados, sem Markdown/HTML/SVG/URLs na WebView. Geração, exportação e assinatura continuam fluxos separados pela CLI. O SVG permanece fora da prévia; seu teste headless não comprova renderização em navegador ou tecnologia assistiva.

## 3G. Cancelamento explícito de análise (F1-38/ADR-0030)

Na CLI, **Cancelar análise** usa o identificador da evidência. A shell Tauri ainda não expõe cancelamento nesta fatia:

```bash
dfir-app cancel-analysis <EVIDENCE_ID>   # cancela o job vigente mais recente
dfir-app results <JOB_ID>                # confirma status CANCELLED, sem timeline parcial
```

O serviço `cancel_job` também aceita o ID específico do job. A requisição persiste `CANCELLED`, grava `ANALYSIS_CANCELLED` e custódia, notifica o worker local e é observada por outra instância através do banco. O engine é morto e recolhido. Repetir o cancelamento é seguro; se o job já terminou, `COMPLETED` é preservado. Falhas ou conclusões tardias não substituem o estado cancelado, e eventos/resultados parciais não são publicados.

## 3H. Assinatura e verificação offline (F1-40/ADR-0030)

Crie e proteja a chave privada fora de `DFIR_DATA_ROOT` e fora da pasta exportada. O arquivo deve conter exatamente 32 bytes em 64 caracteres hexadecimais, com no máximo uma quebra de linha final. O aplicativo não gera essa chave. Para um arquivo de 32 bytes aleatórios já protegido, uma conversão de engenharia possível é `od -An -tx1 -v CHAVE.bin | tr -d ' \n' > CHAVE.hex`; não execute isso sobre segredos reais em logs ou diretórios compartilhados.

```bash
dfir-app deliverables <INCIDENTE> --out ./saida --sign-with /caminho/externo/CHAVE.hex
# stdout informa somente public_key e public_key_id

dfir-app verify-deliverables ./saida --public-key <64_HEX_DA_CHAVE_PUBLICA>
```

`manifest.json.sig` usa o schema `dfir-deliverables-signature/1`. A assinatura Ed25519 cobre os 32 bytes do SHA-256 de `manifest.json`; `public_key_id` é `sha256:<hash-da-chave-pública>`. A verificação exige a chave pública esperada e confere schema, algoritmo, assinatura, manifesto e tamanho/SHA-256/BLAKE3 dos cinco Markdown e do SVG. Ela falha com chave errada, artefato adulterado ou ausente. Não há rede nem confiança em chave fornecida somente pelo envelope.

A geração assinada reverifica antes de auditar. Preview não assina; gerar novamente sem `--sign-with` remove a assinatura antiga para não deixar um envelope inválido junto de arquivos novos.

## 3I. Linhagem, Incidentes e plano de hardening

Em **Evidências**, abra "Assinaturas YARA (arquivo original)" e use **Inspecionar linhagem** no resultado desejado. Em **Incidentes > Plano**, a mesma ação está disponível em cada item. A consulta é somente leitura e valida o escopo: resultado selecionado, histórico completo da `correlation_key`, versão vigente e relações de saída. Não há grafo global nem edição de relações. JSON inválido, relação desconhecida ou alvo ausente produz diagnóstico específico, não uma lista parcial silenciosa. Após uma falha, clicar novamente repete a consulta; trocar de evidência ou incidente limpa o contexto anterior.

A lista de **Incidentes** começa sem consulta automática: **Carregar lista** inicia o carregamento e uma falha oferece **Tentar novamente**. A contagem aparece somente quando os dados estão prontos; `Idle` não afirma que existem zero incidentes.

Todo item novo do plano exige pré-condição, pós-condição e verificação manual, além de **Fonte** e **Confiança**. O formulário começa deliberadamente em `NOT_VERIFIED`/`LOW`; o analista deve elevar esses estados somente com base no que registrou. Registros antigos sem `source`/`confidence` continuam legíveis e aparecem como "não informado (registro legado)". Esses campos organizam recomendações e o Entregável 4; **nenhum hardening é executado automaticamente** nem há eficácia declarada sem verificação manual.

A leitura headless do plano vigente exige o incidente e não cria, altera ou executa registros:

```bash
dfir-app plan-view <INCIDENT_ID>   # items + findings ligáveis + coverage, em JSON
```

Na shell Tauri, **Resposta** exige que o operador informe explicitamente o `incident_id` e acione o carregamento. O comando `response_plan` chama `plan-view`, mas devolve à WebView somente `ResponsePlanDto { incident_id, items, coverage }`: os itens contêm apenas campos conhecidos e limitados, e a cobertura contém `domain`, `label`, `items` e `general_items`. O campo canônico `findings` é aceito pelo adapter e descartado, sem transportar `payload` ou objetos de achados arbitrários.

A visão apresenta prompt inicial, loading, estado vazio, erro sanitizado e retry da última leitura. Um incidente sem itens não é confundido com o prompt anterior à consulta. Não há ação de execução, decisão ou mudança de estado para `VERIFIED`. O texto `verification` descreve a verificação manual prevista e não comprova que ela ocorreu. O browser sem Tauri continua sendo um DEMO separado.

## 3J. Smoke nativo Tauri e registro Egui/X11 histórico

`scripts/tauri_native_smoke.py` é o harness Engineering/QA vigente para a vertical slice Tauri. Ele exige X11, `pyatspi`, `bwrap`, `xdotool`, `scrot`, binários já compilados e ambiente nativo já configurado; não instala dependências, não usa mock de IPC e não relaxa o sandbox. As raízes de dados e saída precisam ser absolutas, separadas e vazias. As fontes permanecem fora da raiz de dados.

```bash
cargo build --locked -p dfir-app -p dfir-engine
cd apps/lume-workbench
pnpm exec tauri build --debug --no-bundle --ci
cd ../..
python3 scripts/tauri_native_smoke.py \
  --app /caminho/absoluto/lume/target/debug/lume-workbench-shell \
  --dfir-app /caminho/absoluto/lume/target/debug/dfir-app \
  --dfir-engine /caminho/absoluto/lume/target/debug/dfir-engine \
  --small-evtx /caminho/absoluto/lume/tests/fixtures/senai-demo.evtx \
  --large-jsonl /caminho/absoluto/large-timeline.jsonl \
  --data-root /caminho/absoluto/data-vazio \
  --output-dir /caminho/absoluto/saida-vazia
```

Não substitua `pnpm exec tauri build --debug --no-bundle --ci` por um `cargo build` comum da shell para o smoke de assets. O build Cargo debug pode manter `devUrl` e abrir uma WebView vazia mesmo com exit 0. A pós-condição inclui o título do documento e os controles acessíveis na árvore AT-SPI, não apenas o processo, a janela X11 ou os helpers WebKit.

O harness executa a shell com assets locais em `bwrap --unshare-net` e `DFIR_ENGINE_SANDBOX=required`, usa foco/ações AT-SPI e confere a entrada de texto. Exige 12 eventos EVTX, 20.000 eventos JSONL, 100 resultados no filtro delimitado, paginação `record:1`/`record:201`, reinício real com restauração, cópias com os mesmos SHA-256/tamanho das fontes e zero sockets TCP/UDP no namespace. Também exige duas partidas no `workbench.log`, eventos reais de importação/análise/timeline, modo `0600` e ausência de paths, IDs, proveniência e stderr sensível no log. Capturas e `result.json` ficam somente na saída scratch e nunca são sobrescritos. O cleanup afeta apenas os grupos de processo iniciados pelo harness.

As guardas isoladas rodam com `just test-native-smoke`, também incluído em `just workbench-verify`; esse teste unitário não abre janela e não substitui o smoke real. Um PASS nativo cobre somente essa vertical slice, não packaging, release, paridade com todas as visões DEMO, leitor de tela completo ou desempenho de instalação normal.

O workflow complementar `scripts/tauri_workflow_smoke.py` usa o mesmo build Tauri oficial e ambiente nativo. Na versão v2, percorre Visão geral, Detecções e Relatórios com seed sintético. Exige seleção explícita de incidente e evidência, uma análise `EVTX_TIMELINE`, decisões, reinício e cinco previews. Confere no log as contagens exatas `incident-list=2`, `incident-evidence=1` e `analyze=1`, e no SQLite quatro jobs no total, sendo a timeline do seed mais a análise explícita. Também preserva as pós-condições de redação, exports, auditoria, fonte e rede. As oito guardas unitárias continuam no runner `just test-native-smoke`; o PASS nativo depende da execução real separada.

### Registro Egui/X11 histórico (superseded)

> **Histórico, não instrução vigente.** A ADR-0035 removeu `scripts/native_x11_smoke.py`, `scripts/ui_automation.py`, `scripts/test_ui_automation.py` e o runtime Egui. Os comandos abaixo descrevem somente como `EVD-060`/`EVD-061` foram obtidos e não devem ser executados nesta árvore. Eles não são evidência da interface Tauri.

`scripts/native_x11_smoke.py` é ferramenta de Engineering/QA para uma sessão X11 disponível. Ele exige Python com `Xlib`, `xclip`, `zenity`, o binário debug e a fixture sanitizada já presentes; não instala dependências e não usa AT-SPI. `scrot` é necessário somente quando se pede captura. Use uma raiz de dados nova e caminhos de resultado/captura fora do repositório:

```bash
cargo build --locked --bin dfir-app
python3 scripts/native_x11_smoke.py \
  --data-root <DIRETORIO_VAZIO_EM_SCRATCH> \
  --results <RESULTADOS_JSON_EM_SCRATCH>
```

O script recusa uma raiz não vazia, a janela cujo título completo é `Lume — Análise Forense Local` e seletores preexistentes. Outras janelas que apenas contenham `Lume` ou `DFIR` no título não são tratadas como o aplicativo. Ele injeta ações por XTEST, mas o aceite vem de pós-condições independentes: enums de tela no log sanitizado, evidência e jobs no SQLite isolado, eventos na `timeline_index`, página de timeline com `has_page:true` e ciclo de vida da janela/processo Zenity. A timeline é localizada por essas pós-condições, com rolagem confinada à janela; o retorno ao topo precede o seletor. O cleanup afeta somente os processos iniciados pelo smoke.

O fluxo padrão importa `tests/fixtures/senai-demo.evtx` pelo **campo manual**. Com `--import-method zenity`, a importação usa o **seletor real**: Ctrl+L no Zenity, caminho colado, Enter, outcome `path` e diálogo fechado antes da leitura do SQLite. Nos dois modos, o smoke executa EVTX e detecção, exige eventos e candidatos não vazios, abre uma página de timeline não vazia e depois abre/cancela outro seletor, conferindo que o catálogo permanece com uma evidência. Coordenadas podem ser ajustadas pelas opções `--help`; qualquer timeout, candidato vazio ou pós-condição ausente produz `flow: FAIL`. IDs, contagens e hash da fixture entram no relatório, não nomes/caminhos de evidências ou conteúdo de eventos. `EVD-060` registra os dois modos neste host, sem promover outros backends, AT-SPI ou meta de latência.

Com `--exercise-resize`, o harness exige geometria exata 960×600, 1024×640 e 1280×820, captura erros do protocolo X11 e confirma navegação nova no modo compacto por offsets de log. Ao final, exige processo vivo e ausência de `BadMatch`/panic. `EVD-061` registra esse fluxo com seleção Zenity, a regressão manual sem a flag e um controle negativo em cópia descartável que rejeitou divergência de 1 px. Isso não substitui inspeção estética nem mede desempenho de repaint.

Com `--ui-automation`, o smoke exporta `DFIR_UI_AUTOMATION=1` somente para o processo debug filho. Os controles instrumentados emitem um ID estático e retângulo físico quando mudam; o harness abre `timeline_section`, exige o retângulo inteiro visível e estável por 0,6 s, rola o contêiner externo se necessário e revalida `timeline_filter_input`/`timeline_filter_apply` antes de cada clique. Aplica `event:9999`, exige `event_count=0` e restaura a contagem inicial sem varrer coordenadas nem clicar em candidatos. O parser estrito, a visibilidade e seus controles negativos rodam com `python3 -m unittest discover -s scripts -p test_ui_automation.py -v`. Release não lê a flag nem emite o trace.

`--capture-dir <DIRETORIO_VAZIO_EM_SCRATCH>` exige `--ui-automation` e grava `timeline-empty-filter.png` com `scrot --window <ID>`, diretamente da área do cliente da janela, sem imagem intermediária do desktop e sem sobrescrever captura existente. A dimensão do PNG precisa ser exatamente a da janela. A captura é evidência visual local para revisão isolada, não prova AT-SPI, aceite estético nem substitui logs/SQLite.

## 3K. Importação JSONL delimitada (ADR-0033)

Uma evidência `.jsonl` é preservada e analisada pelo engine separado com `JSONL_TIMELINE`:

```bash
target/debug/dfir-app import ./eventos.jsonl
target/debug/dfir-app analyze <EVIDENCE_ID> --kind JSONL_TIMELINE
target/debug/dfir-app results <JOB_ID> --filter "event:4624 user:alice"
```

Cada linha física não vazia é um evento. Há duas formas aceitas:

1. envelope Lume com exatamente `timestamp` RFC3339 e `data` objeto: `{"timestamp":"2026-11-26T06:00:00Z","data":{"message":"sintético"}}`;
2. evento Windows JSON com `Event/System/TimeCreated/#attributes/SystemTime` RFC3339, preservado integralmente.

`record:<linha>` é a identidade estável e `source_type=JSONL`. O limite é 8 MiB por linha e 256 níveis de profundidade. Linhas inválidas geram `JSONL_RECORD_INVALID` sem conteúdo do evento; até 64 são toleradas quando existe ao menos um evento válido. `JSONL_RECORD_ERROR_LIMIT`, `JSONL_NO_VALID_RECORDS`, `ITEM_LIMIT` e erros de leitura falham sem publicar resultado parcial. Arquivo vazio conclui com zero eventos e `JSONL_EMPTY_INPUT`.

Não há conversão implícita de CSV, PCAP, protocol batches `RESULT`, Zeek/Wireshark ou conectores remotos. Exports arbitrários precisam ser convertidos ao contrato acima. Detecção por regras não roda automaticamente sobre JSONL; YARA continua disponível como varredura independente do arquivo original.

## 4. O que este documento não cobre

Bundle assinado, preflight e health/smoke automáticos, e `.dfirpkg` são Fase 4 (ADR-0018). CSV, parsers específicos Zeek/Wireshark, PCAP e coletores remotos continuam fora da fatia JSONL de ADR-0033.

## 5. Amostras de evidência e fixtures (F1-16) — política de distribuição (decisão do operador, 2026-11-14)

- **O pacote não distribui nenhum `.evtx`** (`.gitignore` exclui `/*.evtx` da raiz; `tests/fixtures/README.md` registra a política). O e2e e a demo recebem o caminho do operador: `just e2e <arquivo.evtx>`, `just demo <arquivo.evtx>`.
- A amostra usada nas verificações registradas é o `security.evtx` público do repositório `omerbenamram/evtx` (SHA-256 `5f29a03c…9a4d8d`, 2 166 784 bytes; ver `tests/fixtures/README.md` e `docs/DEMO.md`). A procedência do arquivo em si não é documentada nesse repositório, então ele **não entra no pacote** — quem roda os gates baixa o arquivo por conta e registra o próprio SHA-256 junto da evidência.
- **Fixtures sanitizadas versionadas (F1-16) CONCLUÍDO em 2026-11-15 (`EVD-011`)**: `tests/fixtures/senai-demo.evtx` é um `.evtx` mínimo gerado e sanitizado pelo próprio projeto, determinístico (mesmo SHA-256 a cada geração: `256a655a7e259908e1dfd23b914abf27b7ecb8fd98c0b3f73033336f6ed448be`) e versionado no repositório. O e2e roda sem arquivo externo: `just e2e tests/fixtures/senai-demo.evtx` (110/110 em 2026-11-15, `EVD-011`). O pacote continua não distribuindo o `security.evtx` do operador; a fixture versionada é a única amostra distribuída. Os gates que precisam de EVTX real de campo ficam cobertos por `EVD-002`/`EVD-006` (arquivo fornecido pelo operador) e as regras de detecção que a fixture não exercita (4625/4688/7045/1102) têm fixtures sintéticas em `engine/src/detect.rs`.
