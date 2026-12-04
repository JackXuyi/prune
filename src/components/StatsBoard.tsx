import { useEffect, useState } from "react";

import {
  cpuReadout,
  diskReadout,
  memoryReadout,
  netDirectionReadout,
  portReadout,
} from "../lib/statsReadout";
import { useI18n } from "../i18n/store";
import { dayString, formatBytes, formatPercent } from "../lib/format";
import { cutReport, isTauri, type CutReport } from "../lib/ipc";
import { useVolumeInfo } from "../lib/useVolumeInfo";
import { AreaChart } from "./charts/AreaChart";
import { CountUp } from "./charts/CountUp";
import { DotMatrix } from "./charts/DotMatrix";
import { MeterBar } from "./charts/MeterBar";
import { RingGauge, type RingSegment } from "./charts/RingGauge";
import {
  ChipIcon,
  DownloadIcon,
  MemoryCloudIcon,
  PortJackIcon,
  ScissorsIcon,
  UploadIcon,
} from "./icons";
import { PageScrollShell } from "./PageScrollShell";
import { Btn } from "./primitives";
import { useDiskStore } from "../stores/diskStore";
import { useMemStore } from "../stores/memStore";
import { useNetTotalStore } from "../stores/netTotalStore";
import { usePortStore } from "../stores/portStore";
import { portConflicts } from "../types/net";
import { totalOf } from "../types/mem";
import { devCutReport } from "../lib/devFixture";
import { portDotsFromEntries } from "./ports/portDots";
import { cutEquivalence, shortName, topByCpu, topByMem } from "./stats/culprits";
import { HeroReclaim } from "./stats/HeroReclaim";
import { InfoTile } from "./stats/InfoTile";
import { LocalServiceCard } from "./stats/LocalServiceCard";
import { StatusRibbon } from "./stats/StatusRibbon";
import { useHardwareReadouts } from "./stats/useHardwareReadouts";

import type { DrillTab } from "../types/drill";

/** 总览下钻目标（含设备页）；类型本体在 types/drill（避免与 StatusRibbon 成环） */
export type { DrillTab };

/**
 * 总览页 v7 · Action Cockpit（设计稿 output/design/stats-home-v7-wireframe.html）。
 *
 * 一屏五段（D-07 日用入口回填）：
 * 1. **状态带**：≤6 段——CPU / 内存 / 磁盘% / Net(↓↑合并) / 端口 / [电池]；
 * 2. **Hero 可回收环**：环 + L1–L3 + 显式 CTA（去清理 / 去复核 / 看明细）；
 * 3. **本地服务卡**（W2/D-07）：冲突置顶，点行 → 端口页定位到 pid+项目（≤2 次点击）；
 * 4. **2×2 域卡**：Mem / CPU / Net / Ports；
 * 5. **成绩单**：定高 40px 单行。
 *
 * 读数一律来自 `lib/statsReadout.ts` + 现有 store，零新增 IPC。
 * 子块：`stats/HeroReclaim` · `stats/LocalServiceCard` · `stats/culprits`。
 */
export function StatsBoard({
  onDrill,
  refreshNonce,
  onFocusPort,
}: {
  onDrill: (tab: DrillTab) => void;
  /** 头部「刷新」按钮的递增信号：变了就重取卷容量（内存/端口由各自 store 刷新） */
  refreshNonce: number;
  /** 点本地服务行时预填端口页定位词（空串 = 只切 tab 不筛） */
  onFocusPort?: (port: string) => void;
}) {
  const { t, locale } = useI18n();
  const snapshot = useMemStore((s) => s.snapshot);
  const processes = useMemStore((s) => s.processes);
  const ports = usePortStore((s) => s.snapshot);
  const report = useDiskStore((s) => s.report);
  const diskScanning = useDiskStore((s) => s.scanning);
  const refreshDisk = useDiskStore((s) => s.refresh);
  const netSample = useNetTotalStore((s) => s.sample);
  const netHistory = useNetTotalStore((s) => s.history);
  // 状态带电池段（门控采样在 hook 内）
  const { battery } = useHardwareReadouts();
  const { volume, known } = useVolumeInfo(refreshNonce);
  const [cut, setCut] = useState<CutReport | null>(null);
  useEffect(() => {
    let alive = true;
    const load = isTauri()
      ? cutReport()
      : import.meta.env.DEV
        ? Promise.resolve(devCutReport())
        : Promise.reject(new Error("needs desktop"));
    void load
      .then((r) => {
        if (alive) setCut(r);
      })
      .catch(() => {
        if (alive) setCut(null);
      });
    return () => {
      alive = false;
    };
  }, [refreshNonce]);

  const mem = memoryReadout(snapshot, locale);
  const cpu = cpuReadout(snapshot?.cpu, locale);
  const disk = diskReadout(volume, report?.totals.reclaimable ?? null, known, locale);
  const port = portReadout(ports, locale);
  const netDown = netDirectionReadout(netSample, netHistory, "down", locale);
  const netUp = netDirectionReadout(netSample, netHistory, "up", locale);

  const totals = report?.totals ?? null;

  const reclaimSegments: RingSegment[] = totals
    ? [
        { value: totals.deadweight, color: "var(--color-accent)" },
        { value: totals.l2, color: "var(--color-info)" },
        { value: totals.l3, color: "var(--color-warn)" },
        { value: totals.l4, color: "var(--color-danger)", dim: true },
      ]
    : [];

  const swap = snapshot?.swap;
  const swapRatio = swap && swap.total > 0 ? swap.used / swap.total : null;
  const cpuHistory = snapshot?.cpu?.history ?? [];

  const portEntries = ports?.entries ?? [];
  const portDots = portDotsFromEntries(
    portEntries,
    (e) => `:${e.port} ${e.proto}${e.listeners[0]?.comm ? ` · ${e.listeners[0].comm}` : ""}`,
  );
  const conflicts = portConflicts(portEntries).length;
  const exposedCount = ports ? portEntries.filter((e) => e.exposure === "any").length : null;

  const netTotalBps = netDown.bps + netUp.bps;
  const netDownShare =
    netDown.status === "ok" && netTotalBps > 0 ? netDown.bps / netTotalBps : null;

  // D5 · Vitals 式归因：现有 processes 派生，无则回退旧口径
  const memCulprit = topByMem(processes);
  const cpuCulprit = topByCpu(processes);
  const memSub =
    memCulprit != null
      ? t("stats.tile.culprit", {
          name: shortName(memCulprit),
          value: formatBytes(totalOf(memCulprit)),
        })
      : swap && swapRatio != null
        ? t("stats.swap.footnote", {
            used: formatBytes(swap.used),
            total: formatBytes(swap.total),
            pct: formatPercent(swapRatio),
          })
        : mem.sub[0];
  const cpuSub =
    cpuCulprit != null && cpuCulprit.cpu != null
      ? t("stats.tile.culprit", {
          name: shortName(cpuCulprit),
          value: `${Math.round(cpuCulprit.cpu)}%`,
        })
      : t("stats.cpuTrend.label");

  const portSub =
    port.status === "ok"
      ? [
          conflicts > 0 ? t("stats.tile.conflicts", { n: conflicts }) : null,
          exposedCount != null && exposedCount > 0
            ? t("stats.readout.exposed", { n: exposedCount })
            : null,
          port.sub[0],
          port.sub[1],
        ]
          .filter((s): s is string => s != null)
          .slice(0, 2)
          .join(" · ")
      : undefined;

  return (
    <PageScrollShell padding="wide" gap="tight">
      <StatusRibbon
        cpu={cpu}
        mem={mem}
        disk={disk}
        port={port}
        netDown={netDown}
        netUp={netUp}
        battery={battery}
        exposedCount={exposedCount}
        onDrill={onDrill}
      />

      {totals ? (
        <HeroReclaim
          totals={totals}
          segments={reclaimSegments}
          onDrill={() => onDrill("disk")}
        />
      ) : (
        <div className="mt-1 flex min-h-[108px] items-center gap-4 rounded-hero border border-hairline-soft bg-gradient-to-b from-chip-soft to-transparent bg-surface-raised px-4 py-3 board-sm:gap-5 board-sm:px-5">
          <RingGauge
            segments={[]}
            size={104}
            stroke={4}
            empty
            className="shrink-0"
            ariaLabel={t("stats.hero.ariaEmpty")}
          >
            <span className="flex flex-col items-center">
              <span className="font-mono text-[17px] leading-none text-ink-faint">—</span>
              <span className="mt-1 text-[9.5px] text-ink-faint">{t("common.state.notScanned")}</span>
            </span>
          </RingGauge>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-ink">{t("stats.unscanned.title")}</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-ink-faint">{t("stats.unscanned.note")}</p>
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-2">
            <Btn variant="primary" onClick={() => void refreshDisk()} loading={diskScanning}>
              {t("common.action.scanNow")}
            </Btn>
            <span className="max-w-[108px] text-center text-[9.5px] leading-snug text-ink-faint">
              {t("stats.unscanned.scope")}
            </span>
          </div>
        </div>
      )}

      {/* ③ 本地服务（D-07）：冲突/关注层一屏可见；点行 → 端口页定位 */}
      <LocalServiceCard
        ports={ports}
        onOpenPort={(port) => {
          onFocusPort?.(port);
          onDrill("ports");
        }}
      />

      {/* ④ 2×2 域卡 */}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
        <InfoTile
          title={t("stats.card.memory")}
          caption={`${t("stats.caption.memory")}${mem.sub[0] ? ` · ${mem.sub[0]}` : ""}`}
          color="var(--color-info)"
          icon={<MemoryCloudIcon size={12} />}
          gaugeRatio={mem.status === "ok" ? mem.ratio : null}
          main={{ value: mem.main, unit: mem.unit, tail: mem.mainTail, tone: mem.tone }}
          note={mem.note}
          sub={memSub}
          viz={
            swap && swapRatio != null ? (
              <MeterBar
                value={swap.used}
                max={swap.total}
                tone={swapRatio >= 0.9 ? "danger" : swapRatio >= 0.75 ? "warn" : "accent"}
                thresholds={[0.75, 0.9]}
                height={3}
                label={t("stats.swap.aria", { pct: formatPercent(swapRatio) })}
              />
            ) : null
          }
          onOpen={() => onDrill("memory")}
        />
        <InfoTile
          title={t("stats.card.cpu")}
          caption={`${t("stats.caption.cpu")}${cpu.sub[0] ? ` · ${cpu.sub[0]}` : ""}`}
          color="var(--color-domain-cpu)"
          icon={<ChipIcon size={12} />}
          gaugeRatio={cpu.status === "ok" ? cpu.ratio : null}
          main={{ value: cpu.main, unit: cpu.unit, tone: cpu.tone }}
          note={cpu.note}
          sub={cpuSub}
          viz={
            <AreaChart
              values={cpuHistory}
              color="var(--color-domain-cpu)"
              height={16}
              ariaLabel={t("stats.cpuTrend.aria")}
            />
          }
          onOpen={() => onDrill("resources")}
        />
        <InfoTile
          title={t("stats.card.net")}
          caption={`${t("stats.caption.down")} · ${t("stats.net.m5", { value: netDown.avgText })} · ${t("stats.caption.up")} · ${t("stats.net.m5", { value: netUp.avgText })}`}
          color="var(--color-domain-net)"
          icon={<DownloadIcon size={13} />}
          main={
            netDown.status === "ok"
              ? {
                  value: `↓${netDown.main}`,
                  unit: netDown.unit,
                  tail: netUp.status === "ok" ? `↑${netUp.main}${netUp.unit}` : undefined,
                  tone: "accent",
                }
              : undefined
          }
          note={netDown.note}
          sub={
            netDown.todayText != null
              ? t("stats.tile.netSub", {
                  up: `${netUp.main} ${netUp.unit}`.trim(),
                  today: netDown.todayText,
                })
              : t("stats.net.m5", { value: netDown.avgText })
          }
          viz={
            netDownShare != null ? (
              <div className="flex items-center gap-2" aria-hidden>
                <DownloadIcon size={12} className="shrink-0 text-domain-net" />
                <UploadIcon size={12} className="shrink-0 text-domain-net-up" />
                <span className="relative h-[3px] min-w-0 flex-1 overflow-hidden rounded-full bg-chip">
                  <i
                    className="absolute inset-y-0 left-0 rounded-full bg-domain-net"
                    style={{ width: `${netDownShare * 100}%` }}
                  />
                  <i
                    className="absolute inset-y-0 right-0 rounded-full bg-domain-net-up"
                    style={{ width: `${(1 - netDownShare) * 100}%` }}
                  />
                </span>
              </div>
            ) : null
          }
          onOpen={() => onDrill("net")}
        />
        <InfoTile
          title={t("stats.card.ports")}
          caption={`${t("stats.caption.ports")}${port.sub[0] ? ` · ${port.sub[0]}` : ""}`}
          color="var(--color-domain-port)"
          icon={<PortJackIcon size={13} />}
          main={port.status === "ok" ? { value: port.main } : undefined}
          note={port.note}
          sub={portSub}
          viz={
            ports ? (
              <DotMatrix
                items={portDots}
                dot={6}
                gap={4}
                max={17}
                ariaLabel={t("stats.portsDotsAria", { n: portEntries.length })}
              />
            ) : null
          }
          onOpen={() => {
            // 有冲突时域卡也直达首条冲突，避免「点 Ports → 再在列表里找」多一跳
            if (conflicts > 0) {
              const first = portConflicts(portEntries)[0];
              if (first) onFocusPort?.(String(first.port));
            }
            onDrill("ports");
          }}
        />
      </div>

      {/* ⑤ 成绩单 · 定高单行 */}
      {cut ? (
        <div
          className="flex h-10 shrink-0 items-center gap-3 rounded-[11px] border border-hairline-soft bg-gradient-to-b from-chip-soft to-transparent bg-surface-raised px-3.5"
          title={
            cut.totalItems > 0 && cut.top.length > 0
              ? `${t("stats.scorecard.title")} · ${cut.top
                  .slice(0, 3)
                  .map((item) => `${item.label} ${formatBytes(item.bytes)}`)
                  .join(" · ")}`
              : t("stats.scorecard.title")
          }
        >
          <span
            className="grid size-[26px] shrink-0 place-items-center rounded-lg text-accent"
            style={{ background: "color-mix(in srgb, var(--color-accent) 13%, transparent)" }}
            aria-hidden
          >
            <ScissorsIcon size={14} />
          </span>
          {cut.totalItems > 0 ? (
            <>
              <CountUp
                value={cut.totalBytes}
                format={formatBytes}
                className="shrink-0 font-mono text-[15px] leading-none font-semibold tabular-nums text-ink"
              />
              <span className="min-w-0 truncate text-[11px] text-ink-faint">
                {t("stats.scorecard.items", { n: cut.totalItems })}
                {cut.firstTs != null
                  ? t("stats.scorecard.since", { date: dayString(new Date(cut.firstTs * 1000)) })
                  : ""}
                {" · "}
                {cutEquivalence(cut.totalBytes, t)}
              </span>
            </>
          ) : (
            <>
              <p className="min-w-0 flex-1 truncate text-[11px] text-ink-faint">{t("stats.scorecard.empty")}</p>
              <Btn variant="ghost" onClick={() => onDrill("disk")}>
                {t("stats.scorecard.goStorage")}
              </Btn>
            </>
          )}
        </div>
      ) : null}
    </PageScrollShell>
  );
}
