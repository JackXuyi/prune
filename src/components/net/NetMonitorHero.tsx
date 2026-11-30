import { useI18n } from "../../i18n/store";
import { formatSpeed, type NetTotalStatus } from "../../types/net";
import { AreaChart } from "../charts/AreaChart";
import { DownloadIcon, UploadIcon } from "../icons";

/**
 * 监测页 Hero（ui-polish-v6 P1）：双轨 ↓/↑ 主读数 + 各自走势。
 * 图形锚 = 成对图标（禁 rotate）+ mono 大读数 + AreaChart；
 * warmup / unavailable 显示「—」，绝不写 0 B/s。
 */
export function NetMonitorHero({
  status,
  downBps,
  upBps,
  downSeries,
  upSeries,
}: {
  status: NetTotalStatus;
  downBps: number;
  upBps: number;
  downSeries: number[];
  upSeries: number[];
}) {
  return (
    <div className="grid shrink-0 grid-cols-1 gap-3 board-sm:grid-cols-2">
      <DirectionCard
        kind="down"
        status={status}
        bps={downBps}
        values={downSeries}
        color="var(--color-domain-net)"
        soft="var(--color-net-soft)"
      />
      <DirectionCard
        kind="up"
        status={status}
        bps={upBps}
        values={upSeries}
        color="var(--color-domain-net-up)"
        soft="var(--color-net-up-soft)"
      />
    </div>
  );
}

function DirectionCard({
  kind,
  status,
  bps,
  values,
  color,
  soft,
}: {
  kind: "down" | "up";
  status: NetTotalStatus;
  bps: number;
  values: number[];
  color: string;
  soft: string;
}) {
  const { t } = useI18n();
  const label = kind === "down" ? t("net.down") : t("net.up");
  const ready = status === "ok";
  const { value, unit } = splitSpeed(bps);
  const Icon = kind === "down" ? DownloadIcon : UploadIcon;

  return (
    <div
      className="rounded-hero border border-hairline-soft bg-surface-raised px-4 py-3"
      style={{
        backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${color} 10%, transparent), transparent 70%)`,
        borderColor: `color-mix(in srgb, ${color} 28%, var(--color-hairline-soft))`,
      }}
      title={t("net.ownScale")}
    >
      <div className="flex items-center gap-2">
        <span
          className="grid size-7 shrink-0 place-items-center rounded-[8px]"
          style={{ background: soft, color }}
          aria-hidden
        >
          <Icon size={14} />
        </span>
        <span className="text-[11px] font-medium tracking-wide text-ink-dim">{label}</span>
        <span className="ml-auto text-[9.5px] text-ink-faint">{t("net.last5min")}</span>
      </div>

      <div className="mt-2.5 flex items-baseline gap-1.5">
        {status === "unavailable" || status === "warmup" ? (
          <span className="font-mono text-[26px] leading-none tabular-nums text-ink-faint">—</span>
        ) : (
          <>
            <span
              className="font-mono text-[26px] leading-none font-semibold tabular-nums"
              style={{ color }}
            >
              {value}
            </span>
            <span className="text-[11px] text-ink-faint">{unit}</span>
          </>
        )}
        {status === "warmup" ? (
          <span className="ml-1 text-[10.5px] text-ink-faint">{t("common.progress.sampling")}</span>
        ) : null}
      </div>

      <div className="mt-2.5">
        {values.length >= 2 ? (
          <AreaChart
            values={values}
            color={color}
            height={52}
            ariaLabel={t("net.chartAria", { label })}
          />
        ) : (
          <div className="flex h-[52px] items-center justify-center rounded-lg border border-dashed border-hairline-soft text-[9.5px] text-ink-faint">
            {t("net.accumulating")}
          </div>
        )}
      </div>

      <div className="mt-1.5 text-right text-[9.5px] text-ink-faint">
        {ready && bps === 0 ? t("net.noTraffic") : ready ? formatSpeed(bps) : "—"}
      </div>
    </div>
  );
}

/** 速率拆「数值 + 单位」；warmup/unavailable 路径不调用本函数写 0 */
function splitSpeed(bps: number): { value: string; unit: string } {
  if (!Number.isFinite(bps) || bps < 1) return { value: "0", unit: "B/s" };
  const units = ["B/s", "KB/s", "MB/s", "GB/s"];
  let v = bps;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return { value: v >= 100 ? String(Math.round(v)) : v.toFixed(1), unit: units[i] };
}
