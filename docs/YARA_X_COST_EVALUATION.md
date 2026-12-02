<!-- doc-type: reference | status: current -->
# Reavaliação de custo de YARA-X e Wasmtime

## Decisão desta avaliação

**Manter YARA-X/Wasmtime e o ruleset curado na configuração atual.** Não há nesta reavaliação medição A/B de grafo isolado, clean build, tamanho de binário/pacote ou memória que sustente remoção ou substituição. Essas medições ficam **PENDING**.

A capacidade não é redundante com a detecção estruturada de EVTX: YARA-X examina bytes de qualquer evidência, inclusive texto ASCII e UTF-16LE, enquanto as regras determinísticas interpretam eventos normalizados. Remover YARA-X eliminaria essa função, não apenas uma dependência.

Este documento não altera ADR-0010, dependências, features, lockfiles, regras ou capacidade. Não recomenda mudança imediata nem transforma uma estimativa de custo em requisito.

## Papel funcional atual

Fatos confirmados em ADR-0010, `engine/Cargo.toml` e `engine/rules/dfir_mvp_ruleset.yar`:

- `YARA_SCAN` roda no `dfir-engine`, processo separado e supervisionado, sobre os bytes do arquivo original.
- O ruleset é compilado em cada processo do engine. Não existe cache entre jobs no modelo atual de uma requisição por processo.
- Há quatro regras originais e curadas: EICAR, PowerShell com comando codificado, combinação de termos de nota de resgate e referência a comandos Mimikatz.
- As regras usam combinações de literais, regex, `nocase`, `wide` e `ascii`. Isso precisa ser coberto por qualquer alternativa que alegue paridade.
- Matches preservam regra, versão, proveniência e offsets, sem expor os bytes casados. Um match é indício para revisão, não prova automática de incidente nem finding confirmado.
- YARA continua independente de `EVTX_TIMELINE` e `JSONL_TIMELINE`. Um arquivo JSONL pode ser preservado e varrido por assinatura sem ativar detecção estruturada sobre seus eventos.
- O manifest usa `yara-x` com `default-features = false` e somente `constant-folding`, `exact-atoms` e `fast-regexp`. O ruleset atual não importa módulos PE, ELF, Mach-O, .NET, hash ou math.

Na arquitetura resolvida atualmente, Wasmtime/Cranelift faz parte do mecanismo de compilação e execução das condições de YARA-X. Desabilitar módulos YARA não equivale a remover Wasmtime. Uma mudança desse mecanismo exigiria trocar de implementação ou de arquitetura, com decisão própria.

## Versões e supply chain: o que está evidenciado

| Item | Fato registrado | Limite da evidência |
|---|---|---|
| Versão resolvida | `yara-x 1.22.1`; o manifest declara a base compatível `1.20.0`. A proveniência distingue API mínima validada e versão efetiva do lock. | Não se infere custo de outra versão a partir desta tabela. |
| Wasmtime | `48.0.9`. A revisão de 2026-11-19 encontrou oito advisories em `48.0.8`, removidos pela atualização mínima para `48.0.9`. | O histórico demonstra custo recorrente de revisão, não uma vulnerabilidade vigente nesta avaliação. Nenhum novo audit foi executado nesta lane. |
| Features | A revisão histórica de `yara-x 1.20.0` reduziu o grafo total de **492 para 407 pacotes** ao desabilitar módulos não usados e suas dependências. | Medição histórica de outra árvore/versão. Não é o custo isolado atual nem deve ser reapresentada como economia ainda disponível. |
| Avisos | `bincode 2.0.1` permanece exceção informativa documentada e dependência obrigatória do YARA-X resolvido. Não há exceção de vulnerabilidade vigente registrada para YARA-X/Wasmtime. | O estado vigente depende dos gates e advisories da data correspondente; esta lane não renova `cargo audit`/`deny`. |
| Sandbox e atualização | Upgrades de YARA-X/Wasmtime exigem repetir testes do workspace, E2E e contenção, pois JIT e syscalls podem mudar. | Linux x86_64 e evidências anteriores não provam Windows ou aarch64. |

O custo de supply chain é real: advisories de Wasmtime já exigiram resposta, `bincode` precisa de justificativa recorrente e a contenção deve ser validada a cada upgrade. Isso não demonstra, sozinho, que uma alternativa tenha custo total ou risco menor.

## Tamanho e build: fatos e pendências

`EVD-083` registra um pacote Debian completo de **17.821.830 bytes**, com app, engine, frontend e demais recursos. Esse número descreve o pacote inteiro e **não isola a contribuição de YARA-X/Wasmtime**. Usá-lo como tamanho dessas dependências seria incorreto.

Não foram localizadas nem executadas medições A/B equivalentes para a configuração atual. Permanecem **PENDING**:

| Medição necessária | Método mínimo para uma comparação válida |
|---|---|
| Subgrafo exclusivo de YARA-X/Wasmtime | Grafo locked da mesma revisão, identificando pacotes alcançáveis somente por essa cadeia e separando-os de Tauri, app, protocolo e tooling. Contar também duplicidades e features. |
| Tempo de clean build | Mesma toolchain e host, cache frio controlado, repetições e comparação da mesma árvore com e sem a capacidade somente em uma branch experimental autorizada. Registrar mediana e dispersão. |
| Disco de build | Medição do mesmo target/profile após clean, sem misturar artefatos anteriores, sccache ou caches de outros workers. |
| Binários | Tamanho dos mesmos `dfir-app` e `dfir-engine`, mesmo profile/strip/toolchain, com e sem YARA-X. App e engine não podem ser agregados como se fossem o mesmo componente. |
| Pacote | Mesmo layout, recursos, compressão e notices, medindo o delta do `.deb`; o tamanho total existente é apenas baseline, não atribuição causal. |
| Memória e CPU em scan | Corpus sintético/público versionado, positivo e negativo, com sandbox `required`, registrando pico de memória, duração, tamanho e quantidade de regras/matches. |
| Custo por job | Separar compilação do ruleset e inicialização do JIT do tempo de leitura/varredura, sem propor cache antes de medir se essas etapas são relevantes. |

Não se deve criar uma meta numérica retroativa. Se um orçamento de tamanho, memória ou build for necessário, seu limite é uma decisão posterior do operador, atualmente **PENDING-HUMAN**.

## Evidência funcional disponível

A ADR-0010 registra testes positivos e negativos do ruleset, validação de texto wide/ASCII e scan real com o engine. Isso demonstra funcionamento delimitado, não utilidade forense ampla.

O adendo de 2026-11-26 registra doze requisições públicas sobre dois EVTX e representações derivadas sem match YARA, enquanto regras estruturadas produziram candidatos. Sete eventos e quatro regras não sustentam nem remoção nem uma alegação de utilidade ampla.

A interpretação correta é:

- YARA-X não substitui as regras de eventos e não demonstrou valor incremental naquele corpus pequeno;
- ausência de matches pode ser resultado correto para amostras sem os padrões procurados;
- o ruleset cobre poucos padrões e não deve ser confundido com cobertura antivírus geral;
- uma decisão de remoção exigiria corpus representativo e revisão humana do valor perdido, além do custo medido.

Avaliação funcional ampliada continua **PENDING**.

## Alternativas e custo de mudança

| Alternativa | Benefício possível | Custos, perdas e condição |
|---|---|---|
| **Manter YARA-X com features mínimas atuais** | Preserva varredura de bytes, regras curadas, testes e proveniência sem nova integração. | Mantém Wasmtime/Cranelift, revisões de advisories e custo de build ainda não isolado. É a opção recomendada agora. |
| **Atualizar YARA-X/Wasmtime sem trocar motor** | Pode incorporar correções e mudar desempenho. | Não é otimização comprovada. Exige lock, audit/deny, testes wide/ASCII/regex, sandbox e comparação de custo antes/depois. |
| **YARA C/libyara por FFI** | Pode ter grafo Rust e mecanismo de execução diferentes. | Introduz FFI/unsafe, biblioteca nativa, distribuição e compatibilidade de plataforma. Ganho de build/tamanho/memória está PENDING; não há prova de paridade nem custo total menor. |
| **CLI YARA externa** | Retiraria a biblioteca do engine. | Adiciona binário/runtime a instalar e supervisionar, contrato de saída e distribuição offline. Não elimina a superfície operacional e exigiria nova arquitetura/ADR. |
| **Matcher próprio em Rust** | Poderia reduzir dependências para os padrões atuais. | Reimplementa regex, wide/ASCII, `nocase`, condições, limites e diagnósticos. Alto risco de divergência e novo código de parsing sem necessidade demonstrada. |
| **Somente regras EVTX/normalizadas** | Reutiliza o detector existente. | Não é alternativa equivalente: não varre bytes arbitrários nem cobre o mesmo papel funcional. Seria remoção de capacidade, não substituição. |
| **Hayabusa/Sigma como substituto** | Reuso de regras de eventos e ecossistema de detecção. | Não substitui assinaturas de bytes. Hayabusa permanece rejeitado como componente pela ADR-0002; interoperabilidade de arquivos é questão separada. |

## Condições objetivas para manter ou mudar

### Manter

Manter é a decisão padrão enquanto:

1. a varredura de bytes continuar sendo uma capacidade desejada;
2. os testes funcionais, de contenção e de distribuição offline permanecerem verdes;
3. advisories forem revisados e corrigidos sem exceção de vulnerabilidade injustificada;
4. não houver medição A/B atual demonstrando violação de um orçamento explícito;
5. nenhuma alternativa demonstrar paridade funcional e menor custo total.

### Reavaliar mudança

Uma mudança só deve ser proposta quando pelo menos um gatilho concreto ocorrer:

- custo medido de build, pacote, memória ou CPU exceder um orçamento aprovado;
- advisory sem correção compatível ou risco residual não aceito;
- falha de contenção, plataforma ou distribuição que não possa ser corrigida com custo proporcional;
- valor funcional incremental insuficiente em corpus representativo, confirmado por revisão humana;
- alternativa com paridade demonstrada e menor custo total de build, runtime, supply chain e operação.

Nenhum desses gatilhos foi demonstrado nesta lane.

## Menor próximo passo

O menor próximo passo útil é **medir antes de otimizar**, sem alterar a árvore principal:

1. isolar o subgrafo exclusivo e as duplicidades na revisão atual;
2. medir clean build, disco, `dfir-engine` e `.deb` em A/B controlado;
3. medir compilação/inicialização e scan em corpus sintético/público positivo e negativo;
4. avaliar utilidade incremental com regras e amostras versionadas, sem promover matches a findings;
5. consolidar números, ambiente, comandos, exits e hashes antes de qualquer proposta de mudança.

Essas execuções ficam **PENDING** para lane/root autorizados. Não foram realizadas aqui porque esta lane é documental e proíbe Cargo pesado, builds e mudanças de dependência.

Qualquer remoção, FFI, subprocesso adicional ou substituição de motor exige ADR, threat model, testes de paridade e gates de supply chain/operação offline. Não se declara economia, regressão, equivalência, aceite ou release.

## Referências

- ADR-0010: decisão YARA-X, redução histórica de features, proveniência e limites de utilidade.
- `docs/SUPPLY_CHAIN.md`: versões resolvidas, advisories de Wasmtime e exceção informativa de bincode.
- `docs/RELEASE_GATE.md` e `EVD-083`: tamanho do pacote completo e escopo da evidência.
- `engine/Cargo.toml` e `engine/rules/dfir_mvp_ruleset.yar`: features e regras atuais.
