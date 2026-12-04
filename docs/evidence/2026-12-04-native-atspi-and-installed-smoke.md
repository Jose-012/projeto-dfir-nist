<!-- doc-type: evidence | status: current -->
# EVD-087 - AT-SPI da Timeline REAL e workflow do pacote extraído

> **PASS somente no escopo local das duas execuções sintéticas.** O AT-SPI percorreu 12 e 20.000 eventos com filtro, paginação, custódia e restart. O `.deb` extraído executou o workflow com recursos do próprio layout e sem overrides na shell. Aceite visual humano, aceite humano de acessibilidade, instalação normal e release continuam separados e não são promovidos.

## Identidade e ambiente

- Produto e pacote: `aef016827747f6586dd7b23b3dee78fec6e00792`, tree `755448905343bc15757f1a41f6ab01a5436473dd`. O alias de filtro está em `f54c1614b56081914f420d4e6df635400ce1e8c4` e o workflow instalado em `7fe704786ccd2751e01b9b67598b2171108fbc5f`.
- Linux x86_64, Debian 13, Xorg `:0`, AT-SPI, `bwrap --unshare-net`, sandbox `required` e sysroot GTK 3.24.49 já existente em scratch.
- Rust/Cargo 1.100.0, Node 26.13.1, pnpm 10.24.0, CPython 3.13.5 e Tauri 2.12.7. O doctor com Node 26 teve zero erros e o warning conhecido de Python 3.13.5 versus referência 3.14.6.
- Todas as raízes de dados dos runs oficiais começaram vazias. Somente fixtures sintéticas e diretórios scratch foram usados, sem `sudo`, `apt`, instalação de dependências ou relaxamento do sandbox.

## Correções encontradas pelas execuções

- `f54c161` aceita `event_id:` como alias estrutural de `event:`. A UI já apresentava essa sintaxe, mas o parser a tratava como texto livre. No job real da fixture, o Before retornou total 0, enquanto `event:4624` retornou 5.000. A regressão Rust falhou antes com exit 101 em `alias: event_id` e passou depois com exit 0. O controle headless corrigido retornou 200 eventos 4624 e total 5.000.
- `aef0168` alinha o smoke ao total do índice completo e à paginação cronológica. A antiga espera por `record:201` era inválida para o corpus ordenado por UTC. A guarda atual exige 200 referências únicas por página, conjuntos disjuntos na próxima página e restauração exata na página anterior, nova navegação, retorno à Timeline e restart.
- `7fe7047` usa os campos reais e independentes `Motivo para rejeitar` e `Evidência para confirmar`, em vez do antigo campo compartilhado de decisão.
- As 22 guardas Python passaram. Mutações isoladas com total 4.999 e com o campo antigo de decisão falharam como esperado. Nenhum timeout, assert de custódia, contenção ou persistência foi removido.

## Smoke AT-SPI da Timeline REAL

- Build debug oficial de app/engine e shell Tauri sem bundle. A fixture EVTX tem 69.632 bytes e SHA-256 `256a655a7e259908e1dfd23b914abf27b7ecb8fd98c0b3f73033336f6ed448be`. A JSONL tem 5.765.982 bytes, 20.000 registros e SHA-256 `6ae16b59587d967daddcf1daadce10339b27a178d589f2ce8f1f34c003f5fb16`.
- O run final começou em `2026-12-03T23:09:51Z` e terminou em `23:15:51Z`, exit 0 em 360,05 segundos. A importação e análise de 20.000 eventos levaram 256,543 segundos no build debug. O filtro `event_id:4624` levou 2,181 segundos e o restart restaurou o job em 35,011 segundos.
- Foram verificados 12 eventos EVTX, 20.000 eventos JSONL, 200 eventos na página e 5.000 correspondências no filtro, ausência de 4625 na página filtrada, ida/volta de páginas, custódia, auditoria e hashes.
- As duas páginas tinham 200 referências únicas e disjuntas. O restart restaurou exatamente as 200 referências iniciais. As fontes permaneceram íntegras.
- O snapshot no PID real encontrou zero sockets TCP, TCP6, UDP e UDP6. Foram validados 36 eventos de log sanitizados com modo `0600`. Não restaram processos próprios.

## Pacote Debian e workflow instalado

- `just workbench-package` terminou com exit 0 em 527,88 segundos, com Cargo offline. O `.deb` tem 17.833.628 bytes e SHA-256 `bdcc80b9602672e72f87362ceaa639d16502c76bd8cbf9d18a7f730a13fc9e88`.
- O inspetor oficial passou suas oito guardas e validou 20 entradas e seis componentes, extraindo o pacote sem instalação. O relatório tem modo `0600`. App, engine e os três notices são idênticos às origens. `ldd` não encontrou biblioteca ausente e `readelf` não encontrou RPATH/RUNPATH.
- O workflow final começou em `2026-12-04T00:09:31Z` e terminou em `00:10:55Z`, exit 0 em 83,60 segundos. Usou shell, app e engine extraídos do pacote. `installedMode=true` e `backendOverridesAbsent=true`.
- A seleção explícita de incidente e evidência executou uma análise adicional. Foram quatro jobs, duas timelines com 12 itens, `incident-list=2`, `incident-evidence=1` e `analyze=1`.
- A revisão persistiu 1 CONFIRMED, 1 REJECTED e 3 PENDING, mantidos após restart. Resposta leu 13 itens em oito domínios duas vezes, sem mutação. As cinco previews foram abertas, mascaradas e não assinadas, sem alterar exports nem auditoria de geração.
- Foram validados 42 logs sanitizados com modo `0600`, zero sockets e a raiz solicitada pelo argumento `--data-root` permaneceu vazia. Os dados reais ficaram apenas no `app_data_dir()` isolado do layout instalado.

## Gates executados

- `just doc-gate`: exit 0, 81 testes de coordenação e cinco de versões, zero warnings.
- `just verify`: exit 0, 576 testes executados e 576 aprovados, dois skipped, doctests e Clippy verdes.
- `python3 -m unittest scripts/test_tauri_native_smoke.py -v`: 22/22.
- `python3 -m unittest scripts/test_verify_deb_package.py -v`: 8/8.
- Build, inspeção, proveniência, linkage e os dois smokes têm exits e logs preservados em `native-atspi-installed/execution-exits.log`.

## Falhas preservadas e limites

- As primeiras chamadas falharam por argumentos obrigatórios do harness e pelo componente `root` ausente no sysroot. Depois ocorreram a redação antiga do resumo, o defeito real de `event_id`, a referência fixa incompatível com a ordem UTC e o campo antigo de justificativa. Cada falha foi classificada antes da correção.
- Uma sonda AT-SPI confirmou que o landmark e os botões de paginação são expostos, mas o `<span>` da faixa não aparece como nome nem texto acessível. A guarda final usa os conjuntos de eventos acessíveis, sem depender desse span.
- Uma chamada de `dfir-app --help` inicializou o log no diretório padrão antes de exibir a ajuda. Não houve leitura ou importação de dados de caso. Todas as chamadas de dados subsequentes usaram raízes explícitas em scratch.
- As capturas sintéticas ficam somente no scratch local e não foram revisadas como aceite estético ou tecnologia assistiva. Bancos, corpus, capturas e o `.deb` não entram no Git.
- Não houve novo `just workbench-verify`, E2E, supply chain, CI, push, instalação apt/nala, lintian, assinatura, updater ou release. `lintian` não estava instalado e não foi instalado implicitamente. Windows, Linux aarch64, incidente real e aceite humano permanecem fora desta evidência.

## Artefatos

`native-atspi-installed/` contém os resultados JSON, logs dos drivers e shells, gates, inspeção, linkage, controles Before/After, sonda de paginação e `execution-exits.log`. `SHA256SUMS` cobre os artefatos do diretório, exceto ele próprio. As falhas brutas intermediárias e as capturas locais permanecem no scratch da execução.
