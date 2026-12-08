import { useEffect, useMemo, useRef, useState } from "react";

import { listen } from "@tauri-apps/api/event";

import { AppResourceBoard } from "../components/AppResourceGrid";
import { AppDetail } from "../components/appdetail/AppDetail";
import { DeviceBoard } from "../components/DeviceBoard";
import { FamilyInspector } from "../components/memory/FamilyInspector";
import { FamilyList } from "../components/memory/FamilyList";
import { Overview } from "../components/memory/MemOverview";
import { ProcessInspector } from "../components/memory/ProcessInspector";
import { ProcKillMenu, type KillTarget } from "../components/memory/ProcKillMenu";
import { NetBoard } from "../components/NetBoard";
import { PortBoard } from "../components/PortList";
import { RailNav } from "../components/RailNav";
import { ReclaimBoard } from "../components/ReclaimBoard";
import { MemExportButton } from "../components/MemExportButton";
import { SettingsBoard } from "../components/SettingsBoard";
import { StatsBoard } from "../components/StatsBoard";
import { UpdateDialog } from "../components/UpdateDialog";
import { RefreshIcon } from "../components/icons";
import { Badge, ToastHost } from "../components/primitives";
import { Alert } from "../components/ui/alert";
import { SkeletonRow } from "../components/ui/skeleton";
import { useI18n } from "../i18n/store";
import type { NoParamKey } from "../i18n/types";
import { formatBytes, formatRelative } from "../lib/format";
import { useDialogA11y } from "../lib/dialogA11y";
import { isTauri } from "../lib/ipc";
import { useAppVisible } from "../lib/useAppVisible";
import { useDiskStore } from "../stores/diskStore";
import { useMemStore } from "../stores/memStore";
import { useNetDiagStore } from "../stores/netDiagStore";
import { useNetSpeedStore } from "../stores/netStore";
import { useNetTotalStore } from "../stores/netTotalStore";
import { usePortStore } from "../stores/portStore";
import { totalOf, type ProcMem } from "../types/mem";

/**
 * 一级导航（UX v3 方案 A）：8 tab 收敛为 6。
 * - 「统计」更名「总览」并新增可回收主卡（产品主张回归）
 * - 「内存·应用」+「内存·概况」合并为「内存」（列表 + 详情）
 * - 「设置」撤出一级导航，移到标题栏齿轮弹层
 */
type MainTab = "stats" | "resources" | "memory" | "disk" | "net" | "ports" | "device";

/**
 * ⌘1–⌘7 的切换顺序（UX v3 §5.5；设备页后加入）。
 * 外设页（m21）代码与 i18n 保留、导航冻结——2026-11-30 P0「停外围、抢日用」：
 * 不进 rail、不进快捷键；深链若仍带 peripherals 会落到设备页（见 mapExternalTab）。
 */
const TAB_ORDER: MainTab[] = ["stats", "resources", "memory", "disk", "net", "ports", "device"];
/** tab 名与 rail 共用 nav.* —— 两处分开写迟早会有一处忘了改 */
const TAB_LABEL: Record<MainTab, NoParamKey> = {
  stats: "nav.stats",
  resources: "nav.resources",
  memory: "nav.memory",
  disk: "nav.disk",
  net: "nav.net",
  ports: "nav.ports",
  device: "nav.device",
};

/** 顶栏副标：与 RailNav 的 hover hint 同源，避免两处各写一份说明 */
const TAB_HINT: Record<MainTab, NoParamKey> = {
  stats: "nav.statsHint",
  resources: "nav.resourcesHint",
  memory: "nav.memoryHint",
  disk: "nav.diskHint",
  net: "nav.netHint",
  ports: "nav.portsHint",
  device: "nav.deviceHint",
};

/**
 * 外部 tab 事件（菜单栏面板 openMain → Rust 广播）的旧 id 映射：
 * 合并前有 "apps" / "overview" 两个内存 tab，合并后统一落「内存」。
 * Rust 侧只转发字符串（commands.rs:open_main），所以协议兼容不需要动 Rust。
 */
function mapExternalTab(payload: string): MainTab | null {
  // 外设导航已冻结：历史/深链落设备页（同域「本机硬件」），不复活一级入口
  if (payload === "peripherals") return "device";
  const t = payload === "port" ? "ports" : payload === "apps" || payload === "overview" ? "memory" : payload;
  return (TAB_ORDER as string[]).includes(t) ? (t as MainTab) : null;
}

/** 主窗口（1000×700）：总览 / 应用 / 内存 / 存储 / 网络 / 端口 / 设备 + 设置齿轮 */
export function MainWindow() {
  const i18n = useI18n();
  const { t } = i18n;
  // M9：总览是默认页——打开先看本机整体，再下钻到具体域（v3.1 起首屏含可回收主卡）
  const [tab, setTab] = useState<MainTab>("stats");
  /** 下钻来源 tab：存在时标题栏显示「← 返回{来源}」（UX v3 §4.2） */
  const [backTo, setBackTo] = useState<MainTab | null>(null);
  /** 设置弹层（齿轮）开关 */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 模态 a11y（§11.2）：焦点陷阱 + 关闭后焦点回到触发元素 */
  const settingsDialogRef = useDialogA11y<HTMLDivElement>(settingsOpen);
  /**
   * 已「忽略」的错误文案。存字符串而不是布尔值：
   * 同一个错误忽略一次就够，换成新错误要立刻重新出现 —— 比存 boolean 少一个副作用。
   */
  const [errorMuted, setErrorMuted] = useState<string | null>(null);
  const snapshot = useMemStore((s) => s.snapshot);
  const processes = useMemStore((s) => s.processes);
  const loading = useMemStore((s) => s.loading);
  const refreshing = useMemStore((s) => s.refreshing);
  const error = useMemStore((s) => s.error);
  const selectedPid = useMemStore((s) => s.selectedPid);
  const select = useMemStore((s) => s.select);
  const refresh = useMemStore((s) => s.refresh);
  const diskScanning = useDiskStore((s) => s.scanning);
  const refreshDisk = useDiskStore((s) => s.refresh);
  const portRefreshing = usePortStore((s) => s.refreshing);
  const ports = usePortStore((s) => s.snapshot);
  const initPorts = usePortStore((s) => s.init);
  const refreshPorts = usePortStore((s) => s.refresh);
  const setPortActive = usePortStore((s) => s.setActive);
  const setPortFocus = usePortStore((s) => s.setFocus);
  const hydratePorts = usePortStore((s) => s.hydrate);
  const netSample = useNetSpeedStore((s) => s.sample);
  const initNetSpeed = useNetSpeedStore((s) => s.init);
  const setNetActive = useNetSpeedStore((s) => s.setActive);
  const initNetTotal = useNetTotalStore((s) => s.init);
  const setNetTotalActive = useNetTotalStore((s) => s.setActive);
  const refreshNetTotal = useNetTotalStore((s) => s.refresh);
  const netTotalRefreshing = useNetTotalStore((s) => s.refreshing);

  const [expanded, setExpanded] = useState<string | null>(null);
  /** D2：当前打开的应用详情（null = 列表） */
  const [appDetail, setAppDetail] = useState<string | null>(null);
  const [killTarget, setKillTarget] = useState<KillTarget | null>(null);
  /** 统计 tab 的卷容量重取信号（内存/端口由各自 store 刷新，不重复驱动） */
  const [statsNonce, setStatsNonce] = useState(0);
  /** 应用资源 tab 的磁盘本体重测信号 */
  const [resourcesNonce, setResourcesNonce] = useState(0);

  /** 右键进程行 → 弹「结束进程」菜单（位置取鼠标点） */
  const openKillMenu = (proc: ProcMem, x: number, y: number) => {
    setKillTarget({ pid: proc.pid, name: proc.name, mem: formatBytes(totalOf(proc)), x, y });
  };

  /** 统一导航入口：记录下钻来源，供「返回」使用 */
  const go = (next: MainTab, from?: MainTab) => {
    setTab(next);
    setBackTo(from ?? null);
    // 离开「应用」页就退出详情：回来时回到列表（与「返回」按钮语义一致）
    if (next !== "resources") setAppDetail(null);
  };

  // 面板点「可回收」/「端口」→ 主窗口直接切到对应 tab（open_main 会让 Rust 侧广播 ui://tab）
  useEffect(() => {
    if (!isTauri()) return;
    const un = listen<string>("ui://tab", (e) => {
      const t = mapExternalTab(e.payload);
      if (t) {
        setTab(t);
        setBackTo(null);
      }
    });
    return () => {
      void un.then((fn) => fn());
    };
  }, []);

  /**
   * 面板齿轮 → 打开设置弹层。
   *
   * 单独一条通道而不是复用 `ui://tab`：后者的职责是「页面 id → tab」，
   * 还背着 `mapExternalTab` 里 port/apps/overview 三个旧 id 的兼容映射；
   * 把「弹层」塞进这张表，等于让一份兼容逻辑承担两种语义。
   */
  useEffect(() => {
    if (!isTauri()) return;
    const un = listen("ui://settings", () => setSettingsOpen(true));
    return () => {
      void un.then((fn) => fn());
    };
  }, []);

  /** 外设空态「打开设置」等前端自派发入口（ui-polish-v6 P3） */
  useEffect(() => {
    const onOpen = () => setSettingsOpen(true);
    window.addEventListener("prune:open-settings", onOpen);
    return () => window.removeEventListener("prune:open-settings", onOpen);
  }, []);

  /**
   * W2/D-07 深链：`open_main` 的 focus 参数（如端口号）→ 端口 tab 预填定位。
   * 与 ui://tab 分开：focus 是「页内定位」，tab 是「页面 id」，语义不同不混一条通道。
   * 当前只有端口 tab 消费它（island 冲突点击 / 菜单栏「本地服务」行）；
   * 其它页忽略——预填一个没人读的搜索词比错位更糟。
   */
  useEffect(() => {
    if (!isTauri()) return;
    const un = listen<string>("ui://focus", (e) => {
      setPortFocus(e.payload);
    });
    return () => {
      void un.then((fn) => fn());
    };
  }, [setPortFocus]);

  /**
   * 端口 tab 的可见性门控（方案 §5.2）：只要用户不在这个 tab 上，
   * 定时器就完全不扫——常驻开销 0 是验收项。
   */
  useEffect(() => {
    if (tab !== "ports") {
      void setPortActive(false);
      return;
    }
    void initPorts();
    void setPortActive(true);
    return () => {
      void setPortActive(false);
    };
  }, [tab, initPorts, setPortActive]);

  // 内存页的应用列表要挂端口徽标，但只读已有快照：不为了一枚徽标在启动时跑 lsof
  useEffect(() => {
    if (tab === "memory") void hydratePorts();
  }, [tab, hydratePorts]);

  /**
   * 统计 tab 的两个「只读依赖」：
   * - 端口：一次性扫描——`init` 内部有快照就只读、没有才扫一轮。这里**不调
   *   setActive**，30 s 定时轮仍然只属于端口 tab，统计页的常驻开销为 0。
   * - 网速：只 `init`（订阅 net://total + 拉一次快照/历史），**不提速**；
   *   `setActive` 仍然只属于「网络」tab。少了这一步，统计页的网络卡会永远停在
   *   「采样中…」——`initNetTotal` 的唯一调用点本来在下面的 net 分支里。
   *   网络诊断（net-diag-plan）同场初始化：诊断是手动短任务，init 只拉 capability，
   *   不起任何采样循环。
   */
  const initNetDiag = useNetDiagStore((s) => s.init);
  useEffect(() => {
    if (tab !== "stats") return;
    void initPorts();
    void initNetTotal();
  }, [tab, initPorts, initNetTotal]);

  // 应用资源 tab 的资源卡要挂端口徽标：一次性 init，不挂 30 s 定时轮
  useEffect(() => {
    if (tab === "resources") void initPorts();
  }, [tab, initPorts]);

  /**
   * 按进程网速（nettop）的可见性门控。
   *
   * M14 起「应用资源」与「网络」两个 tab 都要这份数据（网络 tab 的「按应用」
   * 区块与资源卡同源），所以**只能有一个 effect 管这一个开关**：拆成两个
   * effect 各自 `setActive(false)`，会在切 tab 时互相把对方关掉。
   *
   * 1 s 一次 nettop 只在用户真的看着这两个 tab 时才跑，其它 tab 连子进程都不 spawn。
   */
  useEffect(() => {
    const visible = tab === "resources" || tab === "net";
    if (!visible) {
      void setNetActive(false);
      return;
    }
    void initNetSpeed();
    void setNetActive(true);
    return () => {
      void setNetActive(false);
    };
  }, [tab, initNetSpeed, setNetActive]);

  /**
   * 系统口径总网速的门控：进入网络 tab 只**提速**（2 s → 1 s）并补齐走势与 7 日柱。
   * 采样循环本身常驻（菜单栏数字要用），所以切走不清基线、不停止采样。
   */
  useEffect(() => {
    if (tab !== "net") {
      void setNetTotalActive(false);
      return;
    }
    void initNetTotal();
    void initNetDiag(); // 诊断 capability：拉一次，不起采样循环
    void setNetTotalActive(true);
    return () => {
      void setNetTotalActive(false);
    };
  }, [tab, initNetTotal, setNetTotalActive, initNetDiag]);

  const families = snapshot?.families ?? [];
  const selected = useMemo(
    () => processes.find((p) => p.pid === selectedPid) ?? null,
    [processes, selectedPid],
  );
  /** 左栏选中的家族（应用层级）；null = 未选中。与 selectedPid 并存时进程详情优先 */
  const [selectedFamily, setSelectedFamily] = useState<string | null>(null);
  const selectedFamilyMem = useMemo(
    () => (selectedFamily ? (families.find((f) => f.name === selectedFamily) ?? null) : null),
    [families, selectedFamily],
  );
  /**
   * 家族行点击 = 选中 + 展开（再点一次 = 取消选中并收起）。
   * 选中家族时清掉进程选中：右栏立刻呈现家族聚合，而不是停留在进程详情。
   */
  const pickFamily = (name: string) => {
    if (selectedFamily === name) {
      setSelectedFamily(null);
      setExpanded(null);
    } else {
      setSelectedFamily(name);
      setExpanded(name);
      if (selectedPid != null) select(null);
    }
  };

  // 刷新按钮按 tab 分流：三个域的采样代价与语义都不同，不能混用一个 loading
  const busy =
    tab === "disk"
      ? diskScanning
      : tab === "ports"
        ? portRefreshing
        : tab === "net"
          ? netTotalRefreshing
          : tab === "stats"
            ? refreshing || portRefreshing || netTotalRefreshing
            : refreshing;
  const onRefresh = () => {
    if (tab === "disk") void refreshDisk();
    else if (tab === "ports") void refreshPorts();
    else if (tab === "net") {
      // 网络 tab 的「刷新」= 重取快照 + 走势 + 7 日柱，不打断后台采样
      void refreshNetTotal();
    } else if (tab === "stats") {
      // 四个域各刷一次：内存常采、卷容量按需取、端口显式重扫一轮（用户点了就该扫）、
      // 网速重取快照与走势（只读，不改采样节拍）
      void refresh();
      void refreshPorts();
      void refreshNetTotal();
      setStatsNonce((n) => n + 1);
    } else if (tab === "resources") {
      // 网速不用手动刷（1 s 自己跳）；这里刷内存 + 端口 + 强制重测磁盘本体
      void refresh();
      void refreshPorts();
      setResourcesNonce((n) => n + 1);
    } else void refresh();
  };

  /**
   * App 重新展示时的软刷新：只补当前 tab 所需快照，不全局扫。
   * 与顶栏 onRefresh 分流同源，但更克制——磁盘不全扫、LAN/站点/诊断不跑。
   */
  const tabRef = useRef(tab);
  tabRef.current = tab;
  useAppVisible(() => {
    const cur = tabRef.current;
    if (cur === "disk" || cur === "device") return;
    if (cur === "ports") {
      void refreshPorts();
      return;
    }
    if (cur === "net") {
      void refreshNetTotal();
      void setNetTotalActive(true);
      void setNetActive(true);
      return;
    }
    if (cur === "stats") {
      void refresh();
      void refreshPorts();
      void refreshNetTotal();
      setStatsNonce((n) => n + 1);
      return;
    }
    if (cur === "resources") {
      void refresh();
      void refreshPorts();
      void setNetActive(true);
      setResourcesNonce((n) => n + 1);
      return;
    }
    // memory（及其他）：补一拍内存即可
    void refresh();
  });
  const refreshLabel =
    tab === "disk"
      ? diskScanning
        ? t("memory.refresh.scanning")
        : t("memory.refresh.rescan")
      : tab === "ports"
        ? portRefreshing
          ? t("memory.refresh.scanning")
          : t("memory.refresh.scanPorts")
        : tab === "net"
          ? netTotalRefreshing
            ? t("memory.refresh.refreshing")
            : t("memory.refresh.refresh")
          : refreshing
            ? t("memory.refresh.sampling")
            : t("memory.refresh.refresh");

  // 快捷键（UX v3 §5.5）：⌘1–6 切 tab · ⌘R 刷新 · ⌘F 聚焦搜索 · ⌘, 设置 · Escape 关弹层/取消选中。
  // onRefresh 每次渲染都是新函数，用 ref 持有避免反复解绑。
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      const tabIdx = Number(e.key);
      if (meta && tabIdx >= 1 && tabIdx <= TAB_ORDER.length) {
        e.preventDefault();
        const next = TAB_ORDER[tabIdx - 1];
        if (next) {
          setTab(next);
          setBackTo(null);
        }
      } else if (meta && (e.key === "r" || e.key === "R")) {
        e.preventDefault();
        refreshRef.current();
      } else if (meta && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("prune:focus-search"));
      } else if (meta && e.key === ",") {
        // 设置入口的键盘通道：语言切错时的「逃生门」——界面看不懂也记得 ⌘,
        e.preventDefault();
        setSettingsOpen(true);
      } else if (e.key === "Escape") {
        if (settingsOpen) setSettingsOpen(false);
        else if (tab === "memory" && selectedPid != null) select(null);
        else if (tab === "memory" && selectedFamily != null) setSelectedFamily(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, tab, selectedPid, selectedFamily, select]);

  return (
    <div className="flex h-screen bg-surface text-ink">
      {/* UI v4：左侧 56px 图标 rail（§4.1），设置齿轮固定 rail 底部 */}
      <RailNav value={tab} onChange={(t) => go(t)} onOpenSettings={() => setSettingsOpen(true)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-hairline-soft px-[18px]">
          {/* 标题 + 副标：副标来自 rail 的 hover hint，把「这页是干什么的」写进常驻位置 */}
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="text-[13.5px] font-semibold tracking-tight whitespace-nowrap">
              {t(TAB_LABEL[tab])}
            </span>
            <span className="hidden truncate text-[10.5px] text-ink-faint board-sm:inline">
              {t(TAB_HINT[tab])}
            </span>
          </div>
          <div className="flex-1" />
          {/* 下钻返回（UX v3 §4.2）：所有跨页跳转必须可一键回来源 */}
          {backTo && backTo !== tab ? (
            <button
              type="button"
              onClick={() => go(backTo)}
              className="rounded-md bg-chip px-2.5 py-1.5 text-[11px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
            >
              {t("nav.backTo", { label: t(TAB_LABEL[backTo]) })}
            </button>
          ) : null}
          {tab === "memory" ? (
            <>
              {snapshot ? (
                snapshot.deepAvailable ? (
                  <Badge tone="accent" title={t("memory.badgeFootprintTip")}>
                    {t("memory.badgeFootprint")}
                  </Badge>
                ) : (
                  <Badge tone="warn" title={t("memory.badgeRssTip")}>
                    {t("memory.badgeRss")}
                  </Badge>
                )
              ) : null}
              <span className="text-[10px] text-ink-faint">
                {t("memory.lastDeepScan", {
                  when: formatRelative(snapshot?.deepUpdatedAt ?? null, i18n.locale),
                })}
              </span>
            </>
          ) : null}
          {/* 设备页 / 外设页无全局刷新（DeviceBoard / PeripheralsBoard 注释）：
              按钮整颗隐藏，不放假动作 */}
          {tab !== "device" ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-md bg-chip px-2.5 py-1.5 text-[11px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink disabled:opacity-50"
            >
              <RefreshIcon size={12} className={busy ? "animate-spin" : ""} />
              {refreshLabel}
            </button>
          ) : null}
        </header>

        {/* 全局错误条（spec §6.1）：贴边 32px，只留最高优先级一条；
            同一时刻多条错误时 store 只暴露一个 error，所以这里天然单一。 */}
        {error && error !== errorMuted ? (
          <Alert
            tone="danger"
            className="shrink-0 rounded-none border-x-0 border-t-0 px-[18px] py-1.5 text-[10.5px]"
            onRetry={onRefresh}
            onDismiss={() => setErrorMuted(error)}
          >
            <span className="block truncate" title={error}>
              {error}
            </span>
          </Alert>
        ) : null}

        {tab === "stats" ? (
          <StatsBoard
            onDrill={(t) => go(t, "stats")}
            refreshNonce={statsNonce}
            onFocusPort={(port) => setPortFocus(port)}
          />
        ) : tab === "resources" ? (
          appDetail ? (
            <AppDetail
              familyName={appDetail}
              onBack={() => setAppDetail(null)}
              onOpenPorts={(port) => {
                setPortFocus(String(port));
                go("ports", "resources");
              }}
              onOpenProcess={(pid) => {
                select(pid);
                go("memory", "resources");
              }}
              onKillMenu={openKillMenu}
            />
          ) : (
            <AppResourceBoard
              families={families}
              processes={processes}
              ports={ports}
              net={netSample}
              refreshNonce={resourcesNonce}
              onOpenApp={(name) => setAppDetail(name)}
            />
          )
        ) : tab === "ports" ? (
          <PortBoard
            onOpenProcess={(pid) => {
              select(pid);
              go("memory", "ports");
            }}
            onKill={(binding, port, x, y) => {
              setKillTarget({
                pid: binding.pid ?? 0,
                name: binding.comm,
                mem: t("memory.fromPort", { port }),
                x,
                y,
              });
            }}
          />
        ) : tab === "net" ? (
          <NetBoard onOpenResources={() => go("resources", "net")} />
        ) : tab === "disk" ? (
          <ReclaimBoard />
        ) : tab === "device" ? (
          // 设备页（M-设备栏）：本机硬件 + 局域网设备。无全局刷新——
          // 硬件低频自轮询、局域网有显式扫描按钮，各段自己负责数据新鲜度
          // 拓扑入口仍休眠（showTopoToggle=false）；外设一级导航已冻结
          <DeviceBoard />
        ) : (
          // 内存页（eul 重设计 · memory-eul-mockup.html）：左栏家族列表 + 右栏
          //（状态带 → 构成 Hero → 双磁贴 → 泄漏带 → 换出大户；选中进程后为详情）
          <div className="flex min-h-0 flex-1">
            <aside className="flex w-[200px] shrink-0 flex-col border-r border-hairline bg-surface-sunk board-sm:w-[228px] board-md:w-[300px]">
              <div className="flex h-[38px] shrink-0 items-center gap-2 border-b border-hairline-soft px-3">
                <span className="min-w-0 flex-1 text-[11px] font-medium tracking-wide text-ink-dim">
                  {t("memory.families.title")}
                </span>
                {/* F20 内存报告导出：读序列库历史，不触发扫描 */}
                <MemExportButton />
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-ink-faint">
                  {families.length}
                </span>
              </div>
              <div
                className="min-h-0 flex-1 overflow-y-auto p-1.5"
                aria-busy={loading && !snapshot}
              >
                {loading && !snapshot ? (
                  <div
                    role="status"
                    aria-label={t("common.progress.sampling")}
                    className="flex flex-col gap-0.5"
                  >
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                  </div>
                ) : families.length === 0 ? (
                  <p className="px-2 py-3 text-[11px] text-ink-faint">
                    {t("memory.families.empty")}
                  </p>
                ) : (
                  <FamilyList
                    families={families}
                    processes={processes}
                    expanded={expanded}
                    selectedPid={selectedPid}
                    selectedFamily={selectedFamily}
                    onPickFamily={pickFamily}
                    onSelect={select}
                    onKillMenu={openKillMenu}
                  />
                )}
              </div>
            </aside>

            <main className="flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pb-3.5 pt-3">
              {selected ? (
                <ProcessInspector proc={selected} onBack={() => select(null)} />
              ) : selectedFamilyMem ? (
                <FamilyInspector
                  family={selectedFamilyMem}
                  processes={processes}
                  onBack={() => setSelectedFamily(null)}
                  onSelectPid={select}
                  onKillMenu={openKillMenu}
                />
              ) : (
                <Overview onKillMenu={openKillMenu} />
              )}
            </main>
          </div>
        )}

        {settingsOpen ? (
          <div
            className="fixed inset-0 z-40 bg-black/40"
            onClick={() => setSettingsOpen(false)}
            onContextMenu={(e) => {
              e.preventDefault();
              setSettingsOpen(false);
            }}
          >
            <div
              ref={settingsDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={t("settings.title")}
              className="absolute left-1/2 top-1/2 flex h-[636px] max-h-[calc(100vh-64px)] w-[min(780px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden overscroll-contain rounded-[14px] border border-hairline bg-overlay shadow-float"
              onClick={(e) => e.stopPropagation()}
            >
              <SettingsBoard />
            </div>
          </div>
        ) : null}

        {killTarget ? <ProcKillMenu target={killTarget} onClose={() => setKillTarget(null)} /> : null}

        {/* 检查更新：主窗内嵌模态（听 update://dialog；托盘也会先 show main） */}
        <UpdateDialog />
      </div>

      {/* Toast 单例宿主（spec §3.8）：挂根节点，portal 到 body，不受任何 overflow/transform 裁切 */}
      <ToastHost />
    </div>
  );
}
