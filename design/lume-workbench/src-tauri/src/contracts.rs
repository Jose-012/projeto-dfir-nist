use serde::{Deserialize, Serialize};

pub const CONTRACT_VERSION: &str = "lume.workbench.v1";
pub const MAX_PAGE_SIZE: u16 = 200;
pub const MAX_FILTER_BYTES: usize = 4096;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AnalysisState {
    Idle,
    Pending,
    Running,
    Succeeded,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SourceFormat {
    Evtx,
    Jsonl,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Severity {
    Info,
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NormalizationStatus {
    Normalized,
    Partial,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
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
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CommandError {
    pub code: ErrorCode,
    pub message: String,
    pub retryable: bool,
}

impl CommandError {
    fn invalid(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::InvalidRequest,
            message: message.into(),
            retryable: false,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TimelinePageRequest {
    pub job_id: String,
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

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TimelineEventDto {
    pub id: String,
    pub record_id: u64,
    pub raw_reference: String,
    pub timestamp: String,
    pub event_id: u32,
    pub channel: String,
    pub host: String,
    pub severity: Severity,
    pub evidence_id: String,
    pub source_format: SourceFormat,
    pub parser: String,
    pub normalization_status: NormalizationStatus,
    pub candidate_ids: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TimelinePageDto {
    pub contract: String,
    pub job_id: String,
    pub offset: u64,
    pub limit: u16,
    pub total: u64,
    pub next_offset: Option<u64>,
    pub events: Vec<TimelineEventDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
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
    fn event_roundtrip_preserves_provenance_and_analysis_names() {
        let event = TimelineEventDto {
            id: "evt-demo".into(),
            record_id: 420,
            raw_reference: "record:420".into(),
            timestamp: "2026-11-18T10:36:17Z".into(),
            event_id: 4624,
            channel: "Security".into(),
            host: "WS-DEMO".into(),
            severity: Severity::High,
            evidence_id: "ev-demo".into(),
            source_format: SourceFormat::Evtx,
            parser: "bounded-evtx-reader".into(),
            normalization_status: NormalizationStatus::Normalized,
            candidate_ids: vec!["cand-auth".into()],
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
