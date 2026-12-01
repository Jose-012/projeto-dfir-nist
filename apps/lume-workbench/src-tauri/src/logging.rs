//! Local JSON logs for the native shell.
//!
//! Only operation names, public error codes, retry flags, durations and process
//! mode are recorded. Paths, evidence/job IDs, filenames, event payloads,
//! provenance text and child stderr never enter these events.

use crate::contracts::ErrorCode;
use std::{
    ffi::OsString,
    fs::{self, File, OpenOptions},
    io::{self, Write},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tracing_subscriber::{fmt::MakeWriter, layer::SubscriberExt, util::SubscriberInitExt};

pub const LOG_FILE_NAME: &str = "workbench.log";
const MAX_LOG_BYTES: u64 = 5 * 1024 * 1024;
const KEEP_FILES: usize = 5;

struct State {
    dir: PathBuf,
    file: Option<File>,
    size: u64,
    max_bytes: u64,
    keep: usize,
}

impl State {
    fn path(&self, index: usize) -> PathBuf {
        if index == 0 {
            self.dir.join(LOG_FILE_NAME)
        } else {
            self.dir.join(format!("{LOG_FILE_NAME}.{index}"))
        }
    }

    fn open_current(&mut self) -> io::Result<()> {
        let mut options = OpenOptions::new();
        options.create(true).append(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        let file = options.open(self.path(0))?;
        self.size = file.metadata()?.len();
        self.file = Some(file);
        Ok(())
    }

    fn rotate(&mut self) -> io::Result<()> {
        self.file = None;
        match fs::remove_file(self.path(self.keep - 1)) {
            Ok(()) => {}
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            Err(error) => return Err(error),
        }
        for index in (0..self.keep - 1).rev() {
            let from = self.path(index);
            if from.exists() {
                fs::rename(&from, self.path(index + 1))?;
            }
        }
        self.open_current()
    }

    fn write(&mut self, buf: &[u8]) -> io::Result<()> {
        if self.file.is_none() {
            self.open_current()?;
        }
        if self.size > 0 && self.size + buf.len() as u64 > self.max_bytes {
            self.rotate()?;
        }
        if let Some(file) = self.file.as_mut() {
            file.write_all(buf)?;
            self.size += buf.len() as u64;
        }
        Ok(())
    }
}

#[derive(Clone)]
pub(crate) struct RotatingLog {
    state: Arc<Mutex<State>>,
}

impl RotatingLog {
    pub(crate) fn open(dir: &Path, max_bytes: u64, keep: usize) -> io::Result<Self> {
        let mut builder = fs::DirBuilder::new();
        builder.recursive(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            builder.mode(0o700);
        }
        builder.create(dir)?;
        let mut state = State {
            dir: dir.to_path_buf(),
            file: None,
            size: 0,
            max_bytes,
            keep: keep.max(2),
        };
        state.open_current()?;
        Ok(Self {
            state: Arc::new(Mutex::new(state)),
        })
    }
}

pub(crate) struct LogWriter(Arc<Mutex<State>>);

impl Write for LogWriter {
    fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
        let mut state = self
            .0
            .lock()
            .map_err(|_| io::Error::other("local log lock is poisoned"))?;
        state.write(buf)?;
        Ok(buf.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        let mut state = self
            .0
            .lock()
            .map_err(|_| io::Error::other("local log lock is poisoned"))?;
        if let Some(file) = state.file.as_mut() {
            file.flush()?;
        }
        Ok(())
    }
}

impl<'a> MakeWriter<'a> for RotatingLog {
    type Writer = LogWriter;

    fn make_writer(&'a self) -> Self::Writer {
        LogWriter(Arc::clone(&self.state))
    }
}

fn configured_logs_dir(value: Option<OsString>) -> Option<PathBuf> {
    value
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .map(|path| path.join("logs"))
}

fn select_logs_dir(explicit: Option<OsString>, fallback: Option<&Path>) -> Option<PathBuf> {
    match explicit.filter(|value| !value.is_empty()) {
        Some(value) => configured_logs_dir(Some(value)),
        None => configured_logs_dir(fallback.map(|path| path.as_os_str().to_owned())),
    }
}

/// Initializes stderr JSON and, when an absolute data root is configured or
/// resolved from the installed application, a private rotating file. Third-party
/// targets stay disabled so their messages cannot add paths or payloads to the log.
pub fn init_from_env_or(fallback_data_root: Option<&Path>) -> Option<PathBuf> {
    let logs_dir = select_logs_dir(
        std::env::var_os("LUME_WORKBENCH_DATA_ROOT"),
        fallback_data_root,
    );
    let filter = tracing_subscriber::EnvFilter::new("lume_workbench_shell=info");
    let stderr_layer = tracing_subscriber::fmt::layer()
        .json()
        .with_ansi(false)
        .with_writer(std::io::stderr);
    match logs_dir
        .as_deref()
        .map(|dir| RotatingLog::open(dir, MAX_LOG_BYTES, KEEP_FILES))
    {
        Some(Ok(log)) => {
            tracing_subscriber::registry()
                .with(filter)
                .with(stderr_layer)
                .with(
                    tracing_subscriber::fmt::layer()
                        .json()
                        .with_ansi(false)
                        .with_writer(log),
                )
                .init();
            logs_dir.map(|dir| dir.join(LOG_FILE_NAME))
        }
        Some(Err(_error)) => {
            tracing_subscriber::registry()
                .with(filter)
                .with(stderr_layer)
                .init();
            tracing::warn!("local log file unavailable; using stderr only");
            None
        }
        None => {
            tracing_subscriber::registry()
                .with(filter)
                .with(stderr_layer)
                .init();
            None
        }
    }
}

pub(crate) fn service_started(operation: &str) {
    tracing::info!(operation, "local service call started");
}

fn elapsed_millis(elapsed: Duration) -> u64 {
    u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
}

pub(crate) fn service_finished(operation: &str, elapsed: Duration) {
    tracing::info!(
        operation,
        elapsed_ms = elapsed_millis(elapsed),
        "local service call succeeded"
    );
}

pub(crate) fn service_failed(operation: &str, code: ErrorCode, retryable: bool, elapsed: Duration) {
    tracing::warn!(
        operation,
        ?code,
        retryable,
        elapsed_ms = elapsed_millis(elapsed),
        "local service call failed"
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_line(log: &RotatingLog, text: &str) {
        let mut writer = log.make_writer();
        writer.write_all(text.as_bytes()).expect("write");
    }

    #[test]
    fn rotation_is_bounded_and_the_latest_line_survives() {
        let dir = tempfile::tempdir().expect("dir");
        let log = RotatingLog::open(dir.path(), 20, 3).expect("open");
        for index in 0..10 {
            write_line(&log, &format!("linha-{index:02}-xxxxx\n"));
        }
        let names: Vec<String> = fs::read_dir(dir.path())
            .expect("list")
            .map(|entry| {
                entry
                    .expect("entry")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .collect();
        assert!(names.contains(&LOG_FILE_NAME.to_string()));
        assert!(names.contains(&format!("{LOG_FILE_NAME}.1")));
        assert!(names.contains(&format!("{LOG_FILE_NAME}.2")));
        assert!(!names.contains(&format!("{LOG_FILE_NAME}.3")));
        let current = fs::read_to_string(dir.path().join(LOG_FILE_NAME)).expect("read");
        assert!(current.contains("linha-09"));
        let all: String = names
            .iter()
            .map(|name| fs::read_to_string(dir.path().join(name)).unwrap_or_default())
            .collect();
        assert!(!all.contains("linha-00"));
    }

    #[cfg(unix)]
    #[test]
    fn log_file_is_private_to_the_owner() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().expect("dir");
        let _log = RotatingLog::open(dir.path(), 1024, 3).expect("open");
        let mode = fs::metadata(dir.path().join(LOG_FILE_NAME))
            .expect("metadata")
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o600);
    }

    #[test]
    fn only_an_absolute_configured_root_enables_file_logging() {
        let root = tempfile::tempdir().expect("dir");
        assert_eq!(
            configured_logs_dir(Some(root.path().as_os_str().to_owned())),
            Some(root.path().join("logs"))
        );
        assert_eq!(configured_logs_dir(Some(OsString::from("relative"))), None);
        assert_eq!(configured_logs_dir(Some(OsString::new())), None);
        assert_eq!(configured_logs_dir(None), None);
    }

    #[test]
    fn installed_log_root_preserves_explicit_precedence_and_fail_closed_paths() {
        let explicit = tempfile::tempdir().expect("explicit");
        let fallback = tempfile::tempdir().expect("fallback");
        assert_eq!(
            select_logs_dir(None, Some(fallback.path())),
            Some(fallback.path().join("logs"))
        );
        assert_eq!(
            select_logs_dir(
                Some(explicit.path().as_os_str().to_owned()),
                Some(fallback.path())
            ),
            Some(explicit.path().join("logs"))
        );
        assert_eq!(
            select_logs_dir(Some(OsString::from("relative")), Some(fallback.path())),
            None
        );
    }

    #[test]
    fn service_events_contain_no_path_payload_or_child_stderr() {
        let dir = tempfile::tempdir().expect("dir");
        let log = RotatingLog::open(dir.path(), 4096, 2).expect("open");
        let subscriber = tracing_subscriber::registry().with(
            tracing_subscriber::fmt::layer()
                .json()
                .with_ansi(false)
                .with_writer(log),
        );
        tracing::subscriber::with_default(subscriber, || {
            service_started("import");
            service_failed(
                "import",
                ErrorCode::Unavailable,
                true,
                Duration::from_millis(12),
            );
        });
        let text = fs::read_to_string(dir.path().join(LOG_FILE_NAME)).expect("read");
        assert!(text.contains("local service call failed"));
        assert!(text.contains("Unavailable"));
        assert!(text.contains("elapsed_ms"));
        for forbidden in [
            "/private/evidence.evtx",
            "job-secret",
            "child stderr",
            "authorization-reference",
        ] {
            assert!(!text.contains(forbidden));
        }
    }
}
