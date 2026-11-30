//! 闲置 / 孤儿嫌疑只读归因（Agent 日用入口）。
//!
//! 与 F18 灵动岛 `IdleServerMonitor` 的分工：
//! - 那边是**持续状态机**（30 min 零连接才提报，opt-in）；
//! - 这边是**瞬时证据**（此刻 ESTABLISHED=0 / ppid=1），给 CLI / MCP / GUI
//!   共用——Agent 不能等 30 分钟，也不能代杀。
//!
//! 纪律：
//! 1. 只产证据，不产「该杀掉」的判决；措辞用 idle_now / orphan_suspect；
//! 2. 无项目归属且不像运行时的系统监听永不进表（同 F18 S4 精神）；
//! 3. `conns == None`（本轮未统计）不进 idle_now——宁可漏报不可把未知当闲置；
//! 4. orphan_suspect 依赖调用方提供的 ppid 提示；缺提示时只报 idle_now。

use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use super::service::{is_runtime_comm, ServiceKind};
use super::{BindScope, PortEntry, Proto};

/// 调用方（CLI / MCP）从进程表摘出来的旁证。核心层不自己扫进程——
/// 保持本模块纯函数、可单测、零 IO。
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ProcHint {
    pub ppid: i32,
    /// Unix epoch 秒（sysinfo `start_time`）；0 = 不可用
    pub start_time: u64,
    pub rss: u64,
}

/// 一条闲置 / 孤儿嫌疑证据。可同时带两个标签。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IdleEvidence {
    pub port: u16,
    pub proto: Proto,
    pub pid: Option<i32>,
    pub comm: String,
    pub project: Option<String>,
    pub project_label: Option<String>,
    pub exposure: BindScope,
    /// 本轮 ESTABLISHED；idle_now 恒为 Some(0)
    pub established: Option<u32>,
    /// 进程存活分钟（由 start_time 推导）；读不到为 null，不填 0
    pub age_minutes: Option<u64>,
    pub ppid: Option<i32>,
    pub rss: Option<u64>,
    pub service: Option<ServiceKind>,
    /// 标签：`idle_now` / `orphan_suspect`（可并存）
    pub tags: Vec<String>,
    /// 可转述的证据句（只陈述事实）
    pub evidence: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IdleReport {
    pub items: Vec<IdleEvidence>,
    pub idle_now: usize,
    pub orphan_suspect: usize,
    /// 给 Agent 的硬纪律——便利在对家（Stat Space kill），信任在这边
    pub note: String,
}

const NOTE: &str = "只读归因，不代杀：idle_now = 此刻零 ESTABLISHED 的项目监听；\
orphan_suspect = ppid=1（疑似被 launchd/init 收养）且像开发运行时。\
这是瞬时证据，不是灵动岛 30 分钟闲置判定。停服务请用户在项目或 Prune 端口页确认。";

/// 从端口快照 + 可选进程旁证产出证据表。
///
/// `now_unix`：当前 Unix 秒，用于 `age_minutes`；传 0 则不做年龄推算。
pub fn classify(
    entries: &[PortEntry],
    hints: &HashMap<i32, ProcHint>,
    now_unix: u64,
) -> IdleReport {
    let mut items = Vec::new();
    for e in entries {
        if e.proto != Proto::Tcp || e.listeners.is_empty() {
            continue;
        }
        let primary = e.primary();
        let has_project = e.listeners.iter().any(|b| b.project.is_some());
        let runtime_like = primary
            .map(|b| is_runtime_comm(&b.comm) || looks_like_dev_comm(&b.comm))
            .unwrap_or(false)
            || matches!(
                e.service,
                Some(ServiceKind::DevServer | ServiceKind::Web | ServiceKind::Mcp)
            );

        // 参与门槛：有项目归属，或像开发运行时——系统服务永不进表
        if !has_project && !runtime_like {
            continue;
        }

        let idle_now = matches!(e.conns, Some(0));
        let pid = primary.and_then(|b| b.pid);
        let hint = pid.and_then(|p| hints.get(&p).copied());
        let orphan = hint
            .map(|h| h.ppid == 1 && (has_project || runtime_like))
            .unwrap_or(false);

        if !idle_now && !orphan {
            continue;
        }

        let mut tags = Vec::new();
        let mut evidence = Vec::new();
        if idle_now {
            tags.push("idle_now".into());
            evidence.push("本轮 ESTABLISHED = 0（瞬时闲置，非 30 分钟窗口）".into());
        }
        if orphan {
            tags.push("orphan_suspect".into());
            let ppid = hint.map(|h| h.ppid).unwrap_or(1);
            evidence.push(format!(
                "ppid={ppid}（疑似终端关掉后被 launchd/init 收养；只是嫌疑，不是判决）"
            ));
        }
        if has_project {
            if let Some(label) = primary.and_then(|b| b.project_label.as_deref()) {
                evidence.push(format!("项目归属 {label}"));
            } else if let Some(path) = primary.and_then(|b| b.project.as_deref()) {
                evidence.push(format!("项目路径 {path}"));
            }
        }
        if let Some(svc) = e.service {
            evidence.push(format!("服务类型推断 {svc:?}"));
        }

        let age_minutes = hint.and_then(|h| {
            if h.start_time == 0 || now_unix == 0 || now_unix < h.start_time {
                None
            } else {
                Some((now_unix - h.start_time) / 60)
            }
        });
        if let Some(m) = age_minutes {
            evidence.push(format!("进程已存活约 {m} 分钟"));
        }

        items.push(IdleEvidence {
            port: e.port,
            proto: e.proto,
            pid,
            comm: primary.map(|b| b.comm.clone()).unwrap_or_default(),
            project: primary.and_then(|b| b.project.clone()),
            project_label: primary.and_then(|b| b.project_label.clone()),
            exposure: e.exposure,
            established: e.conns,
            age_minutes,
            ppid: hint.map(|h| h.ppid),
            rss: hint.map(|h| h.rss),
            service: e.service,
            tags,
            evidence,
        });
    }

    items.sort_by(|a, b| {
        let ao = a.tags.iter().any(|t| t == "orphan_suspect") as u8;
        let bo = b.tags.iter().any(|t| t == "orphan_suspect") as u8;
        // orphan 置顶，其次 idle，再按端口
        bo.cmp(&ao)
            .then_with(|| {
                let ai = a.tags.iter().any(|t| t == "idle_now") as u8;
                let bi = b.tags.iter().any(|t| t == "idle_now") as u8;
                bi.cmp(&ai)
            })
            .then_with(|| a.port.cmp(&b.port))
    });

    let idle_now = items
        .iter()
        .filter(|i| i.tags.iter().any(|t| t == "idle_now"))
        .count();
    let orphan_suspect = items
        .iter()
        .filter(|i| i.tags.iter().any(|t| t == "orphan_suspect"))
        .count();

    IdleReport {
        items,
        idle_now,
        orphan_suspect,
        note: NOTE.into(),
    }
}

fn looks_like_dev_comm(comm: &str) -> bool {
    let c = comm.to_lowercase();
    [
        "vite",
        "next-server",
        "next",
        "webpack",
        "esbuild",
        "turbo",
        "nuxt",
        "astro",
        "remix",
        "wrangler",
        "prisma",
        "uvicorn",
        "gunicorn",
        "flask",
        "django",
        "rails",
        "spring",
        "gradle",
        "mvn",
    ]
    .iter()
    .any(|p| c == *p || c.starts_with(&format!("{p}-")) || c.contains(p))
}

/// 测试辅助：构造一条有项目归属的 TCP 监听。
#[cfg(test)]
pub fn test_entry(
    port: u16,
    comm: &str,
    pid: i32,
    project: Option<&str>,
    conns: Option<u32>,
    service: Option<ServiceKind>,
) -> PortEntry {
    PortEntry {
        port,
        proto: Proto::Tcp,
        listeners: vec![super::PortBinding {
            port,
            proto: Proto::Tcp,
            scope: BindScope::Loopback,
            addr: "127.0.0.1".into(),
            v6: false,
            pid: Some(pid),
            comm: comm.into(),
            start_time: 0,
            project: project.map(|p| p.into()),
            project_label: project.map(|p| {
                p.rsplit('/').next().unwrap_or(p).to_string()
            }),
        }],
        conns,
        exposure: BindScope::Loopback,
        watched: true,
        note: None,
        service,
        inbound: None,
        drift: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn idle_now_requires_zero_established_and_project() {
        let e = test_entry(3000, "node", 42, Some("/Users/x/app"), Some(0), None);
        let report = classify(&[e], &HashMap::new(), 0);
        assert_eq!(report.idle_now, 1);
        assert_eq!(report.orphan_suspect, 0);
        assert_eq!(report.items[0].tags, vec!["idle_now".to_string()]);
    }

    #[test]
    fn unknown_conns_never_idle() {
        let e = test_entry(3000, "node", 42, Some("/Users/x/app"), None, None);
        let report = classify(&[e], &HashMap::new(), 0);
        assert!(report.items.is_empty());
    }

    #[test]
    fn system_listener_without_project_skipped() {
        let e = test_entry(5353, "mDNSResponder", 1, None, Some(0), None);
        let report = classify(&[e], &HashMap::new(), 0);
        assert!(report.items.is_empty());
    }

    #[test]
    fn orphan_suspect_needs_ppid_one() {
        let e = test_entry(
            5173,
            "node",
            99,
            Some("/Users/x/web"),
            Some(3),
            Some(ServiceKind::DevServer),
        );
        let mut hints = HashMap::new();
        hints.insert(
            99,
            ProcHint {
                ppid: 1,
                start_time: 1_700_000_000,
                rss: 200_000_000,
            },
        );
        let report = classify(&[e], &hints, 1_700_003_600);
        assert_eq!(report.orphan_suspect, 1);
        assert_eq!(report.idle_now, 0);
        assert_eq!(report.items[0].age_minutes, Some(60));
        assert!(report.items[0].tags.iter().any(|t| t == "orphan_suspect"));
    }

    #[test]
    fn both_tags_when_idle_and_orphaned() {
        let e = test_entry(3000, "vite", 7, Some("/Users/x/a"), Some(0), None);
        let mut hints = HashMap::new();
        hints.insert(
            7,
            ProcHint {
                ppid: 1,
                start_time: 0,
                rss: 1,
            },
        );
        let report = classify(&[e], &hints, 0);
        assert_eq!(report.idle_now, 1);
        assert_eq!(report.orphan_suspect, 1);
        assert_eq!(
            report.items[0].tags,
            vec!["idle_now".to_string(), "orphan_suspect".to_string()]
        );
    }

    #[test]
    fn active_project_server_not_listed() {
        let e = test_entry(3000, "node", 42, Some("/Users/x/app"), Some(4), None);
        let mut hints = HashMap::new();
        hints.insert(
            42,
            ProcHint {
                ppid: 500,
                start_time: 1,
                rss: 1,
            },
        );
        let report = classify(&[e], &hints, 100);
        assert!(report.items.is_empty());
    }

    #[test]
    fn note_forbids_kill_convenience() {
        let report = classify(&[], &HashMap::new(), 0);
        assert!(report.note.contains("不代杀"));
        assert!(report.note.contains("瞬时证据"));
    }
}
