<!-- doc-type: reference | status: current -->
# Avaliação de crates Rust para compactação, arquivos e memória

> Avaliação documental de 2026-11-30, iniciada com HEAD `2b433208c79af99b4f5150b2610ca8e68c2990ce`. O working tree continha mudanças de outras lanes, preservadas sem edição.

Este documento é informativo. Não cria requisito, ADR, adoção ou estado `VERIFIED`. A autoridade vem da especificação, ADR-0018 e `AGENTS.md`. Fontes upstream servem somente como contexto técnico.

## 1. Método e decisões

Foram lidos os quatro manifests, o lock, a política de `.dfirpkg`, a escrita dos entregáveis e o supervisor do engine. Buscas vazias foram contrastadas com os controles positivos `flate2`, `memmap2`, `png`, `yara-x`, `sqlx` e `tauri`. Não houve Cargo, build, teste ou benchmark nesta lane.

| Crate | Situação atual | Recomendação independente |
|---|---|---|
| `flate2` | Ausente como direta; `1.1.10` transitivo | **DIFERIR**. Não há fluxo próprio de gzip/DEFLATE a implementar |
| `zip` | Ausente de manifests, lock e código | **DIFERIR**. `.dfirpkg` está adiado e a extração amplia a fronteira não confiável |
| `tar` | Ausente de manifests, lock e código | **DIFERIR**. Não há formato TAR aprovado nem necessidade separada demonstrada |
| `memmap2` | Ausente como direta; `0.9.12` transitivo | **DIFERIR**. Já há mmap transitivo, mas segurança e ganho de uma API direta não foram provados |

Não se propõe adoção em bloco, remoção de transitivos ou escolha antecipada do container de um pacote futuro.

## 2. Inventário validado

| Crate | Dependência direta | Aresta observada no lock e uso no código Lume |
|---|---|---|
| `flate2` | Nenhuma | `png@0.18.1 -> flate2@1.1.10`; nenhum import direto encontrado |
| `zip` | Nenhuma | Nenhuma entrada `name = "zip"`; nenhum `ZipArchive` ou `zip::` encontrado |
| `tar` | Nenhuma | Nenhuma entrada `name = "tar"`; nenhum `tar::` encontrado |
| `memmap2` | Nenhuma | `yara-x@1.22.1 -> memmap2@0.9.12`; nenhum import direto encontrado |

O lock registra `crc32fast`, `miniz_oxide` e `zlib-rs` sob `flate2`, mas não prova o backend ativo por feature. Também não prova o caminho de runtime de cada transitivo. Sem `cargo metadata/tree`, esta avaliação limita-se às arestas literais e aos manifests.

## 3. Necessidade real e fronteira normativa

A especificação §20.3 e ADR-0018 D-2 adiam `.dfirpkg`/`RF-025` para a Fase 4. A necessidade de entregar resultados é coberta por documentos exportados e manifest de hashes, não por um arquivo compactado. O `write_set` atual usa escrita atômica para cada documento e para `manifest.json`, registrando SHA-256 e BLAKE3 por documento (`src/service/deliverables/mod.rs:886-970`).

Compactar para economizar disco seria uma otimização nova, não um requisito vigente. Um futuro `.dfirpkg` exige quarentena, manifest, checksums, assinatura quando habilitada, referências internas e limites validados antes de promover artefatos ou persistir objetos (spec §20.3). Nunca se extrai entrada não confiável diretamente em `evidence/`, `db/`, `exports/` ou outra raiz permanente.

## 4. `flate2`

### Decisão: DIFERIR adoção direta

A crate fornece streams gzip, zlib e DEFLATE, não um container com manifest nem limites de extração. Nenhum fluxo atual do Lume pede esses codecs. A presença via `png` não justifica nova API no app ou engine.

**Backend e supply chain.** Em `1.1.10`, o default `rust_backend` usa `miniz_oxide`, sem compilador C e com Rust seguro segundo o upstream. `zlib-rs` usa código `unsafe`; sua alegação de desempenho precisa ser medida no Lume. Features Cargo são aditivas, mas backends não são. Habilitar vários ativa uma ordem de seleção que o upstream considera instável. Uma proposta deve escolher exatamente um backend e revisar a unificação de features em todo o workspace, evitando backends C sem necessidade e registrando impacto offline.

**Falha fechada.** O decoder em streaming não impõe cotas de saída. O chamador deve limitar bytes comprimidos, saída real e razão, além de tempo/recursos, sem confiar no tamanho declarado. `GzDecoder` lê só o primeiro membro, enquanto `MultiGzDecoder` lê todos. Essa escolha e dados trailing precisam ser explícitos. CRC32 detecta corrupção, não autentica origem nem substitui SHA-256/BLAKE3 do manifest.

**Testes e benchmark exigidos.** Cobrir streams vazios, truncados, CRC inválido, trailing data, gzip multi-member, saída acima da cota, razão extrema e falha sem artefato parcial promovido. Testar compatibilidade entre backends e determinismo do formato escolhido. Comparar backends com corpus sintético representativo, medindo razão, tempo, RSS e throughput, além de build offline.

**Gatilho.** Formato gzip/DEFLATE aprovado ou container vigente que o exija, acompanhado de política de limites e benchmark. **Licença:** `MIT OR Apache-2.0`, com notices e auditoria do backend efetivo.

## 5. `zip`

### Decisão: DIFERIR

Não há requisito vigente que selecione ZIP. A versão upstream `9.9.0`, consultada apenas como referência, tem defaults amplos de algoritmos e criptografia. Uma proposta deveria usar `default-features = false` e somente os codecs necessários, sem herdar uma fronteira de supply chain desnecessária.

**Path traversal e links.** `ZipArchive::extract` sanitiza caminhos com `enclosed_name` e restringe links ao destino, mas o upstream informa que mutação concorrente do destino não está protegida e a extração não é atômica. Mesmo assim, a política Lume deve rejeitar symlinks, caminhos absolutos, `..`, drives/UNC, separadores ambíguos, duplicatas normalizadas e arquivos especiais. Extração somente em quarentena privada, sem overwrite de raiz permanente.

**Bombas e integridade.** Aplicar os limites normativos `max_input_bytes`, `max_extracted_bytes`, `max_files`, `max_depth` e `max_compression_ratio`, com cotas por entrada e totais medidos durante a leitura. Headers e CRC não bastam. Validar checksums criptográficos e manifest antes da promoção. Erro, limite ou entrada inválida deve invalidar todo o pacote e limpar a quarentena, sem banco ou timeline parcial.

**Testes e benchmark exigidos.** Fixtures para Zip Slip, links internos/externos, junction/reparse point, nomes duplicados, entrada criptografada, método desconhecido, muitos arquivos, profundidade, razão e tamanho real divergente do declarado. Testar falha de disco, cleanup e hashes antes/depois. Exportações devem ter entradas ordenadas e metadados controlados. Comparar com os arquivos atuais em bytes, CPU, memória, tempo e write amplification.

**Gatilho.** Decisão vigente que escolha ZIP para `.dfirpkg` ou outro contrato aprovado, com todos os limites e testes acima. **Licença upstream:** `MIT`; versão e features só seriam fixadas após resolução pelo lock e validação offline.

## 6. `tar`

### Decisão: DIFERIR

TAR é container, não compressor. Não há contrato atual para TAR ou `tar.gz`, e avaliar `tar` não implica adotar `flate2`. A escolha só faria sentido após um formato vigente definir interoperabilidade e semântica de metadados.

**Path traversal e links.** O upstream descreve `Archive::unpack`/`Entry::unpack_in` como best effort contra `..` e links, prefere `unpack_in` a `unpack`, mas exclui mutação concorrente do destino do threat model. O `Result<bool>` de `unpack_in` precisa ser verificado. A aplicação ainda deve rejeitar symlink, hardlink, caminho absoluto/pai, drive/UNC, dispositivo, FIFO e duplicatas. Não restaurar owner, setuid, permissões ou xattrs de entrada, nem extrair sobre arquivos existentes.

**Bombas e falha fechada.** Mesmo sem compressão, entradas enormes, sparse files e quantidade/profundidade podem esgotar disco ou recursos. Com gzip valem também limites de razão. Contar bytes reais por entrada e no total, aplicar os cinco limites da spec §20.2 e impedir promoção parcial. Checksums do formato ou headers não substituem manifest criptográfico, quarentena e validação completa antes de persistir.

**Testes e benchmark exigidos.** Cobrir hardlinks/symlinks sucessivos, `Ok(false)` de `unpack_in`, PAX/GNU long names, sparse files, entradas gigantes, paths ambíguos, disco cheio e cleanup. Exportação reproduzível exige ordem, paths, uid/gid, mtime e modos controlados. Se houver contrato, comparar TAR e alternativa escolhida com exports atuais em bytes, CPU, memória, tempo e write amplification, sem presumir que `tar.gz` seja necessário.

**Gatilho.** Decisão vigente que selecione TAR e defina compactação/metadados, com testes adversariais e benchmark. **Licença upstream `0.4.46`:** `MIT OR Apache-2.0`; `xattr` é default upstream e exigiria justificativa ou desativação, revisão de features e prova offline.

## 7. `memmap2`

### Decisão: DIFERIR adoção direta

O Lume já reconhece que YARA-X mapeia a entrada e ajusta o teto de memória pelo tamanho do arquivo porque `RLIMIT_AS` contabiliza espaço de endereçamento (`src/application/process.rs:268-290`). Isso descreve um transitivo existente, não prova segurança contra mutação nem justifica mapear outros parsers diretamente.

**Mutação e SIGBUS.** Construtores file-backed são `unsafe`: modificar o arquivo enquanto o mapa vive pode causar UB, dentro ou fora do processo. Em Unix, acessar página além do fim após truncamento pode gerar `SIGBUS`, encerrando o processo em vez de produzir um `Result` recuperável. Permissões, locks ou arquivos privados são limitados e dependentes de plataforma. Supervisão contém o job, mas não transforma leitura concorrente em evidência válida.

**Plataforma e lifetimes.** `MmapOptions::len` usa `usize`, e mapas acima de `isize::MAX` ou do espaço disponível falham. Em 32-bit não se pode presumir mapa de arquivo grande inteiro. Offset, tamanho e soma precisam de checked arithmetic e limites por plataforma. Referências não podem sobreviver ao mapa, virar `'static` indevidamente ou formar self-referential structs sem abstração segura. Canonicalização, rejeição de links e o TOCTOU residual continuam fora da crate.

**Testes e benchmark obrigatório.** Comparar saída e hashes com leitura buffered/streaming. Em subprocessos descartáveis, testar truncamento, mutação e SIGBUS sem derrubar o harness, além de arquivo vazio, sparse, offset/len overflow, mapa parcial, Windows e 32-bit quando suportado. Medir arquivos pequenos/grandes, cache frio/quente, tempo, throughput, RSS, espaço de endereçamento e page faults. Ganho só em cache quente não basta.

**Gatilho.** Perfil que prove gargalo de I/O no caminho proposto, safety case para imutabilidade/lifetimes e ganho reproduzível sobre streaming. **Licença `0.9.12`:** `MIT OR Apache-2.0`; ausência de backend C não elimina `unsafe`, testes de plataforma nem gates offline.

## 8. Condições comuns para reavaliar

Toda mudança para **ADOTAR** deve ser individual e conter:

1. requisito vigente, classe de runtime e menor mudança suficiente, sem reviver `.dfirpkg` sem a decisão de escopo correspondente;
2. versão resolvida pelo lock, features mínimas, licenças/notices e inspeção com `cargo metadata --locked` e `cargo tree --locked`, incluindo duplicatas e backend de `flate2`;
3. `cargo deny --workspace check`, `cargo audit` e gates Rust aplicáveis com resultados reais, sem converter `WAIVED` em verificação;
4. build e testes `--locked` em ambiente offline, com artefatos previamente disponíveis e nenhum download implícito;
5. testes Before/After e benchmarks quando houver promessa de desempenho ou economia, usando dados sintéticos e sem nomes de evidências, eventos ou paths sensíveis em logs;
6. documentação e rastreabilidade afetadas, além de ADR quando houver mudança de arquitetura ou escopo.

Presença transitiva não reduz essas exigências nem prova custo zero. Para ZIP/TAR, qualquer benchmark de escrita deve preservar bytes e hashes verificáveis do conteúdo lógico. Para mmap, espaço de endereçamento e RSS devem ser medidos separadamente.

## 9. Fontes externas consultadas

Somente contexto técnico, sem precedência sobre o repositório:

- `flate2@1.1.10`: [documentação e backends](https://docs.rs/flate2/1.1.10/flate2/) e [manifest/licença](https://docs.rs/crate/flate2/1.1.10/source/Cargo.toml);
- `zip@9.9.0` upstream, não resolvido no Lume: [ZipArchive/extract](https://docs.rs/zip/latest/zip/read/struct.ZipArchive.html) e [manifest/licença/features](https://docs.rs/crate/zip/latest/source/Cargo.toml);
- `tar@0.4.46` upstream, não resolvido no Lume: [Entry](https://docs.rs/tar/latest/tar/struct.Entry.html), [segurança](https://docs.rs/tar/latest/tar/#security) e [manifest/licença](https://docs.rs/crate/tar/latest/source/Cargo.toml);
- `memmap2@0.9.12`: [Mmap e segurança](https://docs.rs/memmap2/0.9.12/memmap2/struct.Mmap.html), [MmapOptions](https://docs.rs/memmap2/0.9.12/memmap2/struct.MmapOptions.html) e [manifest/licença](https://docs.rs/crate/memmap2/0.9.12/source/Cargo.toml);
- Linux `mmap(2)`: [erros, incluindo SIGBUS](https://man7.org/linux/man-pages/man2/mmap.2.html).

## 10. Fechamento da avaliação

A entrega altera somente `docs/RUST_ARCHIVE_MEMORY_LIBRARIES.md`. Não houve instalação, Cargo, build, teste, benchmark, edição de código/manifest/lock, commit ou push. As versões `latest` de ZIP/TAR são referências externas, não candidatas já resolvidas. Doc-gate, revisão e integração permanecem com o root.
