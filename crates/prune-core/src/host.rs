//! 本机开机信息：开机时刻 + 已运行时长。
//!
//! 口径：`sysinfo::System::boot_time()`（Unix 秒，自 epoch）。uptime =
//! `now - boot`，读时现算。失败返回 Err——上层显示「—」，不填 0（S3）。

use serde::{Deserialize, Serialize};
use sysinfo::System;

/// 一次开机信息采样。字段 camelCase 直达前端。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootInfo {
    /// 开机时刻（Unix 秒）。进程生命周期内不变，直到机器重启。
    pub boot_at_sec: u64,
    /// 采样时已运行秒数（`now - boot`）。前端也可只拿 `bootAtSec` 本地推算。
    pub uptime_sec: u64,
    /// 采样墙钟（Unix 秒）
    pub sample_at: i64,
}

/// 读取开机时刻与当前已运行时长。
///
/// `boot_time == 0` 视为不可用（sysinfo 在未知平台会返回 0）。
pub fn collect() -> Result<BootInfo, String> {
    let boot_at_sec = System::boot_time();
    if boot_at_sec == 0 {
        return Err("boot_time unavailable".into());
    }
    let now = crate::swap::now_secs();
    Ok(BootInfo {
        boot_at_sec,
        uptime_sec: now.saturating_sub(boot_at_sec),
        sample_at: now as i64,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 真机上 boot_time 必须非 0，且 uptime 合理（小于机器寿命、大于 0）
    #[test]
    fn boot_info_is_sane_on_real_host() {
        let info = collect().expect("本机应能读到 boot_time");
        assert!(info.boot_at_sec > 0);
        assert!(info.uptime_sec > 0);
        assert!(info.sample_at as u64 >= info.boot_at_sec);
        // 已运行不应倒挂：sample = boot + uptime（允许 1s 时钟抖动）
        let rebuilt = info.boot_at_sec.saturating_add(info.uptime_sec);
        assert!((rebuilt as i64 - info.sample_at).abs() <= 1);
    }
}
