/**
 * Dicionário canônico da interface em PT-BR.
 *
 * Este dicionário é a fonte de verdade dos textos estáticos visíveis e
 * acessíveis do workbench: shell, views, timeline, lista, inspector, diálogos,
 * notificações e labels de status e severidade.
 *
 * Regras de escopo protegidas por teste unitário:
 * - toda chave aqui existe com o mesmo nome e tipo no dicionário `en`;
 * - textos com valor dinâmico usam função de interpolação explícita;
 * - enums internos (`HIGH`, `PENDING`, `NORMALIZED`, ...) permanecem estáveis e
 *   só recebem tradução quando são label visível ao usuário;
 * - conteúdo bruto de evidência (timestamp, hash, id, comando, nome técnico e
 *   conteúdo DEMO dinâmico) permanece na língua de origem.
 */
export const ptBR = {
  documentTitle: "Lume | Workbench de análise",
  documentDescription:
    "Mockup isolado do workbench de análise forense Lume, com dados sintéticos.",
  htmlLang: "pt-BR",
  brandTagline: "DFIR WORKBENCH",

  nav: {
    overview: "Visão geral",
    evidence: "Evidências",
    timeline: "Timeline",
    detections: "Detecções",
    bookmarks: "Favoritos",
    response: "Resposta",
    reports: "Relatórios",
    audit: "Auditoria",
    moreDestinations: "Mais destinos",
    moreLabel: "Mais",
    destinations: "Destinos do workbench",
  },

  topbar: {
    realIncident: "[REAL] Importação e timeline local",
    demoIncident: "[DEMO] BEC: acesso e exfiltração",
    realIncidentMeta: "eventos no job · modo misto",
    realIncidentMetaCount: (total: number) => `${total} eventos no job · modo misto`,
    demoIncidentMeta: "Incidente sintético · 2 fontes · custódia DEMO verificada",
    realLabel: "TIMELINE REAL · MODO MISTO",
    demoLabel: "DADOS SINTÉTICOS",
    openCommands: "Abrir comandos",
    preferences: "Preferências",
  },

  navFoot: {
    realConnected: "Engine headless conectado",
    realScope: "escopo delimitado",
    demoDisconnected: "Engine desconectado",
    demoMockup: "neste mockup",
  },

  statusbar: {
    realCustody: "Custódia registrada · verificação na Auditoria",
    demoCustody: "Custódia DEMO íntegra",
    local: "Local, sem telemetria",
  },

  density: {
    compact: "Compacta",
    comfortable: "Confortável",
  },

  common: {
    close: "Fechar diálogo",
    retry: "Tentar novamente",
    applyAndClose: "Aplicar e fechar",
  },

  commands: {
    title: "Comandos do workbench",
    search: "Buscar comando",
    searchPlaceholder: "Digite para filtrar",
    toggleTheme: "Alternar tema",
    hint: "Ctrl+K abre esta paleta. Escape fecha qualquer diálogo.",
  },

  preferences: {
    title: "Preferências da interface",
    theme: "Tema",
    themeDark: "Sinal",
    themeDarkHint: "escuro",
    themeLight: "Porcelana",
    themeLightHint: "claro",
    themeGolden: "Vento Áureo",
    themeGoldenHint: "quente",
    themeContrast: "Alto contraste",
    themeHint: "Quatro leituras do mesmo sistema, com foco e estados preservados.",
    density: "Densidade",
    densityCompact: "Compacta",
    densityComfortable: "Confortável",
    densityHint: "32px para varredura ou 42px para leitura espaçada.",
    language: "Idioma",
    languagePtBr: "Português (Brasil)",
    languageEn: "English (United States)",
    languageHint:
      "Sua preferência fica salva neste navegador e vale para as próximas visitas.",
    mockupState: "Estado do mockup",
    exerciseData: "Exercitar dados",
    stateReady: "Pronto",
    stateLoading: "Carregando",
    stateEmpty: "Vazio",
    stateError: "Erro",
    mockupHint: "Controle de demonstração, não afeta uma fonte real.",
  },

  nativeErrorFallback:
    "O serviço local não concluiu a operação. Nenhum detalhe sensível foi exposto.",
  notInformed: "Não informado",

  timeline: {
    title: "Timeline de eventos",
    bookmarksTitle: "Favoritos de eventos",
    realSummary: (visible: number, total: number | null, groups: number | null) =>
      `${visible} eventos reais nesta página${total != null ? ` de ${total} no job` : ""} · filtros nesta página${groups != null ? ` · ${groups} grupos` : ""}.`,
    demoSummary: (visible: number, total: number, groups: number | null) =>
      `${visible} de ${total} eventos sintéticos, ordenados em UTC${groups != null ? ` · ${groups} grupos` : ""}.`,
    groupBursts: "Agrupar rajadas",
    ungroupBursts: "Desagrupar rajadas",
    saveView: "Salvar vista",
    exportJson: "Exportar JSON",
    filterEvents: "Filtrar eventos",
    filterPlaceholder: "event_id:4624 ou texto livre",
    severity: "Gravidade",
    severityAll: "Todas",
    channel: "Canal",
    channelAll: "Todos",
    applyFilter: "Aplicar filtro",
    savedViews: "Vistas salvas",
    savedViewsPlaceholder: "Aplicar…",
    deleteSavedView: (name: string) => `Excluir vista ${name || "selecionada"}`,
    filterErrorSuffix: "Os resultados do último filtro válido foram preservados.",
    emptyHeading: "Nenhum evento encontrado",
    emptyReal:
      "Não há eventos nesta página ou no filtro atual. Navegue entre páginas ou importe uma fonte real.",
    emptyDemo: "Ajuste ou limpe o filtro para rever os eventos DEMO.",
    clearFilter: "Limpar filtro",
    timeUtc: "Horário UTC",
    event: "Evento",
    origin: "Origem",
    description: "Descrição",
    state: "Estado",
    currentFilter: (query: string) => `Filtro atual: ${query}`,
    actions: "Ações",
    burstOpen: "Expandir",
    burstClose: "Recolher",
    burstLabel: (action: string, count: number, summary: string) =>
      `${action} rajada de ${count} eventos, ${summary}`,
    burstButton: (count: number, summary: string) =>
      `rajada de ${count} eventos, ${summary}`,
    burstRange: (start: string, end: string) => `${start}–${end}`,
    bookmarkEvent: (reference: string) => `Marcar evento ${reference}`,
    unbookmarkEvent: (reference: string) => `Remover bookmark de ${reference}`,
    paginationLabel: "Paginação da timeline real",
    previousPage: "Página anterior",
    nextPage: "Próxima página",
    pageRange: (from: number, to: number, total: number | null) =>
      `Registros ${from}–${to}${total != null ? ` de ${total}` : ""}`,
    inspectorLabel: "Inspetor do evento selecionado",
    inspectorEmptyHeading: "Nenhum evento selecionado",
    inspectorEmpty: "Importe uma fonte ou escolha um registro da página.",
    inspectorTitle: "Evento selecionado",
    deletedView: (name: string) => `Vista DEMO ${name} excluída.`,
    exportedReal: (visible: number) => `${visible} eventos reais desta página exportados.`,
    exportedDemo: (visible: number) => `${visible} eventos DEMO exportados.`,
    savedReal: "Vista real salva neste navegador.",
    savedDemo: "Vista DEMO salva neste navegador.",
    saveViewDialogTitle: "Salvar vista filtrada",
    viewName: "Nome da vista",
    viewNamePlaceholder: "Ex.: autenticação externa",
    scope: (query: string, severity: string, channel: string) =>
      `Escopo: ${query || "todos os eventos"} · ${severity} · ${channel}`,
  },

  dataState: {
    loadingHeading: "Carregando eventos",
    errorDemoHeading: "Falha ao carregar a fonte DEMO",
    errorHeading: "Falha ao carregar a fonte",
    emptyHeading: "Nenhum dado",
    loadingDemo: "Lendo a visão local sem contatar o engine.",
    loadingReal: "Lendo a visão local.",
    errorDemo: "Tente novamente para restaurar o conjunto sintético.",
    errorReal: "Tente novamente para restaurar a última fonte válida.",
    empty: "Este estado representa uma fonte sem registros.",
  },

  eventList: {
    label: "Eventos filtrados",
    ariaEvent: (summary: string, time: string, channel: string, severity: string) =>
      `${summary}, ${time} UTC, ${channel}, severidade ${severity}`,
    similarEvents: (count: number) => `${count} eventos semelhantes`,
    idRecord: (eventId: number, recordId: number) => `ID ${eventId} · #${recordId}`,
    burstLabel: (isExpanded: boolean, count: number, summary: string) =>
      `${isExpanded ? "Recolher" : "Expandir"} rajada de ${count} eventos, ${summary}`,
    bookmarkEvent: (reference: string) => `Marcar evento ${reference}`,
    unbookmarkEvent: (reference: string) => `Remover bookmark de ${reference}`,
  },

  inspector: {
    details: "Detalhes",
    fields: "Campos",
    provenance: "Proveniência",
    selectedEvent: "Evento selecionado",
    sourceRecord: "REGISTRO DE ORIGEM",
    evidence: "EVIDÊNCIA",
    normalization: "NORMALIZAÇÃO",
    copyIdentifier: "Copiar identificador do evento",
    copied: "Identificador copiado.",
    copyFailed:
      "Não foi possível copiar. Selecione o identificador e copie manualmente.",
    clipboardUnavailable: "Clipboard API indisponível",
    tabsLabel: "Detalhes do evento",
    timestamp: "Timestamp",
    eventId: "Event ID",
    channel: "Canal",
    host: "Host",
    account: "Conta",
    sourceIp: "Origem IP",
    process: "Processo",
    parser: "Parser",
    nativeParser: "dfir-engine / índice SQLite",
    notRecorded: "Não registrada",
    notRecordedProcess: "Não registrado",
    fieldsLabels: {
      description: "Descrição",
      category: "Categoria",
      originalSeverity: "Severidade original",
      originalAction: "Ação original",
      originalOutcome: "Resultado original",
      evidenceReference: "Referência da evidência",
      sourceType: "Tipo de fonte",
    },
    provenanceLabels: {
      artifact: "Artefato original",
      normalized: "Evento normalizado",
      candidates: "Candidatos relacionados",
    },
    provenanceCandidates: (count: number) =>
      `${count} hipóteses, nenhuma conclusão automática`,
    reviewCandidates: (count: number) => `Revisar ${count} candidato(s)`,
    bookmark: "Salvar evento",
    unbookmark: "Remover bookmark",
  },

  overview: {
    title: "Visão geral do incidente",
    subtitle: "Fila de revisão e próximos passos do cenário DEMO",
    pendingCandidates: "candidatos pendentes",
    normalizedEvents: "eventos normalizados",
    preservedSources: "fontes preservadas",
    reviewFirst: "Revisar primeiro",
    review: "Revisar",
    investigationState: "Estado da investigação",
    rulesWarning:
      "Regras produzem candidatos, não conclusões. Todos os números e registros nesta tela são sintéticos.",
    missingSource: "Fonte ausente: Sysmon",
    missingSourceNote: "Período não medido. Não interpretar como ausência de ataque.",
    openResponsePlan: "Abrir plano de resposta",
    candidateMeta: (ruleId: string, techniqueId: string, confidence: string) =>
      `${ruleId} · ${techniqueId} · confiança ${confidence}`,
  },

  evidence: {
    title: "Evidências e custódia",
    demoSubtitle: "Artefatos originais e eventos normalizados, todos sintéticos",
    realSubtitle: "Importação local, proveniência e análise pelo engine separado",
    artifact: "Artefato",
    format: "Formato",
    events: "Eventos",
    size: "Tamanho",
    custody: "Custódia",
    custodyRecorded: " registrada",
    custodyDemo: " DEMO",
    sha256: "SHA-256",
    manifest: "Manifesto",
    metadata: "Metadados",
    notConnected: "Importação e análise real não estão conectadas neste mockup.",
    backendMissing:
      "Backend real não configurado. A interface permanece em DEMO até que as variáveis documentadas estejam presentes.",
    realScope:
      "Escopo REAL: importação, análise, timeline e verificação de custódia na Auditoria. Demais visões continuam DEMO.",
    importTitle: "Importar e analisar arquivo local",
    importHint:
      "Use um caminho absoluto EVTX ou JSONL. O serviço preserva o original, calcula hashes e executa a análise correspondente.",
    importPath: "Caminho absoluto do arquivo",
    importPathPlaceholder: "/caminho/para/evidencia.evtx",
    declaredSource: "Origem declarada",
    declaredSourcePlaceholder: "Sistema ou área",
    providedBy: "Fornecido por",
    providedByPlaceholder: "Pessoa ou área",
    collectionMethod: "Método de coleta",
    collectionMethodPlaceholder: "Como o arquivo foi obtido e preservado",
    authorizationReference: "Referência de autorização",
    authorizationReferencePlaceholder: "Ticket, termo ou procedimento",
    containsPersonalData: "A evidência contém dados pessoais",
    importAction: "Importar e analisar",
    importing: "Importando e analisando…",
    importForm: "Importação real de evidência",
    importFailed: "A importação falhou: ",
    analysisFailed: "A evidência foi importada, mas a análise falhou: ",
    analysisDoneNoTimeline:
      "A análise foi concluída, mas a timeline não pôde ser carregada. A evidência importada foi preservada.",
    importAndAnalysisDone: (count: number) =>
      `Importação e análise reais concluídas: ${count} eventos indexados.`,
    action: "Ação",
  },

  detections: {
    title: "Detecções por regras",
    subtitle: "Confirmação humana obrigatória, nenhuma conclusão automática",
    context: (id: string, summary: string) => `Contexto: ${id} · ${summary}`,
    clearContext: "Limpar contexto",
    relatedRecords: "Registros relacionados",
    openRecord: (reference: string) => `Abrir registro ${reference}`,
    sourceEvents: (count: number) => `${count} eventos de origem`,
    rulesVersion: (version: string) => `regras ${version}`,
    limitation: "Limite",
    decisionReason: "Motivo da decisão ou rejeição",
    decisionReasonPlaceholder: "Registre a interpretação do analista",
    confirmCandidate: "Confirmar candidato",
    rejectCandidate: "Rejeitar com motivo",
    decidedRecorded: (status: string) => `Decisão DEMO registrada: ${status}.`,
    decisionMissing: "Decisão anterior sem motivo nesta sessão.",
    decisionReasonStored: (reason: string) => `Motivo: ${reason}`,
  },

  response: {
    title: "Plano de resposta",
    subtitle: "Ações, responsáveis e verificação explícita para o incidente DEMO",
    verify: "Verificar",
    state: "Estado",
    stateChanged: (id: string) =>
      `Estado DEMO de ${id} atualizado e salvo neste navegador.`,
  },

  reports: {
    title: "Relatórios e entregáveis",
    subtitle: "Pré-visualização e downloads locais de arquivos DEMO",
    warning:
      "Os arquivos baixados contêm apenas uma representação textual do registro DEMO, não documentos DOCX ou PDF reais.",
    downloadPreview: "Baixar prévia",
    downloadBody: (title: string, payload: string) =>
      `${title}\n\nDADOS SINTÉTICOS. Este arquivo é uma prévia textual, não um entregável de produção.\n\n${payload}`,
  },

  audit: {
    title: "Auditoria do incidente",
    subtitle: "Sequência de ações e hashes de demonstração",
    verifyChain: "Verificar cadeia DEMO",
    chainVerified:
      "Cadeia sintética íntegra. Isso não é uma verificação criptográfica real.",
    exportTrail: "Exportar trilha",
    realTitle: "Custódia e auditoria reais",
    realSubtitle: "Hashes, sequência e eventos persistidos pelo serviço local",
    realScope: "Dados do backend local. A verificação comprova a integridade da cadeia registrada, não a veracidade dos eventos.",
    evidenceSelector: "Evidência para custódia",
    custodyHeading: "Cadeia de custódia",
    auditHeading: "Eventos de auditoria",
    verifyRealChain: "Verificar hashes",
    verifying: "Verificando...",
    refreshing: "Atualizando...",
    refreshAudit: "Atualizar auditoria",
    exportCustody: "Exportar custódia",
    custodyIntact: (count: number) => `Cadeia íntegra: ${count} registros e âncora verificados.`,
    custodyBroken: "Falha de integridade: hashes, sequência ou âncora não correspondem ao estado registrado.",
    realChainVerified: "Verificação concluída: cadeia de custódia íntegra.",
    realChainBroken: "Verificação concluída: cadeia de custódia não íntegra.",
    custodyLoadFailed: "Falha ao verificar custódia. ",
    auditLoadFailed: "Falha ao carregar auditoria. ",
    loadingCustody: "Verificando a cadeia de custódia pelo serviço local.",
    emptyCustody: "Nenhuma entrada de custódia foi registrada para esta evidência.",
    errorCustody: "Não foi possível verificar a custódia. Tente novamente.",
    loadingAudit: "Carregando eventos de auditoria do banco local.",
    emptyAudit: "Nenhum evento de auditoria foi registrado.",
    errorAudit: "Não foi possível carregar a auditoria. Tente novamente.",
    hashAndMetadata: "Hashes e metadados",
    entryHash: "Hash da entrada",
    previousHash: "Hash anterior",
    noPreviousHash: "Sem entrada anterior",
    eventHash: "Hash do evento",
    systemActor: "serviço local",
    incident: "Incidente",
    auditLimit: (count: number) => `${count} eventos mais recentes, limitados a 200 por consulta.`,
  },

  status: {
    HIGH: "HIGH",
    MEDIUM: "MEDIUM",
    LOW: "LOW",
    INFO: "INFO",
    UNKNOWN: "UNKNOWN",
    PENDING: "PENDING",
    CONFIRMED: "CONFIRMED",
    REJECTED: "REJECTED",
    VERIFIED: "VERIFIED",
    RECORDED: "RECORDED",
    NORMALIZED: "NORMALIZED",
    PARTIAL: "PARTIAL",
    IMPORTED: "IMPORTED",
    ANALYZED: "ANALYZED",
    READY: "READY",
    OUTDATED: "OUTDATED",
    NOT_VERIFIED: "NOT_VERIFIED",
    IN_PROGRESS: "IN_PROGRESS",
    DEMO: "DEMO",
  },

  toast: {
    candidateConfirmed: "Candidato DEMO confirmado pelo analista.",
    candidateRejected: "Candidato DEMO rejeitado com motivo registrado.",
    fileGenerated: (filename: string) => `${filename} gerado localmente.`,
  },
};

/**
 * Forma do dicionário, derivada do canônico PT-BR.
 *
 * Um objeto sem `as const` já alarga cada valor string para `string`, então
 * `typeof ptBR` descreve as chaves e a natureza de cada valor (string ou
 * função de interpolação) sem prender literais em PT-BR.
 */
export type Dictionary = typeof ptBR;
