#![no_main]

use dfir_protocol::MAX_JSON_DEPTH;
use dfir_protocol::json_depth_exceeds_limit;
use dfir_protocol::normalize;
use libfuzzer_sys::fuzz_target;
use serde_json::Value;

fuzz_target!(|data: &[u8]| {
    if data.len() > 65_536 {
        return;
    }

    let text = String::from_utf8_lossy(data);
    let _ = normalize::epoch_micros(&text);

    if json_depth_exceeds_limit(data, MAX_JSON_DEPTH) {
        return;
    }
    let Ok(value) = serde_json::from_slice::<Value>(data) else {
        return;
    };

    let _ = normalize::event_root(&value);
    let _ = normalize::event_id(&value);
    let _ = normalize::provider(&value);
    let _ = normalize::channel(&value);
    let _ = normalize::computer(&value);
    let _ = normalize::data_text(&value, "SubjectUserName");
    let _ = normalize::data_command(&value, "CommandLine");
    let _ = normalize::event_fields(&value);
});
