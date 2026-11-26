# 27 — Importador estruturado JSONL delimitado; CSV adiado

**What to build:** A fatia vigente é ADR-0033: envelope Lume `{timestamp,data}` e evento Windows JSON viram `NormalizedEvent` no engine isolado, com identidade pela linha física, timeline/filtros e diagnósticos explícitos. CSV, PCAP, parsers específicos de SIEM/firewall/Zeek/Wireshark e detecção automática sobre JSONL continuam fora dessa fatia.

**Blocked by:** F1-26.

**Status:** IMPLEMENTED / PENDING-HUMAN — ADR-0033 (2026-11-26) para a fatia JSONL delimitada; E2E 141/141 e gates integrados, sem aceite humano/Windows. CSV e formatos específicos permanecem DEFERRED por ADR-0025. Detecção por regras não roda automaticamente sobre JSONL.

**Origem:** RF-049, DEM-FONTE-03, DEM-FONTE-04, DEM-FONTE-05, DEM-FONTE-07

- [x] Envelope Lume e evento Windows JSON viram eventos na timeline.
- [x] Linhas inválidas aparecem com contagem, número físico e categoria sanitizada.
- [ ] Amostra de conteúdo das linhas inválidas: não implementada; diagnósticos não ecoam eventos por política de segurança.
- [x] Arquivo hostil (campos gigantes, linhas sem fim, encoding inválido) é rejeitado com limite explícito.
- [ ] CSV e mapeamentos específicos de identidade/rede permanecem adiados.
