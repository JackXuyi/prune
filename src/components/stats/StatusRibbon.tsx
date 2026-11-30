import type { NetDirectionReadout, Readout } from "../../lib/statsReadout";
import { formatPercent } from "../../lib/format";
import type { PowerSource } from "../../types/hardware";
import { useI18n } from "../../i18n/store";
import { BatteryIcon, ChipIcon, DatabaseIcon, DownloadIcon, MemoryCloudIcon, PortJackIcon, UploadIcon } from "../icons";
import { RibbonChip, RibbonSeg, RibbonShell, RibbonValue } from "../Ribbon";
import type { DrillTab } from "../../types/drill";
import { MiniGauge } from "./MiniGauge";

/**
 * 状态带（eul · 总览 v7）：一段圆角长条内最多 6 段 hairline 分隔，
 * 每段 = 图标位 + mono 读数，零文字标题。
 *
 * v7 相对初版：
 * - Net ↓/↑ **合并为一段**（双行 mono；↑ 用 `domain-net-up`）
 * - Battery 在 `< board-sm`（720–779）隐藏，避免 7 段挤爆
 *
 * 图标位二态（「环=占比」纪律）：百分比段用 MiniGauge；速率 / 端口用图标芯片。
 * 口径全进 tooltip；每段可点，只导航、不清理。
 */
export function StatusRibbon({
  cpu,
  mem,
  disk,
  port,
  netDown,
  netUp,
  battery,
  exposedCount,
  onDrill,
}: {
  cpu: Readout;
  mem: Readout;
  disk: Readout;
  port: Readout;
  netDown: NetDirectionReadout;
  netUp: NetDirectionReadout;
  /** 主电池；台式机为 null → 该段整段隐藏（失败即隐藏，不留空栏） */
  battery: PowerSource | null;
  /** 对外暴露端口数（>0 时数值转警示色）；null = 端口快照未就绪 */
  exposedCount: number | null;
  onDrill: (tab: DrillTab) => void;
}) {
  const { t } = useI18n();

  return (
    <RibbonShell ariaLabel={t("nav.stats")}>
      <RibbonSeg
        title={`${t("stats.caption.cpu")}${cpu.sub[0] ? ` · ${cpu.sub[0]}` : ""}`}
        onClick={() => onDrill("resources")}
      >
        <MiniGauge ratio={cpu.ratio} color="var(--color-domain-cpu)" icon={<ChipIcon size={12} />} ariaLabel={t("stats.caption.cpu")} />
        <RibbonValue value={cpu.main} unit={cpu.unit} />
      </RibbonSeg>

      <RibbonSeg
        title={`${t("stats.caption.memory")}${mem.sub[0] ? ` · ${mem.sub[0]}` : ""}`}
        onClick={() => onDrill("memory")}
      >
        <MiniGauge ratio={mem.ratio} color="var(--color-info)" icon={<MemoryCloudIcon size={12} />} ariaLabel={t("stats.caption.memory")} />
        <RibbonValue value={mem.ratio != null ? formatPercent(mem.ratio) : "—"} />
      </RibbonSeg>

      <RibbonSeg
        title={`${t("stats.caption.disk")}${disk.sub[0] ? ` · ${disk.sub[0]}` : ""}`}
        onClick={() => onDrill("disk")}
      >
        <MiniGauge ratio={disk.ratio} color="var(--color-accent)" icon={<DatabaseIcon size={12} />} ariaLabel={t("stats.caption.disk")} />
        <RibbonValue value={disk.ratio != null ? formatPercent(disk.ratio) : "—"} />
      </RibbonSeg>

      {/* Net 合并段：↓ domain-net · ↑ domain-net-up */}
      <RibbonSeg
        title={`${t("stats.caption.down")} · ${t("stats.net.m5", { value: netDown.avgText })} · ${t("stats.caption.up")} · ${t("stats.net.m5", { value: netUp.avgText })}`}
        onClick={() => onDrill("net")}
        className="flex-col gap-0.5 py-1"
      >
        <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap font-mono text-[12px] leading-none font-semibold tabular-nums text-domain-net">
          <DownloadIcon size={11} className="shrink-0" />
          <span className="min-w-0 truncate">
            {netDown.status === "ok" ? netDown.main : "—"}
            {netDown.status === "ok" && netDown.unit ? (
              <span className="ml-0.5 text-[9.5px] font-medium text-ink-faint">{netDown.unit}</span>
            ) : null}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap font-mono text-[12px] leading-none font-semibold tabular-nums text-domain-net-up">
          <UploadIcon size={11} className="shrink-0" />
          <span className="min-w-0 truncate">
            {netUp.status === "ok" ? netUp.main : "—"}
            {netUp.status === "ok" && netUp.unit ? (
              <span className="ml-0.5 text-[9.5px] font-medium text-ink-faint">{netUp.unit}</span>
            ) : null}
          </span>
        </span>
      </RibbonSeg>

      <RibbonSeg
        title={`${t("stats.caption.ports")}${port.sub[0] ? ` · ${port.sub[0]}` : ""}`}
        onClick={() => onDrill("ports")}
      >
        <RibbonChip color="var(--color-domain-port)" icon={<PortJackIcon size={13} />} />
        <RibbonValue
          value={port.status === "ok" ? port.main : "—"}
          tone={exposedCount != null && exposedCount > 0 ? "warn" : undefined}
        />
      </RibbonSeg>

      {/* 电池：台式机隐藏；窄窗（< board-sm）亦隐藏，避免 6+ 段挤爆 */}
      {battery?.percent != null ? (
        <RibbonSeg
          className="hidden board-sm:flex"
          title={t("hw.strip.batteryAria", { pct: battery.percent.toFixed(0) })}
          onClick={() => onDrill("device")}
        >
          <MiniGauge
            ratio={battery.percent / 100}
            color={battery.percent <= 20 ? "var(--color-danger)" : battery.percent <= 45 ? "var(--color-warn)" : "var(--color-accent)"}
            icon={<BatteryIcon size={12} />}
            ariaLabel={t("hw.strip.batteryAria", { pct: battery.percent.toFixed(0) })}
          />
          <RibbonValue value={battery.percent.toFixed(0)} unit="%" />
        </RibbonSeg>
      ) : null}
    </RibbonShell>
  );
}
