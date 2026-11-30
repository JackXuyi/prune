import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EmptyState } from "./EmptyArt";
import { Btn } from "./primitives";
import { MemoryCloudIcon, SearchIcon } from "./icons";
import { AppSummaryRibbon } from "./resources/AppSummaryRibbon";
import { BenchGlyph, ResourceCard } from "./resources/ResourceCard";
import {
  buildRows,
  DEFAULT_VISIBLE,
  SORTS,
  SPOTS,
  sortValue,
  type Row,
} from "./resources/sort";
import { useI18n } from "../i18n/store";
import { devBundles } from "../lib/devFixture";
import { formatBytes } from "../lib/format";
import { appBundles, isTauri } from "../lib/ipc";
import { useAppIcons } from "../lib/useAppIcons";
import { type BundleMap } from "../types/appdisk";
import type { SortKey } from "../types/appsort";
import { type FamilyMem, type ProcMem } from "../types/mem";
import { formatSpeed, type NetSpeedSample, type PortSnapshot } from "../types/net";

/**
 * 应用资源板（M10）：每个应用一张卡，横向对比进程 / CPU / 内存 / 磁盘 / 端口 / 网速。
 *
 * 为什么是卡片而不是表格（方案 §1.2）：卡片能同时装下徽标、条、走势；
 * 代价是失去列对齐，所以所有卡强制同高、指标行序固定，且**条一律用
 * 「全表该列最大值」做分母**——否则每张卡各算各的刻度，条就成了装饰。
 *
 * 折叠不是过滤：`showAll` 只影响渲染几张，分母、合计、spotlight 始终按全部应用算。
 */
export function AppResourceBoard({
  families,
  processes,
  ports,
  net,
  refreshNonce = 0,
  onOpenApp,
}: {
  families: FamilyMem[];
  processes: ProcMem[];
  ports: PortSnapshot | null;
  net: NetSpeedSample | null;
  /** 父级刷新按钮的计数：变化时强制重测磁盘本体 */
  refreshNonce?: number;
  /** D2：整卡点击进入应用详情（取消卡内展开态） */
  onOpenApp?: (family: string) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("mem");
  const { t } = useI18n();
  const sortDef = SORTS.find((s) => s.key === sortKey) ?? SORTS[0];
  /** 透镜色：卡片洗光/底缘与激活指标跟随当前排序——一眼看出「现在按什么看」 */
  const lensColor = sortDef.color;
  const sortLabel = t(sortDef.labelKey);
  const [desc, setDesc] = useState(true);
  const [query, setQuery] = useState("");
  // ⌘F 聚焦搜索框（UX v3 §5.5）：主窗口全局派发 prune:focus-search
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onFocus = () => searchRef.current?.focus();
    window.addEventListener("prune:focus-search", onFocus);
    return () => window.removeEventListener("prune:focus-search", onFocus);
  }, []);
  const [showAll, setShowAll] = useState(false);
  const [bundles, setBundles] = useState<BundleMap | null>(null);
  const [bundleBusy, setBundleBusy] = useState(false);

  const loadBundles = useCallback(
    async (force: boolean) => {
      if (bundleBusy) return;
      setBundleBusy(true);
      try {
        if (!isTauri()) {
          setBundles(devBundles());
          return;
        }
        const items = families.map((f) => ({
          family: f.name,
          exe: processes.find((p) => p.family === f.name && p.exe)?.exe ?? null,
        }));
        setBundles(await appBundles(items, force));
      } catch {
        // 测不出就是「—」：不编数字，也不弹错（磁盘是次要信息，不该打断对比）
        setBundles({});
      } finally {
        setBundleBusy(false);
      }
    },
    // families/processes 每轮快照都会换引用，不能进依赖，否则会反复触发 du
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bundleBusy, refreshNonce],
  );

  // 首次出家族数据后测一次；之后只在「刷新按钮」或「家族数量变了」时再测。
  // 家族数量变化要重测的理由：新启动的应用在缓存里没有条目，不补测就永远是「—」。
  // 缓存命中的部分不会重新 du，所以这次调用很便宜。
  const measuredNonce = useRef<number | null>(null);
  const measuredCount = useRef(0);
  useEffect(() => {
    if (families.length === 0) return;
    if (measuredNonce.current === refreshNonce && measuredCount.current === families.length) return;
    const force = measuredNonce.current != null && measuredNonce.current !== refreshNonce;
    measuredNonce.current = refreshNonce;
    measuredCount.current = families.length;
    void loadBundles(force);
  }, [families.length, refreshNonce, loadBundles]);

  const rows = useMemo<Row[]>(
    () => buildRows(families, processes, ports, bundles, net),
    [families, processes, ports, bundles, net],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q ? rows.filter((r) => r.hay.includes(q)) : rows;
    return [...base].sort((a, b) => {
      const va = sortValue(sortKey, a);
      const vb = sortValue(sortKey, b);
      // 「没有数据」永远排在最后：不管升序还是降序，缺值都不该冒充最小值
      if (va == null && vb == null) return a.family.name.localeCompare(b.family.name);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (va === vb) return a.family.name.localeCompare(b.family.name);
      return desc ? vb - va : va - vb;
    });
  }, [rows, query, sortKey, desc]);

  /**
   * 比例条分母：只看「用户过滤了什么」，不看「屏幕渲染了几张」。
   * 折叠状态下仍用全部应用的最大值——否则点开剩余时全屏条长会缩水，
   * 看起来像数据变了。
   */
  const denom = useMemo(() => {
    const base = query.trim() ? filtered : rows;
    const max = (pick: (r: Row) => number | null) =>
      base.reduce((m, r) => Math.max(m, pick(r) ?? 0), 0);
    return {
      mem: max((r) => r.mem),
      cpu: max((r) => r.cpu),
      disk: max((r) => r.disk?.bytes ?? null),
      down: max((r) => r.net?.downBps ?? null),
      procs: max((r) => r.procs),
    };
  }, [rows, filtered, query]);

  /**
   * 摘要带口径：跟随当前筛选（搜索时只统计筛出来的），与列表计数一致。
   * 内存是各家族 footprint 求和——共享页会重复计入，tooltip 里已注明。
   */
  const agg = useMemo(() => {
    const sum = (pick: (r: Row) => number | null) => filtered.reduce((n, r) => n + (pick(r) ?? 0), 0);
    return {
      mem: sum((r) => r.mem),
      procs: sum((r) => r.procs),
      exposed: sum((r) => r.exposed),
      ports: ports ? sum((r) => r.ports.length) : null,
      conns: ports ? sum((r) => r.conns?.established ?? null) : null,
    };
  }, [filtered, ports]);

  const searching = query.trim().length > 0;
  const visible = searching || showAll ? filtered : filtered.slice(0, DEFAULT_VISIBLE);
  const remaining = filtered.length - DEFAULT_VISIBLE;
  const gated = !searching && filtered.length > DEFAULT_VISIBLE;

  // D1：首屏 + 一屏滚动余量的图标（60 个上限在 Rust 侧钳制，这里只挑要渲染的）
  const iconItems = useMemo(
    () => visible.slice(0, 40).map((r) => ({ family: r.family.name, exe: r.exe })),
    [visible],
  );
  const icons = useAppIcons(iconItems);

  /**
   * 条形基准标注（§7.6 拍板项）：denom 就是「该指标全体应用的最大值」——
   * 当前排序字段的 Top1 满条、其余按差距缩短，跨排序不可比（切排序基准跟着换）。
   * 端口是计数没有比例条，不标。
   */
  const benchText = (() => {
    const v = sortKey === "ports" ? null : denom[sortKey];
    if (v == null || v <= 0) return null;
    switch (sortKey) {
      case "mem":
      case "disk":
        return formatBytes(v);
      case "down":
        return formatSpeed(v);
      case "cpu":
        return `${Math.round(v)}%`;
      case "procs":
        return t("resources.procsTitle", { n: v });
      default:
        return null;
    }
  })();

  /** 大户 spotlight：只在「默认视图」出现，跟当前排序说的一致才不算自相矛盾 */
  const spotlight = !searching && sortKey === "mem" && desc && rows.length > 0;
  const top = (pick: (r: Row) => number | null) =>
    rows.reduce<Row | null>((best, r) => {
      const v = pick(r);
      if (v == null) return best;
      const b = best ? pick(best) : null;
      return b == null || v > b ? r : best;
    }, null);

  const pickSort = (key: SortKey) => {
    if (key === sortKey) {
      setDesc((d) => !d);
    } else {
      setSortKey(key);
      setDesc(true);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ① 摘要带：与首页状态带同形——图标 + mono 读数，口径全进 tooltip */}
      <div className="shrink-0 px-5 pt-2">
        <AppSummaryRibbon
          apps={filtered.length}
          procs={agg.procs}
          memBytes={agg.mem}
          net={net}
          ports={agg.ports}
          exposed={agg.exposed}
          conns={agg.conns}
          searching={searching}
          onSort={pickSort}
        />

        {/* ② 工具条：搜索 + 排序（域色图标 + 短标签）+ 显示计数 */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <SearchIcon
              size={11}
              className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-ink-faint"
            />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              placeholder={t("resources.searchPlaceholder")}
              aria-label={t("resources.searchPlaceholder")}
              name="app-search"
              autoComplete="off"
              spellCheck={false}
              className="w-[min(156px,36vw)] rounded-md border border-hairline bg-chip-soft py-1 pr-2 pl-[26px] text-[11px] text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            />
          </div>
          <div className="ml-1 flex items-center gap-0.5 rounded-lg border border-hairline-soft bg-surface-raised p-0.5">
            {SORTS.map((s) => {
              const active = s.key === sortKey;
              const label = t(s.labelKey);
              const Icon = s.icon;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => pickSort(s.key)}
                  className={`flex items-center gap-1 rounded-[7px] px-1.5 py-1 text-[10.5px] transition-colors ${
                    active ? "bg-chip-hover text-ink" : "text-ink-dim hover:bg-chip hover:text-ink"
                  }`}
                  title={active ? t("resources.sortTipToggle", { label }) : t("resources.sortTip", { label })}
                >
                  <span
                    aria-hidden
                    className="inline-flex"
                    style={{ color: s.color, opacity: active ? 1 : 0.5 }}
                  >
                    <Icon size={11} />
                  </span>
                  {label}
                  {active ? <span className="ml-0.5 text-[9.5px]">{desc ? "▾" : "▴"}</span> : null}
                </button>
              );
            })}
          </div>
          <div className="flex-1" />
          <span className="font-mono text-[10px] tabular-nums text-ink-faint">
            {t("resources.showing", { shown: visible.length, total: filtered.length })}
          </span>
        </div>

        {/* ③ 口径行：条形基准用小图形代替文字；大户 = 域色图标 + 应用名 */}
        {benchText || spotlight ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-ink-faint">
            {benchText ? (
              <span
                className="flex items-center gap-1"
                title={t("resources.benchTip")}
                aria-label={t("resources.bench", { label: sortLabel })}
              >
                <BenchGlyph />
                <span className="font-mono tabular-nums text-ink-dim">{benchText}</span>
              </span>
            ) : null}
            {spotlight
              ? SPOTS.map(({ key, labelKey }) => {
                  const r = top((x) => sortValue(key, x));
                  const label = t(labelKey);
                  const def = SORTS.find((s) => s.key === key);
                  const Icon = def?.icon ?? MemoryCloudIcon;
                  return r ? (
                    <button
                      key={key}
                      type="button"
                      onClick={() => pickSort(key)}
                      className="flex items-center gap-1 rounded bg-chip px-1.5 py-0.5 text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
                      title={t("resources.spotlightTip", { label })}
                    >
                      <span aria-hidden className="inline-flex" style={{ color: def?.color }}>
                        <Icon size={9} />
                      </span>
                      <span className="text-ink">{r.family.name}</span>
                    </button>
                  ) : null;
                })
              : null}
          </div>
        ) : null}
      </div>

      {net?.status === "unavailable" ? (
        <div className="mx-5 mt-2 rounded-lg bg-warn/[0.08] px-3 py-1.5 text-[10.5px] leading-relaxed text-warn">
          {t("resources.netWarn", { why: net.note ?? t("resources.netFallback") })}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 pt-2.5 pb-3">
        {/* 自适应列数：卡片更窄、一屏更多；240px 是「图标 + 名称 + 三枚小簇」的下限 */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
          {visible.map((r) => (
            <ResourceCard
              key={r.family.name}
              row={r}
              icon={icons[r.family.name]}
              onOpen={onOpenApp ? () => onOpenApp(r.family.name) : undefined}
              denom={denom}
              netStatus={net?.status ?? null}
              bundleReady={bundles != null}
              portsReady={ports != null}
              lensKey={sortKey}
              lensColor={lensColor}
            />
          ))}
        </div>

        {gated ? (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="mt-3 w-full rounded-lg bg-chip-soft py-2 text-[11px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
          >
            {showAll
              ? t("resources.collapse")
              : t("resources.expand", {
                  n: remaining,
                  last: filtered.length,
                  label: sortLabel,
                  order: desc ? t("resources.sortDesc") : t("resources.sortAsc"),
                })}
          </button>
        ) : null}

        {/* 空态必须能分辨「没搜到」和「没数据」：前者给清除搜索，后者说明权限 */}
        {filtered.length === 0 ? (
          <EmptyState
            art="search"
            title={t("resources.noMatchTitle", { query })}
            description={t("resources.noMatchNote")}
            action={
              <Btn
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
              >
                {t("resources.clearSearch")}
              </Btn>
            }
          />
        ) : null}
        {rows.length === 0 ? (
          <EmptyState
            art="no-record"
            title={t("resources.noProcTitle")}
            description={t("resources.noProcNote")}
          />
        ) : null}
      </div>
    </div>
  );
}