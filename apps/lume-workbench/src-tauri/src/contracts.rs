use serde::{Deserialize, Serialize};
use specta::Type;
use specta_typescript::{Number, Unknown};

pub const CONTRACT_VERSION: &str = "lume.workbench.v1";
pub const MAX_PAGE_SIZE: u16 = 200;
pub const MAX_AUDIT_LIMIT: u16 = 1000;
pub const MAX_FILTER_BYTES: usize = 4096;

// Specta overrides below describe the existing JSON Number IPC representation.
// They do not claim lossless transport for integers above 2^53-1. Rust keeps its
// integer types and validation; no global bigint-to-number cast is enabled.

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum AnalysisState {
    Idle,
    Pending,
    Running,
    Succeeded,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SourceFormat {
    Evtx,
    Jsonl,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum Severity {
    Info,
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum NormalizationStatus {
    Normalized,
    Partial,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    InvalidRequest,
    NotFound,
    Conflict,
    Timeout,
    Cancelled,
    Unavailable,
    Internal,
}

/// Public error contract. Messages must be sanitized and must not contain paths,
/// event payloads, filenames, SQL or engine stderr.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CommandError {
    pub code: ErrorCode,
    pub message: String,
    pub retryable: bool,
}

impl CommandError {
    pub(crate) fn invalid(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::InvalidRequest,
            message: message.into(),
            retryable: false,
        }
    }

    pub(crate) fn internal(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::Internal,
            message: message.into(),
            retryable: false,
        }
    }

    pub(crate) fn unavailable(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::Unavailable,
            message: message.into(),
            retryable: false,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct ImportEvidenceRequest {
    pub path: String,
    pub source: Option<String>,
    pub provided_by: Option<String>,
    pub collection_method: Option<String>,
    pub collected_at: Option<String>,
    pub authorization_reference: Option<String>,
    #[serde(default)]
    pub contains_personal_data: bool,
}

impl ImportEvidenceRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.path.is_empty() || self.path.len() > 4096 || self.path.contains('\0') {
            return Err(CommandError::invalid(
                "path must be a non-empty local path of at most 4096 bytes",
            ));
        }
        for (name, value, maximum) in [
            ("source", &self.source, 512),
            ("provided_by", &self.provided_by, 512),
            ("collection_method", &self.collection_method, 2000),
            ("collected_at", &self.collected_at, 128),
            (
                "authorization_reference",
                &self.authorization_reference,
                512,
            ),
        ] {
            if value
                .as_ref()
                .is_some_and(|text| text.len() > maximum || text.contains('\0'))
            {
                return Err(CommandError::invalid(format!(
                    "{name} exceeds its limit or contains a null byte"
                )));
            }
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AnalysisKind {
    EvtxTimeline,
    JsonlTimeline,
}

impl AnalysisKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::EvtxTimeline => "EVTX_TIMELINE",
            Self::JsonlTimeline => "JSONL_TIMELINE",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct AnalyzeEvidenceRequest {
    pub evidence_id: String,
    pub kind: AnalysisKind,
    #[specta(type = Option<Number>)]
    pub max_output_bytes: Option<u64>,
    #[specta(type = Option<Number>)]
    pub max_items: Option<u64>,
}

impl AnalyzeEvidenceRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.evidence_id.trim().is_empty() || self.evidence_id.len() > 128 {
            return Err(CommandError::invalid(
                "evidence_id must contain 1 to 128 bytes",
            ));
        }
        if self
            .max_output_bytes
            .is_some_and(|value| value == 0 || value > 268_435_456)
        {
            return Err(CommandError::invalid(
                "max_output_bytes must be between 1 and 268435456",
            ));
        }
        if self
            .max_items
            .is_some_and(|value| value == 0 || value > 100_000)
        {
            return Err(CommandError::invalid(
                "max_items must be between 1 and 100000",
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct IncidentDto {
    pub id: String,
    pub name: String,
    pub state: String,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct IncidentEvidenceRequest {
    pub incident_id: String,
}

impl IncidentEvidenceRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        validate_bounded_id(&self.incident_id, "incident_id")
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct EvidenceDto {
    pub id: String,
    pub original_filename: String,
    pub storage_reference: String,
    pub format: String,
    #[specta(type = Number)]
    pub size_bytes: u64,
    pub blake3: String,
    pub sha256: String,
    pub imported_at: String,
    pub status: String,
    pub source: String,
    pub provided_by: Option<String>,
    pub collection_method: String,
    pub collection_tool: Option<String>,
    pub collection_tool_version: Option<String>,
    pub collected_at: Option<String>,
    pub authorization_reference: Option<String>,
    pub contains_personal_data: bool,
    pub incident_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CustodyRequest {
    pub evidence_id: String,
}

impl CustodyRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.evidence_id.trim().is_empty()
            || self.evidence_id.len() > 128
            || self.evidence_id.contains('\0')
        {
            return Err(CommandError::invalid(
                "evidence_id must contain 1 to 128 bytes and no null byte",
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct AuditRequest {
    pub incident_id: Option<String>,
    pub limit: u16,
}

impl AuditRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.limit == 0 || self.limit > MAX_AUDIT_LIMIT {
            return Err(CommandError::invalid("limit must be between 1 and 1000"));
        }
        if self.incident_id.as_ref().is_some_and(|value| {
            value.trim().is_empty() || value.len() > 128 || value.contains('\0')
        }) {
            return Err(CommandError::invalid(
                "incident_id must contain 1 to 128 bytes and no null byte",
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CustodyEntryDto {
    #[specta(type = Number)]
    pub sequence: i64,
    pub entry_id: String,
    pub evidence_id: String,
    pub action: String,
    pub actor: String,
    pub timestamp: String,
    pub reason: String,
    #[specta(type = Unknown)]
    pub metadata: serde_json::Value,
    pub previous_entry_hash: Option<String>,
    pub entry_hash: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CustodyVerificationDto {
    pub evidence_id: String,
    pub intact: bool,
    pub entries: Vec<CustodyEntryDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct AuditEventDto {
    #[specta(type = Number)]
    pub sequence: i64,
    pub id: String,
    pub timestamp: String,
    pub actor_id: Option<String>,
    pub action: String,
    pub object_type: String,
    pub object_id: String,
    pub incident_id: Option<String>,
    #[specta(type = Unknown)]
    pub metadata: serde_json::Value,
    pub event_hash: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct JobWarningDto {
    pub code: String,
    #[specta(type = Number)]
    pub count: u64,
    pub sample: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct AnalyzeResponseDto {
    pub request_id: String,
    pub job_id: String,
    pub evidence_id: String,
    pub status: String,
    pub analysis_kind: String,
    pub output_reference: Option<String>,
    #[specta(type = Number)]
    pub message_count: u64,
    #[specta(type = Number)]
    pub item_count: u64,
    pub warnings: Vec<JobWarningDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct JobStatusDto {
    pub job_id: String,
    pub request_id: String,
    pub evidence_id: String,
    pub status: String,
    pub kind: String,
    #[specta(type = Number)]
    pub message_count: u64,
    #[specta(type = Number)]
    pub item_count: u64,
    pub output_reference: Option<String>,
    pub error_code: Option<String>,
    pub error_message: Option<String>,
    pub created_at: String,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
    #[specta(type = Number)]
    pub warning_count: u64,
    pub warnings: Vec<JobWarningDto>,
    pub cancellation_requested_at: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct WorkbenchStatusDto {
    pub contract: String,
    pub backend_available: bool,
    pub mode: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct TimelinePageRequest {
    pub job_id: String,
    #[specta(type = Number)]
    pub offset: u64,
    pub limit: u16,
    pub filter: Option<String>,
}

impl TimelinePageRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.job_id.trim().is_empty() || self.job_id.len() > 128 {
            return Err(CommandError::invalid("job_id must contain 1 to 128 bytes"));
        }
        if self.limit == 0 || self.limit > MAX_PAGE_SIZE {
            return Err(CommandError::invalid("limit must be between 1 and 200"));
        }
        if self
            .filter
            .as_ref()
            .is_some_and(|value| value.len() > MAX_FILTER_BYTES)
        {
            return Err(CommandError::invalid("filter must not exceed 4096 bytes"));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct TimelineEventDto {
    pub id: String,
    pub timestamp: String,
    pub title: String,
    pub description: String,
    pub category: String,
    pub severity: String,
    pub event_id: Option<String>,
    pub provider: Option<String>,
    pub channel: Option<String>,
    pub evidence_id: Option<String>,
    pub raw_reference: Option<String>,
    pub record_id: Option<String>,
    pub host: Option<String>,
    pub user: Option<String>,
    pub src_ip: Option<String>,
    pub dst_ip: Option<String>,
    pub process: Option<String>,
    pub action: Option<String>,
    pub outcome: Option<String>,
    pub source_type: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct TimelinePageDto {
    pub job: JobStatusDto,
    #[specta(type = Number)]
    pub offset: u64,
    #[specta(type = Option<Number>)]
    pub total: Option<u64>,
    pub events: Vec<TimelineEventDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CandidateDecisionRequest {
    pub candidate_id: String,
    /// Required only to confirm; a rejection stays decided by the analyst's
    /// reason and does not reference an incident.
    pub incident_id: Option<String>,
    /// Mandatory for both decisions and preserved by the headless service.
    pub reason: String,
}

impl CandidateDecisionRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        validate_bounded_id(&self.candidate_id, "candidate_id")?;
        if self
            .incident_id
            .as_ref()
            .is_some_and(|value| validate_bounded_id(value, "incident_id").is_err())
        {
            return Err(CommandError::invalid(
                "incident_id must contain 1 to 128 bytes and no null byte",
            ));
        }
        let reason = self.reason.trim();
        if reason.len() < 3 || reason.len() > 4000 {
            return Err(CommandError::invalid("reason must contain 3 to 4000 bytes"));
        }
        Ok(())
    }

    /// Confirmation is the only decision that creates forensically relevant
    /// records, so it must name the incident that receives them.
    pub fn incident_for_confirm(&self) -> Result<&str, CommandError> {
        let incident = self
            .incident_id
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| {
                CommandError::invalid("incident_id is required to confirm a detection candidate")
            })?;
        validate_bounded_id(incident, "incident_id")?;
        Ok(incident)
    }
}

/// Candidato de detecção como o painel o recebe. Nenhum campo carrega conteúdo de
/// evento: só identificadores, referências lógicas e a classificação da regra.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct DetectionCandidateDto {
    pub id: String,
    pub evidence_id: String,
    pub job_id: String,
    pub candidate_key: String,
    pub created_at: String,
    pub rule_id: String,
    pub rule_version: String,
    pub rule_set_version: String,
    pub title: String,
    pub description: String,
    pub tactic: String,
    pub technique_id: String,
    pub sub_technique_id: Option<String>,
    pub severity: String,
    pub confidence: String,
    pub aggregation: String,
    #[specta(type = Number)]
    pub event_count: u64,
    pub first_seen: String,
    pub last_seen: String,
    pub event_refs: Vec<String>,
    pub refs_truncated: bool,
    pub host: Option<String>,
    pub user: Option<String>,
    pub src_ip: Option<String>,
    pub iocs: Vec<CandidateIocDto>,
    pub limitations: String,
    pub status: String,
    pub decided_at: Option<String>,
    pub decision_note: Option<String>,
    pub incident_id: Option<String>,
    pub attack_mapping_id: Option<String>,
    pub finding_id: Option<String>,
}

/// IOC encontrado por uma regra num evento que disparou o candidato.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CandidateIocDto {
    pub ioc_type: String,
    pub value: String,
    pub event_ref: String,
}

/// O que a confirmação criou no incidente.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CandidateConfirmOutcomeDto {
    pub candidate_id: String,
    pub incident_id: String,
    pub attack_mapping_id: String,
    pub finding_id: String,
    pub ioc_ids: Vec<String>,
}

/// Resultado da rejeição: o candidato fica REJECTED e nada mais é criado.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CandidateRejectOutcomeDto {
    pub candidate_id: String,
    pub status: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct CandidateListRequest {
    pub evidence_id: String,
}

impl CandidateListRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        validate_bounded_id(&self.evidence_id, "evidence_id")
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DeliverableDocumentId {
    E1,
    E2,
    E3,
    E4,
    E5,
}

impl DeliverableDocumentId {
    pub const ALL: [Self; 5] = [Self::E1, Self::E2, Self::E3, Self::E4, Self::E5];

    pub fn file_name(self) -> &'static str {
        match self {
            Self::E1 => "01-relatorio-forense.md",
            Self::E2 => "02-vulnerabilidades-attack.md",
            Self::E3 => "03-nist-recomendacoes.md",
            Self::E4 => "04-hardening.md",
            Self::E5 => "05-criptografia.md",
        }
    }

    pub(crate) fn from_file_name(value: &str) -> Option<Self> {
        Self::ALL
            .into_iter()
            .find(|document| document.file_name() == value)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct DeliverablePreviewRequest {
    pub incident_id: String,
    pub document: DeliverableDocumentId,
}

impl DeliverablePreviewRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        let id = self.incident_id.trim();
        let safe = !id.is_empty()
            && id.len() <= 64
            && id.chars().all(|character| {
                character.is_ascii_alphanumeric() || character == '-' || character == '_'
            });
        if safe {
            Ok(())
        } else {
            Err(CommandError::invalid(
                "incident_id must contain 1 to 64 safe identifier bytes",
            ))
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type)]
pub struct DeliverablePreviewDocumentDto {
    pub document: DeliverableDocumentId,
    pub file_name: String,
    pub title: String,
    #[specta(type = Number)]
    pub source_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type)]
pub struct PreviewInlineDto {
    pub text: String,
    pub code: bool,
    pub emphasis: bool,
    pub strong: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum PreviewBlockDto {
    Heading {
        level: u8,
        inlines: Vec<PreviewInlineDto>,
    },
    Paragraph {
        inlines: Vec<PreviewInlineDto>,
    },
    Quote {
        blocks: Vec<PreviewBlockDto>,
    },
    List {
        ordered: bool,
        #[specta(type = Number)]
        start: u64,
        items: Vec<Vec<PreviewBlockDto>>,
    },
    Table {
        headers: Vec<Vec<PreviewInlineDto>>,
        rows: Vec<Vec<Vec<PreviewInlineDto>>>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type)]
pub struct DeliverablePreviewDto {
    pub incident_id: String,
    pub redacted: bool,
    pub documents: Vec<DeliverablePreviewDocumentDto>,
    pub blocks: Vec<PreviewBlockDto>,
}

/// Shared bound used by every identifier crossing this boundary: a bounded byte
/// length and no null byte, reported without ever echoing the rejected value.
fn validate_bounded_id(value: &str, name: &str) -> Result<(), CommandError> {
    if value.trim().is_empty() || value.len() > 128 || value.contains('\0') {
        return Err(CommandError::invalid(format!(
            "{name} must contain 1 to 128 bytes and no null byte"
        )));
    }
    Ok(())
}

// ---------------------------------------------------------------------
// Response plan (F1-29, RF-052)
// ---------------------------------------------------------------------

/// Bound on every plan text crossing to the WebView. Domain vocabulary is
/// intentionally shorter, so these ceilings only bound untrusted storage.
const MAX_PLAN_TEXT_BYTES: usize = 4096;
pub(crate) const MAX_PLAN_LIST_ITEMS: usize = 256;
pub(crate) const MAX_PLAN_ITEM_COUNT: usize = 512;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct ResponsePlanRequest {
    pub incident_id: String,
}

impl ResponsePlanRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        validate_bounded_id(&self.incident_id, "incident_id")
    }
}

/// One current plan item as the response view receives it.
/// Every field is copied from the stored payload under a known key, in a valid
/// bound; nothing arbitrary or nested is forwarded. A missing vocabulary key is
/// an internal failure, never a silent default.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct ResponsePlanItemDto {
    pub id: String,
    pub domain: String,
    pub domain_label: String,
    pub priority: String,
    pub phase: String,
    pub effort: String,
    pub cost_class: String,
    pub support_kind: String,
    pub title: String,
    pub rationale: String,
    pub precondition: String,
    pub postcondition: String,
    pub verification: String,
    pub framework_reference: Option<String>,
    pub regulatory_reference: Option<String>,
    pub source: Option<String>,
    pub confidence: Option<String>,
    pub finding_ids: Vec<String>,
    pub nist_subcategory_ids: Vec<String>,
    pub depends_on: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct ResponsePlanCoverageDto {
    pub domain: String,
    pub label: String,
    #[specta(type = Number)]
    pub items: usize,
    #[specta(type = Number)]
    pub general_items: usize,
}

/// The response plan of one incident: items plus per-domain coverage.
/// There is no decision, state or execution field, because the workbench
/// neither decides nor executes actions for a plan item.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(deny_unknown_fields)]
pub struct ResponsePlanDto {
    pub incident_id: String,
    pub items: Vec<ResponsePlanItemDto>,
    pub coverage: Vec<ResponsePlanCoverageDto>,
}

fn plan_text<'a>(
    payload: &'a serde_json::Value,
    key: &str,
    what: &'static str,
) -> Result<&'a str, CommandError> {
    payload
        .get(key)
        .and_then(serde_json::Value::as_str)
        .filter(|value| !value.is_empty() && value.len() <= MAX_PLAN_TEXT_BYTES)
        .ok_or_else(|| {
            CommandError::internal(format!(
                "local service returned a plan item without a valid {what}"
            ))
        })
}

fn plan_optional_text(
    payload: &serde_json::Value,
    key: &str,
) -> Result<Option<String>, CommandError> {
    match payload.get(key) {
        None => Ok(None),
        Some(serde_json::Value::Null) => Ok(None),
        Some(value) => {
            let text = value
                .as_str()
                .map(str::trim)
                .filter(|text| !text.is_empty() && text.len() <= MAX_PLAN_TEXT_BYTES)
                .ok_or_else(|| {
                    CommandError::internal(format!(
                        "local service returned a plan item with an invalid {key}"
                    ))
                })?;
            Ok(Some(text.to_string()))
        }
    }
}

fn plan_ids(payload: &serde_json::Value, key: &str) -> Result<Vec<String>, CommandError> {
    let Some(value) = payload.get(key) else {
        return Ok(Vec::new());
    };
    let entries = value.as_array().ok_or_else(|| {
        CommandError::internal(format!(
            "local service returned {key} as something other than a list"
        ))
    })?;
    if entries.len() > MAX_PLAN_LIST_ITEMS {
        return Err(CommandError::unavailable(
            "plan item list exceeds its safety limit",
        ));
    }
    entries
        .iter()
        .map(|entry| {
            entry
                .as_str()
                .map(str::trim)
                .filter(|text| !text.is_empty() && text.len() <= 128 && !text.contains('\0'))
                .map(str::to_string)
                .ok_or_else(|| {
                    CommandError::internal(format!("local service returned an invalid {key} entry"))
                })
        })
        .collect()
}

/// Domain of a stored plan item. The service already validates the vocabulary
/// in `service::plan`; a second unknown value here is an internal failure.
pub(crate) fn response_plan_payload_domain(
    payload: &serde_json::Value,
) -> Result<&str, CommandError> {
    let domain = plan_text(payload, "domain", "domain")?;
    if !matches!(
        domain,
        "OS_HARDENING"
            | "REDE_DISPOSITIVOS"
            | "AUTENTICACAO_ACESSO"
            | "MONITORAMENTO"
            | "CRIPTO_REPOUSO"
            | "CRIPTO_TRANSITO"
            | "GESTAO_CHAVES"
            | "POLITICA_IR"
    ) {
        return Err(CommandError::internal(
            "local service returned an unknown plan domain",
        ));
    }
    Ok(domain)
}

/// Copies the known, bounded keys of one stored plan item into the IPC DTO.
/// A missing required key fails closed: no default value is invented, because
/// a silently defaulted plan item would read as verified content.
pub(crate) fn response_plan_item_from_payload(
    payload: serde_json::Value,
    id: String,
    domain_label: &str,
) -> Result<ResponsePlanItemDto, CommandError> {
    if id.is_empty() || id.len() > 128 {
        return Err(CommandError::internal(
            "local service returned a plan item without a valid id",
        ));
    }
    let support_kind = plan_text(&payload, "support_kind", "support kind").map(str::to_string)?;
    if !matches!(
        support_kind.as_str(),
        "FINDING_BACKED" | "GENERAL_RECOMMENDATION"
    ) {
        return Err(CommandError::internal(
            "local service returned an unknown plan support kind",
        ));
    }
    let source = plan_optional_text(&payload, "source")?;
    if source.as_deref().is_some_and(|value| {
        !matches!(
            value,
            "OBSERVED" | "INFERRED" | "NOT_VERIFIED" | "RECOMMENDED"
        )
    }) {
        return Err(CommandError::internal(
            "local service returned an unknown plan source",
        ));
    }
    let confidence = plan_optional_text(&payload, "confidence")?;
    if confidence
        .as_deref()
        .is_some_and(|value| !matches!(value, "LOW" | "MEDIUM" | "HIGH" | "CONFIRMED"))
    {
        return Err(CommandError::internal(
            "local service returned an unknown plan confidence",
        ));
    }
    let priority = plan_text(&payload, "priority", "priority")?;
    if !matches!(priority, "P1" | "P2" | "P3") {
        return Err(CommandError::internal(
            "local service returned an unknown plan priority",
        ));
    }
    let phase = plan_text(&payload, "phase", "phase")?;
    if !matches!(phase, "IMMEDIATE" | "SHORT_TERM" | "STRATEGIC") {
        return Err(CommandError::internal(
            "local service returned an unknown plan phase",
        ));
    }
    let effort = plan_text(&payload, "effort", "effort")?;
    if !matches!(effort, "S" | "M" | "L") {
        return Err(CommandError::internal(
            "local service returned an unknown plan effort",
        ));
    }
    let cost_class = plan_text(&payload, "cost_class", "cost class")?;
    if !matches!(cost_class, "NONE" | "LOW" | "MEDIUM" | "HIGH") {
        return Err(CommandError::internal(
            "local service returned an unknown plan cost class",
        ));
    }
    Ok(ResponsePlanItemDto {
        id,
        domain: response_plan_payload_domain(&payload)?.to_string(),
        domain_label: domain_label.to_string(),
        priority: priority.to_string(),
        phase: phase.to_string(),
        effort: effort.to_string(),
        cost_class: cost_class.to_string(),
        support_kind,
        title: plan_text(&payload, "title", "title").map(str::to_string)?,
        rationale: plan_text(&payload, "rationale", "rationale").map(str::to_string)?,
        precondition: plan_text(&payload, "precondition", "precondition").map(str::to_string)?,
        postcondition: plan_text(&payload, "postcondition", "postcondition").map(str::to_string)?,
        verification: plan_text(&payload, "verification", "verification").map(str::to_string)?,
        framework_reference: plan_optional_text(&payload, "framework_reference")?,
        regulatory_reference: plan_optional_text(&payload, "regulatory_reference")?,
        source,
        confidence,
        finding_ids: plan_ids(&payload, "finding_ids")?,
        nist_subcategory_ids: plan_ids(&payload, "nist_subcategories")?,
        depends_on: plan_ids(&payload, "depends_on")?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(limit: u16) -> TimelinePageRequest {
        TimelinePageRequest {
            job_id: "job-demo".into(),
            offset: 0,
            limit,
            filter: Some("event_id:4624".into()),
        }
    }

    #[test]
    fn page_request_enforces_bounded_limits() {
        assert!(request(1).validate().is_ok());
        assert!(request(200).validate().is_ok());
        assert_eq!(
            request(0).validate().unwrap_err().code,
            ErrorCode::InvalidRequest
        );
        assert_eq!(
            request(201).validate().unwrap_err().code,
            ErrorCode::InvalidRequest
        );
    }

    #[test]
    fn page_request_rejects_unknown_fields_and_oversized_filters() {
        let json = r#"{"job_id":"job-demo","offset":0,"limit":20,"filter":null,"path":"/private"}"#;
        assert!(serde_json::from_str::<TimelinePageRequest>(json).is_err());
        let mut oversized = request(20);
        oversized.filter = Some("x".repeat(MAX_FILTER_BYTES + 1));
        assert!(oversized.validate().is_err());
    }

    #[test]
    fn candidate_decision_requires_explicit_reason() {
        let mut decision = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: Some("incident-demo".into()),
            reason: "  ".into(),
        };
        assert!(decision.validate().is_err());
        decision.reason = "Reviewed against the incident scope".into();
        assert!(decision.validate().is_ok());

        // Rejection: reason is mandatory, incident is not.
        let rejection = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: None,
            reason: "Correlated activity already recorded".into(),
        };
        assert!(rejection.validate().is_ok());
        assert!(rejection.incident_for_confirm().is_err());

        // Confirmation: the incident that receives the records must be present.
        let mut confirmation = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: None,
            reason: "Reviewed against the incident scope".into(),
        };
        assert!(confirmation.validate().is_ok());
        assert_eq!(
            confirmation.incident_for_confirm().unwrap_err().code,
            ErrorCode::InvalidRequest
        );
        confirmation.incident_id = Some("  ".into());
        assert!(confirmation.incident_for_confirm().is_err());
        confirmation.incident_id = Some(" incident-demo ".into());
        assert_eq!(
            confirmation.incident_for_confirm().unwrap(),
            "incident-demo"
        );
    }

    #[test]
    fn candidate_decision_rejects_unbounded_or_nul_identifiers() {
        let oversized = CandidateDecisionRequest {
            candidate_id: "c".repeat(129),
            incident_id: Some("incident-demo".into()),
            reason: "Reviewed against the incident scope".into(),
        };
        let decision_error = oversized.validate().unwrap_err();
        assert_eq!(decision_error.code, ErrorCode::InvalidRequest);
        assert_eq!(
            decision_error.message,
            "candidate_id must contain 1 to 128 bytes and no null byte"
        );
        assert!(
            !decision_error
                .message
                .contains(oversized.candidate_id.as_str())
        );

        let nul = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: Some("incident\0-demo".into()),
            reason: "Reviewed against the incident scope".into(),
        };
        assert!(nul.validate().is_err());
        assert!(nul.incident_for_confirm().is_err());
    }

    #[test]
    fn candidate_list_request_bounds_the_evidence_identifier() {
        let request = CandidateListRequest {
            evidence_id: "ev-demo".into(),
        };
        assert!(request.validate().is_ok());
        let empty = CandidateListRequest {
            evidence_id: "  ".into(),
        };
        assert_eq!(
            empty.validate().unwrap_err().message,
            "evidence_id must contain 1 to 128 bytes and no null byte"
        );
        let oversized = CandidateListRequest {
            evidence_id: "e".repeat(129),
        };
        assert!(oversized.validate().is_err());
        assert!(
            serde_json::from_str::<CandidateListRequest>(
                r#"{"evidence_id":"ev-demo","path":"/private"}"#
            )
            .is_err()
        );
    }

    #[test]
    fn response_plan_dto_roundtrip_rejects_unknown_fields() {
        let plan = ResponsePlanDto {
            incident_id: "incident-demo".into(),
            items: vec![ResponsePlanItemDto {
                id: "pl-00000001".into(),
                domain: "OS_HARDENING".into(),
                domain_label: "Hardening de SO e servidores".into(),
                priority: "P1".into(),
                phase: "IMMEDIATE".into(),
                effort: "S".into(),
                cost_class: "LOW".into(),
                support_kind: "FINDING_BACKED".into(),
                title: "Isolar estação afetada".into(),
                rationale: "Movimento lateral observado".into(),
                precondition: "Acesso administrativo ao console".into(),
                postcondition: "Estação isolada da rede produtiva".into(),
                verification: "Confirmar que a estação não responde no segmento".into(),
                framework_reference: None,
                regulatory_reference: None,
                source: Some("OBSERVED".into()),
                confidence: Some("MEDIUM".into()),
                finding_ids: vec!["finding-demo".into()],
                nist_subcategory_ids: vec!["DE.CM-01".into()],
                depends_on: vec![],
            }],
            coverage: vec![ResponsePlanCoverageDto {
                domain: "OS_HARDENING".into(),
                label: "Hardening de SO e servidores".into(),
                items: 1,
                general_items: 0,
            }],
        };
        let json = serde_json::to_string(&plan).expect("serialize plan");
        let back: ResponsePlanDto = serde_json::from_str(&json).expect("roundtrip plan");
        assert_eq!(back, plan);
        // The DTO never carries arbitrary payloads, decisions or execution state.
        for forbidden in ["payload", "metadata", "provenance", "status", "executed"] {
            assert!(!json.contains(forbidden), "leaked {forbidden}");
        }
        assert!(
            serde_json::from_str::<ResponsePlanDto>(
                r#"{"incident_id":"i","items":[],"coverage":[],"payload":{}}"#
            )
            .is_err()
        );
        assert!(
            serde_json::from_str::<ResponsePlanItemDto>(
                r#"{"id":"pl-1","domain":"endpoints","payload":{}}"#
            )
            .is_err()
        );
    }

    #[test]
    fn response_plan_request_bounds_the_incident_identifier() {
        let request = ResponsePlanRequest {
            incident_id: "incident-demo".into(),
        };
        assert!(request.validate().is_ok());
        let blank = ResponsePlanRequest {
            incident_id: "   ".into(),
        };
        assert_eq!(
            blank.validate().unwrap_err().message,
            "incident_id must contain 1 to 128 bytes and no null byte"
        );
        assert!(
            serde_json::from_str::<ResponsePlanRequest>(r#"{"incident_id":"i","extra":true}"#)
                .is_err()
        );
    }

    fn plan_payload() -> serde_json::Value {
        serde_json::json!({
            "id": "pl-00000001",
            "domain": "OS_HARDENING",
            "title": "Isolar estação afetada",
            "rationale": "Movimento lateral observado",
            "priority": "P1",
            "effort": "S",
            "cost_class": "LOW",
            "phase": "IMMEDIATE",
            "precondition": "Acesso administrativo ao console",
            "postcondition": "Estação isolada da rede produtiva",
            "verification": "Confirmar que a estação não responde no segmento",
            "support_kind": "FINDING_BACKED",
            "source": "OBSERVED",
            "confidence": "MEDIUM",
            "finding_ids": ["finding-demo"],
            "nist_subcategories": ["DE.CM-01"],
            "depends_on": []
        })
    }

    #[test]
    fn response_plan_item_copies_only_known_keys() {
        let payload = plan_payload();
        let item = response_plan_item_from_payload(
            payload,
            "pl-00000001".into(),
            "Hardening de SO e servidores",
        )
        .expect("known payload");
        assert_eq!(item.domain_label, "Hardening de SO e servidores");
        assert_eq!(item.finding_ids, ["finding-demo"]);
        assert_eq!(item.nist_subcategory_ids, ["DE.CM-01"]);
        assert_eq!(item.source.as_deref(), Some("OBSERVED"));
        let json = serde_json::to_string(&item).expect("serialize item");
        // A payload key outside the DTO never crosses the boundary.
        assert!(!json.contains("payload"), "plan payload leaked");
    }

    #[test]
    fn response_plan_item_fails_closed_on_unknown_vocabulary() {
        for (key, invalid) in [
            ("priority", "MEGA"),
            ("phase", "CONTAINMENT"),
            ("effort", "XL"),
            ("cost_class", "FREE"),
            ("domain", "endpoints"),
        ] {
            let mut payload = plan_payload();
            payload[key] = serde_json::json!(invalid);
            assert!(
                response_plan_item_from_payload(payload, "pl-1".into(), "Label").is_err(),
                "unknown {key} must fail closed"
            );
        }

        let mut payload = plan_payload();
        payload["support_kind"] = serde_json::json!("OPINION");
        assert!(response_plan_item_from_payload(payload.clone(), "pl-1".into(), "Label").is_err());

        payload = plan_payload();
        payload["confidence"] = serde_json::json!("CRITICA");
        assert!(response_plan_item_from_payload(payload.clone(), "pl-1".into(), "Label").is_err());

        payload = plan_payload();
        payload["source"] = serde_json::json!("GUESSED");
        assert!(response_plan_item_from_payload(payload.clone(), "pl-1".into(), "Label").is_err());

        // A missing required key is an internal failure, never a default.
        let mut payload = plan_payload();
        payload.as_object_mut().unwrap().remove("verification");
        assert!(response_plan_item_from_payload(payload, "pl-1".into(), "Label").is_err());

        // The payload can hold unknown extra keys; they never reach the DTO.
        let mut payload = plan_payload();
        payload["notes"] = serde_json::json!("not part of the contract");
        let item = response_plan_item_from_payload(payload, "pl-1".into(), "Label")
            .expect("extra payload keys are dropped");
        assert_eq!(item.id, "pl-1");
    }

    #[test]
    fn response_plan_domain_missing_fails_closed() {
        let mut payload = plan_payload();
        payload.as_object_mut().unwrap().remove("domain");
        assert!(response_plan_payload_domain(&payload).is_err());
    }

    #[test]
    fn candidate_dto_roundtrip_rejects_unknown_fields() {
        let candidate = DetectionCandidateDto {
            id: "cand-demo".into(),
            evidence_id: "evidence/ev-demo.evtx".into(),
            job_id: "job-demo".into(),
            candidate_key: "rule:v1:group".into(),
            created_at: "2026-11-18T10:36:17Z".into(),
            rule_id: "EVTX_DETECTION".into(),
            rule_version: "1".into(),
            rule_set_version: "demo".into(),
            title: "Suspicious process execution".into(),
            description: "Synthetic description".into(),
            tactic: "execution".into(),
            technique_id: "T1059".into(),
            sub_technique_id: None,
            severity: "medium".into(),
            confidence: "medium".into(),
            aggregation: "grouped".into(),
            event_count: 3,
            first_seen: "2026-11-18T10:36:17Z".into(),
            last_seen: "2026-11-18T10:41:02Z".into(),
            event_refs: vec!["record:420".into()],
            refs_truncated: false,
            host: Some("WS-DEMO".into()),
            user: Some("analyst".into()),
            src_ip: Some("10.0.0.4".into()),
            iocs: vec![CandidateIocDto {
                ioc_type: "IP".into(),
                value: "10.0.0.4".into(),
                event_ref: "record:420".into(),
            }],
            limitations: "no telemetry for process lineage".into(),
            status: "PENDING".into(),
            decided_at: None,
            decision_note: None,
            incident_id: None,
            attack_mapping_id: None,
            finding_id: None,
        };
        let json = serde_json::to_string(&candidate).expect("serialize");
        // The u64 counter stays a JSON number across the IPC boundary.
        assert!(json.contains("\"event_count\":3"));
        assert_eq!(
            serde_json::from_str::<DetectionCandidateDto>(&json).expect("roundtrip"),
            candidate
        );
        assert!(
            serde_json::from_str::<DetectionCandidateDto>(&format!(
                "{}{}",
                &json[..json.len() - 1],
                ",\"raw\":{}}"
            ))
            .is_err()
        );

        let confirm = CandidateConfirmOutcomeDto {
            candidate_id: "cand-demo".into(),
            incident_id: "incident-demo".into(),
            attack_mapping_id: "map-1".into(),
            finding_id: "finding-1".into(),
            ioc_ids: vec!["ioc-1".into()],
        };
        let confirm_json = serde_json::to_string(&confirm).expect("serialize");
        assert_eq!(
            serde_json::from_str::<CandidateConfirmOutcomeDto>(&confirm_json).expect("roundtrip"),
            confirm
        );
        let reject = CandidateRejectOutcomeDto {
            candidate_id: "cand-demo".into(),
            status: "REJECTED".into(),
        };
        let reject_json = serde_json::to_string(&reject).expect("serialize");
        assert_eq!(
            serde_json::from_str::<CandidateRejectOutcomeDto>(&reject_json).expect("roundtrip"),
            reject
        );
    }

    #[test]
    fn custody_and_audit_requests_enforce_bounds_and_reject_unknown_fields() {
        let custody = CustodyRequest {
            evidence_id: "ev-demo".into(),
        };
        assert!(custody.validate().is_ok());
        let invalid = CustodyRequest {
            evidence_id: " ".into(),
        };
        assert_eq!(
            invalid.validate().unwrap_err().code,
            ErrorCode::InvalidRequest
        );
        assert!(
            serde_json::from_str::<CustodyRequest>(
                r#"{"evidence_id":"ev-demo","path":"/private"}"#
            )
            .is_err()
        );

        let audit = AuditRequest {
            incident_id: Some("incident-demo".into()),
            limit: 200,
        };
        assert!(audit.validate().is_ok());
        assert!(
            AuditRequest {
                incident_id: None,
                limit: 0,
            }
            .validate()
            .is_err()
        );
        assert!(
            AuditRequest {
                incident_id: Some(" ".into()),
                limit: 200,
            }
            .validate()
            .is_err()
        );
        assert!(
            AuditRequest {
                incident_id: None,
                limit: MAX_AUDIT_LIMIT + 1,
            }
            .validate()
            .is_err()
        );
    }

    #[test]
    fn deliverable_preview_request_accepts_only_known_documents_and_safe_incidents() {
        for document in DeliverableDocumentId::ALL {
            let request = DeliverablePreviewRequest {
                incident_id: "incident-01".into(),
                document,
            };
            assert!(request.validate().is_ok());
            assert_eq!(
                DeliverableDocumentId::from_file_name(document.file_name()),
                Some(document)
            );
        }
        assert!(DeliverableDocumentId::from_file_name("../../private.md").is_none());
        for incident_id in ["", " ", "../../incident", "incident/path", "incident\0"] {
            assert!(
                DeliverablePreviewRequest {
                    incident_id: incident_id.into(),
                    document: DeliverableDocumentId::E1,
                }
                .validate()
                .is_err()
            );
        }
        assert!(
            serde_json::from_str::<DeliverablePreviewRequest>(
                r##"{"incident_id":"incident-01","document":"E1","content":"# raw"}"##
            )
            .is_err()
        );
        assert!(
            serde_json::from_str::<DeliverablePreviewRequest>(
                r#"{"incident_id":"incident-01","document":"E6"}"#
            )
            .is_err()
        );
    }

    #[test]
    fn incident_evidence_requires_an_explicit_bounded_identifier() {
        let request = IncidentEvidenceRequest {
            incident_id: " incident-01 ".into(),
        };
        assert!(request.validate().is_ok());
        for incident_id in ["", " ", "incident\0-01"] {
            let invalid = IncidentEvidenceRequest {
                incident_id: incident_id.into(),
            };
            assert!(invalid.validate().is_err());
        }
        assert!(
            serde_json::from_str::<IncidentEvidenceRequest>(
                r#"{"incident_id":"incident-01","create":true}"#
            )
            .is_err()
        );
    }

    #[test]
    fn event_roundtrip_preserves_provenance_and_analysis_names() {
        let event = TimelineEventDto {
            id: "evidence/ev-demo.evtx:record:420".into(),
            timestamp: "2026-11-18T10:36:17Z".into(),
            title: "Event ID 4624".into(),
            description: "Successful logon".into(),
            category: "EVTX".into(),
            severity: "0".into(),
            event_id: Some("4624".into()),
            provider: Some("Microsoft-Windows-Security-Auditing".into()),
            channel: Some("Security".into()),
            evidence_id: Some("evidence/ev-demo.evtx".into()),
            raw_reference: Some("record:420".into()),
            record_id: Some("420".into()),
            host: Some("WS-DEMO".into()),
            user: Some("analyst".into()),
            src_ip: Some("10.0.0.4".into()),
            dst_ip: None,
            process: None,
            action: Some("logon".into()),
            outcome: Some("success".into()),
            source_type: Some("EVTX".into()),
        };
        let json = serde_json::to_string(&event).unwrap();
        assert_eq!(
            serde_json::from_str::<TimelineEventDto>(&json).unwrap(),
            event
        );
        assert_eq!(
            serde_json::to_string(&AnalysisState::Cancelled).unwrap(),
            "\"cancelled\""
        );
        assert_eq!(
            serde_json::to_string(&SourceFormat::Jsonl).unwrap(),
            "\"jsonl\""
        );
    }
}
