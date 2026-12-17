/** 与 Rust 侧 IPC 命令的薄封装（契约见 docs/m2-memory-plan.md §6 / docs/m1-disk-plan.md §8）。 */
import { invoke } from "@tauri-apps/api/core";

import type {
  ArchiveEntry,
  ArchivePlan,
  DiskReport,
  ReclaimChild,
  ReclaimItem,
  ReclaimPreview,
  ReclaimReport,
  RestorePreview,
  RestoreReport,
  VolumeInfo,
  ProjectTrend,
  OpenFilesReport,
} from "../types/disk";
import type { LanSnapshot } from "../types/lan";
import type {
  CpuTempSnapshot,
  DiskIoSnapshot,
  DiskSmart,
  HwFlag,
  PowerSnapshot,
  PubIp,
} from "../types/hardware";
import type { AppDisk, BundleMap, BundleQuery } from "../types/appdisk";
import type { EpSnapshot } from "../types/peripheral";
import type { DailyBucket, HistoryBucket, IconMap, IconQuery } from "../types/appHistory";
import type {
  LeakCase,
  MemSnapshot,
  Point,
  ProcMem,
  SwapRateReport,
} from "../types/mem";
import type { HostBoot } from "../types/host";
import type {
  DayTraffic,
  NetDiag,
  NetDiagCapability,
  NetSpeedSample,
  NetTotalPoint,
  NetTotalSample,
  PortSnapshot,
  ProbeOutcome,
  ReachResult,
  SelfFootprint,
  WhyVerdict,
  Site,
  SiteCapability,
  SiteList,
  SiteProbe,
  SiteRun,
  SpeedResult,
} from "../types/net";

/** 浏览器里跑 vite 时没有任何 Tauri 注入，需要显式兜底而不是静默失败 */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * 「发后不管」的显式出口：捕获 rejection 并留一条 console.warn，而不是让
 * unhandled rejection 在 WKWebView 里静默消失（用户表现为「点了没反应」）。
 * 只用于无返回值、失败也不影响主流程的调用（岛显隐、开主窗口等）；
 * 有结果反馈的调用仍应 await + catch 落到 store error。
 */
export function fireAndForget(task: Promise<unknown>, label: string): void {
  // dev 日志用英文：它不是 UI 文案（真正的错误提示走 store → t()）
  task.catch((e) => console.warn(`[prune] ${label} failed:`, e));
}

export function memSnapshot(): Promise<MemSnapshot | null> {
  return invoke<MemSnapshot | null>("mem_snapshot");
}

export function memProcesses(): Promise<ProcMem[]> {
  return invoke<ProcMem[]>("mem_processes");
}

export function memHistory(pid: number, minutes: number): Promise<Point[]> {
  return invoke<Point[]>("mem_history", { pid, minutes });
}

/** 悬案卷宗快照（M22）：侦查中的在前，已归档在后。案件簿在内存，重启即清零 */
export function leakCases(): Promise<LeakCase[]> {
  return invoke<LeakCase[]>("leak_cases");
}

export function memRefresh(): Promise<void> {
  return invoke<void>("mem_refresh");
}

/** 打开主窗口；传 pid 时主窗口会自动选中该进程，传 tab 时直接切到对应 tab，
 *  传 settings=true 时直接弹出设置弹层（面板齿轮走这条）。
 *  v3.1 IA 收敛后 tab 集 = 6 页；旧 id（apps/overview/port）由主窗口 mapExternalTab 兼容映射。 */
export function openMain(
  pid?: number,
  tab?: "stats" | "resources" | "memory" | "disk" | "ports" | "net",
  settings?: boolean,
  /** W2/D-07 深链：到达后预填对应页的定位（端口 tab 的搜索框） */
  focus?: string,
): Promise<void> {
  return invoke<void>("open_main", {
    pid: pid ?? null,
    tab: tab ?? null,
    settings: settings ?? null,
    focus: focus ?? null,
  });
}

/** 结束进程：默认 SIGTERM（可优雅退出），force=true 时 SIGKILL */
export function killProcess(pid: number, force: boolean): Promise<void> {
  return invoke<void>("kill_process", { pid, force });
}

/**
 * 菜单栏面板贴高：上报内容自然高（CSS px = 逻辑点），Rust 侧缩放
 * popover contentSize（或降级窗口）。钳位 240–760 在 Rust 侧再做一次。
 */
export function panelFitHeight(height: number): Promise<void> {
  return invoke<void>("panel_fit_height", { height });
}

/**
 * 主题同步到原生层：NSPopover 的箭头/底衬不在 webview 内，
 * 只能由 macOS 侧按解析后的主题铺对应实色（见 popover.rs）。
 */
export function panelSetAppearance(theme: "light" | "dark"): Promise<void> {
  return invoke<void>("panel_set_appearance", { theme });
}

/** 在 Finder 中打开目录；传文件路径时定位并选中它 */
export function revealPath(path: string): Promise<void> {
  return invoke<void>("reveal_path", { path });
}

// ---------------------------------------------------------------- 开机自启动

/**
 * 读当前自启动状态（docs/autostart-plan.md）：直接问系统
 * （macOS 读 LaunchAgent plist），用户在系统设置里手动增删也能反映出来。
 */
export function autostartGet(): Promise<boolean> {
  return invoke<boolean>("autostart_get");
}

/** 开/关自启动。失败由调用方回滚开关并提示 */
export function autostartSet(enabled: boolean): Promise<void> {
  return invoke<void>("autostart_set", { enabled });
}

// ---------------------------------------------------------------- 体检报告（复用已装 CLI）

/** 本机探测到的 prune CLI；null = 未装或 < v0.18（无 `prune report`） */
export interface ReportCliInfo {
  path: string;
  version: string;
}

export interface ReportOutcome {
  path: string;
  elapsedS: number;
  /** 非 ✓ 的采集项说明（已渲染进报告的「采集状态」，这里给前端提示条） */
  degraded: string[];
  cliVersion: string;
}

export function reportCliDetect(): Promise<ReportCliInfo | null> {
  return invoke<ReportCliInfo | null>("report_cli_detect");
}

/** 生成体检报告（MD）：五条只读 CLI 命令，约 30-60s；产物在 app_data_dir/reports/ */
export function reportGenerate(): Promise<ReportOutcome> {
  return invoke<ReportOutcome>("report_generate");
}

// ---------------------------------------------------------------- 磁盘（M1）

export function diskReport(): Promise<DiskReport | null> {
  return invoke<DiskReport | null>("disk_report");
}

/** 触发一轮扫描（单飞：已有扫描在跑时直接返回） */
export function diskScan(): Promise<void> {
  return invoke<void>("disk_scan");
}

/**
 * W2/D-08：项目依赖趋势（`project_day` 账本读回，只读不触发扫描）。
 * days 钳位 1–400；窗口内没记录返回空数组——「数据不足」不是 0。
 */
export function projectTrends(days = 30): Promise<ProjectTrend[]> {
  return invoke<ProjectTrend[]>("project_trends", { days: Math.min(Math.max(days, 1), 400) });
}

/**
 * W2/D-09：`prune.toml` 模板（设置页「复制模板」用）。
 * 文本在核心侧下发（唯一真源，有解析测试兜底）；前端不存模板。
 */
export function pruneTomlTemplate(): Promise<string> {
  return invoke<string>("prune_toml_template");
}

/**
 * M9 统计 tab：home 所在卷容量（statvfs 直读，不依赖扫描）。
 * null = statvfs 失败（罕见），UI 显示「容量不可读」而不是 0。
 */
export function diskVolume(): Promise<VolumeInfo | null> {
  return invoke<VolumeInfo | null>("disk_volume");
}

/** dry-run：只生成清单，不动任何文件 */
export function reclaimPreview(keys: string[]): Promise<ReclaimPreview> {
  return invoke<ReclaimPreview>("reclaim_preview", { keys });
}

/** 一级子项体积明细（du 较慢，独立按需加载；预览弹层先出、内容后到） */
export function reclaimChildren(path: string): Promise<ReclaimChild[]> {
  return invoke<ReclaimChild[]>("reclaim_children", { path });
}

/** 执行清理（走废纸篓）；成功后 Rust 侧会自动重扫并发 disk://done */
export function reclaimExecute(items: ReclaimItem[], confirmed: boolean): Promise<ReclaimReport> {
  return invoke<ReclaimReport>("reclaim_execute", { items, confirmed });
}

// ---------------------------------------------------------------- 剪除成绩单（M21）

/** 按分组聚合的一行 Top N（label 来自清理分组，如「npm 缓存」「node_modules」） */
export interface CutTop {
  label: string;
  bytes: number;
  count: number;
}

/** 剪除成绩单：累计 / 次数 / 首次时间 / Top 5。全 0 + 空 Top = 还没剪过 */
export interface CutReport {
  totalBytes: number;
  totalItems: number;
  firstTs: number | null;
  top: CutTop[];
}

/** 剪除成绩单（M21）：数据来自用户亲手执行过的清理，append-only 落在本地库 */
export function cutReport(): Promise<CutReport> {
  return invoke<CutReport>("cut_report");
}

/** 激活读数（M2）：首启→首清 24h 率的原料包。零遥测——只随「复制 6 个数字」出设备；
 *  时间戳 null = 事件还没发生（不是 0）。分母禁用下载数（roadmap 2027h1 §5.2）。 */
export interface ActivationSummary {
  firstBootTs: number | null;
  firstScanTs: number | null;
  scanCount: number;
  firstCutTs: number | null;
  cutSessions: number;
  cutTotalBytes: number;
  cutRows: number;
}

export function activationReport(): Promise<ActivationSummary> {
  return invoke<ActivationSummary>("activation_report");
}

// ---------------------------------------------------------------- 端口（M7）

/** 最新一轮端口快照；null = 还没扫过（**不是「没有端口」**） */
export function portSnapshot(): Promise<PortSnapshot | null> {
  return invoke<PortSnapshot | null>("port_snapshot");
}

/** 手动刷新（用户点了就该扫，绕过 30 s 定时；单飞闸门仍在） */
export function portRefresh(): Promise<void> {
  return invoke<void>("port_refresh");
}

/** 可见性门控：false 时定时器完全不采样，常驻开销 0 */
export function portSetActive(active: boolean): Promise<void> {
  return invoke<void>("port_set_active", { active });
}

/**
 * L1 服务探针：与端口做一次协议握手（Web HEAD / MCP initialize / banner）。
 * 用户显式触发——它发包；Rust 侧按 `(port, pid, startTime)` 缓存，重复点击零开销。
 */
export function portProbe(
  port: number,
  pid: number | null,
  startTime: number,
): Promise<ProbeOutcome> {
  return invoke<ProbeOutcome>("port_probe", { port, pid, startTime });
}

/**
 * F17 暴露面可达实测：对本机网卡地址发起一次 TCP connect（超时 2 s）。
 * 用户显式触发——它发包且是安全语义；Rust 侧无状态无缓存（端口随时可能被停掉，
 * 缓存「可达」比缓存探针结果更危险）。
 */
export function portReachTest(port: number): Promise<ReachResult> {
  return invoke<ReachResult>("port_reach_test", { port });
}

/**
 * F16 端口白话解释：一句人话 + 证据行 + 指路。零网络 IO——结论只产自
 * `net::why::why()` 纯函数；Rust 侧优先用采样器最新快照（点击零扫描开销）。
 * 用户显式触发（行内「为什么？」按钮）。
 */
export function portWhy(port: number): Promise<WhyVerdict> {
  return invoke<WhyVerdict>("port_why", { port });
}

/**
 * F19 自耗透明：Prune 自身的 footprint / CPU 十轮均值 / 线程 / 序列库体积。
 * 内存口径与内存页同一 probe 函数；打开设置页时拉一次，不轮询。
 */
export function selfFootprint(): Promise<SelfFootprint> {
  return invoke<SelfFootprint>("self_footprint");
}

/** 本机开机时刻 + 已运行时长。失败由调用方显示「—」。 */
export function hostBoot(): Promise<HostBoot> {
  return invoke<HostBoot>("host_boot");
}

/**
 * F23 Open Files 占用反查：这块盘/目录被谁开着文件。只读纪律——只查不解。
 * Rust 侧 TTL 5 min 缓存（切 tab 不重跑）；大目录可能十余秒，前端给预期文案。
 * 用户显式触发（磁盘 tab 占用反查卡）。
 */
export function openFilesScan(path: string): Promise<OpenFilesReport> {
  return invoke<OpenFilesReport>("open_files_scan", { path });
}

/** F23：已挂载的卷列表（macOS /Volumes，过滤根盘）；空数组 = 退化为手输路径 */
export function openFilesVolumes(): Promise<string[]> {
  return invoke<string[]>("open_files_volumes");
}

/**
 * F20 内存报告导出：Rust 侧聚合 + 原生 save 对话框 + 写盘。
 * 返回 null = 用户取消保存（无事发生）；Err = 读序列失败 / 写盘失败（toast）。
 * 打开内存页时点击触发，不轮询。
 */
export function memExportCsv(sinceHours?: number): Promise<string | null> {
  return invoke<string | null>("mem_export_csv", {
    sinceHours: sinceHours ?? null,
  });
}

/**
 * F24 换出增速：读序列库既有 swapped 序列差分（零新增采集，不触发扫描）。
 * 与 CLI `prune swap` / MCP swap_report 的 rates 同一聚合函数——三路同一数字
 * 是 f24 验收项。打开内存页拉一次 + 每 60 s 轻刷新（24h 趋势不需要实时）。
 */
export function swapRateReport(hours?: number): Promise<SwapRateReport> {
  return invoke<SwapRateReport>("swap_rate_report", { hours: hours ?? 24 });
}

// ---------------------------------------------------------------- 应用磁盘（M8）

/**
 * 测量一个应用的磁盘三层（本体 / 缓存 / 数据）。
 *
 * 这是**按需**调用：Rust 侧有 30 min TTL 缓存，`force` 才会重测。
 * 实测耗时 20 ms（Docker）到 4 s（Chrome profile 撞预算上限），
 * 所以调用方必须有「测量中」占位，不能假定它即时返回。
 */
export function appDisk(
  family: string,
  exe: string | null,
  force = false,
): Promise<AppDisk> {
  return invoke<AppDisk>("app_disk", { family, exe, force });
}

/**
 * M10：批量测一批应用的**本体**体积（卡片首屏用）。
 * 8 路并行 + 4 s/应用预算 + 30 min 缓存；超预算条目 `partial = true`。
 */
export function appBundles(items: BundleQuery[], force = false): Promise<BundleMap> {
  return invoke<BundleMap>("app_bundles", { items, force });
}

/**
 * D1：批量取应用图标（一次 IPC）。返回 `family -> data:image/png;base64,...`；
 * 拿不到的家族**不在 map 里**（前端落字母徽标，不显示占位灰图）。
 */
export function appIcons(items: IconQuery[]): Promise<IconMap> {
  return invoke<IconMap>("app_icons", { items });
}

/**
 * D3：某应用近 N 小时的历史聚合。
 * 只返回**有记录的小时**，缺失由前端画灰柱（不补 0）。
 */
export function appHistory(family: string, hours: number): Promise<HistoryBucket[]> {
  return invoke<HistoryBucket[]>("app_history", { family, hours });
}

/**
 * M25：某应用近 N 天的天粒度聚合（后端 SQL 聚合，30 天只回 30 行）。
 * 只返回**有记录的天**，缺失由前端画灰柱（不补 0）。
 */
export function appHistoryDaily(family: string, days: number): Promise<DailyBucket[]> {
  return invoke<DailyBucket[]>("app_history_daily", { family, days });
}

/**
 * D7：把文本写入系统剪贴板（Rust 侧 `pbcopy` / `Set-Clipboard`）。
 * 返回写入字符数；不可用平台返回 Err（前端再走 navigator 兜底）。
 */
export function clipboardWrite(text: string): Promise<number> {
  return invoke<number>("clipboard_write", { text });
}

// ---------------------------------------------------------------- 网速（M10）

/** 最新一轮网速样本；null = 还没采过（**不是「没有流量」**） */
export function netSpeedSnapshot(): Promise<NetSpeedSample | null> {
  return invoke<NetSpeedSample | null>("net_speed_snapshot");
}

/** 可见性门控：false 时 1 s 采样循环连 nettop 都不 spawn，常驻开销 0 */
export function netSpeedSetActive(active: boolean): Promise<void> {
  return invoke<void>("net_speed_set_active", { active });
}

// ---------------------------------------------------------------- 网络总览（M14）

/** 最新一拍系统口径网速；null = 还没采过（**不是「没有流量」**） */
export function netTotalSnapshot(): Promise<NetTotalSample | null> {
  return invoke<NetTotalSample | null>("net_total_snapshot");
}

/** 走势窗口（60 / 300 / 900 秒），后端已降采样到 ≤ 120 点 */
export function netTotalHistory(seconds: number): Promise<NetTotalPoint[]> {
  return invoke<NetTotalPoint[]>("net_total_history", { seconds });
}

/** 近 N 天每日流量（升序，只含有记录的日子；缺失日不返回） */
export function netTrafficRecent(days: number): Promise<DayTraffic[]> {
  return invoke<DayTraffic[]>("net_traffic_recent", { days });
}

/**
 * 只改采样节拍（1 s ↔ 2 s），不清基线。
 * 与 `netSpeedSetActive` 不同：那个是「开不开 nettop」的开关
 */
export function netTotalSetActive(active: boolean): Promise<void> {
  return invoke<void>("net_total_set_active", { active });
}

// ---------------------------------------------------------------- 自动升级

/** 检查结果负载（Rust 侧 updater::pending_payload / check-result 事件的形状） */
export type UpdateStatus =
  | { status: "available"; version: string; currentVersion: string; notes: string | null; date: string | null }
  | { status: "up-to-date" }
  | { status: "error"; message: string }
  | { status: "none" };

/** 手动检查更新（托盘 / 面板共用同一 Rust 逻辑，结果也会经事件广播） */
export function updateCheck(): Promise<UpdateStatus> {
  return invoke<UpdateStatus>("update_check");
}

/** 查询本次会话已发现的待安装更新（面板重开后的状态兜底） */
export function updatePending(): Promise<UpdateStatus> {
  return invoke<UpdateStatus>("update_pending");
}

/** 检查更新并开主窗内嵌结果模态（与托盘「检查更新」完全同一逻辑，供设置页调用） */
export function updateCheckDialog(): Promise<void> {
  return invoke<void>("check_update_dialog");
}

/** 更新窗口拉取最近一次检查结果（window mount 后主动 pull，规避事件重放竞态） */
export type UpdateDialogPayload =
  | { status: "checking" }
  | { status: "available"; data: { version: string; currentVersion: string; notesMd: string | null; date: string | null } }
  | { status: "upToDate"; data: { currentVersion: string; notesMd: string | null } }
  | { status: "error"; data: { message: string } };

export function updateDialogData(): Promise<UpdateDialogPayload> {
  return invoke<UpdateDialogPayload>("update_dialog_data");
}

/** 下载并安装待更新，完成后应用自动重启 */
export function updateInstall(): Promise<void> {
  return invoke<void>("update_install");
}

// ---------------------------------------------------------------- 网络诊断（net-diag-plan）

/** 跑一轮分层诊断（~5 s，手动触发；结果同时存后端供报告导出） */
export function netDiagRun(): Promise<NetDiag> {
  return invoke<NetDiag>("net_diag_run");
}

/** 测速 + bufferbloat（macOS networkQuality，~30 s）。Windows 上会返回 Err（capability 门控） */
export function netDiagSpeedRun(): Promise<SpeedResult> {
  return invoke<SpeedResult>("net_diag_speed_run");
}

/** 诊断能力：前端据 speedTest 决定是否渲染测速卡（不硬编码平台） */
export function netDiagCapability(): Promise<NetDiagCapability> {
  return invoke<NetDiagCapability>("net_diag_capability");
}

/** 生成 Markdown 诊断报告并写入系统剪贴板，返回字符数（Rust 侧原生写，绕开 WebView 剪贴板限制） */
export function netDiagCopyReport(): Promise<number> {
  return invoke<number>("net_diag_copy_report");
}

// ---- M18：局域网设备（docs/m18-lan-devices-spec.md §10）----

/** 读最近一轮局域网快照缓存，不扫描（进分段时调，不会触发权限弹窗）。null = 还没扫过 */
export function lanSnapshot(): Promise<LanSnapshot | null> {
  return invoke<LanSnapshot | null>("lan_snapshot");
}

/** 全段扫描一轮（探测 ~5s + mDNS 30s 窗口），进度走 lan://progress 事件 */
export function lanScan(): Promise<LanSnapshot> {
  return invoke<LanSnapshot>("lan_scan");
}

// ---- M30 项目休眠归档（docs/f14-m30-archive-plan.md）----

/** 归档账本（按归档时间倒序） */
export function archiveList(): Promise<ArchiveEntry[]> {
  return invoke<ArchiveEntry[]>("archive_list");
}

/** dry-run：统计依赖目录体积与目标归档路径，不写任何文件 */
export function archivePlan(projectRoot: string): Promise<ArchivePlan> {
  return invoke<ArchivePlan>("archive_plan", { projectRoot });
}

/** 执行归档（必须 confirmed）：校验通过后才删原件 */
export function archiveCreate(
  projectRoot: string,
  confirmed: boolean,
  breakerConfirmed: boolean,
): Promise<ArchiveEntry> {
  return invoke<ArchiveEntry>("archive_create", { projectRoot, confirmed, breakerConfirmed });
}

/** dry-run：恢复目标 / 体积 / 冲突标记 */
export function archiveRestorePreview(id: string): Promise<RestorePreview> {
  return invoke<RestorePreview>("archive_restore_preview", { id });
}

/** 执行恢复（必须 confirmed）：overwrite 用于目标已存在的二次确认 */
export function archiveRestore(id: string, confirmed: boolean, overwrite: boolean): Promise<RestoreReport> {
  return invoke<RestoreReport>("archive_restore", { id, confirmed, overwrite });
}

/** 取消当前归档/恢复：返回「是否真的有一个任务在跑」 */
export function archiveCancel(): Promise<boolean> {
  return invoke<boolean>("archive_cancel");
}

/** 删除归档（必须 confirmed）：归档文件走废纸篓 + 移除账本条目 */
export function archiveDelete(id: string, confirmed: boolean): Promise<void> {
  return invoke<void>("archive_delete", { id, confirmed });
}

// ---------------------------------------------------------------- 站点检测（F15，docs/net-sites-plan.md）

/** 读站表（缺失 → 默认 10 站；损坏 → 默认 + recovered 提示） */
export function netSitesList(): Promise<SiteList> {
  return invoke<SiteList>("net_sites_list");
}

/** 保存站表：Rust 侧先校验后写，失败抛错（不写半套配置） */
export function netSitesSave(sites: Site[]): Promise<SiteList> {
  return invoke<SiteList>("net_sites_save", { sites });
}

/** 恢复默认 10 站（写 null，不是空数组——两者语义不同） */
export function netSitesReset(): Promise<SiteList> {
  return invoke<SiteList>("net_sites_reset");
}

/** curl 能力：false 时整页不可用（不硬编码平台） */
export function netSitesCapability(): Promise<SiteCapability> {
  return invoke<SiteCapability>("net_sites_capability");
}

/** 跑一轮全部站点（并发 4）；进度走 `net-sites://progress` 事件 */
export function netSitesRun(): Promise<SiteRun> {
  return invoke<SiteRun>("net_sites_run");
}

/** 单站重测（不改其它行）；已有上一轮结果时就地替换，保证「复制结果」与屏幕一致 */
export function netSitesProbeOne(id: string): Promise<SiteProbe> {
  return invoke<SiteProbe>("net_sites_probe_one", { id });
}

/** 取消：只拦「还没开始的站」，在飞的请求最多再跑 8 s */
export function netSitesCancel(): Promise<void> {
  return invoke<void>("net_sites_cancel");
}

/** 生成 Markdown 结果并写入系统剪贴板，返回字符数（Rust 侧原生写） */
export function netSitesCopyReport(): Promise<number> {
  return invoke<number>("net_sites_copy_report");
}

// ---------------------------------------------------------------- f26 硬件模块
// 契约见 docs/f26-hardware-modules-plan.md §五。全部「读最新快照」语义：
// 采样由 Rust 侧门控循环推进，前端只负责 set_active + 轮询快照。

/** 电源快照（电池 + 蓝牙配件电量）；未采集 = null */
export function powerSnapshot(): Promise<PowerSnapshot | null> {
  return invoke<PowerSnapshot | null>("power_snapshot");
}

/** 概览 tab 可见性门控：true 时 30 s 低频采样，false 时完全不采 */
export function powerSetActive(active: boolean): Promise<void> {
  return invoke<void>("power_set_active", { active });
}

/** CPU 温度快照（SMC 候选键中位数）；不可用 = null（前端整卡隐藏） */
export function cpuTempSnapshot(): Promise<CpuTempSnapshot | null> {
  return invoke<CpuTempSnapshot | null>("cpu_temp_snapshot");
}

export function cpuTempSetActive(active: boolean): Promise<void> {
  return invoke<void>("cpu_temp_set_active", { active });
}

/** 磁盘 I/O 快照（按物理盘差分）；warmup/不可用 = null */
export function diskIoSnapshot(): Promise<DiskIoSnapshot | null> {
  return invoke<DiskIoSnapshot | null>("disk_io_snapshot");
}

/** 存储 tab 可见性门控 */
export function diskIoSetActive(active: boolean): Promise<void> {
  return invoke<void>("disk_io_set_active", { active });
}

/** SMART 状态灯；开关关闭时返回空数组（前端不渲染） */
export function diskSmart(): Promise<DiskSmart[]> {
  return invoke<DiskSmart[]>("disk_smart");
}

/** 公网 IP；force 只由用户点「刷新」触发（绕过 10 min 缓存） */
export function pubIpGet(force = false): Promise<PubIp | null> {
  return invoke<PubIp | null>("pub_ip_get", { force });
}

/** 硬件模块开关：读全量 */
export function hwFlags(): Promise<HwFlag[]> {
  return invoke<HwFlag[]>("hw_flags");
}

/** 硬件模块开关：写单个（白名单键，未知键后端报错） */
export function hwFlagSet(key: string, enabled: boolean): Promise<void> {
  return invoke<void>("hw_flag_set", { key, enabled });
}

// ---------------------------------------------------------------- m21 外设
// 契约见 docs/m21-peripherals-plan.md §三。读最新快照语义（同 f26）：
// Rust 侧 15 s 门控轮询推进，前端只负责 set_active + 低频取快照。

/** 外设快照（蓝牙 / USB / 音频）；未采集 = null */
export function epSnapshot(): Promise<EpSnapshot | null> {
  return invoke<EpSnapshot | null>("ep_snapshot");
}

/** 外设 tab 可见性门控：true 时 15 s 低频采样，false 时完全不采 */
export function epSetActive(active: boolean): Promise<void> {
  return invoke<void>("ep_set_active", { active });
}
