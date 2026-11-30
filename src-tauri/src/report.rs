//! 设置页「体检报告」入口。
//!
//! D-14：组装逻辑在 `prune report`（prune-cli）。GUI 只探测本机 CLI，
//! 再 spawn 一次 `report --md --out <app_data/reports/>`，读回路径与降级提示。

use serde::Serialize;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};

/// `prune report` 自本版本起存在；更老的 CLI 仍可跑 doctor，但报告入口要求 ≥ 0.18。
const MIN_VERSION: (u64, u64) = (0, 18);

#[derive(Serialize, Clone)]
pub struct CliInfo {
    pub path: String,
    pub version: String,
}

#[derive(Serialize)]
pub struct ReportOutcome {
    pub path: String,
    pub elapsed_s: u64,
    pub degraded: Vec<String>,
    pub cli_version: String,
}

fn candidate_paths() -> Vec<PathBuf> {
    let mut v = Vec::new();
    for p in ["/opt/homebrew/bin/prune", "/usr/local/bin/prune"] {
        v.push(PathBuf::from(p));
    }
    if let Ok(home) = std::env::var("HOME") {
        v.push(PathBuf::from(home).join(".cargo/bin/prune"));
    }
    if let Ok(path) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path) {
            v.push(dir.join("prune"));
        }
    }
    v
}

fn parse_version(stdout: &str) -> Option<String> {
    for word in stdout.split_whitespace() {
        let w = word.trim_start_matches('v');
        let mut it = w.split('.');
        let maj = match it.next().and_then(|s| s.parse::<u64>().ok()) {
            Some(m) => m,
            None => continue,
        };
        let min = match it.next().and_then(|s| s.parse::<u64>().ok()) {
            Some(m) => m,
            None => continue,
        };
        let patch = it.next().and_then(|s| s.parse::<u64>().ok());
        if maj < MIN_VERSION.0 || (maj == MIN_VERSION.0 && min < MIN_VERSION.1) {
            return None;
        }
        return Some(format!(
            "v{maj}.{min}{}",
            patch.map(|p| format!(".{p}")).unwrap_or_default()
        ));
    }
    None
}

pub fn detect_cli() -> Option<CliInfo> {
    for c in candidate_paths() {
        if !c.is_file() {
            continue;
        }
        if let Ok(out) = Command::new(&c).arg("--version").output() {
            if out.status.success() {
                if let Some(v) = parse_version(&String::from_utf8_lossy(&out.stdout)) {
                    return Some(CliInfo {
                        path: c.display().to_string(),
                        version: v,
                    });
                }
            }
        }
    }
    None
}

#[tauri::command]
pub fn report_cli_detect() -> Option<CliInfo> {
    detect_cli()
}

fn run_with_timeout(bin: &str, args: &[&str], timeout: Duration) -> Result<(String, String, i32), String> {
    let (tx, rx) = mpsc::channel();
    let bin = bin.to_string();
    let args: Vec<String> = args.iter().map(|s| s.to_string()).collect();
    thread::spawn(move || {
        let res = Command::new(&bin)
            .args(&args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output();
        let _ = tx.send(res);
    });
    match rx.recv_timeout(timeout) {
        Ok(Ok(out)) => Ok((
            String::from_utf8_lossy(&out.stdout).into_owned(),
            String::from_utf8_lossy(&out.stderr).into_owned(),
            out.status.code().unwrap_or(-1),
        )),
        Ok(Err(e)) => Err(e.to_string()),
        Err(_) => Err("执行超时".into()),
    }
}

#[tauri::command]
pub async fn report_generate(app: AppHandle) -> Result<ReportOutcome, String> {
    let Some(cli) = detect_cli() else {
        return Err("未检测到可用的 prune CLI（需要 ≥ v0.18，含 `prune report`）".into());
    };
    let t0 = Instant::now();
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法定位应用数据目录：{e}"))?
        .join("reports");
    std::fs::create_dir_all(&dir).map_err(|e| format!("无法创建报告目录：{e}"))?;

    let bin = cli.path.clone();
    let dir_s = dir.display().to_string();
    let (stdout, stderr, code) = tauri::async_runtime::spawn_blocking(move || {
        run_with_timeout(
            &bin,
            &["report", "--md", "--out", &dir_s],
            Duration::from_secs(240),
        )
    })
    .await
    .map_err(|e| format!("采集任务失败：{e}"))?
    .map_err(|e| format!("prune report 失败：{e}"))?;

    let path = stdout
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty() && l.ends_with(".md"))
        .map(|s| s.to_string())
        .ok_or_else(|| {
            format!(
                "prune report 未返回报告路径（退出码 {code}）\nstderr: {}",
                stderr.trim()
            )
        })?;

    if code != 0 && !std::path::Path::new(&path).is_file() {
        return Err(format!(
            "prune report 失败（退出码 {code}）\nstderr: {}",
            stderr.trim()
        ));
    }

    let degraded: Vec<String> = stderr
        .lines()
        .filter(|l| l.starts_with("降级："))
        .map(|l| l.trim_start_matches("降级：").trim().to_string())
        .collect();

    Ok(ReportOutcome {
        path,
        elapsed_s: t0.elapsed().as_secs(),
        degraded,
        cli_version: cli.version,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_version_accepts_new_and_rejects_old() {
        assert_eq!(
            parse_version("prune v0.18.0\n").as_deref(),
            Some("v0.18.0")
        );
        assert_eq!(parse_version("prune v0.17.9\n"), None);
        assert_eq!(parse_version("not a version"), None);
    }
}
