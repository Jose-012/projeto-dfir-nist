---
name: Lume Workbench
description: Workbench DFIR denso, local e orientado pela cronologia e proveniência.
colors:
  dark-bg: "#10181f"
  dark-rail: "#16232d"
  dark-panel: "#172129"
  dark-panel-raised: "#1c2831"
  dark-text: "#e8edf0"
  dark-muted: "#a9b7c0"
  dark-accent: "#8db7e8"
  dark-accent-ink: "#0d1a26"
  dark-selected: "#233b50"
  dark-danger: "#f09b96"
  dark-warning: "#e5bd72"
  dark-success: "#8fc8a6"
  light-bg: "#edf1f3"
  light-rail: "#dbe4e9"
  light-panel: "#f8fafb"
  light-panel-raised: "#e7edf0"
  light-text: "#17232b"
  light-muted: "#4e626e"
  light-accent: "#245f91"
  light-accent-ink: "#ffffff"
  light-selected: "#d2e3f0"
  light-danger: "#a52f2b"
  light-warning: "#79520b"
  light-success: "#236c42"
typography:
  title:
    fontFamily: "Source Sans 3 Variable, sans-serif"
    fontSize: "20px"
    fontWeight: 600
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
    height: "33px"
  button-primary-light:
    backgroundColor: "{colors.light-accent}"
    textColor: "{colors.light-accent-ink}"
    rounded: "{rounded.button}"
    padding: "5px 12px"
    height: "33px"
---

# Design System: Lume Workbench

## Overview

**Creative North Star: "Public railway timetable for evidence"**

A cronologia é a estrutura principal. Nós e uma linha vertical discreta conectam timestamps, enquanto o inspector apresenta a rota de proveniência. Não é um mapa, um terminal ou um dashboard genérico.

Dials: **ENERGY 1 / RHYTHM 1 / MOTION 1**. O trabalho analítico longo exige calma, previsibilidade e poucos movimentos. A identidade vem da route spine, dos dados alinhados e do contraste entre observação e decisão.

Escopo: mockup browser implementado e revisado, com dados inteiramente sintéticos. Tauri 2 é a direção futura depois da aprovação humana. Não há backend, ingestão real, telemetria ou recurso externo. localStorage é apenas estado DEMO.

## Colors

O azul sinaliza seleção, rota e ação primária. Amber e vermelho indicam severidade. Verde marca somente o estado local DEMO da custódia. Todos os status usam também texto, nunca apenas cor.

- Escuro: base `#10181f`, rail `#16232d`, painel `#172129`, texto `#e8edf0`, accent `#8db7e8`.
- Claro: base `#edf1f3`, rail `#dbe4e9`, painel `#f8fafb`, texto `#17232b`, accent `#245f91`.
- O tema escuro reduz fadiga em longas sessões de análise. O claro oferece contraste equivalente em ambientes iluminados.
- Os números, hashes e eventos são fixtures rotuladas como DEMO, não claims de incidentes reais.

## Typography

**Body e títulos:** Source Sans 3 Variable, escolhida pela leitura humanista e pela densidade sem rigidez.

**Dados:** IBM Plex Mono, reservada a timestamps, IDs, comandos, hashes e medidas tabulares. Não é usada como fantasia de terminal.

Títulos usam 20px e peso 600. O corpo usa 14px. Eventos usam 12px. Metadados ficam em 11px, subordinados ao conteúdo principal. Ícones Lucide representam objetos ou ações relevantes, com stroke consistente e sem glyphs decorativos.

## Layout

Em 1440×960, o header mede 48px, a rail 208px, o workspace 882px, o inspector 350px e o footer 26px. A tabela possui scroll interno, sem overflow da página. A densidade compacta mede 32px por evento e a confortável usa o token de 42px.

Abaixo de 1100px, a rail passa a 64px. Abaixo de 760px, usa 48px e o inspector vai para baixo da tabela. Em 720×900, os controles têm pelo menos 44px e as linhas mobile 52px. O CTA de filtro ocupa 640px dos 640px de conteúdo disponível.

A escala de espaçamento usa 4, 8, 12 e 16px. Grupos relacionados ficam próximos e zonas de trabalho são separadas por bordas e espaço, não por cartões flutuantes.

## Elevation & Depth

O plano de trabalho é plano. Hierarquia vem de fundos tonais, bordas, tipografia e seleção. Não há glow, gradientes ou sombras em cards.

- Toast (`0 10px 28px #0006`): separa feedback temporário do workspace.
- Diálogo (`0 20px 60px #0008`): eleva o foco modal acima da análise.

## Shapes

Badges usam 3px, controles 4px, botões 5px e overlays 7px. Não há pills generalizadas, one-sided accent borders ou side stripes. A route spine é a única geometria de assinatura e representa continuidade cronológica real.

## Components

- **Timeline:** 19 eventos DEMO, filtros, seleção, bookmarks e exportação do conjunto visível. A conta detalhada fica no inspector para preservar a densidade da tabela.
- **Inspector:** Detalhes, Campos e Proveniência mantêm fonte e decisão próximas do evento. O record ID fica abaixo do heading, sem eyebrow.
- **Painéis secundários:** agrupam um workflow por região, sem cards aninhados ou seções de preenchimento.
- **Candidatos:** exigem motivo para confirmar ou rejeitar. Status e motivo sobrevivem à navegação na sessão.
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

- Build de produção, typecheck e ESLint: aprovados.
- Vitest: 20/20 testes unitários de filtros.
- Playwright: 35/35 em Chromium, incluindo oito headings, downloads, saved views, decisões, estados, foco, pressed e mobile.
- axe-core: zero violações na Timeline escura, Timeline clara e diálogo de Preferências.
- Contraste: 16 pares principais verificados por script, de 4,94:1 a 15,18:1.
- Console final: 0 erros e 0 warnings. Recursos externos observados: 0.
- Overflow da página em 1440×960 e 720×900: 0px. Controles mobile: pelo menos 44px.
- Detector Impeccable: um finding `side-tab`, corrigido pela remoção da stripe. Nenhum segundo detector foi executado.
- `FINISH_REVIEW.md`: `disposition: ship`, limitado ao mockup revisado. Aceitação humana e testes com tecnologia assistiva continuam pendentes.

## Final review captures

| Captura final | Arquivo | SHA-256 |
| --- | --- | --- |
| Escura, 1440×960 | `review/timeline-dark-desktop.png` | `7018771fa7097272c232e5dfd6a84c7fc7bbc22bf3eef40d7c2471848badf986` |
| Escura, 720×900 | `review/timeline-dark-mobile.png` | `48a889cf8e9b11eba3790338c163611d730d5ef44ec746ea9ad38dd985c99346` |
| Clara, 1440×960 | `review/timeline-light-desktop.png` | `d73587e63c6ff14e6c70bf8ae25cf93113b3a7cb757d4032192e0e7900750b06` |

Essas recapturas substituem os três checkpoints iniciais. O lote final usou no máximo duas imagens back-to-back, conforme o esclarecimento do usuário.

A revisão usou o MCP 0.0.86 já cacheado e o Chromium instalado, conectados como `playwright-local`, sem instalar pacotes ou alterar a configuração global. O browser foi fechado ao final.
