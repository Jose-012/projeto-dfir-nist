//! Leitura física limitada de evidência JSONL. O mapeamento é `dfir-protocol`;
//! este módulo controla somente terminadores, linhas vazias e descarte de excesso.

use dfir_protocol::{MAX_LINE_BYTES, NormalizedEvent, jsonl};
use std::{
    io::{self, BufRead},
    path::Path,
};

pub fn has_jsonl_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|value| value.to_str())
        .is_some_and(|value| value.eq_ignore_ascii_case("jsonl"))
}

#[derive(Debug)]
pub enum JsonlRecord {
    Event(Box<NormalizedEvent>),
    Invalid {
        line_number: u64,
        error: jsonl::JsonlRecordError,
    },
}

pub struct JsonlStream<R> {
    reader: R,
    input_reference: String,
    line_number: u64,
    max_line_bytes: usize,
}

impl<R: BufRead> JsonlStream<R> {
    pub fn new(reader: R, input_reference: &str) -> Self {
        Self {
            reader,
            input_reference: input_reference.into(),
            line_number: 0,
            max_line_bytes: MAX_LINE_BYTES,
        }
    }

    /// Próxima linha não vazia. Linhas vazias contam para a numeração física,
    /// mas não produzem evento nem erro.
    pub fn next_record(&mut self) -> io::Result<Option<JsonlRecord>> {
        loop {
            let Some(line) = read_bounded_line(&mut self.reader, self.max_line_bytes)? else {
                return Ok(None);
            };
            self.line_number = self.line_number.saturating_add(1);
            match line {
                BoundedLine::TooLong { actual } => {
                    return Ok(Some(JsonlRecord::Invalid {
                        line_number: self.line_number,
                        error: jsonl::JsonlRecordError::LineTooLong {
                            actual,
                            max: self.max_line_bytes,
                        },
                    }));
                }
                BoundedLine::Line(bytes) => {
                    if std::str::from_utf8(&bytes)
                        .ok()
                        .is_some_and(|text| text.trim().is_empty())
                    {
                        continue;
                    }
                    return Ok(Some(
                        match jsonl::parse_record(&bytes, self.line_number, &self.input_reference) {
                            Ok(event) => JsonlRecord::Event(Box::new(event)),
                            Err(error) => JsonlRecord::Invalid {
                                line_number: self.line_number,
                                error,
                            },
                        },
                    ));
                }
            }
        }
    }

    #[cfg(test)]
    fn with_limit(reader: R, input_reference: &str, max_line_bytes: usize) -> Self {
        Self {
            reader,
            input_reference: input_reference.into(),
            line_number: 0,
            max_line_bytes,
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
enum BoundedLine {
    Line(Vec<u8>),
    TooLong { actual: usize },
}

/// Lê até `\n`, sem incluí-lo. Mesmo depois do teto, consome e contabiliza o
/// restante da linha sem acrescentar mais bytes ao buffer.
fn read_bounded_line<R: BufRead>(
    reader: &mut R,
    max_line_bytes: usize,
) -> io::Result<Option<BoundedLine>> {
    let mut bytes = Vec::new();
    let mut actual = 0_usize;
    let mut saw_input = false;
    let mut too_long = false;

    loop {
        let available = reader.fill_buf()?;
        if available.is_empty() {
            if !saw_input {
                return Ok(None);
            }
            break;
        }
        saw_input = true;
        let (chunk, consumed, terminated) = match available.iter().position(|byte| *byte == b'\n') {
            Some(index) => (&available[..index], index + 1, true),
            None => (available, available.len(), false),
        };
        actual = actual.saturating_add(chunk.len());
        if !too_long {
            if bytes.len().saturating_add(chunk.len()) > max_line_bytes {
                too_long = true;
                bytes.clear();
            } else {
                bytes.extend_from_slice(chunk);
            }
        }
        reader.consume(consumed);
        if terminated {
            break;
        }
    }

    Ok(Some(if too_long {
        BoundedLine::TooLong { actual }
    } else {
        BoundedLine::Line(bytes)
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufReader, Cursor};

    fn envelope(timestamp: &str) -> String {
        format!("{{\"timestamp\":\"{timestamp}\",\"data\":{{\"value\":1}}}}")
    }

    #[test]
    fn blank_lines_keep_physical_identity_and_invalid_lines_do_not_stop_the_stream() {
        let input = format!(
            "{}\n\nnot-json\n{}",
            envelope("2026-01-01T00:00:00Z"),
            envelope("2026-01-02T00:00:00Z")
        );
        let reader = BufReader::with_capacity(3, Cursor::new(input));
        let mut stream = JsonlStream::new(reader, "evidence/input.jsonl");
        let Some(JsonlRecord::Event(first)) = stream.next_record().expect("first read") else {
            panic!("first record must be valid")
        };
        assert_eq!(first.event_record_id, 1);
        let Some(JsonlRecord::Invalid { line_number, error }) =
            stream.next_record().expect("invalid read")
        else {
            panic!("third line must be invalid")
        };
        assert_eq!(line_number, 3);
        assert_eq!(error.category(), "invalid_json");
        let Some(JsonlRecord::Event(last)) = stream.next_record().expect("last read") else {
            panic!("fourth line must be valid")
        };
        assert_eq!(last.event_record_id, 4);
        assert!(stream.next_record().expect("eof").is_none());
    }

    #[test]
    fn oversized_line_is_discarded_without_consuming_the_next_record() {
        let input = format!(
            "{{\"padding\":\"{}\"}}\n{}",
            "x".repeat(80),
            envelope("2026-01-01T00:00:00Z")
        );
        let reader = BufReader::with_capacity(5, Cursor::new(input));
        let mut stream = JsonlStream::with_limit(reader, "evidence/input.jsonl", 64);
        let Some(JsonlRecord::Invalid { line_number, error }) =
            stream.next_record().expect("long line")
        else {
            panic!("long line must be invalid")
        };
        assert_eq!(line_number, 1);
        assert!(matches!(
            error,
            jsonl::JsonlRecordError::LineTooLong { actual: 94, .. }
        ));
        let Some(JsonlRecord::Event(event)) = stream.next_record().expect("next line") else {
            panic!("line after the oversized one must remain readable")
        };
        assert_eq!(event.event_record_id, 2);
    }

    #[test]
    fn empty_input_and_a_final_line_without_newline_have_distinct_results() {
        let mut empty = JsonlStream::new(Cursor::new(Vec::<u8>::new()), "evidence/empty.jsonl");
        assert!(empty.next_record().expect("empty").is_none());

        let input = envelope("2026-01-01T00:00:00Z");
        let mut final_line = JsonlStream::new(Cursor::new(input), "evidence/final.jsonl");
        assert!(matches!(
            final_line.next_record().expect("final line"),
            Some(JsonlRecord::Event(_))
        ));
        assert!(final_line.next_record().expect("eof").is_none());
    }
}
