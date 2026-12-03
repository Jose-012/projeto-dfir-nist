---
name: Lume Workbench
description: Workbench DFIR denso, local e orientado pela cronologia e proveniência.
colors:
  dark-bg: "#131a1f"
  dark-rail: "#18242c"
  dark-panel: "#18232b"
  dark-panel-raised: "#1e2c35"
  dark-text: "#edf2f3"
  dark-muted: "#aab9bf"
  dark-accent: "#93bdeb"
  dark-accent-ink: "#0d1a26"
  dark-selected: "#253f52"
  dark-danger: "#f2a29c"
  dark-warning: "#e8c47e"
  dark-success: "#96cfaf"
  light-bg: "#f3efe7"
  light-rail: "#e6e2d9"
  light-panel: "#fcfaf5"
  light-panel-raised: "#eae7df"
  light-text: "#25312d"
  light-muted: "#53635b"
  light-accent: "#1f7770"
  light-accent-ink: "#ffffff"
  light-selected: "#d4e5df"
  light-danger: "#9c3f36"
  light-warning: "#7a5716"
  light-success: "#28684b"
  golden-bg: "#1c1a17"
  golden-rail: "#26221c"
  golden-panel: "#24211c"
  golden-text: "#f3eada"
  golden-muted: "#b7aa94"
  golden-accent: "#d7ad61"
  golden-accent-ink: "#211a10"
  golden-selected: "#453a27"
  contrast-bg: "#000000"
  contrast-rail: "#000000"
  contrast-panel: "#050505"
  contrast-text: "#ffffff"
  contrast-muted: "#ffffff"
  contrast-accent: "#ffe600"
  contrast-accent-ink: "#000000"
  contrast-selected: "#3d3400"
typography:
  title:
    fontFamily: "Source Sans 3 Variable, sans-serif"
    fontSize: "22px"
    fontWeight: 650
  body:
    fontFamily: "Source Sans 3 Variable, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  data:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
rounded:
  badge: "3px"
  control: "4px"
  button: "5px"
  overlay: "7px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-accent-ink}"
    rounded: "{rounded.button}"
    padding: "5px 12px"
    height: "34px"
  button-primary-light:
    backgroundColor: "{colors.light-accent}"
    textColor: "{colors.light-accent-ink}"
    rounded: "{rounded.button}"
    padding: "5px 12px"
    height: "34px"
---

# Design System: Lume Workbench

## Overview

**Creative North Star: "Public railway timetable for evidence"**

A cronologia é a estrutura principal. Nós e uma linha vertical discreta conectam timestamps, enquanto o inspector apresenta a rota de proveniência. Não é um mapa, um terminal ou um dashboard genérico.

Dials: **ENERGY 1 / RHYTHM 1 / MOTION 1**. O trabalho analítico longo exige calma, previsibilidade e poucos movimentos. A identidade vem da route spine, dos dados alinhados e do contraste entre observação e decisão.

Escopo: interface Tauri definitiva em `apps/lume-workbench/`, com integração real de importação, análise, timeline, verificação de custódia, auditoria, revisão de candidatos e prévia E1–E5. Resposta e Visão geral permanecem DEMO. O browser usa dados sintéticos; o adapter nativo usa serviços headless locais. Não há telemetria ou recurso externo. localStorage é restrito a preferências e identificadores de sessão, nunca a conteúdo de evidências.

## Colors

O accent sinaliza seleção, rota e ação primária em cada tema. Amber e vermelho indicam severidade. Verde marca integridade confirmada, acompanhada do resultado textual e do escopo da verificação. Todos os status usam também texto, nunca apenas cor.

- **Sinal** (`dark`): base `#131a1f`, rail `#18242c`, painel `#18232b`, texto `#edf2f3`, accent `#93bdeb`.
- **Porcelana** (`light`): base `#f3efe7`, rail `#e6e2d9`, painel `#fcfaf5`, texto `#25312d`, accent `#1f7770`.
- **Vento Áureo** (`golden`): base `#1c1a17`, rail `#26221c`, painel `#24211c`, texto `#f3eada`, accent `#d7ad61`.
- **Alto contraste** (`contrast`): base e rail `#000000`, texto e linhas `#ffffff`, accent `#ffe600`.
- Sinal reduz fadiga em baixa luz; Porcelana favorece ambientes iluminados; Vento Áureo oferece uma leitura quente; Alto contraste maximiza foco e limites. Os aliases `dark` e `light` preservam preferências anteriores.
- Cada tema define os mesmos tokens semânticos, inclusive foco, grade, seleção e `color-scheme`. Severidade mantém texto além de cor.
- Os números, hashes e eventos são fixtures rotuladas como DEMO, não claims de incidentes reais.

## Typography

**Body e títulos:** Source Sans 3 Variable, escolhida pela leitura humanista e pela densidade sem rigidez.

**Dados:** IBM Plex Mono, reservada a timestamps, IDs, comandos, hashes e medidas tabulares. Não é usada como fantasia de terminal.

Títulos usam 22px e peso 650. O corpo usa 14px; eventos em tabela usam 13px e metadados recorrentes não ficam abaixo de 12px. Ícones Lucide representam objetos ou ações relevantes, com stroke consistente e sem glyphs decorativos.

## Layout

Em 1440×960, o header mede 56px, a rail 208px, o inspector 350px e o footer 26px. A tabela possui scroll interno, sem overflow da página. A densidade compacta mede 32px por evento e a confortável usa o token de 42px.

Até 1100px, a rail passa a 64px com nomes acessíveis explícitos; a tabela é substituída por uma lista e o inspector abre como diálogo nativo. Até 640px, a rail vira bottom navigation com Visão geral, Timeline, Detecções, Resposta e Mais destinos. Em 720×900 e 390×844, não há overflow interno ou de página. Controles compactos têm pelo menos 44px e as ações do sheet permanecem alcançáveis.

A escala de espaçamento usa 4, 8, 12 e 16px. Grupos relacionados ficam próximos e zonas de trabalho são separadas por bordas e espaço, não por cartões flutuantes.

## Elevation & Depth

O plano de trabalho é plano. Hierarquia vem de fundos tonais, bordas, tipografia e seleção. Não há glow, gradientes ou sombras em cards.

- Toast (`0 10px 28px var(--shadow-color)`): separa feedback temporário do workspace.
- Diálogo (`0 20px 60px var(--shadow-color)`): eleva o foco modal acima da análise.

## Motion

A entrada de uma view usa 180ms, de 88% de opacidade, 4px de deslocamento e 1,5px de blur para o estado estável. Diálogos e toasts usam no máximo 200ms e 10px. Não há loops ou animação contínua. `prefers-reduced-motion: reduce` reduz todas as durações a 0,01ms e remove scroll animado.

## Shapes

Badges usam 3px, controles 4px, botões 5px e overlays 7px. Não há pills generalizadas, one-sided accent borders ou side stripes. A route spine é a única geometria de assinatura e representa continuidade cronológica real.

## Components

- **Timeline:** 19 eventos DEMO, filtros com prévia e diagnóstico associado, deep links reconciliados, seleção, bookmarks e exportação do conjunto visível. Favoritos REAL usa identificadores em memória por job, com recorte por página explícito e sem storage DEMO. Agrupamento de rajadas é opt-in, limitado a eventos consecutivos equivalentes a até 60s, e cada registro pode ser expandido.
- **Inspector:** Detalhes, Campos e Proveniência mantêm fonte e decisão próximas do evento, com tabs navegáveis por setas, Home e End. O record ID tem cópia assíncrona e erro honesto; no compacto, o mesmo componente aparece em um sheet nativo.
- **Painéis secundários:** agrupam um workflow por região, sem cards aninhados ou seções de preenchimento.
- **Candidatos:** exigem justificativas independentes para confirmar ou rejeitar. Status e motivo sobrevivem à navegação e ao reload neste navegador DEMO. O contexto `?event=` liga o evento ao candidato e cada `record:` retorna ao registro.
- **Saved views e preferências:** persistem localmente como demonstração. Não representam custódia ou produção.
- **Downloads:** identificam o formato real. Prévias de relatórios são texto, não DOCX/PDF disfarçados.
- **Estados:** loading, empty, filtered-empty e error têm mensagem e recuperação explícitas.

## Do's and Don'ts

### Do:

- **Do** mantenha evidência, parser e record ID ligados ao evento selecionado.
- **Do** use a route spine para continuidade, com dados técnicos alinhados e espaço para varredura.
- **Do** preserve contraste AA, foco visível, teclado, reduced motion e alvos mobile de 44px.
- **Do** identifique todo dado sintético e todo formato de exportação.

### Don't:

- **Don't** transforme o timetable em mapa, terminal ou dashboard ornamental.
- **Don't** use eyebrow, side stripe, gradiente, glass, glow ou shadow como decoração.
- **Don't** apresente candidatos como conclusões automáticas.
- **Don't** trate fixtures, hashes ou localStorage como evidência real de custódia.

## Validation evidence

Atualização de 28 de novembro de 2026:

- Build de produção, typecheck e ESLint: aprovados.
- Vitest: 23/23, incluindo filtros e agrupamento de rajadas por equivalência e intervalo.
- Playwright: 58/58 em Chromium, incluindo histórico, deep links, candidato relacionado, persistência, filtros atômicos, clipboard com falha, downloads, oito destinos, sheet, bottom navigation, saved views e tabs por teclado.
- axe-core: zero violações nas oito views em Sinal, na Timeline em Porcelana, Vento Áureo e Alto contraste, no sheet móvel e no diálogo de Preferências.
- Overflow da página em 1440×960, 720×900 e 390×844: 0px. Overflow interno da coleção em 720×900: 0px, contra 148px na baseline.
- Reduced motion: duração de entrada computada de até 0,01ms. Alvos móveis: pelo menos 44px, com opções de tema a 46px.
- Produção Chromium, amostra de 19 eventos: navegação de 86,5ms; quatro recursos e 137.024 bytes codificados; 20 filtros com média de 78,75ms incluindo automação; heap usado de 3,67MB; um long task de 65ms; zero rAF em 1s idle; console e pageerror vazios. Não é benchmark nativo nem de grande timeline.
- Aceitação estética humana, testes com tecnologia assistiva e validação nativa: **PENDING-HUMAN**.

Atualização de 2 de dezembro de 2026 (`EVD-086`):

- A remediação de FR-01 a FR-11 passou Vitest 77/77 e Playwright 101/101 na working tree e na clean archive de `1656481`. Os sete testes de regressão falharam no Before; FR-12 passou como controle positivo, sem alteração de geometria.
- Placeholders mediram 8,70:1, 5,54:1, 7,60:1 e 21,00:1 nos quatro temas após estabilização. A suíte cobre deep links, paleta, backend pendente, favoritos REAL, filtro/ARIA e alvo da Timeline; Vitest rejeita tokens CSS sem definição.
- A clean archive usou dependências locais por symlink após falha de tarball offline. Aceitação estética humana, AT-SPI/leitor de tela, validação nativa e nova instalação offline continuam **PENDING-HUMAN/PENDING**.

Atualização de 3 de dezembro de 2026 (overnight JAG-01/JAG-03/JAG-05):

- Os botões da ResponseView usam o padrão `button button-secondary`; a classe inexistente `field-button` foi removida. `UNKNOWN` mantém texto e recebe borda tracejada com `var(--muted)`, sem uma nova cor semântica.
- Uma guarda AST TypeScript rejeita classes estáticas sem regra CSS, com allowlist explícita e controles de arrays/prefixos dinâmicos. O Before independente em archive falhou em `field-button` e `severity-UNKNOWN` (exit 1, dois testes); o Before visual mostrou o botão nativo com `display: block`.
- O After root passou 81/81 Vitest e 102/102 Playwright em 4174, incluindo computed style dos botões Carregar/Retry: blockificação para `flex` dentro do grid, raio 5px, fundo transparente e Source Sans. Aceite estético humano, AT-SPI/leitor de tela e validação nativa continuam **PENDING-HUMAN/PENDING**.

## Final review captures

| Captura refinada | Arquivo | SHA-256 |
| --- | --- | --- |
| Sinal, 1440×960 | `review/refined-sinal-desktop.png` | `cb82c26e7eafef7085ae1777f1d300e6417b249877a0d7bcebd62b9145cd76e1` |
| Porcelana e bottom navigation, 390×844 | `review/refined-porcelana-phone.png` | `d6c5d452da21316b3123b71628ed4bc53f0b3974d0c1bb65ce61447bf66fce67` |
| Vento Áureo, 1440×960 | `review/refined-golden-desktop.png` | `eea61c8c853be995f6fc69158c71b635764fd4780747c5c36cc9f5bc8dbd2321` |
| Sinal e lista compacta, 720×900 | `review/refined-tablet-720.png` | `18c6e2e6cf5190c6f834c0ba46183ffaba2c5ac7a06358dda19a1316d550f338` |
| Inspector sheet, 390×844 | `review/refined-phone-sheet-390.png` | `c1b41e3593d50bedac1189c345e4063ddea4068d54ed6defdb26eb2ed8e725f8` |

Essas capturas refinam a baseline histórica, sem substituir suas evidências. Cada lote visual teve no máximo três estados antes da análise. O navegador usou o MCP local e o Chromium já instalados; nenhum recurso externo foi introduzido.
