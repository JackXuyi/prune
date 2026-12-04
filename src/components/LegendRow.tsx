import type { ReactNode } from "react";

/**
 * Hero / 图表图例：色块 + 标签 + mono 值。
 *
 * Mem / Storage / Ports / Lan / Speed 原先各有一份 LegendDot|LegendItem；
 * API 微差（tip、value 类型、swatch vs color）在此收敛。
 */

export function LegendDot({
  swatch,
  label,
  value,
  tip,
}: {
  /** 实色 / color-mix / hatch 渐变均可 */
  swatch: string;
  label: string;
  value: string | number;
  tip?: string;
}) {
  return (
    <span className="flex items-center gap-1.5 text-[9.5px] text-ink-faint" title={tip}>
      <em className="size-[7px] shrink-0 rounded-[2px]" style={{ background: swatch }} aria-hidden />
      {label}
      <b className="font-mono text-[10.5px] font-medium tabular-nums text-ink-dim">{value}</b>
    </span>
  );
}

/** 图例行容器：与主读数 / 堆叠条间距固定为 mt-2 */
export function LegendRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 ${className}`.trim()}>{children}</div>;
}
