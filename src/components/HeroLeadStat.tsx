import type { ReactNode } from "react";

/**
 * 域 Hero 主读数行：mono 大数字 + 可选尾注（百分比 / 口径短句）。
 * `md` = 25px（Mem / Storage / Ports / Lan）；`lg` = 27px（测速下行）。
 */
const SIZE = {
  md: "text-[25px]",
  lg: "text-[27px]",
} as const;

export function HeroLeadStat({
  value,
  meta,
  size = "md",
  valueClassName = "text-ink",
}: {
  value: ReactNode;
  meta?: ReactNode;
  size?: keyof typeof SIZE;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span
        className={`font-mono ${SIZE[size]} leading-none font-semibold tabular-nums ${valueClassName}`}
      >
        {value}
      </span>
      {meta}
    </div>
  );
}
