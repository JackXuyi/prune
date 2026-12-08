import { useEffect, useMemo, useState } from "react";

import type { NetTotalSample, NetTotalStatus } from "../../types/net";
import { formatBytes, formatClock } from "../../lib/format";
import { useI18n } from "../../i18n/store";
import { isTauri, pubIpGet } from "../../lib/ipc";
import { useAppVisible } from "../../lib/useAppVisible";
import { useNetTotalStore, TRAFFIC_DAYS } from "../../stores/netTotalStore";
import { formatSpeed, splitIfaces } from "../../types/net";
import { ActivityIcon, DownloadIcon, UploadIcon } from "../icons";
import { Badge } from "../primitives";
import { InfoTile } from "../stats/InfoTile";
import { Alert } from "../ui/alert";
import { DayBars, IfaceList, AppRanking } from "./MonitorCharts";
import { NetMonitorHero } from "./NetMonitorHero";
import { NetRibbon } from "./NetRibbon";

/**
 * 网络监测二级页（M14 + ui-polish-v6 P1）：
 * Ribbon → Hero（双轨速率）→ 聚合磁贴 → 变长区（日柱 / 网卡 / 应用）。
 *
 * 三条纪律：
 * - 主数字只算物理网卡
 * - warmup / unavailable 显示「—」，不显示 0
 * - 「今日」是 Prune 运行期间累计
 */
export function MonitorPage({ onOpenResources }: { onOpenResources: () => void }) {
  const { t } = useI18n();
  const sample = useNetTotalStore((s) => s.sample);
  const history = useNetTotalStore((s) => s.history);
  const days = useNetTotalStore((s) => s.days);
  const refreshNet = useNetTotalStore((s) => s.refresh);

  const status: NetTotalStatus = sample?.status ?? "warmup";
  const { physical, virtual } = splitIfaces(sample?.ifaces ?? []);
  const avg = useMemo(() => weightedAverage(history), [history]);
  const downSeries = useMemo(() => history.map((p) => p.downBps), [history]);
  const upSeries = useMemo(() => history.map((p) => p.upBps), [history]);

  return (
    <div className="flex flex-col gap-[9px] pt-1">
      <NetRibbon />

      {status === "unavailable" ? (
        <Alert tone="warn" onRetry={() => void refreshNet()}>
          {t("net.unavailable", { why: sample?.note ?? t("net.unavailableFallback") })}
        </Alert>
      ) : null}

      <NetMonitorHero
        status={status}
        downBps={sample?.downBps ?? 0}
        upBps={sample?.upBps ?? 0}
        downSeries={downSeries}
        upSeries={upSeries}
      />

      <Aggregates sample={sample} avgDown={avg.downBps} avgUp={avg.upBps} />

      <PublicIp />

      <section className="border-b border-hairline-soft pb-4" title={t("net.days.hint")}>
        <p className="mb-2 text-[11px] font-medium tracking-wide text-ink-dim">{t("net.days.title")}</p>
        <DayBars days={days} count={TRAFFIC_DAYS} />
      </section>

      <section className="border-b border-hairline-soft pb-4" title={t("net.iface.hint")}>
        <p className="mb-2 text-[11px] font-medium tracking-wide text-ink-dim">{t("net.iface.title")}</p>
        <IfaceList status={status} physical={physical} virtual={virtual} />
      </section>

      <AppRanking netStatus={status} onOpenResources={onOpenResources} />

      <p className="text-[9.5px] leading-relaxed text-ink-faint" title={t("net.footnote")}>
        {t("net.footnote")}
      </p>
    </div>
  );
}

function weightedAverage(points: { at: number; downBps: number; upBps: number }[]): {
  downBps: number;
  upBps: number;
} {
  if (points.length < 2) return { downBps: 0, upBps: 0 };
  let down = 0;
  let up = 0;
  let span = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dt = Math.max(0, points[i].at - points[i - 1].at);
    if (dt === 0) continue;
    down += points[i].downBps * dt;
    up += points[i].upBps * dt;
    span += dt;
  }
  if (span === 0) return { downBps: 0, upBps: 0 };
  return { downBps: down / span, upBps: up / span };
}

function Aggregates({
  sample,
  avgDown,
  avgUp,
}: {
  sample: NetTotalSample | null;
  avgDown: number;
  avgUp: number;
}) {
  const { t } = useI18n();
  const ready = sample?.status === "ok";
  const today = sample?.today ?? null;
  const missingPersist = (sample?.note ?? "") !== "";

  return (
    <div className="grid grid-cols-2 gap-2.5 board-md:grid-cols-4">
      <InfoTile
        density="compact"
        title={t("net.agg.peak")}
        caption={t("net.agg.peakTitle")}
        color="var(--color-domain-net)"
        icon={<ActivityIcon size={12} />}
        main={{ value: ready ? formatSpeed(sample!.peakDownBps) : "—" }}
        sub={
          ready
            ? `↑ ${formatSpeed(sample!.peakUpBps)}${sample!.peakAt ? ` · ${formatClock(sample!.peakAt)}` : ""}`
            : t("net.agg.noReading")
        }
      />
      <InfoTile
        density="compact"
        title={t("net.agg.avg")}
        caption={t("net.agg.avgTitle")}
        color="var(--color-domain-net)"
        icon={<ActivityIcon size={12} />}
        main={{ value: formatSpeed(avgDown) }}
        sub={`↑ ${formatSpeed(avgUp)} · ${t("net.agg.avgSub")}`}
      />
      <InfoTile
        density="compact"
        title={t("net.agg.today")}
        caption={t("net.agg.todayTitle")}
        color="var(--color-domain-net)"
        icon={<DownloadIcon size={12} />}
        main={{ value: today ? formatBytes(today.downBytes) : t("net.agg.todayUnavailable") }}
        sub={today ? `↑ ${formatBytes(today.upBytes)}` : t("net.agg.todayNote")}
        badge={missingPersist ? <Badge tone="warn">{t("net.agg.notPersisted")}</Badge> : undefined}
      />
      <InfoTile
        density="compact"
        title={t("net.agg.session")}
        caption={t("net.agg.sessionTitle")}
        color="var(--color-domain-net-up)"
        icon={<UploadIcon size={12} />}
        main={{ value: sample ? formatBytes(sample.sessionDownBytes) : "—" }}
        sub={
          sample
            ? `↑ ${formatBytes(sample.sessionUpBytes)} · ${t("net.agg.sessionSub")}`
            : t("net.agg.noReading")
        }
      />
    </div>
  );
}

function PublicIp() {
  const { t } = useI18n();
  const [ip, setIp] = useState<{ ip: string; source: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = (force: boolean) => {
    if (!isTauri()) return;
    void pubIpGet(force)
      .then((r) => {
        setIp(r);
        setFailed(r == null);
      })
      .catch(() => setFailed(true));
  };

  useEffect(() => {
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // App 重新展示：走缓存补拉（force=false）；用户点击仍用 force=true
  useAppVisible(() => load(false));

  return (
    <div className="flex items-baseline justify-between border-b border-hairline-soft py-3">
      <span
        className="text-[9.5px] tracking-wide text-ink-faint"
        title={ip ? t("net.pubip.title", { source: ip.source }) : undefined}
      >
        {t("net.pubip.label")}
      </span>
      {ip ? (
        <button
          type="button"
          onClick={() => load(true)}
          title={t("net.pubip.refreshTitle")}
          className="font-mono text-[13px] tabular-nums text-ink transition-opacity hover:opacity-70"
        >
          {ip.ip}
        </button>
      ) : (
        <span className="flex items-center gap-2 text-[11px] text-ink-faint">
          {failed ? t("net.pubip.unavailable") : t("common.progress.sampling")}
          <button
            type="button"
            onClick={() => load(true)}
            className="text-[9.5px] text-ink-faint transition-colors hover:text-ink-dim"
          >
            {t("common.action.retry")}
          </button>
        </span>
      )}
    </div>
  );
}
