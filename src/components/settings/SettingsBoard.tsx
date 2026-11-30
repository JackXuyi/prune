/**
 * 设置弹层（settings-sidebar-eul-mockup.html W2 落码，取代双栏分组布局）。
 *
 * 结构：弹层头（标题 + 唯一保存状态出口）+ 左菜单右内容区。
 * 左侧 184px 菜单（surface-sunk 沉底，六分区，底部沉版本号），
 * 右侧 = 分区头（图标锚点 + 标题 + 一行口径）+ 组卡；高度定死 636
 * （MainWindow 弹层 h-[636px]），切分区弹层不跳变。
 *
 * 保留的三条原有设计决定（行为不变，只换皮）：
 * 1. **滑杆即时保存 + 400 ms 防抖**：拖一次滑杆会连发几十个 change 事件，
 *    每个都写盘既慢又会和 `set_many` 抢文件；
 * 2. **范围前后端一致**：滑杆的 min/max 就是后端的钳制范围，所以不需要
 *    「保存后回写钳制值」这一步 —— 用户根本拖不出越界值；
 * 3. **语言不防抖**：点一下就切，切失败要立刻回滚并报错（spec §1.5），
 *    防抖只会让用户以为没点上。
 *
 * eul 纪律落位：分区头即图形锚点（22px chip 底图标）；说明文字全降级
 * tooltip（文字三层红线）；保存状态只在弹层头一条；实验项带 tag 且默认关；
 * 读不到的状态点不渲染；端口探测不随灵动岛主开关变灰（独立通道）。
 */
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";

import { AboutSection } from "../AboutSection";
import { LanguageSection } from "../LanguageSection";
import { ReportSection } from "../ReportSection";
import { toast } from "../primitives";
import { SkeletonRow } from "../ui/skeleton";
import {
  ChipIcon,
  ExpandIcon,
  GearIcon,
  GlobeIcon,
  PortJackIcon,
  ScissorsIcon,
} from "../icons";
import { useI18n } from "../../i18n/store";
import { isTauri, autostartGet, autostartSet, hwFlags, hwFlagSet } from "../../lib/ipc";
import { formatClock } from "../../lib/format";
import { usePortStore } from "../../stores/portStore";
import { SAVE_DEBOUNCE_MS } from "./constants";
import { HwSection } from "./HwSection";
import { IslandSection } from "./IslandSection";
import { PruneTomlRow } from "./PruneTomlRow";
import { ProbeSection } from "./ProbeSection";
import { SECTIONS } from "./sectionNav";
import { SectionHead } from "./SectionHead";
import { StatusDot, Switch } from "./kit";
import { ThemeSegmented } from "./ThemeSegmented";
import { DEFAULTS, type IslandSettings, type IslandStatus, type SectionKey } from "./types";

export function SettingsBoard() {
  const { t } = useI18n();
  // 端口自动探测（P2）与灵动岛设置不同源：localStorage（同主题约定），
  // 状态在 portStore——开关拨下去立即对当前快照跑一轮，不用等下次扫描
  const autoProbe = usePortStore((s) => s.autoProbe);
  const setAutoProbe = usePortStore((s) => s.setAutoProbe);

  // 左菜单当前分区：默认开灵动岛（信息最密、最常调的分区）
  const [section, setSection] = useState<SectionKey>("island");

  const [cfg, setCfg] = useState<IslandSettings | null>(null);
  const [status, setStatus] = useState<IslandStatus | null>(null);
  // f26 硬件模块开关：settings.json 布尔键（hwFlags/hwFlagSet），乐观更新
  const [hwFlagsMap, setHwFlagsMap] = useState<Map<string, boolean> | null>(null);
  // 开机自启动（docs/autostart-plan.md）：与灵动岛设置不同源——状态直接问系统
  // （LaunchAgent plist），不落 settings.json；null = 还没读到
  const [autostartOn, setAutostartOn] = useState<boolean | null>(null);
  // 左菜单底部版本号（getVersion 与 AboutSection 各取一次，都是生命周期一次性的只读调用）
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number>(0);

  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!isTauri()) {
      setCfg(DEFAULTS);
      setStatus({ available: false, notchW: 0, notchH: 0 });
      setAutostartOn(false);
      return;
    }
    void (async () => {
      try {
        const [s, st, auto] = await Promise.all([
          invoke<IslandSettings>("island_settings_get"),
          invoke<IslandStatus>("island_status"),
          autostartGet(),
        ]);
        setCfg(s);
        setStatus(st);
        setAutostartOn(auto);
      } catch (e) {
        setError(String(e));
        setCfg(DEFAULTS);
        setAutostartOn(false);
      }
    })();
    // 版本号拿不到不算故障（同 AboutSection 纪律）：静默降级，菜单底沉 "dev"
    void getVersion()
      .then(setVersion)
      .catch(() => {});
  }, []);

  useEffect(() => {
    // 首次加载不触发保存：否则一进设置页就把默认值写盘
    if (!cfg || !dirty.current || !isTauri()) return;
    saveTimer.current = setTimeout(() => {
      void (async () => {
        try {
          await invoke<IslandSettings>("island_settings_set", { settings: cfg });
          setSavedAt(Date.now());
          setError(null);
        } catch (e) {
          setError(String(e));
        }
      })();
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [cfg]);

  const update = (patch: Partial<IslandSettings>) => {
    dirty.current = true;
    setCfg((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  // f26 硬件模块开关：mount 读全量；写失败回滚 + toast
  useEffect(() => {
    if (!isTauri()) return;
    hwFlags()
      .then((fs) => setHwFlagsMap(new Map(fs.map((f) => [f.key, f.enabled]))))
      .catch(() => setHwFlagsMap(new Map()));
  }, []);

  const setHwFlag = (key: string, v: boolean) => {
    setHwFlagsMap((prev) => {
      const m = new Map(prev ?? []);
      m.set(key, v);
      return m;
    });
    hwFlagSet(key, v).catch(() => {
      setHwFlagsMap((prev) => {
        const m = new Map(prev ?? []);
        m.set(key, !v);
        return m;
      });
      toast(t("settings.hw.saveFailed"), "error");
    });
  };

  /**
   * 开机自启动开关（docs/autostart-plan.md）：不进 400 ms 防抖通道
   * （那是滑杆连发的场景），单击直接生效。乐观更新 + 失败回滚。
   */
  const toggleAutostart = async (v: boolean) => {
    const prev = autostartOn;
    setAutostartOn(v);
    try {
      await autostartSet(v);
      setError(null);
      setSavedAt(Date.now());
    } catch (e) {
      setAutostartOn(prev);
      setError(String(e));
    }
  };

  if (!cfg) {
    return (
      <div
        className="flex flex-col gap-1 px-5 py-6"
        role="status"
        aria-busy
        aria-label={t("settings.loading")}
      >
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    );
  }

  const disabled = !cfg.enabled;

  // min-h-0：flex 子项默认 min-height:auto 会把根撑出弹层（被 overflow-hidden 裁掉、
  // 内层滚动永不触发）；flex-1 + min-h-0 让根被压回弹层高度，滚动区才生效
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 弹层头：标题 + 唯一保存状态出口（自动保存 / 已保存 HH:MM / 失败红字），跨分区恒在 */}
      <div className="flex h-11 shrink-0 items-center gap-2.5 border-b border-hairline-soft bg-surface-raised px-4">
        <span className="text-[13px] font-semibold">{t("settings.title")}</span>
        <span className="ml-auto text-[10px]">
          {error ? (
            <span className="text-danger">{t("settings.saveFailed", { err: error })}</span>
          ) : savedAt ? (
            <span className="text-accent">{t("settings.savedAt", { clock: formatClock(savedAt) })}</span>
          ) : (
            <span className="text-ink-faint">{t("settings.autoSave")}</span>
          )}
        </span>
      </div>

      {/* 左菜单右内容区（settings-sidebar-eul-mockup W2） */}
      <div className="flex min-h-0 flex-1">
        {/* ① 左菜单：184px 沉底面，六分区，激活项 accent 图标 + chip-hover 底（与主 rail 同语义） */}
        <nav
          aria-label={t("settings.title")}
          className="flex w-[184px] shrink-0 flex-col gap-0.5 border-r border-hairline-soft bg-surface-sunk px-2 py-2.5"
        >
          {SECTIONS.map((s) => {
            const active = section === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSection(s.key)}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[11.5px] transition-colors ${
                  active
                    ? "bg-chip-hover font-medium text-ink"
                    : "text-ink-dim hover:bg-chip"
                }`}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-md bg-chip transition-colors ${
                    active ? "text-accent" : "text-ink-dim"
                  }`}
                >
                  {s.icon}
                </span>
                <span className="min-w-0 truncate">{t(s.labelKey)}</span>
              </button>
            );
          })}
          <span className="mt-auto px-2 pt-1 font-mono text-[9.5px] tabular-nums text-ink-faint">
            Prune {version ? `v${version}` : "dev"}
          </span>
        </nav>

        {/* ② 右内容区：分区头（图标锚点 + 标题 + 一行口径）+ 组卡；仅此区滚动兜底 */}
        <div className="min-w-0 flex-1 overflow-y-auto px-4 py-3.5">
          <div className="flex flex-col gap-2.5">
            {/* ═══ 外观与语言 ═══ */}
            {section === "appearance" ? (
              <>
                <SectionHead
                  icon={<GlobeIcon size={13} />}
                  title={t("settings.group.appearance")}
                  note={t("settings.group.appearanceNote")}
                />
                {/* 无头卡：行自带标签（语言 / 主题），卡头会与分区头重复 */}
                <section className="rounded-xl border border-hairline bg-surface-raised px-3 py-1.5">
                  <LanguageSection />
                  <div
                    className="flex items-center justify-between gap-2.5 border-t border-hairline-soft py-1"
                    title={t("settings.theme.desc")}
                  >
                    <span className="text-[11.5px] text-ink">{t("settings.theme.row")}</span>
                    <ThemeSegmented />
                  </div>
                </section>
              </>
            ) : null}

            {/* ═══ 系统 ═══ */}
            {section === "system" ? (
              <>
                <SectionHead
                  icon={<GearIcon size={13} />}
                  title={t("settings.group.system")}
                  note={t("settings.group.systemNote")}
                />
                <section className="rounded-xl border border-hairline bg-surface-raised px-3 py-1.5">
                  {/* 自启动：状态直接问系统（LaunchAgent plist），系统设置里手动增删也能反映 */}
                  <div
                    className="flex items-center justify-between gap-2.5 py-1"
                    title={t("settings.autostart.desc")}
                  >
                    <span className="text-[11.5px] text-ink">{t("settings.autostart.title")}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {autostartOn ? (
                        <StatusDot title={t("settings.autostart.desc")}>
                          {t("settings.autostart.onState")}
                        </StatusDot>
                      ) : null}
                      <Switch
                        checked={autostartOn ?? false}
                        onChange={(v) => void toggleAutostart(v)}
                        label={t("settings.autostart.enable")}
                      />
                    </span>
                  </div>
                  <PruneTomlRow />
                  {/* 体检报告（复用已装 CLI，docs/w1-report-sample-plan.md §10） */}
                  <div className="border-t border-hairline-soft pt-0.5">
                    <ReportSection />
                  </div>
                </section>
              </>
            ) : null}

            {/* ═══ 灵动岛（默认分区） ═══ */}
            {section === "island" ? (
              <>
                <SectionHead
                  icon={<ExpandIcon size={13} />}
                  title={t("settings.island.title")}
                  note={t("settings.island.note")}
                />
                <IslandSection cfg={cfg} status={status} disabled={disabled} update={update} />
              </>
            ) : null}

            {/* ═══ 硬件模块 ═══ */}
            {section === "hw" ? (
              <>
                <SectionHead
                  icon={<ChipIcon size={13} />}
                  title={t("settings.hw.title")}
                  note={t("settings.hw.tag")}
                />
                <HwSection hwFlagsMap={hwFlagsMap} setHwFlag={setHwFlag} />
              </>
            ) : null}

            {/* ═══ 端口探测 ═══ */}
            {section === "probe" ? (
              <>
                <SectionHead
                  icon={<PortJackIcon size={13} />}
                  title={t("settings.portsProbe.title")}
                  note={t("settings.portsProbe.tag")}
                />
                <ProbeSection autoProbe={autoProbe} setAutoProbe={setAutoProbe} />
              </>
            ) : null}

            {/* ═══ 关于（AboutSection 自带组卡：关于 / v0.16.0 / 检查更新 / 自身开销） ═══ */}
            {section === "about" ? (
              <>
                <SectionHead
                  icon={<ScissorsIcon size={13} />}
                  title={t("settings.about.title")}
                  note={t("settings.about.note")}
                />
                <AboutSection />
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}