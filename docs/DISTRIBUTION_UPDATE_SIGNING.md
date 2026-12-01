<!-- doc-type: reference | status: current -->
# Distribuição: avaliação de atualização e assinatura

## Decisão recomendada nesta etapa

Manter **updater desativado** e **assinatura de pacote desativada** durante a validação do pacote Debian local delimitada pela ADR-0037. Essa recomendação não altera configuração, não cria requisito ou ADR e não autoriza release.

A recomendação decorre de quatro fatos atuais:

1. o produto opera localmente e offline, sem contas, servidor de aplicação, telemetria ou necessidade de rede em runtime;
2. a ADR-0037 permite somente construir e validar um `deb` local em Linux x86_64, mantendo updater, assinatura, plugins e servidor fora do escopo;
3. a atualização offline assinada (`RF-026`, F1-09) está adiada para a Fase 4 pela ADR-0018 D-2;
4. ainda não existe uma infraestrutura aprovada de identidade do emissor, distribuição de chaves, revogação, metadata de atualização ou recuperação automática.

`bundle.active: true` somente no overlay opt-in `tauri.package.conf.json`, enquanto a configuração base permanece desativada e sem recursos, não muda essa conclusão: construir um pacote local, assinar sua procedência e atualizar uma instalação são capacidades distintas.

## Fronteiras que não devem ser confundidas

| Capacidade | Estado atual | Objeto coberto e limite |
|---|---|---|
| Pacote Debian local | Em validação pela ADR-0037 | Um `deb` com shell, `dfir-app`, `dfir-engine` e notices locais. Build, inspeção, extração, instalação em scratch e smoke são pós-condições separadas, não release. |
| Assinatura Ed25519 dos entregáveis | Implementada e verificável offline | Assina o SHA-256 de `manifest.json` dos entregáveis e usa envelope destacado `manifest.json.sig`. A verificação exige a chave pública esperada. Não assina o `deb`, a shell, os binários ou metadata de atualização. |
| Assinatura de pacote | Desativada | Poderia autenticar um artefato de distribuição somente se houvesse uma âncora de confiança independente. Não existe configuração ou infraestrutura aprovada nesta etapa. |
| Updater | Desativado | Não há endpoint, metadata, download, instalação automática, política de versão ou rollback automático. |
| Backup antes de migration e rollback manual | Implementado/documentado | Protege dados durante atualização, mas não autentica pacote e não reverte migrations. Restauração continua manual e exige build compatível. |

A chave usada para entregáveis não deve ser reutilizada implicitamente para pacote ou updater. A especificação separa chaves por finalidade; os domínios de assinatura, os artefatos cobertos, os operadores e os processos de rotação/revogação são diferentes.

## Integridade não é autenticidade

Um SHA-256 calculado sobre um arquivo local responde: **“estes bytes têm este digest?”**. Ele permite detectar uma mudança quando o digest esperado já é conhecido e protegido.

Um hash local, sozinho, não responde:

- quem produziu o artefato;
- se o emissor é o projeto esperado;
- se a build corresponde a determinado commit sem um registro de proveniência confiável;
- se artefato e hash foram substituídos juntos por um atacante;
- se uma versão antiga, embora íntegra, é permitida pela política de atualização.

Portanto, o hash de um `deb` e de seus arquivos continua útil para inspeção, transporte e comparação, mas **não prova autenticidade**. Autenticidade exige verificação criptográfica com uma chave pública confiável, obtida por canal independente e vinculada ao emissor, além de validação do artefato e da versão.

Também não se deve afirmar que duas builds são reproduzíveis byte a byte sem executar e comparar essas builds em condições identificadas.

## O que preservar como proveniência nesta etapa

A validação local deve poder relacionar cada artefato a fatos inspecionáveis:

- commit e tree de origem, com mudanças de working tree explicitamente identificadas;
- comando de build, toolchain, host e configuração de target;
- hashes do `deb`, da shell, de `dfir-app` e de `dfir-engine`;
- conteúdo, layout e permissões do pacote extraído;
- notices incluídos e estado explícito de **não assinado**;
- resultado da instalação em raiz de scratch e do smoke com dados sintéticos;
- operador ou processo que produziu e transferiu o artefato.

Esses registros melhoram rastreabilidade e investigação de divergências. Não substituem assinatura, identidade do emissor, revisão jurídica ou aceite humano.

## Consequências para atualização e rollback manual

A operação atual permanece manual e offline:

1. fechar a aplicação e processos headless;
2. verificar as cadeias com a build antiga;
3. copiar toda a pasta de dados para outro volume e verificar a cópia com a build antiga;
4. instalar a build nova sem sobrescrever a antiga;
5. deixar a cópia verificada anterior a migrations ser criada antes de uma migration pendente;
6. validar a nova build e as cadeias antes de descartar qualquer backup.

Migrations não têm reversão. **Reinstalar um `deb` antigo não é rollback de dados.** Voltar exige restaurar manualmente uma cópia compatível, usar a build antiga e reconhecer que registros posteriores à atualização podem ser perdidos. `backup-verify` e `audit-verify` continuam necessários nos pontos documentados em `docs/OPERATION.md`.

Nenhum updater futuro deve transformar esse procedimento em ação silenciosa, remover backups ou presumir que downgrade do binário resolve uma migration.

## Reavaliação de assinatura de pacote

A assinatura de pacote pode ser reavaliada separadamente, sem ativar updater, quando todos os gatilhos objetivos abaixo forem atendidos:

1. **Necessidade externa demonstrada:** artefatos deixam o host controlado de build ou passam a ser recebidos por outro operador que precisa autenticar o emissor.
2. **Âncora de confiança:** existe uma forma independente e documentada de distribuir a chave pública e conferir seu fingerprint antes de confiar no primeiro pacote.
3. **Ciclo de chaves:** geração fora do repositório, custódia da chave privada, responsáveis, finalidade separada, rotação, revogação e recuperação estão definidos sem registrar segredo no projeto.
4. **Cobertura criptográfica explícita:** está claro quais arquivos e metadata são assinados e como o verificador rejeita alteração de qualquer um deles.
5. **Verificação offline:** a validação funciona sem endpoint ou rede, com controles para pacote alterado, assinatura alterada/ausente, chave errada e versão incompatível.
6. **Proveniência completa:** commit/tree, toolchain, conteúdo, hashes, notices e procedimento de build estão identificados.
7. **Decisão e revisão:** a mudança passa pela autoridade de arquitetura aplicável e por revisão humana antes de qualquer configuração ou release.

Não se escolhe aqui algoritmo, ferramenta de assinatura Debian ou formato de chave. Essa seleção depende dos fatos acima e de evidência própria.

## Reavaliação de updater

Updater merece uma reavaliação separada e mais restrita. Além dos gatilhos de assinatura, devem existir:

1. **Necessidade operacional mensurável:** frequência de atualizações ou número de instalações torna o procedimento manual insuficiente, com impacto registrado.
2. **Decisão de conectividade:** uma eventual consulta ou download deixa explícita a mudança no comportamento offline e passa pela autoridade correspondente. Operar offline não pode virar conexão implícita em runtime.
3. **Metadata e política de versão:** formato, versão mínima, compatibilidade, revogação e regra anti-rollback estão definidos e testados.
4. **Recuperação de falhas:** rede indisponível, metadata inválida, assinatura inválida, download parcial, falha de instalação e reinício são exercitados sem comprometer dados.
5. **Rollback completo:** há procedimento validado para restaurar binário e dados compatíveis, incluindo a impossibilidade de reverter migrations por downgrade.
6. **Operação offline preservada:** análise, timeline, entregáveis e uso normal continuam funcionando sem rede, mesmo quando a atualização falha.
7. **Aceite humano:** o serviço, a configuração e qualquer endpoint são aprovados por decisão posterior, com revisão de segurança e operação.

A existência de um `deb`, de uma assinatura de pacote ou de uma chave pública não é, isoladamente, gatilho suficiente para updater.

## Alternativas consideradas

| Alternativa | Avaliação nesta etapa |
|---|---|
| Manter updater e assinatura de pacote desativados | **Recomendada.** Preserva o modelo local/offline, evita infraestrutura prematura e mantém a validação do `deb` dentro da ADR-0037. |
| Assinar pacote sem updater | **Deferida até os gatilhos.** Pode fazer sentido para distribuição posterior, mas exige âncora de confiança, ciclo de chaves e verificação offline comprovados. |
| Ativar updater e assinatura de atualização | **Não recomendada.** Acrescenta metadata, conectividade, ciclo de chaves, política de versão e recuperação sem necessidade operacional demonstrada. |
| Reutilizar a assinatura Ed25519 dos entregáveis como assinatura de pacote | **Inadequada sem nova decisão.** Artefato, finalidade, trust anchor, verificação e ciclo de vida são diferentes. |
| Tratar hash local como autenticação | **Incorreta.** Hash detecta divergência de bytes contra um valor confiável, não comprova emissor ou procedência. |

## Pendências e não objetivos

Permanece `PENDING-HUMAN`: revisão jurídica e de distribuição, eventual decisão de assinatura, eventual decisão de updater, aprovação de instalação/release e aceite do operador.

Este documento não:

- cria ADR, requisito, serviço, endpoint, chave ou configuração;
- escolhe ferramenta de assinatura ou formato de updater;
- declara que o `deb` atual é autêntico, aprovado ou release;
- altera backup, migrations, rollback ou o fluxo Ed25519 dos entregáveis;
- autoriza instalação no sistema, publicação, download automático ou conexão em runtime.

## Referências

- ADR-0037, especialmente D-1 a D-3: pacote Debian local, fronteiras e validação.
- ADR-0018 D-2: atualização offline assinada adiada para a Fase 4 e preservação do procedimento manual.
- `docs/OPERATION.md`: pacote local em validação, backup antes de migration, atualização manual e rollback.
- `docs/DEMO.md`: geração e verificação da assinatura Ed25519 dos entregáveis.
- `docs/NATIVE_UI_ARCHITECTURE.md`: operação local, distribuição e ausência de updater/assinatura no escopo atual.
