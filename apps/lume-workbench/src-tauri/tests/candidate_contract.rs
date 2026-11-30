//! Public IPC contract for the detection-candidate vertical.
//!
//! The `backend` module stays private to the shell; the frontend boundary is the
//! `contracts` module plus the `CommandError` envelope. This test proves two
//! post-conditions of that boundary without spawning the headless service:
//! the DTOs accept exactly the shape the service emits, and every rejection
//! crossing IPC is a static, sanitized message.

use lume_workbench_shell::contracts::{
    CandidateConfirmOutcomeDto, CandidateDecisionRequest, CandidateIocDto, CandidateListRequest,
    CandidateRejectOutcomeDto, CommandError, DetectionCandidateDto, ErrorCode,
};

/// Synthetic document in the exact shape `dfir-app candidates` prints: the
/// `CandidateView` fields plus the `iocs` array. No case data, no event content.
const CANDIDATE_JSON: &str = r#"{
  "id": "cand-demo",
  "evidence_id": "ev-demo",
  "job_id": "job-demo",
  "candidate_key": "EVTX_DETECTION:1:synthetic-group",
  "created_at": "2026-11-18T10:36:17Z",
  "rule_id": "EVTX_DETECTION",
  "rule_version": "1",
  "rule_set_version": "synthetic",
  "title": "Synthetic suspicious process execution",
  "description": "Synthetic description built from rule fields.",
  "tactic": "execution",
  "technique_id": "T1059",
  "sub_technique_id": null,
  "severity": "medium",
  "confidence": "medium",
  "aggregation": "Synthetic aggregation label",
  "event_count": 3,
  "first_seen": "2026-11-18T10:36:17Z",
  "last_seen": "2026-11-18T10:41:02Z",
  "event_refs": ["record:1", "record:2"],
  "refs_truncated": false,
  "host": "WS-DEMO",
  "user": "analyst",
  "src_ip": "10.0.0.4",
  "iocs": [
    { "ioc_type": "IP", "value": "10.0.0.4", "event_ref": "record:1" },
    { "ioc_type": "HOSTNAME", "value": "WS-DEMO", "event_ref": "record:2" }
  ],
  "limitations": "Synthetic method limitation.",
  "status": "PENDING",
  "decided_at": null,
  "decision_note": null,
  "incident_id": null,
  "attack_mapping_id": null,
  "finding_id": null
}"#;

#[test]
fn candidate_dto_mirrors_every_headless_candidate_field() {
    let candidate: DetectionCandidateDto =
        serde_json::from_str(CANDIDATE_JSON).expect("the DTO must accept the headless shape");

    assert_eq!(candidate.id, "cand-demo");
    assert_eq!(candidate.rule_id, "EVTX_DETECTION");
    assert_eq!(candidate.event_count, 3);
    assert_eq!(candidate.iocs.len(), 2);
    assert_eq!(
        candidate.iocs[0],
        CandidateIocDto {
            ioc_type: "IP".into(),
            value: "10.0.0.4".into(),
            event_ref: "record:1".into(),
        }
    );
    // Status is the headless authority: the adapter never derives it.
    assert_eq!(candidate.status, "PENDING");
    assert!(candidate.attack_mapping_id.is_none());

    // Optional headless fields stay present as null on the IPC roundtrip;
    // Serde may default them to None only when accepting an absent optional.
    let serialized = serde_json::to_value(&candidate).expect("serialize candidate");
    for field in [
        "sub_technique_id",
        "host",
        "user",
        "src_ip",
        "decided_at",
        "decision_note",
        "incident_id",
        "attack_mapping_id",
        "finding_id",
    ] {
        assert!(serialized.get(field).is_some(), "missing {field}");
    }

    // Required `CandidateView` fields are bound by the DTO: dropping any of
    // them must make deserialization fail.
    for field in [
        "\"job_id\": \"job-demo\",",
        "\"candidate_key\": \"EVTX_DETECTION:1:synthetic-group\",",
        "\"rule_set_version\": \"synthetic\",",
        "\"aggregation\": \"Synthetic aggregation label\",",
        "\"event_count\": 3,",
        "\"refs_truncated\": false,",
        "\"limitations\": \"Synthetic method limitation.\",",
    ] {
        assert!(
            CANDIDATE_JSON.contains(field),
            "the fixture must contain {field}"
        );
        let broken = CANDIDATE_JSON.replace(field, "");
        assert!(
            serde_json::from_str::<DetectionCandidateDto>(&broken).is_err(),
            "removing {field} must be rejected: the DTO must mirror every CandidateView field"
        );
    }
}

#[test]
fn candidate_outcomes_roundtrip_the_headless_shapes() {
    let confirm = serde_json::from_str::<CandidateConfirmOutcomeDto>(
        r#"{"candidate_id":"cand-demo","incident_id":"incident-demo","attack_mapping_id":"map-1","finding_id":"finding-1","ioc_ids":["ioc-1","ioc-2"]}"#,
    )
    .expect("confirm outcome shape");
    assert_eq!(confirm.ioc_ids, ["ioc-1", "ioc-2"]);

    let reject = serde_json::from_str::<CandidateRejectOutcomeDto>(
        r#"{"candidate_id":"cand-demo","status":"REJECTED"}"#,
    )
    .expect("reject outcome shape");
    assert_eq!(reject.status, "REJECTED");
}

#[test]
fn rejection_needs_no_incident_while_confirmation_does() {
    let reason = "Correlated activity already recorded by the analyst";

    let rejection = CandidateDecisionRequest {
        candidate_id: "cand-demo".into(),
        incident_id: None,
        reason: reason.into(),
    };
    assert!(rejection.validate().is_ok());

    let confirmation = CandidateDecisionRequest {
        candidate_id: "cand-demo".into(),
        incident_id: None,
        reason: reason.into(),
    };
    assert!(confirmation.validate().is_ok());
    let error = confirmation
        .incident_for_confirm()
        .expect_err("confirmation must name the incident");
    assert_eq!(error.code, ErrorCode::InvalidRequest);
}

#[test]
fn decisions_require_a_motivated_reason_in_both_cases() {
    for incident_id in [None, Some("incident-demo".to_string())] {
        let without_reason = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id,
            reason: "   ".into(),
        };
        let error = without_reason
            .validate()
            .expect_err("a decision without a reason must be refused");
        assert_eq!(error.code, ErrorCode::InvalidRequest);
        assert_eq!(error.message, "reason must contain 3 to 4000 bytes");

        let blank_incident = CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: Some("   ".into()),
            reason: "Reviewed against the incident scope".into(),
        };
        assert!(blank_incident.validate().is_err());
    }
}

#[test]
fn list_request_bounds_the_evidence_identifier() {
    assert!(
        CandidateListRequest {
            evidence_id: "ev-demo".into()
        }
        .validate()
        .is_ok()
    );
    let blank = String::new();
    let whitespace = String::from("   ");
    let oversized = "e".repeat(129);
    let nul = String::from("ev\0demo");
    for evidence_id in [
        blank.as_str(),
        whitespace.as_str(),
        oversized.as_str(),
        nul.as_str(),
    ] {
        let error = CandidateListRequest {
            evidence_id: evidence_id.into(),
        }
        .validate()
        .expect_err("unbounded evidence_id must be refused");
        assert_eq!(error.code, ErrorCode::InvalidRequest);
    }
}

#[test]
fn ipc_errors_stay_static_and_sanitized() {
    // Nothing from the request may reappear in the error that crosses IPC:
    // no identifier, no reason text, no path, no engine output.
    let oversized = CandidateDecisionRequest {
        candidate_id: "cand-sensitive-token-424242".into(),
        incident_id: Some("incident-secret-848484".into()),
        reason: format!("analyst confidential note {}", "x".repeat(5000)),
    };
    assert!(
        oversized.reason.len() > 4000,
        "the fixture must be oversized"
    );
    let error = oversized
        .validate()
        .expect_err("an oversized reason must be refused");
    assert_eq!(error.code, ErrorCode::InvalidRequest);
    assert_eq!(error.message, "reason must contain 3 to 4000 bytes");

    let serialized = serde_json::to_string(&error).expect("serialize error");
    assert!(serialized.contains("\"code\":\"invalid_request\""));
    for forbidden in [
        "cand-sensitive-token-424242",
        "incident-secret-848484",
        "analyst confidential note",
        "/private",
        "stderr",
        "SELECT",
    ] {
        assert!(
            !serialized.contains(forbidden),
            "the IPC error leaked {forbidden}"
        );
    }
}

#[test]
fn every_public_rejection_is_typed_invalid_request() {
    let cases: Vec<CommandError> = vec![
        CandidateDecisionRequest {
            candidate_id: " ".into(),
            incident_id: None,
            reason: "Reviewed against the incident scope".into(),
        }
        .validate()
        .expect_err("blank candidate_id"),
        CandidateDecisionRequest {
            candidate_id: "c".repeat(129),
            incident_id: None,
            reason: "Reviewed against the incident scope".into(),
        }
        .validate()
        .expect_err("oversized candidate_id"),
        CandidateDecisionRequest {
            candidate_id: "cand\0demo".into(),
            incident_id: None,
            reason: "Reviewed against the incident scope".into(),
        }
        .validate()
        .expect_err("nul byte in candidate_id"),
        CandidateDecisionRequest {
            candidate_id: "cand-demo".into(),
            incident_id: Some("incident\0demo".into()),
            reason: "Reviewed against the incident scope".into(),
        }
        .validate()
        .expect_err("nul byte in incident_id"),
        CandidateListRequest {
            evidence_id: " ".into(),
        }
        .validate()
        .expect_err("blank evidence_id"),
    ];
    for error in cases {
        assert_eq!(error.code, ErrorCode::InvalidRequest);
        assert!(!error.retryable);
        assert!(!error.message.is_empty());
    }
}
