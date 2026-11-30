import {
  ChipIcon,
  DatabaseIcon,
  DownloadIcon,
  MemoryCloudIcon,
  PortJackIcon,
  StackIcon,
} from "../icons";
import type { NoParamKey } from "../../i18n/types";
import { totalOf, type FamilyMem, type ProcMem } from "../../types/mem";
import {
  connsOfPids,
  netSpeedOfPids,
  type ConnStats,
  type NetSpeedSample,
  type PortEntry,
  type PortSnapshot,
  type Speed,
} from "../../types/net";
import type { BundleMap, BundleSize } from "../../types/appdisk";
import type { SortKey } from "../../types/appsort";

/** 默认只渲染前 12 张卡：48 张要滚 8 屏，没人会看完（方案 §4.3） */
export const DEFAULT_VISIBLE = 12;

/** 进程数到这个量级就标警示色：Chrome / Electron 家族的典型「进程爆炸」信号 */
export const PROC_WARN = 20;

/**
 * 排序维度（eul 式图标化）：每个 chip = 域色图标 + 短标签，
 * 颜色即语义（mem 蓝 / cpu 紫 / 端口琥珀 / 网速青），与卡内指标同一套配色。
 * 同时作为页面「透镜」：卡片顶缘洗光跟随当前排序的域色。
 */
export const SORTS: {
  key: SortKey;
  labelKey: NoParamKey;
  icon: typeof MemoryCloudIcon;
  color: string;
}[] = [
  { key: "mem", labelKey: "resources.sort.mem", icon: MemoryCloudIcon, color: "var(--color-info)" },
  { key: "cpu", labelKey: "resources.sort.cpu", icon: ChipIcon, color: "var(--color-domain-cpu)" },
  { key: "procs", labelKey: "resources.sort.procs", icon: StackIcon, color: "var(--color-ink-dim)" },
  { key: "disk", labelKey: "resources.sort.disk", icon: DatabaseIcon, color: "var(--color-accent)" },
  { key: "ports", labelKey: "resources.sort.ports", icon: PortJackIcon, color: "var(--color-domain-port)" },
  { key: "down", labelKey: "resources.sort.down", icon: DownloadIcon, color: "var(--color-domain-net)" },
];

/** 大户 spotlight 的四个维度：顺序固定，点一下就切到对应排序 */
export const SPOTS: { key: SortKey; labelKey: NoParamKey }[] = [
  { key: "mem", labelKey: "resources.sort.mem" },
  { key: "cpu", labelKey: "resources.sort.cpu" },
  { key: "procs", labelKey: "resources.sort.procs" },
  { key: "down", labelKey: "resources.sort.down" },
];

export interface Row {
  family: FamilyMem;
  members: ProcMem[];
  pids: number[];
  /** 主进程 exe：图标提取用（拿不到就 null → 字母徽标） */
  exe: string | null;
  mem: number;
  cpu: number | null;
  procs: number;
  disk: BundleSize | null;
  ports: PortEntry[];
  exposed: number;
  conns: ConnStats | null;
  net: Speed | null;
  /**
   * 搜索用文本：应用名 + 成员进程名 + 可执行路径 + 端口进程名。
   * v5 纠偏：v4 只匹配家族名，搜 `chrome` 在中文界面里永远没结果 ——
   * 用户记得住进程名，记不住我们给的分类名。
   */
  hay: string;
}

/** 行装配：家族 × 成员 × 端口 × 连接 × 网速。主窗口网格与面板卡片共用同一口径。 */
export function buildRows(
  families: FamilyMem[],
  processes: ProcMem[],
  ports: PortSnapshot | null,
  bundles: BundleMap | null,
  net: NetSpeedSample | null,
): Row[] {
  const byFamily = new Map<string, ProcMem[]>();
  for (const p of processes) {
    const arr = byFamily.get(p.family);
    if (arr) arr.push(p);
    else byFamily.set(p.family, [p]);
  }

  return families.map((f) => {
    const members = byFamily.get(f.name) ?? [];
    const pids = members.map((m) => m.pid);
    const watched = ports
      ? ports.entries.filter(
          (e) => e.watched && e.listeners.some((b) => b.pid != null && pids.includes(b.pid)),
        )
      : [];
    const speed = net && net.status === "ok" ? netSpeedOfPids(net, pids) : null;
    const hay = [
      f.name,
      ...members.map((m) => m.name),
      ...members.map((m) => m.exe ?? ""),
      ...watched.flatMap((e) => e.listeners.map((b) => b.comm ?? "")),
    ]
      .join(" ")
      .toLowerCase();
    return {
      family: f,
      members,
      pids,
      exe: members.find((m) => m.exe)?.exe ?? null,
      mem: totalOf(f),
      cpu: f.cpu ?? null,
      procs: f.processCount,
      disk: bundles ? (bundles[f.name] ?? null) : null,
      ports: watched,
      exposed: watched.filter((e) => e.exposure === "any").length,
      conns: ports ? connsOfPids(ports.connsByPid, pids) : null,
      net: speed,
      hay,
    };
  });
}

/** 排序 / spotlight 取值一律走这里：同一个 key 在「排序」和「大户」里必须取同一个数 */
export function sortValue(key: SortKey, r: Row): number | null {
  switch (key) {
    case "mem":
      return r.mem;
    case "cpu":
      return r.cpu;
    case "procs":
      return r.procs;
    case "disk":
      return r.disk?.bytes ?? null;
    case "ports":
      return r.ports.length;
    case "down":
      return r.net?.downBps ?? null;
  }
}

/** 单核口径的短格式：卡片里放不下「188%（约 1.9 核）」 */
export function cpuShort(v: number | null): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (v < 1) return "<1%";
  return `${Math.round(v)}%`;
}

/** 值列专用短格式：单位只留一个尾缀（`↓3.8k ↑120 B/s`），完整读数在 hover 里 */
export function compactSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps < 1) return "0";
  const units = ["B", "k", "M", "G"];
  let v = bps;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}${units[i]}`;
}