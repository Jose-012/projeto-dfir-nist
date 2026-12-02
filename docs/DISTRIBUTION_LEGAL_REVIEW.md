<!-- doc-type: review | status: current -->
# Revisão técnica de distribuição, notices e formas-fonte

Data: 2026-12-02. Base lida: HEAD `caa811a635b911e140f72980075e607e63df8b34`.

## Natureza e decisão técnica

Esta é uma revisão técnica do inventário vigente, não um parecer jurídico, SBOM, aceite ou liberação de distribuição. Não altera geradores, notices, especificação, ADR ou roadmap.

**Decisão proposta:** o pacote Debian pode permanecer no fluxo local de validação. Uma distribuição futura continua pendente até que as formas-fonte MPL tenham um mecanismo verificável de entrega, a cobertura de notices seja fechada para o pacote real e uma pessoa qualificada revise a suficiência jurídica. Não há evidência suficiente para declarar release ou conformidade legal nesta revisão.

## Inventário vigente

| Camada | Fato técnico observado | Limite da evidência |
| --- | --- | --- |
| Rust | `Cargo.lock` contém 655 pacotes, sendo 4 do workspace e 651 de terceiros. `LICENSES_THIRD_PARTY.md` registra nome, versão, expressão SPDX e origem. | A própria coleta informa que os textos de licença não foram todos revisados. SPDX e lock não demonstram reprodução integral de notices nem entrega de fontes. |
| MPL-2.0 | Sete versões de cinco nomes estão detalhadas em `docs/DISTRIBUTION_NOTICES.md`, com autores declarados, repositório, origem da versão e arquivos de notice. | Duas versões de `cssparser` e duas de `selectors` são componentes distintos. Agrupar por família não pode eliminar fontes ou atribuição de uma versão. |
| Frontend | Há 53 pacotes de produção, diretos e transitivos, com relação, licença, autores, repositório e arquivos coletados. Dependências somente de desenvolvimento/teste ficam fora. | `react-remove-scroll-bar` 2.3.8 não tem arquivo autônomo no tarball; o texto veio de `master`, e a tag `v2.3.8` não foi encontrada. A correspondência com a versão empacotada continua pendente. |
| Fontes OFL | `@fontsource-variable/source-sans-3` 5.3.1 e `@fontsource/ibm-plex-mono` 5.3.0 têm LICENSE e textos/copyrights reproduzidos. | O asset histórico IBM Plex Sans de `assets/fonts/` não pertence ao runtime Tauri atual e não deve ser contado como terceira fonte de produção. Não se avaliou aqui se há fontes modificadas ou outra forma-fonte preferida. |

## As sete versões e cinco famílias MPL

| Família | Versões no lock | Notices e forma-fonte observados |
| --- | --- | --- |
| `cssparser` | 0.37.0, 0.38.0 | Cada versão tem seção própria. A versão 0.37.0 fornece `LICENSE`, usado como texto canônico para o caso sem arquivo autônomo. |
| `cssparser-macros` | 0.7.1 | Pacote MPL separado no inventário e na cobertura de notices. |
| `dtoa-short` | 0.3.5 | Pacote MPL separado no inventário e na cobertura de notices. |
| `option-ext` | 0.2.0 | Pacote MPL separado no inventário e na cobertura de notices. |
| `selectors` | 0.38.0, 0.41.0 | A versão 0.41.0 não traz LICENSE/NOTICE autônomo. O texto MPL de `cssparser 0.37.0/LICENSE` é reproduzido com essa origem explícita, sem alegar que pertencia ao tarball de `selectors`. |

O texto MPL reproduzido informa, na seção 3.2, que a forma executável deve ter sua forma-fonte disponibilizada e que o destinatário deve ser informado de como obtê-la por meios razoáveis. A classificação jurídica de cada arquivo vinculado e de uma obra maior fica fora desta revisão. Tecnicamente, os sete pacotes registry são candidatos concretos a um bundle de fontes, com seus arquivos de licença e quaisquer modificações locais.

## Notices no pacote Debian

A configuração do overlay mapeia `bin/dfir-app`, `bin/dfir-engine`, `licenses/LICENSE`, `licenses/LICENSES_THIRD_PARTY.md` e `licenses/DISTRIBUTION_NOTICES.md`. A shell instalada usa `usr/bin/lume-workbench-shell`. Isso estabelece uma cobertura de arquivos para inspeção, não uma conclusão sobre suficiência legal ou conteúdo de uma distribuição futura.

| Recurso | Cobertura útil | Lacuna que permanece |
| --- | --- | --- |
| `LICENSE` | Texto Apache-2.0 do projeto. | Não substitui avisos de terceiros nem prova a escolha entre licenças alternativas. |
| `LICENSES_THIRD_PARTY.md` | Inventário completo do lock e referências à coleta de frontend/OFL. | Não contém todos os textos de licença dos 651 pacotes Rust de terceiros. |
| `DISTRIBUTION_NOTICES.md` | Textos das cinco famílias MPL, 53 pacotes frontend e duas fontes OFL, incluindo os dois fallbacks explícitos. | Não inclui um source bundle nem uma oferta durável e verificável das formas-fonte MPL. Também não fecha todos os avisos Rust não MPL. |
| Binários e shell | Permitem relacionar a análise ao conteúdo executável extraído do pacote. | A presença dos executáveis não demonstra que o destinatário consiga obter as fontes correspondentes. |

## Lacunas técnicas classificadas

1. **Formas-fonte MPL, pendente para distribuição futura.** Não foi encontrado bundle ou oferta de fontes com os sete arquivos `.crate` exatos, seus checksums e o registro de patches locais. Links para repositório e páginas de versão ajudam a rastrear origem, mas não foram testados como mecanismo de entrega ao destinatário.
2. **Cobertura de notices Rust não MPL, não demonstrada.** O inventário cobre os 651 pacotes por metadados, mas a reprodução de textos/aviso/copyright para as demais licenças não foi integralmente revisada. É necessário fechar essa cobertura no pacote real, sem presumir que toda licença tenha exatamente a mesma obrigação.
3. **Atribuição frontend sem pin de conteúdo.** `react-remove-scroll-bar` 2.3.8 depende de texto obtido de `master`. É preciso substituir essa referência por conteúdo ligado à versão ou a um commit verificado e registrar o hash.
4. **Fontes e notices OFL, parcialmente cobertos.** Os dois pacotes de produção têm LICENSE e textos integrais. Não há nesta revisão prova de modificação de fontes nem avaliação de arquivos-fonte tipográficos; qualquer alteração futura exige revisão específica.
5. **Fechamento do artefato final, fora desta validação local.** A configuração de resources e a extração QA não provam hashes, mídia de distribuição, ausência de patches ou recepção das formas-fonte por terceiros.
6. **Escolhas jurídicas, `PENDING-HUMAN`.** Compatibilidade, alternativas SPDX, escopo de Covered Software/Larger Work, suficiência de atribuição e adequação da oferta de fontes exigem revisão humana qualificada.

## Menor fechamento técnico verificável proposto

1. Congelar um manifesto das sete versões MPL com nome, versão, URL do `.crate`, SHA-256 do arquivo e origem dos notices. Preservar separadamente as duas versões de `cssparser` e `selectors`.
2. Montar um source bundle pequeno com os sete arquivos `.crate` e `SOURCE_MANIFEST.json`. Conferir cada SHA-256 contra o checksum do `Cargo.lock`, extrair em diretório vazio e comparar manifests/notices. Registrar explicitamente se não há patches locais; qualquer patch precisa entrar com sua forma-fonte e histórico.
3. Ligar o pacote ao bundle por um caminho relativo ou oferta durável escrita, testada fora do checkout e sem depender de cache do desenvolvedor. O manifesto deve acompanhar ambos os artefatos para impedir mistura de versões.
4. Completar a coleta de notices do pacote real para Rust não MPL e substituir o fallback de `react-remove-scroll-bar` por texto vinculado à versão ou commit, com hash registrado. Manter os textos OFL e o asset histórico separados.
5. Extrair uma cópia futura do `.deb` e do source bundle em diretórios vazios de scratch. Verificar componentes regulares/executáveis, notices legíveis/não executáveis, ausência de symlinks nos componentes e igualdade dos hashes com o manifesto. Essa inspeção não é instalação nem release.
6. Submeter o fechamento à revisão jurídica humana antes de distribuir. Gate técnico verde não decide as questões reservadas à revisão humana.

## Checklist positivo

### Validação local reproduzível

- [ ] O lock continua com exatamente sete entradas MPL nas cinco famílias e versões listadas acima.
- [ ] O inventário registra 651 pacotes Rust de terceiros, 53 pacotes frontend de produção e duas fontes OFL de produção.
- [ ] `selectors 0.41.0` mantém explícita a origem do texto canônico e a ausência de arquivo autônomo.
- [ ] `react-remove-scroll-bar` mantém a lacuna de versão visível até ser substituída por fonte pinada.
- [ ] Os três arquivos de notice do pacote são legíveis, não executáveis e não são symlinks.
- [ ] `just doc-gate` e o verificador de extração, quando executado, terminam sem erro.

### Antes de uma distribuição futura

- [ ] Os sete `.crate` estão presentes e têm SHA-256 igual ao lock e ao `SOURCE_MANIFEST.json`.
- [ ] As duas versões de `cssparser` e `selectors` permanecem separadas, sem deduplicação indevida.
- [ ] O destinatário consegue obter e extrair o source bundle sem cache, credencial ou checkout do desenvolvedor.
- [ ] A cobertura de notices do pacote real foi comparada ao inventário de componentes e revisada por pessoa qualificada.
- [ ] Não restam links `master` ou referências móveis para textos cuja versão deva permanecer fixa.
- [ ] Pacote, source bundle e manifesto apontam para o mesmo fechamento de código e notices.

## Checklist negativo: bloquear a conclusão

- [ ] Falta um arquivo-fonte MPL, seu checksum diverge ou uma nova família MPL aparece sem avaliação explícita.
- [ ] Um pacote registry sem LICENSE autônomo é apresentado como se contivesse esse arquivo.
- [ ] Um link de repositório é tratado como prova de entrega efetiva das formas-fonte sem teste do destinatário.
- [ ] Um patch local não aparece no manifesto ou no bundle.
- [ ] Um notice está ausente, ilegível, executável, é symlink ou contém path absoluto/traversal na extração.
- [ ] A cobertura de Rust não MPL ou o fallback frontend móvel é ocultada por uma contagem resumida.
- [ ] Build, supply-chain, doc-gate ou instalação local são usados como sinônimo de conformidade jurídica ou release.

## Fronteiras de aceite

- **Validação local:** inventário, revisão estática, doc-gate e extração em scratch. Demonstra apenas as pós-condições técnicas executadas.
- **Distribuição futura:** exige o fechamento dos artefatos de fontes e notices no pacote efetivo, com teste de obtenção pelo destinatário e hashes vinculados.
- **Revisão jurídica humana:** continua necessária para compatibilidade, obrigações específicas, escolha de licenças, suficiência da atribuição e da oferta de fontes.

Nenhum desses itens foi executado como distribuição nesta revisão. A entrega aqui é somente o mapa técnico e o critério verificável para um fechamento posterior.
