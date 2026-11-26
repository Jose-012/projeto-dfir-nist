//! Mapeamento delimitado de uma linha JSONL para `NormalizedEvent` (RF-049).
//!
//! O engine controla I/O, cancelamento e lotes. Aqui só há parsing puro para
//! duas formas documentadas em ADR-0033, com os mesmos limites do transporte.

use crate::{MAX_JSON_DEPTH, MAX_LINE_BYTES, NormalizedEvent, json_depth_exceeds_limit, normalize};
use chrono::DateTime;
use serde_json::Value;
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum JsonlRecordError {
    EmptyLine,
    LineTooLong { actual: usize, max: usize },
    InvalidJson,
    DepthExceeded { max: usize },
    InvalidMapping(&'static str),
    InvalidTimestamp,
    InvalidLineNumber,
}

impl JsonlRecordError {
    /// Categoria estável e sem conteúdo do evento para logs e diagnósticos.
    pub fn category(&self) -> &'static str {
        match self {
            Self::EmptyLine => "empty_line",
            Self::LineTooLong { .. } => "line_too_long",
            Self::InvalidJson => "invalid_json",
            Self::DepthExceeded { .. } => "depth_exceeded",
            Self::InvalidMapping(_) => "invalid_mapping",
            Self::InvalidTimestamp => "invalid_timestamp",
            Self::InvalidLineNumber => "invalid_line_number",
        }
    }
}

impl fmt::Display for JsonlRecordError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyLine => write!(formatter, "empty line"),
            Self::LineTooLong { actual, max } => {
                write!(formatter, "line has {actual} bytes; maximum is {max}")
            }
            Self::InvalidJson => write!(formatter, "line is not valid UTF-8 JSON"),
            Self::DepthExceeded { max } => write!(formatter, "JSON nesting exceeds {max}"),
            Self::InvalidMapping(reason) => write!(formatter, "mapping rejected: {reason}"),
            Self::InvalidTimestamp => write!(formatter, "timestamp is not valid RFC3339"),
            Self::InvalidLineNumber => write!(formatter, "physical line numbers start at 1"),
        }
    }
}

impl std::error::Error for JsonlRecordError {}

/// Converte uma linha sem o terminador. A linha física é a identidade estável;
/// IDs fornecidos pela fonte nunca substituem esse número.
pub fn parse_record(
    line: &[u8],
    line_number: u64,
    input_reference: &str,
) -> Result<NormalizedEvent, JsonlRecordError> {
    if line_number == 0 {
        return Err(JsonlRecordError::InvalidLineNumber);
    }
    if line.len() > MAX_LINE_BYTES {
        return Err(JsonlRecordError::LineTooLong {
            actual: line.len(),
            max: MAX_LINE_BYTES,
        });
    }
    let text = std::str::from_utf8(line).map_err(|_| JsonlRecordError::InvalidJson)?;
    if text.trim().is_empty() {
        return Err(JsonlRecordError::EmptyLine);
    }
    if json_depth_exceeds_limit(line, MAX_JSON_DEPTH) {
        return Err(JsonlRecordError::DepthExceeded {
            max: MAX_JSON_DEPTH,
        });
    }
    let value: Value = serde_json::from_slice(line).map_err(|_| JsonlRecordError::InvalidJson)?;
    let object = value
        .as_object()
        .ok_or(JsonlRecordError::InvalidMapping("root must be an object"))?;

    let (timestamp, data) = if object.contains_key("Event") {
        let timestamp = value
            .pointer("/Event/System/TimeCreated/#attributes/SystemTime")
            .and_then(Value::as_str)
            .ok_or(JsonlRecordError::InvalidMapping(
                "Windows event requires TimeCreated/SystemTime",
            ))?;
        (timestamp.to_owned(), value)
    } else {
        if object.len() != 2 || !object.contains_key("timestamp") || !object.contains_key("data") {
            return Err(JsonlRecordError::InvalidMapping(
                "envelope must contain exactly timestamp and data",
            ));
        }
        let timestamp = object.get("timestamp").and_then(Value::as_str).ok_or(
            JsonlRecordError::InvalidMapping("timestamp must be a string"),
        )?;
        let data = object
            .get("data")
            .cloned()
            .ok_or(JsonlRecordError::InvalidMapping(
                "envelope must contain timestamp and data",
            ))?;
        if !data.is_object() {
            return Err(JsonlRecordError::InvalidMapping("data must be an object"));
        }
        (timestamp.to_owned(), data)
    };

    let timestamp = timestamp.trim();
    DateTime::parse_from_rfc3339(timestamp).map_err(|_| JsonlRecordError::InvalidTimestamp)?;
    let mut fields = normalize::event_fields(&data);
    fields.source_type = Some("JSONL".into());
    Ok(NormalizedEvent::new(line_number, timestamp, data, input_reference).with_fields(fields))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn envelope_uses_physical_line_and_normalizes_data() {
        let line = br##"{"timestamp":"2026-11-26T03:00:00-03:00","data":{"System":{"EventID":4624,"Provider":{"#attributes":{"Name":"Microsoft-Windows-Security-Auditing"}}},"EventData":{"TargetUserName":"alice"}}}"##;
        let event = parse_record(line, 7, "evidence/input.jsonl").expect("valid envelope");
        assert_eq!(event.event_record_id, 7);
        assert_eq!(event.timestamp, "2026-11-26T03:00:00-03:00");
        assert_eq!(event.raw_reference, "record:7");
        assert_eq!(event.event_id.as_deref(), Some("4624"));
        assert_eq!(event.user.as_deref(), Some("alice"));
        assert_eq!(event.action.as_deref(), Some("logon"));
        assert_eq!(event.source_type.as_deref(), Some("JSONL"));
    }

    #[test]
    fn raw_windows_event_preserves_the_whole_object() {
        let value = json!({"Event": {
            "System": {
                "EventID": {"#text": "4688"},
                "TimeCreated": {"#attributes": {"SystemTime": "2026-11-26T06:00:00Z"}}
            },
            "EventData": {"SubjectUserName": "bob", "CommandLine": "whoami"}
        }});
        let event = parse_record(value.to_string().as_bytes(), 2, "evidence/raw.jsonl")
            .expect("valid Windows event");
        assert_eq!(event.data, value);
        assert_eq!(event.event_id.as_deref(), Some("4688"));
        assert_eq!(event.command_line.as_deref(), Some("whoami"));
        assert_eq!(event.action.as_deref(), Some("process_created"));
        let item = event.clone().into_item().expect("serialize event");
        assert!(item.get("kind").is_none());
        assert_eq!(NormalizedEvent::from_item(&item).expect("roundtrip"), event);
    }

    #[test]
    fn invalid_mapping_and_timestamp_are_explicit() {
        for (value, category) in [
            (json!([]), "invalid_mapping"),
            (json!({}), "invalid_mapping"),
            (
                json!({"timestamp": "2026-11-26T00:00:00Z"}),
                "invalid_mapping",
            ),
            (
                json!({"timestamp": "2026-11-26T00:00:00Z", "data": []}),
                "invalid_mapping",
            ),
            (
                json!({"timestamp": "2026-11-26T00:00:00Z", "data": {}, "extra": 1}),
                "invalid_mapping",
            ),
            (
                json!({"timestamp": "not-a-date", "data": {}}),
                "invalid_timestamp",
            ),
            (json!({"Event": {"System": {}}}), "invalid_mapping"),
        ] {
            let error = parse_record(value.to_string().as_bytes(), 1, "evidence/input.jsonl")
                .expect_err("record must be rejected");
            assert_eq!(error.category(), category, "{value}");
        }
    }

    #[test]
    fn malformed_input_depth_size_and_line_number_fail_closed() {
        assert_eq!(
            parse_record(b"{not-json SECRET}", 1, "evidence/input.jsonl")
                .expect_err("malformed")
                .category(),
            "invalid_json"
        );
        assert_eq!(
            parse_record(&[0xff, 0xfe], 1, "evidence/input.jsonl")
                .expect_err("invalid UTF-8")
                .category(),
            "invalid_json"
        );
        assert_eq!(
            parse_record(b" ", 1, "evidence/input.jsonl").expect_err("blank"),
            JsonlRecordError::EmptyLine
        );
        assert_eq!(
            parse_record(b"{}", 0, "evidence/input.jsonl").expect_err("zero line"),
            JsonlRecordError::InvalidLineNumber
        );
        let deep = format!(
            "{}0{}",
            "[".repeat(MAX_JSON_DEPTH + 1),
            "]".repeat(MAX_JSON_DEPTH + 1)
        );
        assert_eq!(
            parse_record(deep.as_bytes(), 1, "evidence/input.jsonl")
                .expect_err("too deep")
                .category(),
            "depth_exceeded"
        );
        let long = vec![b' '; MAX_LINE_BYTES + 1];
        assert!(matches!(
            parse_record(&long, 1, "evidence/input.jsonl"),
            Err(JsonlRecordError::LineTooLong { .. })
        ));
    }

    #[test]
    fn exactly_max_line_bytes_is_accepted_without_relaxing_the_next_byte() {
        let mut value = json!({"timestamp":"2026-11-26T06:00:00Z","data":{"padding":""}});
        let empty_padding_len = value.to_string().len();
        value["data"]["padding"] = json!("x".repeat(MAX_LINE_BYTES - empty_padding_len));
        let line = value.to_string();
        assert_eq!(line.len(), MAX_LINE_BYTES);
        let event = parse_record(line.as_bytes(), 1, "evidence/input.jsonl")
            .expect("the exact documented boundary must be accepted");
        assert_eq!(event.event_record_id, 1);
        assert!(parse_record(format!("{line} ").as_bytes(), 2, "evidence/input.jsonl").is_err());
    }

    #[test]
    fn every_error_display_is_specific_and_complete() {
        for (error, expected) in [
            (JsonlRecordError::EmptyLine, "empty line".to_string()),
            (
                JsonlRecordError::LineTooLong { actual: 9, max: 8 },
                "line has 9 bytes; maximum is 8".to_string(),
            ),
            (
                JsonlRecordError::InvalidJson,
                "line is not valid UTF-8 JSON".to_string(),
            ),
            (
                JsonlRecordError::DepthExceeded { max: 256 },
                "JSON nesting exceeds 256".to_string(),
            ),
            (
                JsonlRecordError::InvalidMapping("root must be an object"),
                "mapping rejected: root must be an object".to_string(),
            ),
            (
                JsonlRecordError::InvalidTimestamp,
                "timestamp is not valid RFC3339".to_string(),
            ),
            (
                JsonlRecordError::InvalidLineNumber,
                "physical line numbers start at 1".to_string(),
            ),
        ] {
            assert_eq!(error.to_string(), expected);
        }
    }

    #[test]
    fn diagnostics_do_not_echo_record_content() {
        let error = parse_record(b"{\"secret\":\"DO-NOT-LOG\"}", 1, "evidence/input.jsonl")
            .expect_err("missing mapping");
        let rendered = error.to_string();
        assert!(!rendered.contains("DO-NOT-LOG"));
        assert!(!rendered.contains("secret"));
        assert!(matches!(error, JsonlRecordError::InvalidMapping(_)));
    }
}
