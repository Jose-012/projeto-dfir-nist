use crate::contracts::{CommandError, ErrorCode, PreviewBlockDto, PreviewInlineDto};
use pulldown_cmark::{Event, HeadingLevel, Options, Parser, Tag, TagEnd};
use std::iter::Peekable;

pub const MAX_DOCUMENT_BYTES: usize = 1024 * 1024;
pub const MAX_PREVIEW_EVENTS: usize = 20_000;
pub const MAX_PREVIEW_DEPTH: usize = 32;

type Events<'a> = Peekable<Parser<'a>>;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct InlineStyle {
    code: bool,
    emphasis: bool,
    strong: bool,
}

#[derive(Debug, Default)]
struct Budget {
    events: usize,
}

impl Budget {
    fn next<'a>(&mut self, events: &mut Events<'a>) -> Result<Option<Event<'a>>, CommandError> {
        self.events = self.events.saturating_add(1);
        if self.events > MAX_PREVIEW_EVENTS {
            return Err(limit_error());
        }
        Ok(events.next())
    }
}

fn limit_error() -> CommandError {
    CommandError {
        code: ErrorCode::Unavailable,
        message: "deliverable preview exceeds its safety limit".into(),
        retryable: false,
    }
}

fn unsupported() -> CommandError {
    CommandError {
        code: ErrorCode::Unavailable,
        message: "deliverable preview contains unsupported markdown".into(),
        retryable: false,
    }
}

fn ensure_depth(depth: usize) -> Result<(), CommandError> {
    if depth > MAX_PREVIEW_DEPTH {
        Err(limit_error())
    } else {
        Ok(())
    }
}

fn push_inline(inlines: &mut Vec<PreviewInlineDto>, text: &str, style: InlineStyle) {
    if text.is_empty() {
        return;
    }
    if let Some(last) = inlines.last_mut()
        && last.code == style.code
        && last.emphasis == style.emphasis
        && last.strong == style.strong
    {
        last.text.push_str(text);
        return;
    }
    inlines.push(PreviewInlineDto {
        text: text.into(),
        code: style.code,
        emphasis: style.emphasis,
        strong: style.strong,
    });
}

fn parse_inlines(
    events: &mut Events<'_>,
    stop: TagEnd,
    depth: usize,
    budget: &mut Budget,
    style: InlineStyle,
) -> Result<Vec<PreviewInlineDto>, CommandError> {
    ensure_depth(depth)?;
    let mut inlines = Vec::new();
    while let Some(event) = budget.next(events)? {
        match event {
            Event::End(end) if end == stop => return Ok(inlines),
            Event::Text(text) => push_inline(&mut inlines, &text, style),
            Event::Code(text) => push_inline(
                &mut inlines,
                &text,
                InlineStyle {
                    code: true,
                    ..style
                },
            ),
            Event::SoftBreak | Event::HardBreak => push_inline(&mut inlines, "\n", style),
            Event::Start(Tag::Emphasis) => {
                let nested = parse_inlines(
                    events,
                    TagEnd::Emphasis,
                    depth + 1,
                    budget,
                    InlineStyle {
                        emphasis: true,
                        ..style
                    },
                )?;
                inlines.extend(nested);
            }
            Event::Start(Tag::Strong) => {
                let nested = parse_inlines(
                    events,
                    TagEnd::Strong,
                    depth + 1,
                    budget,
                    InlineStyle {
                        strong: true,
                        ..style
                    },
                )?;
                inlines.extend(nested);
            }
            Event::Start(Tag::Link { .. }) | Event::Start(Tag::Image { .. }) => {
                return Err(unsupported());
            }
            Event::Html(_) | Event::InlineHtml(_) => return Err(unsupported()),
            _ => return Err(unsupported()),
        }
    }
    Err(unsupported())
}

fn parse_list(
    events: &mut Events<'_>,
    start: Option<u64>,
    depth: usize,
    budget: &mut Budget,
) -> Result<PreviewBlockDto, CommandError> {
    ensure_depth(depth)?;
    let mut items = Vec::new();
    loop {
        match budget.next(events)? {
            Some(Event::Start(Tag::Item)) => {
                items.push(parse_blocks(events, Some(TagEnd::Item), depth + 1, budget)?);
            }
            Some(Event::End(TagEnd::List(_))) => {
                return Ok(PreviewBlockDto::List {
                    ordered: start.is_some(),
                    start: start.unwrap_or(1),
                    items,
                });
            }
            _ => return Err(unsupported()),
        }
    }
}

fn parse_cells(
    events: &mut Events<'_>,
    stop: TagEnd,
    depth: usize,
    budget: &mut Budget,
) -> Result<Vec<Vec<PreviewInlineDto>>, CommandError> {
    ensure_depth(depth)?;
    let mut cells = Vec::new();
    loop {
        match budget.next(events)? {
            Some(Event::Start(Tag::TableCell)) => {
                cells.push(parse_inlines(
                    events,
                    TagEnd::TableCell,
                    depth + 1,
                    budget,
                    InlineStyle::default(),
                )?);
            }
            Some(Event::End(end)) if end == stop => return Ok(cells),
            _ => return Err(unsupported()),
        }
    }
}

fn parse_table(
    events: &mut Events<'_>,
    depth: usize,
    budget: &mut Budget,
) -> Result<PreviewBlockDto, CommandError> {
    ensure_depth(depth)?;
    match budget.next(events)? {
        Some(Event::Start(Tag::TableHead)) => {}
        _ => return Err(unsupported()),
    }
    let headers = parse_cells(events, TagEnd::TableHead, depth + 1, budget)?;
    let mut rows = Vec::new();
    loop {
        match budget.next(events)? {
            Some(Event::Start(Tag::TableRow)) => {
                let row = parse_cells(events, TagEnd::TableRow, depth + 1, budget)?;
                if row.len() != headers.len() {
                    return Err(unsupported());
                }
                rows.push(row);
            }
            Some(Event::End(TagEnd::Table)) => {
                return Ok(PreviewBlockDto::Table { headers, rows });
            }
            _ => return Err(unsupported()),
        }
    }
}

fn parse_compact_item(
    first: Event<'_>,
    events: &mut Events<'_>,
    depth: usize,
    budget: &mut Budget,
) -> Result<Vec<PreviewBlockDto>, CommandError> {
    ensure_depth(depth)?;
    let mut inlines = Vec::new();
    let mut pending = Some(first);
    loop {
        let event = match pending.take() {
            Some(event) => event,
            None => budget.next(events)?.ok_or_else(unsupported)?,
        };
        match event {
            Event::End(TagEnd::Item) => {
                return Ok(vec![PreviewBlockDto::Paragraph { inlines }]);
            }
            Event::Text(text) => push_inline(&mut inlines, &text, InlineStyle::default()),
            Event::Code(text) => push_inline(
                &mut inlines,
                &text,
                InlineStyle {
                    code: true,
                    ..InlineStyle::default()
                },
            ),
            Event::SoftBreak | Event::HardBreak => {
                push_inline(&mut inlines, "\n", InlineStyle::default());
            }
            Event::Start(Tag::Emphasis) => {
                let nested = parse_inlines(
                    events,
                    TagEnd::Emphasis,
                    depth + 1,
                    budget,
                    InlineStyle {
                        emphasis: true,
                        ..InlineStyle::default()
                    },
                )?;
                inlines.extend(nested);
            }
            Event::Start(Tag::Strong) => {
                let nested = parse_inlines(
                    events,
                    TagEnd::Strong,
                    depth + 1,
                    budget,
                    InlineStyle {
                        strong: true,
                        ..InlineStyle::default()
                    },
                )?;
                inlines.extend(nested);
            }
            Event::Start(Tag::Link { .. }) | Event::Start(Tag::Image { .. }) => {
                return Err(unsupported());
            }
            Event::Html(_) | Event::InlineHtml(_) => return Err(unsupported()),
            _ => return Err(unsupported()),
        }
    }
}

fn parse_blocks(
    events: &mut Events<'_>,
    stop: Option<TagEnd>,
    depth: usize,
    budget: &mut Budget,
) -> Result<Vec<PreviewBlockDto>, CommandError> {
    ensure_depth(depth)?;
    let mut blocks = Vec::new();
    while let Some(event) = budget.next(events)? {
        match event {
            Event::End(end) if Some(&end) == stop.as_ref() => return Ok(blocks),
            event
                if matches!(stop, Some(TagEnd::Item))
                    && matches!(
                        &event,
                        Event::Text(_)
                            | Event::Code(_)
                            | Event::SoftBreak
                            | Event::HardBreak
                            | Event::Start(Tag::Emphasis)
                            | Event::Start(Tag::Strong)
                    ) =>
            {
                return parse_compact_item(event, events, depth + 1, budget);
            }
            Event::Start(Tag::Paragraph) => blocks.push(PreviewBlockDto::Paragraph {
                inlines: parse_inlines(
                    events,
                    TagEnd::Paragraph,
                    depth + 1,
                    budget,
                    InlineStyle::default(),
                )?,
            }),
            Event::Start(Tag::Heading { level, .. }) => {
                let end = TagEnd::Heading(level);
                let level = match level {
                    HeadingLevel::H1 => 1,
                    HeadingLevel::H2 => 2,
                    HeadingLevel::H3 => 3,
                    _ => return Err(unsupported()),
                };
                blocks.push(PreviewBlockDto::Heading {
                    level,
                    inlines: parse_inlines(events, end, depth + 1, budget, InlineStyle::default())?,
                });
            }
            Event::Start(Tag::BlockQuote(kind)) => blocks.push(PreviewBlockDto::Quote {
                blocks: parse_blocks(events, Some(TagEnd::BlockQuote(kind)), depth + 1, budget)?,
            }),
            Event::Start(Tag::List(start)) => {
                blocks.push(parse_list(events, start, depth + 1, budget)?);
            }
            Event::Start(Tag::Table(_)) => blocks.push(parse_table(events, depth + 1, budget)?),
            Event::Start(Tag::HtmlBlock)
            | Event::Start(Tag::Link { .. })
            | Event::Start(Tag::Image { .. })
            | Event::Html(_)
            | Event::InlineHtml(_) => return Err(unsupported()),
            _ => return Err(unsupported()),
        }
    }
    if stop.is_none() {
        Ok(blocks)
    } else {
        Err(unsupported())
    }
}

pub fn render_blocks(markdown: &str) -> Result<Vec<PreviewBlockDto>, CommandError> {
    if markdown.len() > MAX_DOCUMENT_BYTES {
        return Err(limit_error());
    }
    let mut options = Options::empty();
    options.insert(Options::ENABLE_TABLES);
    let mut events = Parser::new_ext(markdown, options).peekable();
    let mut budget = Budget::default();
    parse_blocks(&mut events, None, 1, &mut budget)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inline_text(inlines: &[PreviewInlineDto]) -> String {
        inlines.iter().map(|inline| inline.text.as_str()).collect()
    }

    #[test]
    fn parses_the_canonical_subset_into_typed_blocks() {
        let markdown = concat!(
            "# Relatório\n\n",
            "Texto *ênfase* e **forte** com `código`.\n\n",
            "> citação\n\n",
            "- primeiro\n- segundo\n\n",
            "1. um\n2. dois\n\n",
            "| Coluna | Valor |\n| --- | --- |\n| A | `B` |\n"
        );
        let blocks = render_blocks(markdown).expect("canonical subset");
        assert_eq!(blocks.len(), 6);
        assert!(matches!(
            &blocks[0],
            PreviewBlockDto::Heading { level: 1, inlines }
                if inline_text(inlines) == "Relatório"
        ));
        assert!(matches!(
            &blocks[1],
            PreviewBlockDto::Paragraph { inlines }
                if inlines.iter().any(|inline| inline.emphasis)
                    && inlines.iter().any(|inline| inline.strong)
                    && inlines.iter().any(|inline| inline.code)
        ));
        assert!(matches!(&blocks[2], PreviewBlockDto::Quote { .. }));
        assert!(matches!(
            &blocks[3],
            PreviewBlockDto::List { ordered: false, items, .. } if items.len() == 2
        ));
        assert!(matches!(
            &blocks[4],
            PreviewBlockDto::List { ordered: true, start: 1, items } if items.len() == 2
        ));
        assert!(matches!(
            &blocks[5],
            PreviewBlockDto::Table { headers, rows }
                if headers.len() == 2 && rows.len() == 1 && rows[0].len() == 2
        ));
        let serialized = serde_json::to_string(&blocks).expect("serialize blocks");
        assert!(!serialized.contains("dangerouslySetInnerHTML"));
        assert!(!serialized.contains("dest_url"));
        assert!(!serialized.contains("generated_at"));
    }

    #[test]
    fn raw_html_links_images_and_unknown_constructs_fail_closed() {
        for markdown in [
            "<script>alert(1)</script>",
            "before <img src=x onerror=alert(1)> after",
            "[x](javascript:alert(1))",
            "![x](data:image/svg+xml;base64,AA==)",
            "<iframe src=\"https://example.invalid\"></iframe>",
            "```rust\nfn main() {}\n```",
        ] {
            let error = render_blocks(markdown).expect_err("unsupported input must fail");
            assert_eq!(error.code, ErrorCode::Unavailable);
            assert!(!error.message.contains("alert"));
            assert!(!error.message.contains("example.invalid"));
        }
    }

    #[test]
    fn escaped_html_and_urls_remain_plain_text() {
        let blocks = render_blocks(
            r"\<script\> e \[x\](javascript:alert(1)) e \<img src=x onerror=alert(1)\>",
        )
        .expect("escaped canonical data");
        let PreviewBlockDto::Paragraph { inlines } = &blocks[0] else {
            panic!("expected paragraph");
        };
        let text = inline_text(inlines);
        assert!(text.contains("<script>"));
        assert!(text.contains("[x](javascript:alert(1))"));
        assert!(text.contains("<img src=x onerror=alert(1)>"));
        assert!(inlines.iter().all(|inline| !inline.code));
    }

    #[test]
    fn byte_event_and_depth_limits_accept_the_ceiling_and_reject_one_more() {
        assert!(render_blocks(&"x".repeat(MAX_DOCUMENT_BYTES)).is_ok());
        assert!(render_blocks(&"x".repeat(MAX_DOCUMENT_BYTES + 1)).is_err());

        let mut options = Options::empty();
        options.insert(Options::ENABLE_TABLES);
        let mut events = Parser::new_ext("x", options).peekable();
        let mut budget = Budget {
            events: MAX_PREVIEW_EVENTS - 1,
        };
        assert!(budget.next(&mut events).is_ok());
        assert_eq!(budget.events, MAX_PREVIEW_EVENTS);
        assert!(budget.next(&mut events).is_err());

        assert!(ensure_depth(MAX_PREVIEW_DEPTH).is_ok());
        assert!(ensure_depth(MAX_PREVIEW_DEPTH + 1).is_err());
        assert!(render_blocks(&"x\n".repeat(MAX_PREVIEW_EVENTS + 1)).is_err());
    }

    #[test]
    #[ignore = "requires canonical JSON emitted explicitly by the dfir-app preview fixture"]
    fn all_five_generated_deliverables_pass_the_parser_smoke() {
        #[derive(serde::Deserialize)]
        struct SmokeDocument {
            file_name: String,
            content: String,
        }

        let path = std::env::var_os("LUME_PREVIEW_CANONICAL_JSON")
            .expect("LUME_PREVIEW_CANONICAL_JSON is required for this explicit smoke");
        let json = std::fs::read_to_string(path).expect("read canonical smoke JSON");
        let documents: Vec<SmokeDocument> =
            serde_json::from_str(&json).expect("canonical smoke documents");
        assert_eq!(documents.len(), 5);
        for document in documents {
            let blocks = render_blocks(&document.content).unwrap_or_else(|error| {
                panic!("{}: {}", document.file_name, error.message);
            });
            assert!(
                !blocks.is_empty(),
                "{} produced no blocks",
                document.file_name
            );
        }
    }
}
