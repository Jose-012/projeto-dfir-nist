<!-- doc-type: decision | status: current -->
# ADR-0037 - Pacote Linux delimitado e layout instalado do Workbench

## Status

EM IMPLEMENTAÇÃO em 2026-12-01, dentro da pendência de packaging já registrada no roadmap. Delimita a supersessão da proibição de `bundle.active` da ADR-0034 somente para permitir construir e validar um pacote Debian local. Não declara release, assinatura, updater, instalação aprovada, revisão jurídica ou aceite humano.

## Contexto

A ADR-0035 tornou Tauri a interface definitiva, mas a configuração herdada manteve `bundle.active: false`. A shell real exigia `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT` absolutos. Isso é adequado ao desenvolvimento e aos smokes, porém não define como uma instalação encontra os dois processos nem onde grava seus dados e logs.

O projeto precisa validar um pacote Linux sem introduzir launcher shell, serviço HTTP, plugin privilegiado ou mudança no transporte do engine. A configuração base precisa continuar adequada a `just verify` e ao build `--no-bundle`, sem exigir binários release. O inventário de notices e a revisão de distribuição são pré-requisitos separados, e o pacote construído não pode ser apresentado como release aprovado.

## Decisão

### D-1 - Layout e resolução

1. O primeiro target é somente `deb` em Linux x86_64. Outros formatos e plataformas exigem evidência própria.
2. `dfir-app` e `dfir-engine` são recursos locais em `bin/` dentro do `resource_dir` resolvido pelo Tauri. A shell continua invocando `dfir-app` diretamente e passando `DFIR_ENGINE_PATH`; não há launcher shell nem mudança no stdin/stdout + JSONL do engine.
3. Sem overrides de backend, a shell usa `resource_dir()/bin` e `app_data_dir()`. O log rotativo usa a mesma raiz de dados resolvida.
4. `LUME_DFIR_APP`, `LUME_DFIR_ENGINE` e `LUME_WORKBENCH_DATA_ROOT` preservam o modo explícito de desenvolvimento/QA. Se qualquer um estiver definido, a configuração precisa ser completa e válida; uma configuração explícita inválida não pode selecionar recursos instalados silenciosamente.
5. `LICENSE`, `LICENSES_THIRD_PARTY.md` e `docs/DISTRIBUTION_NOTICES.md` são recursos locais em `licenses/`. A presença dos textos não substitui revisão jurídica humana.
6. `tauri.conf.json` permanece com `bundle.active: false` e sem `resources`. O overlay opt-in `tauri.package.conf.json` contém `bundle.active: true`, target `deb` e os recursos release, aplicado somente por `just workbench-package` através de `--config`. Gates normais não exigem binários release; a receita de pacote continua compilando `dfir-app` e `dfir-engine` em release antes do Tauri CLI.

### D-2 - Fronteiras de segurança e escopo

1. `withGlobalTauri: false`, CSP de produção, capability `main` com `core:default`, assets locais e proibição de origens remotas permanecem inalterados.
2. Não se habilitam plugins, updater, assinatura, telemetria, filesystem remoto ou servidor. A aplicação instalada mantém os mesmos limites de subprocesso, saída e tempo.
3. Ativar um bundle local não altera requisitos DFIR, estados da RTM nem o escopo read-only de Resposta.
4. O histórico da ADR-0034 permanece preservado; somente sua proibição de bundle é delimitada para esta validação.

### D-3 - Validação exigida

1. Guards de configuração com controle negativo e testes da resolução, precedência, ausência de binários e logs privados.
2. Build release de app/engine/shell, inspeção do conteúdo e das permissões do `deb`, e hashes dos artefatos.
3. Instalação em raiz de scratch e smoke nativo com dados sintéticos, sem os três overrides de backend, comprovando descoberta de recursos, raiz `app_data_dir`, logs `0600`, auditoria e ausência de sockets.
4. Gates completos em árvore limpa e evidência própria antes de qualquer promoção de estado. Build ou instalação isolados não provam release, atualização, assinatura ou aceite.

## Consequências

- O modo instalado deixa de depender de variáveis específicas do checkout, enquanto desenvolvimento e harnesses conservam seus overrides.
- O pacote pode conter dados sensíveis durante uso e continua exigindo volume protegido, backup e operação documentada.
- Uma mudança futura de layout, updater, assinatura ou novos targets exige revisão desta ADR e evidência correspondente.
