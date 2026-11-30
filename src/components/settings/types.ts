/** 左菜单分区（settings-sidebar-eul-mockup）：顺序 = 设置项的自然层级，关于沉底 */
export type SectionKey = "appearance" | "system" | "island" | "hw" | "probe" | "about";

export interface IslandSettings {
  enabled: boolean;
  cpuPct: number;
  cpuSustainSec: number;
  cpuTolerancePct: number;
  swapPct: number;
  memSustainSec: number;
  /** 端口冲突保镖（M19）：关注端口新占用 / 多持有者 → 灵动岛提报 */
  portGuard: boolean;
  /** 局域网新面孔（M23）：邻居表出现新设备 → 灵动岛提报 */
  lanWatch: boolean;
  /** 闲置 dev server（F18，实验功能）：项目端口持续无访问 → 灵动岛提报。默认关 */
  idleServer: boolean;
  maxPerHour: number;
}

export interface IslandStatus {
  available: boolean;
  notchW: number;
  notchH: number;
}

export const DEFAULTS: IslandSettings = {
  enabled: true,
  cpuPct: 90,
  cpuSustainSec: 60,
  cpuTolerancePct: 90,
  swapPct: 80,
  memSustainSec: 30,
  portGuard: true,
  lanWatch: true,
  idleServer: false,
  maxPerHour: 6,
};