#![no_main]

use dfir_protocol::NormalizedEvent;
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    if data.len() > 65_536 {
        return;
    }
    if let Ok(event) = dfir_protocol::jsonl::parse_record(data, 1, "evidence/fuzz.jsonl") {
        let item = event.clone().into_item().expect("accepted event must serialize");
        let decoded = NormalizedEvent::from_item(&item).expect("accepted event must roundtrip");
        assert_eq!(decoded, event);
    }
});
