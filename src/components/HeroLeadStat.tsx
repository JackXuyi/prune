import type { ReactNode } from "react";

/**
 * 域 Hero 主读数行：25px mono 大数字 + 可选尾注（百分比 / 口径短句）。
 * Mem / Storage / Ports / Lan 共用；网络测速 27px 仍属特例，不硬并。
 */
export function HeroLeadStat({
  value,
  meta,
  valueClassName = "text-ink",
}: {
  value: ReactNode;
  meta?: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span
        className={`font-mono text-[25px] leading-none font-semibold tabular-nums ${valueClassName}`}
      >
        {value}
      </span>
      {meta}
    </div>
  );
}
