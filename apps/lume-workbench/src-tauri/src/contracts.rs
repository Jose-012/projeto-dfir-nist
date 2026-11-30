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
    pub incident_id: String,
    pub reason: String,
}

impl CandidateDecisionRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.candidate_id.trim().is_empty() || self.incident_id.trim().is_empty() {
            return Err(CommandError::invalid(
                "candidate_id and incident_id are required",
            ));
        }
        let reason = self.reason.trim();
        if reason.len() < 3 || reason.len() > 4000 {
            return Err(CommandError::invalid("reason must contain 3 to 4000 bytes"));
        }
        Ok(())
    }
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
            incident_id: "incident-demo".into(),
            reason: "  ".into(),
        };
        assert!(decision.validate().is_err());
        decision.reason = "Reviewed against the incident scope".into();
        assert!(decision.validate().is_ok());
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
