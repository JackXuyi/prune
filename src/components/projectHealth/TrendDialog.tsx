import type { RefObject } from "react";

import { useI18n } from "../../i18n/store";
import { formatBytes } from "../../lib/format";
import type { ProjectTrend } from "../../types/disk";
import { Sparkline } from "../Sparkline";
import { trendDeltaLabel } from "./labels";

/** W2/D-08 趋势弹窗：火花线 + 采样点 + 口径说明 */
export function TrendDialog({
  trend,
  dialogRef,
  onClose,
}: {
  trend: ProjectTrend;
  dialogRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  const { t } = useI18n();

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-6">
      <div
        className="prune-fade-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("disk.project.trend.modalTitle", { name: trend.name })}
        className="relative w-full max-w-sm rounded-xl border border-hairline bg-surface-overlay p-4 shadow-2xl"
      >
        <p className="text-[12.5px] font-medium text-ink">
          {t("disk.project.trend.modalTitle", { name: trend.name })}
        </p>
        <p className="mt-1 text-[11px] text-ink-dim">
          {trendDeltaLabel(trend, t)}
          {trend.peakBytes != null
            ? ` · ${t("disk.project.trend.peak", { size: formatBytes(trend.peakBytes) })}`
            : ""}
        </p>
        <div className="mt-2.5">
          <Sparkline
            values={trend.points.map((pt) => pt.depsBytes)}
            tone="accent"
            height={56}
            baselineZero
          />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between text-[10px] text-ink-faint">
          <span>{trend.first?.day ?? "—"}</span>
          <span>{t("disk.project.trend.points", { n: trend.samples })}</span>
          <span>{trend.last?.day ?? "—"}</span>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
          {t("disk.project.trend.windowNote")}
        </p>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-ctl bg-ink px-2.5 py-1 text-[11px] text-surface transition-opacity hover:opacity-85"
          >
            {t("common.action.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
