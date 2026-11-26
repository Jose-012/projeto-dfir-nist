#![no_main]

use dfir_protocol::{
    DetectionCandidate, MAX_JSON_DEPTH, NormalizedEvent, json_depth_exceeds_limit,
};
use libfuzzer_sys::fuzz_target;
use serde_json::Value;

fuzz_target!(|data: &[u8]| {
    if data.len() > 65_536 || json_depth_exceeds_limit(data, MAX_JSON_DEPTH) {
        return;
    }

    let Ok(item) = serde_json::from_slice::<Value>(data) else {
        return;
    };

    if let Some(event) = NormalizedEvent::from_item(&item) {
        let encoded = event
            .clone()
            .into_item()
            .expect("an accepted NormalizedEvent must serialize");
        let decoded = NormalizedEvent::from_item(&encoded)
            .expect("a serialized NormalizedEvent must deserialize");
        assert_eq!(decoded, event);
    }

    if let Some(candidate) = DetectionCandidate::from_item(&item) {
        let encoded = candidate
            .clone()
            .into_item()
            .expect("an accepted DetectionCandidate must serialize");
        let decoded = DetectionCandidate::from_item(&encoded)
            .expect("a serialized DetectionCandidate must deserialize");
        assert_eq!(decoded, candidate);
    }
});
