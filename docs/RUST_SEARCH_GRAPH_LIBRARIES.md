<!-- doc-type: reference | status: current -->
# Avaliação de crates Rust para busca e grafos

## 1. Escopo, método e decisões

Avaliação documental de `walkdir`, `ignore` e `petgraph`, realizada em 2026-11-30 sobre o working tree com HEAD `859361cc15b83868efe69d6540431f69d5ef35f7`. Os manifests e o lock já continham mudanças de outras lanes, preservadas sem edição. O inventário abaixo descreve esse working tree, não um release aceito.

Este documento é informativo. Não cria requisito, ADR, estado `VERIFIED` nem autorização para adicionar dependências. A autoridade permanece na especificação, nas ADRs e em `AGENTS.md`, especialmente nas regras de minimização de dependências, entrada não confiável, falha fechada e operação offline.

Método: leitura dos quatro manifests do workspace, busca literal no `Cargo.lock` e no código Rust, leitura das implementações atuais e consulta às fontes upstream indicadas no fim. Não foram executados Cargo, build, testes ou benchmarks. As buscas vazias de `petgraph` e dos três nomes no código foram contrastadas com os controles positivos `name = "walkdir"`, `name = "ignore"`, `globwalk` e os usos reais de `BTreeSet`/`BTreeMap`.

| Crate | Situação no Lume | Recomendação independente |
|---|---|---|
| `walkdir` | Ausente como dependência direta; `2.5.0` presente transitivamente | **DIFERIR** adoção direta. Não há traversal recursivo de produção que justifique a nova API |
| `ignore` | Ausente como dependência direta; `0.4.34` presente transitivamente | **DIFERIR**. Seus filtros padrão podem omitir evidência e contrariam descoberta forense completa |
| `petgraph` | Ausente dos manifests, do lock e do código | **DIFERIR**. Os grafos atuais são pequenos, limitados e já têm estruturas determinísticas suficientes |

As três decisões foram derivadas separadamente. Não há proposta de pacote conjunto, substituição em bloco ou remoção dos pacotes transitivos já resolvidos.

## 2. Inventário efetivo e limites da evidência

| Crate | Dependência direta | Resolução e arestas observadas no lock | Uso no código do workspace |
|---|---|---|---|
| `walkdir` | Nenhuma nos manifests de `dfir-app`, `dfir-engine`, `dfir-protocol` e `lume-workbench-shell` | `walkdir@2.5.0`; `globwalk@0.9.1 -> walkdir` e `ignore@0.4.34 -> walkdir` (`Cargo.lock:2008-2016`, `2425-2438`, `5963-5970`) | Nenhum `use walkdir`, `WalkDir` ou `walkdir::` encontrado |
| `ignore` | Nenhuma nos quatro manifests | `yara-x@1.22.1 -> globwalk@0.9.1 -> ignore@0.4.34` (`Cargo.lock:2008-2016`, `2425-2438`, `6825-6840`) | Nenhum `use ignore` ou `ignore::` encontrado |
| `petgraph` | Nenhuma nos quatro manifests | Nenhuma entrada `name = "petgraph"` no lock | Nenhum `use petgraph` ou `petgraph::` encontrado |

`yara-x` é dependência direta do engine (`engine/Cargo.toml:17`). Isso não transforma suas dependências transitivas em APIs escolhidas ou usadas pelo Lume. O lock também não prova, sozinho, quais features foram ativadas em cada binário ou quais trechos de dependências executam em produção. Como `cargo metadata` e `cargo tree` estavam fora desta lane, não se afirma um grafo de features além das arestas literais acima.

## 3. `walkdir`

### Decisão: DIFERIR adoção direta

A crate oferece iterador recursivo em profundidade, limites de profundidade e descritores, ordenação e tratamento explícito de erros. Seria candidata caso surgisse um requisito real de descoberta recursiva. Hoje, entretanto:

- o engine resolve um único arquivo fixado pelo supervisor e exige que ele esteja sob a raiz confiável (`engine/src/input.rs:21-32`, `50-90`);
- o adapter Tauri canonicaliza a entrada antes de iniciar o subprocesso headless (`apps/lume-workbench/src-tauri/src/backend.rs:303-319`), e a política de segurança continua exigindo validação da raiz e rejeição de symlink/reparse point;
- os `read_dir` de produção encontrados servem a logs, exports e diagnóstico, não a descoberta recursiva de evidências;
- a única recursão manual por `read_dir` encontrada pertence ao teste estático `no_network_listener_exists_in_app_or_engine_source` (`src/main.rs:466-510`). Um helper de teste não justifica ampliar o runtime de produção.

Presença transitiva no lock não é motivo para criar uma dependência direta nem para reescrever esse teste.

### Segurança e comportamento que uma adoção teria de preservar

A configuração padrão não basta para o modelo de ameaça do Lume:

1. **Raiz e symlinks.** `WalkDir::new` segue symlink na raiz por padrão, mesmo sem `follow_links(true)`. Seria obrigatório configurar `follow_root_links(false)` e manter canonicalização, contenção e rejeição de symlink/reparse point no código do Lume. `follow_links(false)` deve permanecer explícito. A crate não substitui a política de raiz confiável nem elimina o TOCTOU entre canonicalização e abertura.
2. **Ciclos.** Com links seguidos, loops de symlink viram erros. A própria documentação assume que hard links de diretório não formam ciclos. Portanto, detecção de loop da crate não é uma prova universal de ausência de ciclos nem justificativa para seguir links em evidências.
3. **Erros.** O iterador entrega `Result<DirEntry, Error>` e, após muitos erros, pode continuar. Descoberta de evidência não pode converter erro em `continue`, importar um conjunto parcial como completo ou esconder falha de leitura. O chamador deve falhar fechado ou tornar o resultado explicitamente incompleto e rejeitado para o fluxo forense.
4. **Recursos e ordem.** Seriam necessários `max_depth`, `max_open`, política de fronteira de filesystem e ordenação explícita. A ordem padrão é não especificada. Nomes físicos e conteúdo de eventos continuam proibidos em logs e diagnósticos.

### Testes e benchmark exigidos antes de qualquer adoção

- Árvores sintéticas com raiz symlink, symlink/junction/reparse point em cada nível, link que permanece na raiz e link que escapa dela, loop, arquivo especial, entrada sem permissão e erro de leitura.
- Provas de que nenhum caminho fora da raiz é aberto, de que o componente final não confiável é rejeitado antes do `open`, e de que qualquer erro impede declarar o conjunto completo.
- Profundidade e quantidade de entradas acima dos limites, descritores escassos, ordenação repetida e resultados idênticos após permutação da criação das entradas.
- Benchmark comparativo com `std::fs::read_dir`, usando somente árvores sintéticas largas e profundas, medindo tempo, memória, syscalls ou descritores quando disponível e bytes produzidos. Deve demonstrar ganho material sem alterar o conjunto aceito.

**Gatilho objetivo de reavaliação:** existir requisito aprovado de enumeração recursiva de evidências ou outro fluxo recursivo de produção, e um protótipo demonstrar menor complexidade ou ganho medido sem enfraquecer nenhuma guarda acima.

### Licença e supply chain

`walkdir@2.5.0` declara `Unlicense/MIT` no manifest upstream. É uma opção de licença permissiva, mas uma adoção direta ainda exige registro de licença, revisão de features e validação de supply chain. Reusar a versão transitiva pode evitar um pacote novo no lock, mas não elimina revisão da API direta, atualização de lock, auditoria nem teste offline reproduzível.

## 4. `ignore`

### Decisão: DIFERIR

A crate combina traversal, regras de `.ignore`/Git, filtros de arquivos ocultos, globs e execução paralela. Esse conjunto é útil para ferramentas de busca em código, mas o objetivo forense é diferente: a política de inclusão deve ser explícita e uma regra encontrada no diretório ou na configuração do operador não pode decidir silenciosamente que uma evidência deixa de existir.

Não há uso da crate no código do Lume nem um requisito atual de descoberta recursiva. Adotá-la somente porque já aparece sob `globwalk` não resolve problema algum do produto. Para engine de busca de código ou tooling, a decisão poderia ser diferente, mas isso não cria justificativa para o runtime forense.

### Risco específico de omissão de evidência

Na configuração documentada de `WalkBuilder`:

- `standard_filters(true)` é o padrão e agrupa `hidden`, `parents`, `ignore`, `git_ignore`, `git_global` e `git_exclude`;
- `.ignore`, `.gitignore`, `.git/info/exclude`, gitignore global e arquivos de diretórios pais participam da seleção, com precedência própria;
- arquivos ocultos são ignorados por padrão;
- `require_git` controla a exigência de repositório para regras Git, mas não desativa `.ignore`, filtros de ocultos ou outras exclusões. Não é uma guarda suficiente;
- `filter_entry` também pode impedir a descida em diretórios, e overrides/max_filesize podem excluir entradas. Nenhum desses mecanismos deve ser aplicado implicitamente a evidências.

Assim, `.gitignore`, negação, diretório oculto ou configuração global pode alterar o conjunto processado sem que isso represente uma decisão forense válida. O ambiente `HOME`/XDG também não pode influenciar o resultado de uma importação.

Se uma futura necessidade for apenas paralelismo, `ignore` deveria ser comparada com `walkdir` usando `standard_filters(false)` e todas as fontes de exclusão desabilitadas. Se a necessidade for correspondência por padrões, a API deveria expressar uma **allowlist de inclusão**, nunca herdada de arquivos ignore. Mesmo nesse caso, erros de padrões, leitura e traversal precisam falhar fechado, e o resultado deve ser ordenado no domínio. O sorter documentado não se aplica ao iterador paralelo, cuja ordem não deve vazar para relatórios ou hashes.

### Testes e benchmark exigidos antes de qualquer adoção

- Fixtures sintéticas com `.ignore`, `.gitignore`, regras globais e de pais, ocultos, negações, nomes com case distinto e extensões fora da allowlist. O teste deve provar que regras de exclusão externas não alteram o conjunto aceito.
- Variação controlada de `HOME`, XDG, diretório atual e presença de `.git`, exigindo os mesmos identificadores lógicos de saída.
- Erros de ignore file, glob inválido, permissão e entrada que desaparece durante o traversal, sem continuação silenciosa nem resultado parcial apresentado como completo.
- Execuções serial e paralela comparadas após ordenação de domínio, incluindo limites de threads, profundidade, memória e cancelamento.
- Benchmark com corpus sintético representativo contra `walkdir` e `std`, medindo tempo, memória e escalabilidade. Paralelismo só se justifica com ganho reproduzível e sem resultado não determinístico.

**Gatilho objetivo de reavaliação:** existir requisito aprovado para seleção por padrões ou traversal paralelo, com política de inclusão explícita e benchmark demonstrando vantagem sobre a alternativa mais simples. A necessidade de respeitar `.gitignore` em evidência não é um gatilho válido, pois conflita com a completude esperada.

### Licença e supply chain

`ignore@0.4.34` declara `Unlicense OR MIT`. A licença é permissiva, mas não reduz o risco comportamental. Seu grafo inclui `crossbeam-deque`, `globset`, `regex-automata` e `walkdir`, entre outros. Uma adoção direta exigiria confirmar features e pacotes efetivamente ativados, licenças/notices, auditoria, lock e execução offline. O uso transitivo atual não deve ser citado como aprovação dessa semântica para evidências.

## 5. `petgraph`

### Decisão: DIFERIR

`petgraph` oferece representações de grafos e algoritmos como buscas, caminhos mínimos e ordenação topológica. Isso seria valioso se o Lume precisasse compor vários algoritmos gerais sobre grafos. As estruturas atuais são mais estreitas:

1. **Ciclos no plano.** `reject_dependency_cycle` percorre dependências com uma pilha `Vec<String>` e um `BTreeSet<String>` de visitados, rejeita retorno à mesma `correlation_key` e limita a cadeia a 512 entradas (`src/persistence/plan_items.rs:314-366`). O comentário registra dezenas, não milhares, de itens. Há testes de revisão e ciclos no mesmo módulo.
2. **Caminho crítico.** O SVG ordena estágios por `sequence_index` e id, arestas por ids de origem/destino e usa `BTreeMap` para posições (`src/service/critical_path_svg.rs:137-188`). Também rejeita ids duplicados e arestas com endpoints ausentes, escapa XML e produz alternativa textual determinística.
3. **Limite atual do renderer.** Esse código renderiza uma visão, não calcula caminho crítico ponderado nem valida aciclicidade. O teste de permutações inclui duas arestas opostas e verifica igualdade de bytes, não rejeição do ciclo (`src/service/critical_path_svg.rs:277-305`). Não se deve atribuir a `petgraph` uma invariante que hoje pertence a outra camada ou ainda não foi requerida.

Substituir essas estruturas adicionaria índices de nós/arestas, escolhas entre `Graph`/`StableGraph` e novas regras de ordenação sem remover consultas SQL, validações de linhagem ou limites de domínio. Determinismo continuaria responsabilidade do Lume, inclusive ao escolher representação, inserção e ordenação de saída. Não há medida de gargalo nem complexidade algorítmica atual que compense essa migração.

### Testes e benchmark exigidos antes de qualquer adoção

- Equivalência com a implementação atual para self-loop, ciclo indireto, DAG, vértices desconexos, arestas duplicadas, endpoint ausente, revisões por `correlation_key` e limite de 512.
- Testes de propriedade comparando um modelo simples de referência e a nova implementação, sem relaxar o limite ou aceitar truncamento silencioso.
- Permutações de inserção de vértices/arestas com bytes, ids lógicos e alternativa textual idênticos. Remoções devem testar explicitamente a estabilidade de índices se `StableGraph` for escolhido.
- Casos de caminho crítico somente se um requisito definir pesos, precedência, desempate e comportamento para ciclos. Um renderer SVG não é benchmark de algoritmo de grafos.
- Benchmark com grafos sintéticos nos tamanhos reais e em stress, medindo tempo, consultas ao banco, memória e bytes de saída. Deve demonstrar que o gargalo está no algoritmo, não presumir isso pela presença de uma pilha manual.

**Gatilho objetivo de reavaliação:** requisito aprovado para dois ou mais algoritmos gerais de grafos, caminho crítico calculado com precedência/pesos ou escala acima do limite atual, acompanhado de benchmark que mostre vantagem e testes de equivalência/determinismo. Uma única checagem limitada de ciclo não satisfaz esse gatilho.

### Licença e supply chain

A fonte upstream consultada em 2026-11-30 resolveu `petgraph@0.8.3`, que declara `MIT OR Apache-2.0`. Essa versão é apenas referência externa, **não** versão resolvida pelo Lume. Uma proposta futura precisaria fixar a versão pelo lock, escolher somente features necessárias e revisar novas arestas como `fixedbitset`, `hashbrown` e `indexmap`. Features como `rayon`, `serde-1` ou `dot_parser` exigiriam justificativa própria e não devem ser ativadas por conveniência.

## 6. Condições comuns para uma futura proposta

Qualquer mudança de **DIFERIR** para **ADOTAR** deve ser individual e conter:

1. requisito e classe de runtime afetada, com a menor mudança suficiente e sem ampliar o engine para além de parsing/detecção/normalização/correlação;
2. justificativa de necessidade, licenças/notices, lock atualizado e inspeção de versões, features e duplicatas com `cargo metadata --locked` e `cargo tree --locked`;
3. `cargo deny --workspace check`, `cargo audit` e os gates Rust aplicáveis, executados e registrados sem converter ausência de ferramenta em `PASS`;
4. prova de build e testes com `--locked` em ambiente offline, incluindo disponibilidade prévia controlada dos artefatos, sem download implícito durante a verificação;
5. testes Before/After e benchmarks quando prometer desempenho, usando somente dados sintéticos, sem nomes de evidências, eventos ou caminhos sensíveis em logs;
6. atualização da documentação e rastreabilidade afetadas, além de ADR se uma decisão de arquitetura ou escopo mudar.

Não se recomenda instalar, atualizar ou remover qualquer crate nesta avaliação. Também não se recomenda transformar as versões transitivas atuais em dependências diretas apenas para reutilizá-las.

## 7. Fontes externas e verificação desta lane

Fontes oficiais consultadas como contexto técnico, não como autoridade do projeto:

- `walkdir@2.5.0`: [WalkDir](https://docs.rs/walkdir/2.5.0/walkdir/struct.WalkDir.html) e [manifest com licença](https://docs.rs/crate/walkdir/2.5.0/source/Cargo.toml);
- `ignore@0.4.34`: [WalkBuilder](https://docs.rs/ignore/0.4.34/ignore/struct.WalkBuilder.html) e [manifest com licença](https://docs.rs/crate/ignore/0.4.34/source/Cargo.toml);
- `petgraph`: [documentação do crate](https://docs.rs/petgraph/latest/petgraph/) e [manifest upstream consultado](https://docs.rs/crate/petgraph/latest/source/Cargo.toml).

A entrega altera somente `docs/RUST_SEARCH_GRAPH_LIBRARIES.md`. Não houve instalação, Cargo, build, teste, benchmark, edição de código/manifest/lock, commit ou push. O doc-gate e a integração permanecem com o root. As recomendações são **DIFERIR** para os três crates, por motivos independentes, e não representam verificação de runtime ou aceite de release.
