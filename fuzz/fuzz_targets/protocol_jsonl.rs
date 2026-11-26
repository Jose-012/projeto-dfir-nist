#![no_main]

use dfir_protocol::{MAX_JSON_DEPTH, MAX_LINE_BYTES, json_depth_exceeds_limit, validate};
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    if data.len() > MAX_LINE_BYTES {
        return;
    }

    let max_depth = data.first().copied().map_or(0, usize::from);
    let payload = data.get(1..).unwrap_or_default();
    let exceeds = json_depth_exceeds_limit(payload, max_depth);
    if exceeds || max_depth > MAX_JSON_DEPTH {
        return;
    }

    if let Ok(value) = serde_json::from_slice(payload) {
        let _ = validate(&value, MAX_LINE_BYTES);
    }
});
