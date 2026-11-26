<!-- doc-type: review | status: current -->
# Professional DFIR workflow review: comparison against Lume

Research lane `workflow-review` (group `workflow-research`).

This document is **not normative**. It records external facts from official
public sources and facts read from this repository, then derives gaps. No
requirement, ADR, ticket state or release gate changes here. Per `AGENTS.md`
§1, nothing below becomes a requirement until an operator decision or ADR
promotes it.

- Checkout: `/mnt/hd/projetos/projeto-dfir-nist-v6_5_1-2026-11-09`
- HEAD at research time: `42ebac0`
- Access date for every external URL below: **2026-11-26**
- Author: worker `cow`; coordinator `bat`
- All prose is English, for reviewers outside the project.
- Coordinator completion: pending official sources were resolved with Exa and Firecrawl, then reviewed against the worker's findings.

## 0. Summary in one page

Lume's local, single-operator design is not a deficient imitation of the
professional tools; on export integrity, redaction, refusal to over-claim and
attack surface it is stronger than the pages cited here support. Its real
difference is scope and the stage it starts at: it does not acquire evidence,
structured timeline and detection cover EVTX and JSONL, with separate YARA byte
scans, and it organizes analysis per evidence file rather than per incident.

Two gaps matter most for a coherent workflow. First, there is no single
chronological view across the evidence linked to an incident, so every search is
per file, while the timeline-centric tools surveyed here organize around a merged
timeline. Second, there is no way to export the underlying timeline events, so
filtered evidence cannot leave the application in a machine-readable form; the
deliverables are report-grade, not row-grade.

Both are addressable inside Lume's existing architecture (the timeline already
lives in SQLite, paginated and filterable) without touching the local-first
model. The collaboration features of Autopsy and Timesketch should **not** be
copied: Autopsy's own documentation states that its SQLite repository is
single-client only, that PostgreSQL is mandatory for multi-user, and that Solr
has no query authentication. Those are constraints to avoid, not features to
import. The correlation *idea* is portable; the architecture is not.

The highest-value work is not new formats but proving the current workflow end
to end on representative public data, forcing declared source gaps to be
recorded, and obtaining human interface acceptance.

## 1. Method and limits

Facts use the taxonomy of this repository:

- `REPO-FACT`: read from this checkout (file, line or test).
- `EXTERNAL-FACT`: read from an official public page of the tool, URL cited.
- `INFERENCE`: the worker's reasoning, not a source statement.
- `PENDING`: no official source obtained within the time budget.

Limits, stated up front:

1. The generic search engine returned an anti-bot challenge, and several
   candidate URLs returned HTTP 404. The coordinator subsequently retrieved and
   cross-checked the official KAPE, Timesketch, Zeek and Velociraptor pages with
   Exa and Firecrawl. Only the narrower items in §11 remain `PENDING`.
2. Each external claim comes from the page's own text, read as rendered text.
   No capability is attributed to a tool that its cited page does not state.
3. `REPO-FACT` claims come from `src/`, `docs/`, `docs/adrs/` and the code's own
   tests. The files `ANALYSIS_CONSOLIDATED.md`, `analysis_adrs.md`,
   `analysis_spec_docs.md`, `docs/CODE_ANALYSIS_REPORT.md` and
   `.scratch/codemode-payloads.md` were **not** read, per the lane contract.
4. The research worker ran no build, gate, test or benchmark. Coordinator gates
   and public utility measurements are recorded separately, not as a benchmark
   comparing these external tools.
5. Where a professional tool's collaboration model depends on client-server
   deployment, the architecture is described but not recommended for Lume.
   See §8.
6. Version drift matters: the Autopsy pages below are 4.23.0, the detection
   rule set cited from the repository is `2026.11.1`, and the YARA ruleset is
   `engine/rules/dfir_mvp_ruleset.yar` with 4 rules. Any claim below is pinned
   to those versions.

## 2. What each tool's own documentation claims

### 2.1 Plaso (log2timeline)

`log2timeline` is the CLI extractor: it consumes evidence and writes a Plaso
storage file. `psort` post-processes that storage file; its own documentation
describes it as a tool to "filter, sort and run automatic analysis" on the
storage file, merging detected duplicate events. Output modules listed include
`dynamic`, `json`, `json_line`, `kml`, `l2tcsv`, `l2ttln`, `null`,
`opensearch`, `opensearch_ts`, `rawpy`, `tln` and `xlsx`. Filtering supports a
time slice around a timestamp of interest (`--slice`, `--slice_size`), range
filters on field values, and `--slicer` to keep surrounding events for context.
Analysis plugins exist for tagging, browser search, Windows services and
VirusTotal hash lookup, and run in the post-processing layer. All timestamps
are emitted in UTC by default, with an explicit `--output-time-zone` switch.

Sources:
https://plaso.readthedocs.io/en/latest/sources/user/Using-log2timeline.html
https://plaso.readthedocs.io/en/latest/sources/user/Using-psort.html

### 2.2 Velociraptor

Velociraptor presents itself as an endpoint visibility, collection and IR
platform. Its official documentation describes VQL artifacts that collect,
query and monitor endpoint state. The file-collection guide distinguishes
querying live endpoint data from copying files for preservation or analysis by
external tools. This is a different acquisition and deployment model from
Lume's operator-provided files, not a reason to add agents automatically.

Sources:
https://docs.velociraptor.app/docs/overview/
https://docs.velociraptor.app/docs/file_collection/

### 2.3 Autopsy 4.23.0

Autopsy is a graphical platform over The Sleuth Kit and other tools. Five
documented areas matter here.

**Workflow and case.** The workflow page describes opening a case, adding a
data source to it, and running ingest modules over that source.

Source: https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/workflow_page.html

**Timeline.** Since 4.13, timeline events are generated during ingest and
stored in the case database instead of a separate database, so older cases no
longer work with the timeline. An event has a timestamp, a type and a
description, grouped into a taxonomy: File System (modified, access, created,
changed), Web Activity (downloads, cookies, bookmarks, history, searches, form
auto-fill, form address) and Miscellaneous (messages, GPS routes, location
history, calls, email, recent documents, installed programs, EXIF, devices
attached, log entry, registry). Three visualizations exist: Counts View
(stacked bar chart, linear or logarithmic), Details View (clusters of similar
events) and List View (all events in order). Zooming has three independent
axes: time units, event type and description detail. Filters cover
hide-known-files, free text and event type, with a time-range slider, plus a
background histogram of all events in the case that deliberately ignores the
active filters. Events can be displayed in the local time zone or in UTC.

Source: https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/timeline_page.html

**Data source integrity.** The Data Source Integrity module verifies hashes
when the data source carries them (user-entered, or embedded in an E01 file),
or computes and stores them when it does not. On failure, an inbox message and
a pop-up warning appear, and the module also adds a persistent "Verification
Failed" artifact to the case, because the inbox messages disappear when the
case closes.

Source:
https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/data_source_integrity_page.html

**Multi-user case security.** Autopsy's multi-user model is a PostgreSQL
central database, a central Solr server, a central storage folder and an
ActiveMQ messaging service. The documentation states that the deployment must
be on a private network, that remote sites should connect via VPN, that folder
permissions restrict access to the case folder, and that **Solr does not
require a username or password** to connect and query it, so the services must
live on a network only authorized users can reach.

Source:
https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/multiuser_sec_page.html

**Central repository (cross-case correlation).** The central repository is an
ingest module plus a database holding correlatable properties: MD5 hash and
file path and name, email addresses, phone numbers, USB devices, wireless
SSIDs, MAC/IMEI/IMSI/ICCID, credit card numbers, OS accounts, installed
programs and app-specific accounts. Documented uses are finding other instances
of a property across cases and across data sources in the same case, alerting
when a previously notable property reappears in a future case, flagging devices
and users previously seen in other cases, flagging apps and domains **not** seen
in other cases, and storing hash sets shared among analysts. Tagging an
artifact "notable" changes its property's status in the repository, which then
behaves like a known-bad hash set for future ingests. Correlation occurrences
can be exported to CSV from the Content Viewer.

Source:
https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/central_repo_page.html

The same page states the boundary that matters most here: the SQLite database
"should only be used when a single client will be accessing the database" and
"can not be used with multi-user cases"; PostgreSQL "must be used if multiple
users will be using the same database"; and switching from SQLite does not copy
the existing contents over.

### 2.4 Other surveyed tools

Timesketch documents sketches with multiple timelines and views, JSON/JSONL/CSV
import, comments, stars and event tags. KAPE's official guide separates Targets,
which collect files, from Modules, which run programs against collected files
or other inputs. Zeek's quick start processes captured or live network traffic
and produces logs such as `conn.log` and `http.log`; JSON output requires
`LogAscii::use_json=T`, while the default remains TSV. These sources were
retrieved and cross-checked by the coordinator with Exa and Firecrawl.

Sources:
https://timesketch.org/guides/user/basic-concepts/
https://timesketch.org/guides/user/upload-data/
https://ericzimmerman.github.io/KapeDocs/
https://docs.zeek.org/en/current/quickstart.html

## 3. Lume today (REPO-FACT)

### 3.1 Collection and ingest

Evidence import records provenance fields including how it was collected
(`collection_method`, with "exportação com wevtutil" as the documented example),
collection tool and version, who provided it, when it was collected and an
authorization reference (`src/service/provenance.rs`). Automatic structured
parsing covers EVTX and JSONL (`is_analyzed_automatically`). Other formats are
preserved with hashes and do not gain structured parsing implicitly, although
the separate YARA analysis can still scan their original bytes.

The manifest states the scope as "Análise estruturada de logs EVTX e JSONL
delimitado; YARA complementa com assinaturas nos bytes originais; demais fontes
só por registro manual do analista." (`src/service/deliverables/mod.rs`).

Four analysis kinds exist and an unknown kind is rejected:
`EVTX_TIMELINE`, `JSONL_TIMELINE`, `YARA_SCAN`, `EVTX_DETECTION`
(`protocol/src/lib.rs`). `EVTX_DETECTION` does not run over JSONL
(`docs/API.md`). ADR-0033, accepted 2026-11-26, adds JSONL to the timeline and
explicitly does **not** reopen CSV, PCAP, remote sources or automatic detection
over JSONL. Its accepted mapping accepts only two input forms: the Lume
envelope `{"timestamp":"RFC3339","data":{...}}` and a Windows JSON event object
containing `Event`. Protocol batches, concatenated JSON, CSV and
Zeek/Wireshark-specific formats are not accepted implicitly; new mappings
require an ADR.

### 3.2 Timeline

Events are indexed into SQLite in a streaming pass over the engine's
`results.jsonl`, so memory does not grow with the number of events
(`index_timeline`, ADR-0021). Queries are paginated
(`TIMELINE_MAX_PAGE = 5_000`) and ordered by UTC; a test covers 100,000 events
paged in order without loading them all into memory.

The filter grammar supports free text plus `campo:valor` terms. Accepted keys are `ref`, `event` (aliases `id`, `eventid`), `user`, `host` (alias `computer`), `ip`, `src`, `dst`, `process` (alias `proc`), `action`, `outcome` (alias `result`), `provider`, `channel`, and the date range keys `from` and `to` (`src/service/timeline_filter.rs`). Note that the source and destination IP terms are `src:` and `dst:`, not `src_ip:` and `dst_ip:`. Keys are case-insensitive, distinct terms combine with AND, a comma inside one term means OR, and wildcards `%` and `_` are treated literally. Free text searches title, description, provider and channel, case-insensitively. `outcome` values are normalized to lower case. `ip:`, `src:` and `dst:` are exact matches, not substrings, and the IP fields they match are `src_ip` and `dst_ip` in the event row (`src/service/mod.rs`, `push_timeline_filter`). An invalid date or an empty range is an error for the analyst, never silently ignored. Unknown keys, URLs, Windows paths and empty values degrade to free text instead of failing.

The timeline is per-job: `latest_timeline_job` returns the most recent completed
timeline job for an evidence item, and the GUI shows the timeline for the
selected evidence without reanalyzing
(`docs/NATIVE_UI_ARCHITECTURE.md`).

Event fields carried into the timeline include host, user, src_ip, dst_ip,
process, action, outcome and source_type, extracted from the engine's
normalized event or backfilled from the raw record
(`timeline_event_from_item`). Text coming from logs is neutralized for display
but preserved intact in the database.

### 3.3 Case and multi-evidence grouping

Incidents are the grouping unit. Evidence links to an incident
(`evidence.incident_id`, `link_evidence_to_incident`), evidence is listed per
incident, and deleting an incident is a logical delete that preserves evidence,
analytical results and audit history. Findings, root causes, attack mappings,
IOCs, impact assessment, critical path, plan items and NIST gap analysis all
attach to an incident.

Practical consequence: there is **no cross-evidence query**. Every
`timeline_page` call is scoped to one `job_id`. Searching one IP across two
evidence files means two queries in the interface, with no merged chronological
view.

### 3.4 Detection and analyst confirmation

The deterministic EVTX ruleset (`docs/DETECTION_RULES.md`, rule set version
`2026.11.1`) contains 19 rules across AUTH, ACCESS, LATERAL, PRIV, PERS, EVAS,
EXEC, CRED, EXFIL and COLL categories, each mapped to an ATT&CK tactic and
technique. A separate YARA ruleset adds 4 rules
(`engine/rules/dfir_mvp_ruleset.yar`).

Rules produce only **candidates**. The golden rule is stated in the repository:
nothing becomes a finding, ATT&CK mapping or IOC without analyst confirmation,
an automatic rule's confidence never exceeds MEDIUM, and the absence of a
candidate does not prove the absence of an attack, because a rule only sees what
the log recorded.

Candidates carry first_seen, last_seen, event_count, event references, IOCs and
limitations, and are separated into confirmed, rejected and pending
(`DetectionSummary`, `src/service/deliverables/mod.rs`). Pending candidates are
explicitly reported as not evaluated and not counted as findings. An EVTX that
never had the rules run says "regras não executadas" instead of implying a clean
result, and a non-EVTX evidence says detection "não se aplica (só EVTX)".

### 3.5 Provenance, custody and integrity

Evidence is hashed on import with blake3 and SHA-256 (`hash_file`). A chain of
custody table records sequence, action, actor, timestamp and reason, and
`audit::verify_custody` can check the chain. A digest mismatch after import is
recorded both as an audit event (`EVIDENCE_INTEGRITY_FAILURE`) and as a custody
entry, and the analysis is refused. Destroying evidence records the destruction
**before** touching the file, so a database failure aborts the purge; custody
and audit survive destruction while the file, job directories, timeline index,
detection candidates and job rows are removed.

The repository itself states the limit of this: hashing and custody after
registration detect later change, but do not prove origin, the environment time
zone, collection authorization or evidence completeness.

### 3.6 Export and reporting

Deliverables are five deterministic Markdown documents plus a deterministic
`caminho-critico.svg` and a `manifest.json` with schema `dfir-deliverables/1`,
carrying per-file SHA-256 and blake3 plus the full source result ids. Rendering
is a pure function of the collected data, so the same data yields the same
bytes, with `generated_at` confined to the manifest. A section with no data says
so instead of disappearing, and each item cites its originating result.

Redaction of personal data (IPs, emails, accounts, persons) is on by default,
and exporting without the mask requires an explicit typed confirmation in the
UI (`src/gui/deliverables.rs`). The manifest records redaction **by count,
never by value**.

Two export paths exist: `generate` (7 files) and `generate_signed`, which signs
the directory with a detached signature, verifies the whole set locally and only
then writes the audit event; it never creates a key. Rewriting unsigned removes
a stale signature so an old artifact cannot appear to cover a new manifest
(`src/service/deliverables/mod.rs`).

Additionally, `export_incident_findings` exports IOCs and recommendations as a
structured bundle, deliberately reusing the same reader that feeds the UI so the
export cannot diverge from what was on screen (`src/service/findings.rs`).

Output paths are validated: the folder refuses to be inside the application's
internal storage (db, runtime, evidence, staging, sanitized, quarantine, logs,
backups), refuses an incident id that could become a path, refuses a symlinked
deliverables folder, writes atomically via temp file plus rename, and removes a
stale signature rather than following it.

The audit trail records only ids, counts, sizes, durations and error codes,
never evidence filenames, event content or output paths (ADR-0022).

### 3.7 Local single-user operation

The interface is native eframe/egui in the same binary, with no browser, no
HTTP server and no network port, not even on loopback (`AGENTS.md`, ADR-0017).
UI-to-service calls are in-process; SQLite and engine subprocess work run on a
backend thread, never the UI thread. Jobs are owned by an exclusive lock and
recovered across instances (ADR-0031). Backups taken before a migration are
verified (ADR-0026). There is no telemetry.

## 4. Comparison by workflow stage

| Stage | Professional practice (cited) | Lume (REPO-FACT) | Gap |
|---|---|---|---|
| Acquisition | Plaso consumes evidence into a storage file; Velociraptor queries endpoints and can copy files for preservation | Operator-provided file, provenance recorded, no acquisition | Lume starts after collection |
| Multi-format ingest | Plaso parses many formats via extractors; Autopsy adds data sources via modules | Only `evtx` and `jsonl` | Narrow, and documented as scope |
| Timeline | Plaso `psort` filters, sorts and post-processes; Autopsy generates events during ingest into the case DB | Per-evidence timeline indexed in SQLite, pageable, filterable, UTC-ordered | No cross-evidence timeline |
| Timeline export | Plaso writes json, json_line, l2tcsv, l2ttln, kml, tln, xlsx, opensearch | No timeline-event export; only the five Markdown deliverables plus SVG and manifest | P1 |
| Detection | Plaso analysis plugins tag events and produce reports | 19 EVTX rules plus 4 YARA rules, candidates with confirm/reject/pending | Lume's accounting is stronger, reach is narrower |
| Collaboration | Autopsy multi-user with PostgreSQL/Solr/ActiveMQ; Timesketch sketches with comments, stars and tags | Single-user local, no sharing | Deliberate, see §8 |
| Case management | Autopsy case with data sources and modules; central repository across cases | Incidents group evidence and analytical results | No cross-incident correlation |
| Provenance | Autopsy Data Source Integrity verifies or computes hashes; E01 embeds them | blake3 and SHA-256 on import, custody chain, refused on mismatch | Strength, comparable |
| Export | Plaso formats above; Autopsy CSV of correlation occurrences | Deterministic Markdown plus manifest, optional detached signature, structured findings bundle | Different axis: report-grade, not row-grade |
| Operation | Velociraptor and Autopsy deployments assume servers | No network listener at all | Strength for the single-operator threat model |

## 5. What Lume already does at least as well

Stated plainly so the gaps are not read as general deficiency:

1. **Export integrity.** A manifest with per-file SHA-256 and blake3,
   deterministic rendering, an optional detached signature verified before the
   audit event is written, and a rewrite that removes a stale signature. The
   cited Autopsy and Plaso pages document no equivalent tamper-evident package.
2. **Redaction as the default, not an option.** Personal data is masked by
   default with typed confirmation required to turn it off, and the manifest
   records counts only. Autopsy's multi-user page treats access control as a
   network and folder-permission problem and states that Solr has no
   authentication, a genuinely different threat posture.
3. **Refusal to over-claim.** Pending candidates are reported as unevaluated, a
   non-run EVTX says so, a non-EVTX says detection does not apply, and a
   destroyed evidence reports as discarded rather than as having no candidates.
   Automatic rule confidence is capped at MEDIUM.
4. **Streaming scale.** The timeline index is built in a stream, with a test
   over 100,000 events paged in UTC order and a `--ignored` measurement path for
   one million.
5. **Fail-closed integrity.** A digest mismatch after import refuses the
   analysis and is recorded in both audit and custody; destruction is recorded
   before the file is touched.
6. **No listening surface.** With ADR-0017 there is no port to defend. Autopsy's
   own multi-user documentation recommends a private network and VPN for a
   feature set Lume does not need.

## 6. Weakness, stated as in the original review

1. **Input coverage.** EVTX and JSONL are useful but do not cover disk, MFT,
   registry, memory, network logs, email, or the wide variety of collector
   outputs.
2. **Analytical coverage.** 19 EVTX rules and 4 YARA rules are not a broad
   detection ecosystem, and automatic detection over JSONL does not exist.
3. **Acquisition context.** Hash and custody after registration do not prove
   forensically controlled acquisition, origin, environment time zone,
   collection authorization or evidence completeness.
4. **Investigation scale.** There is no collaboration, distributed queue, remote
   agents, multi-user dashboards or large-fleet management. This is coherent
   with a personal local product and is not a defect to fix indiscriminately.
5. **Professional-use evidence.** Technical tests are strong, but human
   interface acceptance, pending native platforms and authorized evaluation in a
   real incident remain outstanding.

## 7. Prioritized recommendations

Priority is the worker's recommendation for Lume's own roadmap, not a
requirement. P0 blocks a coherent workflow, P1 materially improves it, P2 is
useful later.

### P0

1. **Make the current workflow demonstrable end to end.** Keep a reproducible
   package with public evidence, hashes, configuration, versions, results,
   candidates, review and report. Record counts and diagnostics, with no
   unnecessary content in the logs.
2. **Run one complete path** on representative public data: import, timeline,
   detection, confirm or reject, incident, export, audit verification.
3. **Surface provenance and source gaps in the analysis flow.** An EVTX without
   Sysmon or command-line auditing must produce an explicit limitation, not a
   false sense of coverage. Lume already models declared source gaps
   (`SOURCE_GAP`); the workflow should force their use.
4. **Obtain human interface acceptance** and run the pending platforms before
   calling the product ready for general professional use.
5. **Measure performance on a larger corpus** with repetitions and a release
   build before optimizing. The small YARA measurement in this phase is not a
   capacity benchmark.

### P1

1. **A cross-evidence timeline.** One chronological view over every evidence
   linked to an incident. `INFERENCE`: this is the largest single workflow gap
   relative to Autopsy's timeline and Plaso's psort, because the timeline-centric
   tools surveyed here organize around that merged view.
2. **A timeline-event export.** Hand a filtered set of events to another tool
   or into a report body. `INFERENCE`: deliverables are report-grade while the
   professional tools are row-grade, so the underlying events cannot currently
   leave the application.
3. **Broaden ingest by interoperability, not by reimplementation.** For Plaso,
   prefer evaluating a documented JSONL exchange before reading its internal
   storage. This requires a field contract, declared losses, time zone, source
   identity and fixtures, plus an ADR for a new format or mapping.
4. **For KAPE and EvtxECmd**, choose specific outputs with use cases and
   fixtures. CSV does not enter automatically because JSONL already exists.
5. **For Zeek**, evaluate concrete JSON logs and the temporal and network fields
   actually needed. This implies no packet capture and no protocol analysis in
   the engine.
6. **Evaluate local annotations and saved views**, starting from problems
   reproduced in the personal workflow. Do not copy Timesketch's collaboration
   without a demonstrated need and an architectural decision.
7. **Keep external tools invocable** in the engineering and acquisition process,
   outside the production runtime, until an integration has a threat model, a
   contract and demonstrated value.

### P2

1. **Endpoint agents, fleet deployment, remote response and distributed
   collection** as Velociraptor does.
2. **A collaborative multi-user server** as Timesketch provides.
3. **A complete disk and filesystem suite** as Autopsy provides, or a network
   engine as Zeek provides.
4. **Reimplementing KAPE Targets/Modules or the Plaso parser set** without
   demonstrated need.

These may be useful in another product. Here they tend to increase runtime,
attack surface and operation without first improving the local workflow that
already exists.

### Recommended sequence

1. Close quality, documentation and acceptance of the current workflow.
2. Build a representative public corpus and measure usefulness, limitations and
   performance with repetitions.
3. Choose a single high-value interchange, with an ADR and fixtures.
4. Only then evaluate new parsers, Sigma, advanced annotations or external
   integrations.

## 8. The collaboration caveat

Autopsy's own documentation draws the line this review refuses to blur.

Autopsy states that its SQLite central repository should only be used when a
single client accesses the database, cannot be used with multi-user cases, and
that PostgreSQL **must** be used if multiple users share the same database, with
the migration not copying existing contents. Its multi-user page then states the
deployment must sit on a private network, that remote sites should use VPN, and
that Solr does not require authentication to query indexed content.

Lume is a local, single-operator tool with no listening socket (ADR-0017,
ADR-0031, ADR-0032). `INFERENCE`: the correlation *idea* of the central
repository, a property store with previously notable, previously seen and
previously unseen results, is portable to a single-operator SQLite design. The
collaboration *architecture* is not something to copy, because it would
introduce exactly the shared-database and unauthenticated-query problems that
Autopsy documents as its own operational constraints. Any cross-incident
correlation proposal should be evaluated as a local feature under a local-first
threat model, never as a step toward a client-server deployment, and any such
change needs its own ADR under the §1 precedence rules.

## 9. Interoperability is not just a file extension

Plaso, Timesketch, Hayabusa and Zeek all work with different JSON or JSONL
shapes. Lume accepts only a Windows JSON event or the `{timestamp,data}`
envelope defined in ADR-0033. Sharing a `.jsonl` extension does not demonstrate
compatibility. Every future interchange needs a fixture, a schema, a time zone
rule, a source identity, a loss diagnostic and a roundtrip test before entering
the product.

## 10. Sources

External, all accessed **2026-11-26**:

| Source | URL |
|---|---|
| Plaso: Using log2timeline | https://plaso.readthedocs.io/en/latest/sources/user/Using-log2timeline.html |
| Plaso: Using psort | https://plaso.readthedocs.io/en/latest/sources/user/Using-psort.html |
| Velociraptor: overview | https://docs.velociraptor.app/docs/overview/ |
| Velociraptor: file acquisition and preservation | https://docs.velociraptor.app/docs/file_collection/ |
| Plaso: documentation and supported formats | https://plaso.readthedocs.io/en/latest/ |
| Timesketch: basic concepts | https://timesketch.org/guides/user/basic-concepts/ |
| Timesketch: uploading timelines | https://timesketch.org/guides/user/upload-data/ |
| KAPE: Targets and Modules | https://ericzimmerman.github.io/KapeDocs/ |
| Zeek: quick start and JSON/TSV logs | https://docs.zeek.org/en/current/quickstart.html |
| Autopsy 4.23.0: workflow | https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/workflow_page.html |
| Autopsy 4.23.0: timeline | https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/timeline_page.html |
| Autopsy 4.23.0: data source integrity | https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/data_source_integrity_page.html |
| Autopsy 4.23.0: multi-user case security | https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/multiuser_sec_page.html |
| Autopsy 4.23.0: central repository | https://sleuthkit.org/autopsy/docs/user-docs/4.23.0/central_repo_page.html |

Repository files read for `REPO-FACT`, HEAD `42ebac0`: `src/service/mod.rs`,
`src/service/deliverables/mod.rs`, `src/service/findings.rs`,
`src/service/provenance.rs`, `protocol/src/lib.rs`, `protocol/src/jsonl.rs`,
`engine/rules/dfir_mvp_ruleset.yar`, `docs/DETECTION_RULES.md`,
`docs/adrs/ADR-0033-jsonl-timeline-delimitado.md`, `README.md`, `docs/API.md`,
`docs/NATIVE_UI_ARCHITECTURE.md`, `docs/OPERATION.md`.

## 11. PENDING

Only these narrower questions remain open, rather than the tool capabilities
resolved by the coordinator's Exa and Firecrawl review:

- Plaso guidance on multi-case or multi-analyst use.
- Exhaustive review of every parser, output module and current external release.
- Any execution or performance comparison with the external tools.

These gaps do not weaken the cited facts, but they prevent a claim of exhaustive
coverage or measured parity.

## 12. Where this lands

`docs/LUME_ROADMAP.md` priority 5 is operational testing of workflows, the
natural landing spot for the P0 and P1 items. This document does not edit that
roadmap, the RTM, or any ADR; the coordinator owns integration.

Toolchains de referência: `toolchains.toml`.
