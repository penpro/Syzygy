//! Lifetime of the helper processes Syzygy starts: model engines, the app-managed relay, and the
//! LAN helpers.
//!
//! On Windows every such child joins one kill-on-close job object owned by this process. When
//! Syzygy exits for any reason, including a crash or a forced end from Task Manager, Windows closes
//! the job handle and ends the children with it, so a loaded model can no longer outlive the window
//! that started it.
//!
//! Engines left behind by an earlier session that ended before this protection existed are found
//! by exact executable path and parent liveness, never by process name: see [`reclaim_orphans`].
use std::path::{Path, PathBuf};
use std::process::Child;

/// Bind `child` to this process's lifetime. Failure is logged, never fatal: the child still runs,
/// and the normal graceful shutdown path still applies.
pub(crate) fn bind_to_app_lifetime(child: &Child, label: &str) {
    #[cfg(windows)]
    if let Err(error) = windows_impl::assign_to_app_job(child) {
        log::warn!("{label} will not stop automatically if Syzygy exits unexpectedly: {error}");
    }
    #[cfg(not(windows))]
    let _ = (child, label);
}

/// Who owns a running process that uses Syzygy's own engine executable.
#[cfg_attr(not(windows), allow(dead_code))] // reclaim is Windows-only for now
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum EngineOwner {
    /// Started by this process.
    ThisApp,
    /// Started by another Syzygy window that is still open. Not ours to stop.
    OtherLiveInstance,
    /// The Syzygy process that started it is gone.
    Orphaned,
}

/// Facts about an engine process's parent, gathered from the OS.
#[cfg_attr(not(windows), allow(dead_code))] // reclaim is Windows-only for now
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct ParentFacts {
    pub is_this_process: bool,
    /// The parent PID is in use by a running process.
    pub alive: bool,
    /// That process runs the same Syzygy executable as this one.
    pub same_executable: bool,
    /// That process started before the engine. A later start means the PID was reused.
    pub started_before_engine: bool,
}

/// Pure ownership rule, kept separate so it is testable without real processes.
#[cfg_attr(not(windows), allow(dead_code))] // reclaim is Windows-only for now
pub(crate) fn classify_engine_owner(parent: ParentFacts) -> EngineOwner {
    if parent.is_this_process {
        EngineOwner::ThisApp
    } else if parent.alive && parent.same_executable && parent.started_before_engine {
        EngineOwner::OtherLiveInstance
    } else {
        EngineOwner::Orphaned
    }
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub(crate) struct ReclaimReport {
    /// PIDs of leftover engines that were stopped.
    pub stopped: Vec<u32>,
    /// PIDs of engines that belong to another open Syzygy window and were left alone.
    pub other_instances: Vec<u32>,
    /// PIDs of engines this process started. Never stopped here: they are tracked and stopped by
    /// the engine lifecycle, and a concurrent start must not lose its fresh engine.
    pub own: Vec<u32>,
    pub failures: Vec<String>,
}

/// Stop every process running exactly `engine_exe` whose Syzygy parent is gone. Engines of this
/// process or of another open Syzygy window are reported, not touched.
pub(crate) fn reclaim_orphans(engine_exe: &Path) -> ReclaimReport {
    #[cfg(windows)]
    {
        windows_impl::reclaim(engine_exe)
    }
    #[cfg(not(windows))]
    {
        let _ = engine_exe;
        ReclaimReport::default()
    }
}

#[cfg_attr(not(windows), allow(dead_code))] // reclaim is Windows-only for now
fn comparable_path(path: &Path) -> String {
    let canonical = std::fs::canonicalize(path).unwrap_or_else(|_| PathBuf::from(path));
    let text = canonical.to_string_lossy().replace('/', "\\");
    text.strip_prefix(r"\\?\").unwrap_or(&text).to_lowercase()
}

#[cfg(windows)]
mod windows_impl {
    use super::{classify_engine_owner, comparable_path, EngineOwner, ParentFacts, ReclaimReport};
    use std::os::windows::io::AsRawHandle;
    use std::path::Path;
    use std::sync::OnceLock;
    use windows::core::PWSTR;
    use windows::Win32::Foundation::{CloseHandle, FILETIME, HANDLE, WAIT_OBJECT_0};
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    use windows::Win32::System::Threading::{
        GetProcessTimes, OpenProcess, QueryFullProcessImageNameW, TerminateProcess,
        WaitForSingleObject, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
        PROCESS_SYNCHRONIZE, PROCESS_TERMINATE,
    };

    const RECLAIM_EXIT_WAIT_MS: u32 = 8_000;

    /// Owned process/job handle, closed on drop.
    struct Owned(HANDLE);
    impl Drop for Owned {
        fn drop(&mut self) {
            unsafe {
                let _ = CloseHandle(self.0);
            }
        }
    }

    /// A fresh kill-on-close job. Its processes end when the last handle to it closes.
    pub(super) fn new_kill_on_close_job() -> Result<HANDLE, String> {
        unsafe {
            let job = CreateJobObjectW(None, None).map_err(|e| format!("create job: {e}"))?;
            let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if let Err(error) = SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                &limits as *const _ as *const core::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            ) {
                let _ = CloseHandle(job);
                return Err(format!("configure job: {error}"));
            }
            Ok(job)
        }
    }

    pub(super) fn assign(job: HANDLE, child: &std::process::Child) -> Result<(), String> {
        let process = HANDLE(child.as_raw_handle());
        unsafe { AssignProcessToJobObject(job, process) }
            .map_err(|e| format!("assign process {} to job: {e}", child.id()))
    }

    /// The app-wide job. Its handle is deliberately never closed: the OS closes it when this
    /// process ends, which is exactly when the children must stop.
    pub(super) fn assign_to_app_job(child: &std::process::Child) -> Result<(), String> {
        static APP_JOB: OnceLock<Result<usize, String>> = OnceLock::new();
        let job = APP_JOB
            .get_or_init(|| new_kill_on_close_job().map(|handle| handle.0 as usize))
            .clone()?;
        assign(HANDLE(job as *mut core::ffi::c_void), child)
    }

    struct ProcessEntry {
        pid: u32,
        parent: u32,
    }

    fn processes() -> Result<Vec<ProcessEntry>, String> {
        unsafe {
            let snapshot = Owned(
                CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
                    .map_err(|e| format!("list processes: {e}"))?,
            );
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            let mut list = Vec::new();
            let mut more = Process32FirstW(snapshot.0, &mut entry).is_ok();
            while more {
                list.push(ProcessEntry {
                    pid: entry.th32ProcessID,
                    parent: entry.th32ParentProcessID,
                });
                more = Process32NextW(snapshot.0, &mut entry).is_ok();
            }
            Ok(list)
        }
    }

    fn open(pid: u32, terminate: bool) -> Option<Owned> {
        let mut access = PROCESS_QUERY_LIMITED_INFORMATION;
        if terminate {
            access |= PROCESS_TERMINATE | PROCESS_SYNCHRONIZE;
        }
        unsafe { OpenProcess(access, false, pid) }.ok().map(Owned)
    }

    fn image_path(process: &Owned) -> Option<String> {
        let mut buffer = vec![0u16; 32_768];
        let mut length = buffer.len() as u32;
        unsafe {
            QueryFullProcessImageNameW(
                process.0,
                PROCESS_NAME_WIN32,
                PWSTR(buffer.as_mut_ptr()),
                &mut length,
            )
        }
        .ok()?;
        Some(String::from_utf16_lossy(&buffer[..length as usize]))
    }

    fn creation_time(process: &Owned) -> Option<u64> {
        let (mut created, mut exited, mut kernel, mut user) = (
            FILETIME::default(),
            FILETIME::default(),
            FILETIME::default(),
            FILETIME::default(),
        );
        unsafe { GetProcessTimes(process.0, &mut created, &mut exited, &mut kernel, &mut user) }
            .ok()?;
        Some(((created.dwHighDateTime as u64) << 32) | created.dwLowDateTime as u64)
    }

    pub(super) fn reclaim(engine_exe: &Path) -> ReclaimReport {
        let mut report = ReclaimReport::default();
        let target = comparable_path(engine_exe);
        let this_exe = std::env::current_exe()
            .map(|path| comparable_path(&path))
            .unwrap_or_default();
        let this_pid = std::process::id();
        let list = match processes() {
            Ok(list) => list,
            Err(error) => {
                report.failures.push(error);
                return report;
            }
        };
        for entry in list {
            let Some(process) = open(entry.pid, false) else {
                continue;
            };
            let Some(path) = image_path(&process) else {
                continue;
            };
            if comparable_path(Path::new(&path)) != target {
                continue;
            }
            let engine_started = creation_time(&process).unwrap_or(0);
            let parent = open(entry.parent, false);
            let facts = ParentFacts {
                is_this_process: entry.parent == this_pid,
                alive: parent.is_some(),
                same_executable: parent
                    .as_ref()
                    .and_then(image_path)
                    .map(|path| comparable_path(Path::new(&path)) == this_exe)
                    .unwrap_or(false),
                started_before_engine: parent
                    .as_ref()
                    .and_then(creation_time)
                    .map(|started| started <= engine_started)
                    .unwrap_or(false),
            };
            match classify_engine_owner(facts) {
                EngineOwner::OtherLiveInstance => report.other_instances.push(entry.pid),
                EngineOwner::ThisApp => report.own.push(entry.pid),
                EngineOwner::Orphaned => match stop(entry.pid) {
                    Ok(()) => report.stopped.push(entry.pid),
                    Err(error) => report.failures.push(error),
                },
            }
        }
        report
    }

    fn stop(pid: u32) -> Result<(), String> {
        let process = open(pid, true)
            .ok_or_else(|| format!("Could not open leftover local AI process {pid} to stop it"))?;
        let terminated = unsafe { TerminateProcess(process.0, 1) };
        // An already-exiting process may refuse termination; the wait below is the proof.
        if unsafe { WaitForSingleObject(process.0, RECLAIM_EXIT_WAIT_MS) } == WAIT_OBJECT_0 {
            log::info!("Stopped leftover local AI process {pid}");
            return Ok(());
        }
        Err(match terminated {
            Err(error) => format!("Could not stop leftover local AI process {pid}: {error}"),
            Ok(()) => format!(
                "Leftover local AI process {pid} was still running after {} seconds",
                RECLAIM_EXIT_WAIT_MS / 1000
            ),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn facts(is_this: bool, alive: bool, same: bool, before: bool) -> ParentFacts {
        ParentFacts {
            is_this_process: is_this,
            alive,
            same_executable: same,
            started_before_engine: before,
        }
    }

    #[test]
    fn only_a_live_earlier_syzygy_parent_protects_an_engine() {
        assert_eq!(
            classify_engine_owner(facts(true, true, true, true)),
            EngineOwner::ThisApp
        );
        assert_eq!(
            classify_engine_owner(facts(false, true, true, true)),
            EngineOwner::OtherLiveInstance
        );
        // Parent gone: the crash/forced-exit case that blocked the switch and the close.
        assert_eq!(
            classify_engine_owner(facts(false, false, false, false)),
            EngineOwner::Orphaned
        );
        // PID reused by an unrelated program.
        assert_eq!(
            classify_engine_owner(facts(false, true, false, true)),
            EngineOwner::Orphaned
        );
        // PID reused by a later Syzygy that did not start this engine.
        assert_eq!(
            classify_engine_owner(facts(false, true, true, false)),
            EngineOwner::Orphaned
        );
    }

    #[cfg(windows)]
    fn long_running(program: &Path) -> Child {
        use std::os::windows::process::CommandExt;
        std::process::Command::new(program)
            .args(["-n", "120", "127.0.0.1"])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .creation_flags(0x0800_0000)
            .spawn()
            .expect("spawn long-running child")
    }

    #[cfg(windows)]
    fn exits_within(child: &mut Child, seconds: u64) -> bool {
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(seconds);
        while std::time::Instant::now() < deadline {
            if child.try_wait().unwrap().is_some() {
                return true;
            }
            std::thread::sleep(std::time::Duration::from_millis(25));
        }
        false
    }

    #[cfg(windows)]
    #[test]
    fn closing_the_job_ends_bound_children_as_process_exit_does() {
        let ping = Path::new(r"C:\Windows\System32\PING.EXE");
        let mut child = long_running(ping);
        let job = windows_impl::new_kill_on_close_job().unwrap();
        windows_impl::assign(job, &child).unwrap();
        assert!(child.try_wait().unwrap().is_none());
        unsafe {
            let _ = windows::Win32::Foundation::CloseHandle(job);
        }
        assert!(exits_within(&mut child, 5), "bound child outlived its job");
    }

    #[cfg(windows)]
    #[test]
    fn reclaim_stops_only_processes_of_the_exact_engine_executable() {
        let unique = format!(
            "syzygy-reclaim-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let dir = std::env::temp_dir().join(unique);
        std::fs::create_dir_all(&dir).unwrap();
        let engine = dir.join("engine-under-test.exe");
        std::fs::copy(r"C:\Windows\System32\PING.EXE", &engine).unwrap();

        // Same program at a different path: must be left alone.
        let mut bystander = long_running(Path::new(r"C:\Windows\System32\PING.EXE"));
        // Started by this process: reported as its own, never stopped by reclaim.
        let mut own = long_running(&engine);
        // Parent exits immediately: a true orphan with a dead parent.
        // raw_arg: std's argument escaping turns the empty start title into `\"\"`, which
        // `start` then tries to open as a program and shows a Windows error box.
        use std::os::windows::process::CommandExt;
        let launcher = std::process::Command::new("cmd")
            .raw_arg(format!(
                "/C start \"\" /B \"{}\" -n 120 127.0.0.1",
                engine.display()
            ))
            .creation_flags(0x0800_0000)
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status()
            .unwrap();
        assert!(launcher.success());
        std::thread::sleep(std::time::Duration::from_millis(300));

        let report = reclaim_orphans(&engine);
        assert!(report.failures.is_empty(), "{:?}", report.failures);
        assert!(report.other_instances.is_empty());
        assert_eq!(report.stopped.len(), 1, "{report:?}");
        assert!(!report.stopped.contains(&own.id()));
        assert_eq!(report.own, vec![own.id()]);
        assert!(
            own.try_wait().unwrap().is_none(),
            "this process's own engine was stopped"
        );
        assert!(
            bystander.try_wait().unwrap().is_none(),
            "a different executable was stopped"
        );
        let again = reclaim_orphans(&engine);
        assert!(
            again.stopped.is_empty() && again.failures.is_empty(),
            "{again:?}"
        );

        let _ = own.kill();
        let _ = own.wait();
        let _ = bystander.kill();
        let _ = bystander.wait();
        let _ = std::fs::remove_dir_all(&dir);
    }
}
