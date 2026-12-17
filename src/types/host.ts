/** 本机开机信息（Rust `host::BootInfo`，camelCase）。 */
export interface HostBoot {
  /** 开机时刻（Unix 秒） */
  bootAtSec: number;
  /** 采样时已运行秒数；前端也可只用 bootAtSec 本地推算 */
  uptimeSec: number;
  /** 采样墙钟（Unix 秒） */
  sampleAt: number;
}
