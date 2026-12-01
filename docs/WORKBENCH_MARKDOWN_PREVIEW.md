<!-- doc-type: reference | status: current -->
# Workbench: preview Markdown de entregáveis reais

## Decisão e estado da implementação

**ADOTADO E IMPLEMENTADO:** `pulldown-cmark =0.13.6`, com `default-features = false`, em uma fatia delimitada de preview real. A necessidade foi demonstrada pela existência dos cinco entregáveis canônicos e de `service::deliverables::preview`; a visão Relatórios deixou a representação DEMO no modo real e passou a apresentar blocos estruturados sem criar outro entregável.

A recomendação inicial implementava a possibilidade prevista na ADR-0036 D-5. A dependência, os contratos e os testes estão integrados. `EVD-080` registra a clean archive, os gates de código/frontend/supply chain, a equivalência canônica e o smoke AT-SPI com os cinco documentos. Aceite visual/humano, packaging e release continuam pendentes.

## Fatos do repositório

| Item | Situação observada |
|---|---|
| Formato canônico | Cinco Markdown determinísticos: relatório forense, vulnerabilidades/ATT&CK, NIST/recomendações, hardening e criptografia |
| Artefatos associados | `caminho-critico.svg` e `manifest.json`, com hashes e IDs de resultados; assinatura destacada é fluxo separado |
| Fonte dos bytes | `render_all`/`render_with` sobre dados persistidos, com redação ligada por padrão e `generated_at` somente no manifest |
| Preview já existente | `service::deliverables::preview` coleta e renderiza sem gravar nem registrar geração na auditoria |
| CLI atual | `deliverables` grava e pode assinar; `deliverables-preview` devolve os cinco Markdown mascarados em JSON, sem escrita ou auditoria de geração |
| Shell atual | `deliverable_preview` é o décimo segundo comando Specta. O adapter tem timeout, JSON de 16 MiB para a prévia e stderr de 64 KiB |
| Frontend atual | Relatórios exige incidente e apresenta E1–E5 como blocos tipados no modo real; DEMO permanece fora dele |
| Dependência | `pulldown-cmark =0.13.6`, `default-features = false`, somente na shell, com `unicase 2.10.0` no lock |

O formato de entrega continua **Markdown + SVG + `manifest.json`**, conforme especificação, ADR-0023 e ADR-0030. O JSON entre `dfir-app` e a shell e o DTO entre Rust e React são transportes derivados e transitórios. Não serão gravados, assinados, apresentados como manifest ou usados para reconstruir outro formato de entrega.

## Fronteira adotada

### Pipeline

```text
React: incident_id + documento E1..E5
                 |
                 v
Tauri deliverable_preview(request)
                 |
                 v
backend.rs -> dfir-app deliverables-preview <incident_id>
                 |
                 v
service::deliverables::preview(..., RenderOptions::default())
                 |
                 v
Vec<RenderedDocument> em JSON, somente entre processos Rust
                 |
                 v
shell: valida limites e documento, pulldown-cmark -> blocos permitidos
                 |
                 v
Specta/React: renderiza texto e elementos locais, sem HTML do documento
```

Não há parser ou regra forense em TypeScript, leitura direta de exports pelo frontend, nova WebView, iframe, servidor HTTP, socket ou chamada ao `dfir-engine`. O preview reutiliza a mesma janela e a IPC versionada existentes.

### Extensões implementadas

1. **`dfir-app`:** adicionar `deliverables-preview <incident_id>` e `cli::headless_deliverables_preview`. A função chama o `preview` já existente com `RenderOptions::default()` e serializa somente seus cinco `RenderedDocument`, sem o SVG. Não aceita `--out`, `--sign-with` ou `--no-redaction`.
2. **Adapter da shell:** adicionar `backend::deliverable_preview`, com validação do incidente e do seletor E1..E5, desserialização estrita e um teto de resposta específico menor que o limite genérico de 64 MiB. O seletor não é um caminho de arquivo.
3. **Apresentação Rust:** adicionar um módulo pequeno na shell que seleciona um documento e converte os eventos de `pulldown-cmark` para o DTO estruturado. O Markdown cru e o SVG não atravessam a IPC Tauri.
4. **Comando Specta:** registrar `deliverable_preview` no builder atual e gerar os bindings TypeScript. A mudança de contrato e sua compatibilidade devem ser registradas pelos documentos afetados na implementação.
5. **React:** substituir somente a visão DEMO quando o modo real estiver disponível, mantendo a distinção DEMO explícita nos demais modos. A primeira fatia não gera, exporta nem assina pela UI.

### DTO derivado, sem HTML nem URL

A forma conceitual mínima é:

```text
DeliverablePreviewRequest
  incident_id: string validada
  document: E1 | E2 | E3 | E4 | E5

DeliverablePreviewDto
  incident_id: string
  redacted: true
  documents: [{ document, file_name, title, source_bytes }]
  blocks: PreviewBlock[] do documento selecionado

PreviewInline
  text: string
  code: boolean
  emphasis: boolean
  strong: boolean

PreviewBlock
  Heading { level: 1..3, inlines }
  Paragraph { inlines }
  Quote { blocks }
  List { ordered, start, items: PreviewBlock[][] }
  Table { headers: inlines[][], rows: inlines[][][] }
```

Os metadados cobrem os cinco documentos, mas somente os blocos do selecionado vão para a WebView. `source_result_ids` permanece fora desta primeira resposta, salvo necessidade de apresentação demonstrada. Não há campos `content`, `html`, `svg`, `url`, `generated_at`, assinatura ou manifest. Flags de estilo em segmentos inline evitam uma árvore recursiva mais complexa que o subconjunto atual exige.

O preview deve ser identificado como **prévia atual, mascarada, não gravada e não assinada**. Bytes e manifest de uma exportação posterior só podem ser associados à preview se uma nova geração confirmar que dados e opções continuam idênticos.

## Política de parsing, XSS e conteúdo ativo

`pulldown-cmark` é parser, não sanitizador de HTML. A segurança vem de não gerar HTML e de aceitar somente eventos necessários ao gerador canônico.

- Começar com `Options::empty()` e habilitar somente `ENABLE_TABLES`. Não habilitar smart punctuation, atributos de heading, metadata, math, wikilinks, tasklists ou extensões sem uso no canônico. A API exata deve ser confirmada na versão efetivamente pinada.
- Aceitar headings, parágrafos, citações, listas, tabelas, quebras, ênfase, strong e código inline usados pelo gerador. Rejeitar qualquer outro evento em vez de descartá-lo silenciosamente.
- **HTML bruto:** rejeitar `Html`, `InlineHtml` e `HtmlBlock`. Dados escapados por `markdown::esc`, como `\<script\>`, chegam como texto e continuam seguros quando React os renderiza como texto. Um evento HTML real indica conteúdo fora do contrato de preview e falha sem preview parcial.
- **Scripts:** nenhum script do documento é executado. Não usar `dangerouslySetInnerHTML`, `innerHTML`, `srcdoc`, `eval`, HTML serializado ou atributos de evento. A CSP atual permanece defesa em profundidade, não substituto da renderização estruturada.
- **Links:** o gerador atual não tem links intencionais. Rejeitar `Tag::Link`, sem emitir `<a>`, abrir navegador ou navegar. Se links forem introduzidos no canônico futuramente, sua política de esquema, apresentação e confirmação exige mudança e testes próprios.
- **Imagens:** rejeitar `Tag::Image`, inclusive destinos `http`, `https`, `file`, `data` e caminhos relativos. Não há fetch, decodificação, base64 ou carregamento de disco.
- **SVG:** `caminho-critico.svg` permanece artefato canônico separado e fora desta fatia. Não inserir seu XML na WebView. Uma futura visualização deve ter alternativa textual e validação própria.
- **Falhas:** erro sanitizado e específico de conteúdo não suportado, limite excedido ou backend indisponível. Não registrar Markdown, campos de evidências, stdout/stderr ou conteúdo do documento nos logs.

O escape já aplicado pelo construtor canônico continua obrigatório, mas não é a única barreira: a saída persistida e o parser devem tratar campos de evidências e mudanças futuras do gerador como não confiáveis.

## Limites e operação offline

Os valores abaixo são **limites implementados provisórios**, não resultado de benchmark production-realistic. São constantes centrais e ainda precisam de validação com documentos reais representativos antes de qualquer fechamento amplificado:

| Recurso | Teto inicial por requisição |
|---|---:|
| Cada Markdown | 1 MiB em UTF-8 |
| Soma dos cinco Markdown | 5 MiB |
| Resposta JSON do preview para a shell | 16 MiB, incluindo escapes e metadados |
| Eventos do parser no documento selecionado | 20.000 |
| Profundidade lógica aceita | 32 |
| Blocos enviados à WebView | Somente um documento, dentro dos tetos acima |

O serviço deve verificar os tamanhos antes de serializar, e o adapter deve conservar seu próprio reader limitado. A contagem de eventos e a profundidade evitam expansão do DTO. Exatamente no limite passa; um byte/evento/nível acima falha sem conteúdo parcial.

O parsing deve rodar fora do laço assíncrono de UI. O timeout do subprocesso `dfir-app` não cobre o parser executado na shell, portanto a implementação deve medir esse trecho e não alegar cancelamento eficaz apenas porque usou um timeout Tokio sobre trabalho bloqueante.

Nenhum asset novo é necessário. CSS, fontes e ícones continuam locais, sem imagens remotas, chamadas de rede ou telemetria. A dependência Rust foi pinada no manifesto e no `Cargo.lock`; metadata/tree, licenças, `cargo deny`, `cargo audit`, fetch controlado e build/teste offline são registrados nos logs e na evidência da integração, sem confundir execução da lane com clean archive final.

## Testes exigidos para aceitar a fatia

1. **Equivalência canônica:** para a mesma fixture e opções, comparar os cinco bytes de `preview` com os documentos da geração antes da escrita. Confirmar ausência de exports, manifest, assinatura e evento `DELIVERABLES_GENERATED` após o preview.
2. **Cobertura do subconjunto:** testes golden sobre os cinco documentos sintéticos reais cobrem headings, listas, citações, tabelas, ênfase, código, escapes e caracteres Bidi/invisíveis já neutralizados, sem perda silenciosa de texto.
3. **Segurança adversarial:** `<script>`, `<img onerror>`, iframe, HTML inline, `javascript:`, `data:`, `file:`, URLs remotas, imagens e construções desconhecidas falham fechado. Seus equivalentes escapados aparecem somente como texto e não criam elementos ou navegação.
4. **Limites:** testes de exatamente o teto e teto + 1 para bytes por documento, total, resposta JSON, eventos e profundidade. Incluir documento grande e tabela extensa sem crescimento ilimitado do DTO.
5. **Contrato:** IDs e E1..E5 válidos, IDs arbitrários/caminhos recusados, `deny_unknown_fields`, erros sanitizados, bindings Specta sem drift e ausência de Markdown cru/HTML/SVG/URL na resposta IPC.
6. **Frontend:** Vitest/Testing Library para blocos e erros; Playwright com IPC estruturada simulada para seleção dos cinco documentos, loading/empty/error, PT-BR/English, teclado, reflow e axe. Fixtures hostis não podem criar `script`, `img`, `iframe`, links ou requests.
7. **Nativo real:** abrir Relatórios no smoke AT-SPI, selecionar documentos de uma fixture sintética e confirmar conteúdo conhecido, redação, ausência de novos arquivos/auditoria de geração, logs sanitizados e nenhuma mudança na contenção de rede. **Executado em `EVD-080` para os cinco documentos e as pós-condições listadas, sem aceite humano.**
8. **Gates e offline:** `just workbench-check`, `just workbench-verify`, `just verify`, `just supply-chain`, `just doc-gate` e o E2E aplicável, com árvore limpa e evidências ligadas à mudança. IPC simulado não substitui o item nativo.

## Alternativas consideradas

- **Mostrar Markdown em `<pre>`:** reduz dependências e é seguro como texto React, mas preserva a sintaxe e torna as tabelas extensas menos legíveis. Não atende ao ganho pretendido de leitura estruturada.
- **Gerar HTML com `pulldown-cmark` e sanitizar:** acrescenta uma segunda fronteira de segurança e APIs perigosas sem benefício sobre blocos tipados.
- **Parser Markdown JavaScript:** amplia o grafo frontend e coloca parsing de entrada não confiável na WebView, contrário à separação atual.
- **Ler os arquivos exportados diretamente:** exigiria nova capacidade de filesystem, validação de caminhos e escolha de exports; também confundiria preview dos dados atuais com artefatos anteriormente gravados.

## Fontes e limites

Autoridade local: especificação v6.5.1, ADR-0023, ADR-0030, ADR-0036, `src/service/deliverables/`, `src/cli.rs`, `src/main.rs`, `apps/lume-workbench/src-tauri/`, `apps/lume-workbench/src/views/ReportsView.tsx` e `markdown_preview.rs`.

Contexto técnico oficial consultado em 2026-11-30, sem autoridade sobre o projeto e sem fixar versão:

- `pulldown-cmark::Options`: <https://docs.rs/pulldown-cmark/latest/pulldown_cmark/struct.Options.html>
- `pulldown-cmark::Event`: <https://docs.rs/pulldown-cmark/latest/pulldown_cmark/enum.Event.html>
- `pulldown-cmark::Tag`: <https://docs.rs/pulldown-cmark/latest/pulldown_cmark/enum.Tag.html>

A primeira URL de `Options` tentada usou `enum.Options` e retornou 404; o caminho `struct.Options` foi lido com sucesso. A avaliação inicial não executou instalação nem Cargo. A implementação posterior adotou a versão e os contratos acima, com logs preservados e evidência limpa registrada separadamente. A decisão deve ser revista se o subconjunto canônico mudar sem atualizar o parser ou se os limites não couberem nos documentos representativos sem truncamento.
