import { useMemo } from "react";

import { LeakEvidence } from "../LeakCard";
import { Sparkline } from "../Sparkline";
import { StackBar } from "../charts/StackBar";
import { ChevronRightIcon } from "../icons";
import { Badge, CompareBar } from "../primitives";
import { useI18n } from "../../i18n/store";
import { formatBytes, formatClock, formatPercent } from "../../lib/format";
import { useMemHistory, useMemStore } from "../../stores/memStore";
import { usePortStore } from "../../stores/portStore";
import { memSourceLabel, swappedRatio, type ProcMem } from "../../types/mem";
import { exposureMeta, portsOfPid } from "../../types/net";
import { sourceLabel } from "./labels";

export function ProcessInspector({ proc, onBack }: { proc: ProcMem; onBack: () => void }) {
  const points = useMemHistory(proc.pid, 240);
  const snapshot = useMemStore((s) => s.snapshot);
  const ports = usePortStore((s) => s.snapshot);
  const i18n = useI18n();
  const { t } = i18n;
  const listenPorts = useMemo(
    () => (ports ? portsOfPid(ports.entries, proc.pid) : []),
    [ports, proc.pid],
  );
  // B5：该进程被判定为「疑似泄漏」时展示证据（pid 相同即可，startTime 也需一致才对上同一进程）
  const leak =
    snapshot?.leaks.items.find(
      (i) => i.pid === proc.pid && (i.startTime === 0 || i.startTime === proc.startTime),
    ) ?? null;
  const footprint = proc.footprint;
  const rss = proc.rss;
  const swapped = proc.swapped ?? 0;
  const ratio = swappedRatio(proc);
  const max = Math.max(1, footprint ?? 0, rss);

  const seriesKey = footprint == null ? "rss" : "footprint";
  const values = points.map((p) => (seriesKey === "footprint" ? (p.footprint ?? p.rss) : p.rss));
  const seriesMax = values.length ? Math.max(...values) : 0;
  const seriesMin = values.length ? Math.min(...values) : 0;

  return (
    <div className="space-y-4">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="text-[11px] text-accent transition-colors hover:text-ink"
        >
          {t("nav.backToOverview")}
        </button>
      </div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold tracking-tight">{proc.name}</h1>
          <p className="mt-0.5 truncate text-[11px] text-ink-faint">
            {proc.family} · pid {proc.pid} · ppid {proc.ppid}
          </p>
        </div>
        {footprint == null ? (
          <Badge tone="warn" title={t("memory.inspector.badgeRssTip")}>
            {t("memory.badgeRss")}
          </Badge>
        ) : (
          <Badge tone="accent" title={t("memory.badgeFootprintTip")}>
            {t("memory.badgeFootprint")}
          </Badge>
        )}
      </div>

      {/* 构成堆叠条（UX v3 §7.6）：footprint = RSS + 换出，一眼看出「多少在磁盘上」。
          未深探时没有可靠的换出拆分，整条不渲染——不画假数据。 */}
      {footprint != null && footprint > 0 ? (
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[11px] font-medium text-ink-dim">
              {t("memory.inspector.compositionTitle")}
            </span>
            <span className="text-[10px] text-ink-faint">
              {ratio != null ? t("memory.inspector.onDisk", { pct: formatPercent(ratio) }) : ""}
            </span>
          </div>
          <StackBar
            height={6}
            ariaLabel={t("memory.inspector.compositionAria", {
              rss: formatBytes(rss),
              swapped: formatBytes(swapped),
              footprint: formatBytes(footprint),
            })}
            segments={[
              {
                key: "rss",
                label: t("memory.inspector.rssSeg"),
                value: rss,
                tone: "neutral",
              },
              {
                key: "swapped",
                label: t("memory.inspector.swappedSeg"),
                value: swapped,
                tone: "warn",
              },
            ]}
            total={footprint}
          />
        </section>
      ) : null}

      <section className="border-b border-hairline-soft pb-4">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-ink-dim">
            {t("memory.inspector.portsTitle")}
          </span>
          <span className="text-[10px] text-ink-faint">
            {ports
              ? t("memory.inspector.portsSnapshot", {
                  time: formatClock(ports.at, i18n.locale),
                })
              : t("memory.inspector.portsNotScanned")}
          </span>
        </div>
        {!ports ? (
          <p className="text-[10.5px] leading-relaxed text-ink-faint">
            {t("common.empty.listenPortsUnscanned")}
          </p>
        ) : listenPorts.length === 0 ? (
          <p className="text-[10.5px] leading-relaxed text-ink-faint">
            {t("common.empty.listenPorts")}
          </p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {listenPorts.map((e) => {
              const exposure = exposureMeta(e.exposure, i18n.locale);
              return (
                <li key={`${e.port}-${e.proto}`}>
                  <Badge tone={exposure.tone} title={`${exposure.label} · ${exposure.hint}`}>
                    <span className="font-mono tabular-nums">{e.port}</span>
                    <span className="text-[9.5px] uppercase opacity-70">{e.proto}</span>
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-b border-hairline-soft pb-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-ink-dim">
            {t("memory.inspector.compareTitle")}
          </span>
          <span className="text-[10px] text-ink-faint">{t("memory.inspector.compareNote")}</span>
        </div>

        <div className="space-y-3.5">
          <CompareBar
            label={t("memory.inspector.compareFootprint")}
            value={
              footprint == null ? t("common.time.notDeepScanned") : formatBytes(footprint)
            }
            ratio={(footprint ?? 0) / max}
            tone="accent"
          />
          <CompareBar
            label={t("memory.inspector.rssSeg")}
            value={formatBytes(rss)}
            ratio={rss / max}
            tone="neutral"
            sub={
              footprint != null && footprint > 0
                ? t("memory.inspector.share", { pct: formatPercent(rss / footprint) })
                : undefined
            }
          />
          <CompareBar
            label={t("memory.inspector.swappedSeg")}
            value={formatBytes(swapped)}
            ratio={footprint ? swapped / footprint : 0}
            tone="warn"
            sub={
              ratio != null
                ? t("memory.inspector.share", { pct: formatPercent(ratio) })
                : t("memory.inspector.needsDeep")
            }
          />
        </div>
      </section>

      <section className="border-b border-hairline-soft pb-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-ink-dim">
            {seriesKey === "footprint"
              ? t("memory.inspector.trendFootprint")
              : t("memory.inspector.trendRss")}
          </span>
          <span className="text-[10px] text-ink-faint">{t("memory.inspector.trendNote")}</span>
        </div>
        <div className="mt-2.5">
          <Sparkline values={values} tone={seriesKey === "footprint" ? "accent" : "warn"} />
        </div>
        {points.length > 0 ? (
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-ink-faint">
            <span>
              {t("memory.inspector.low")}{" "}
              <span className="font-mono tabular-nums text-ink-dim">{formatBytes(seriesMin)}</span>
            </span>
            <span>{t("memory.inspector.points", { n: points.length })}</span>
            <span>
              {t("memory.inspector.high")}{" "}
              <span className="font-mono tabular-nums text-ink-dim">{formatBytes(seriesMax)}</span>
            </span>
          </div>
        ) : null}
      </section>

      {leak ? <LeakEvidence item={leak} /> : null}

      {/* ui-polish-v6 P8：详情默认折叠，默认屏文字 ≤ 三层 */}
      <details className="group rounded-card border border-hairline-soft bg-surface-raised px-3 py-2">
        <summary className="cursor-pointer list-none text-[11px] font-medium text-ink-dim marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-1.5">
            <ChevronRightIcon
              size={11}
              className="text-ink-faint transition-transform group-open:rotate-90"
            />
            {t("memory.inspector.infoTitle")}
          </span>
        </summary>
        <dl className="mt-2.5 space-y-1.5 border-t border-hairline-soft pt-2.5 text-[11px]">
          <Row
            label={t("memory.inspector.exe")}
            value={proc.exe ?? t("common.state.unavailable")}
            mono
          />
          <Row
            label={t("memory.inspector.workspace")}
            value={proc.workspace ? proc.workspace.path : t("memory.inspector.noWorkspace")}
            mono={!!proc.workspace}
          />
          {proc.workspace ? (
            <Row
              label={t("memory.inspector.source")}
              value={sourceLabel(proc.workspace.source, t)}
            />
          ) : null}
          <Row
            label={t("memory.inspector.started")}
            value={formatClock(proc.startTime, i18n.locale)}
            mono
          />
          <Row label={t("memory.inspector.family")} value={proc.family} />
          <Row
            label={t("memory.inspector.readSource")}
            value={memSourceLabel(proc.source, i18n.locale)}
            mono
          />
        </dl>
        {snapshot?.deepAvailable === false ? (
          <p className="mt-2.5 rounded bg-warn/[0.07] px-2 py-1.5 text-[10px] leading-relaxed text-warn">
            {t("memory.inspector.deepUnavailable")}
          </p>
        ) : null}
      </details>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <dt className="w-20 shrink-0 text-ink-faint">{label}</dt>
      <dd
        className={`min-w-0 flex-1 break-all text-ink-dim ${mono ? "font-mono text-[10.5px]" : ""}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}