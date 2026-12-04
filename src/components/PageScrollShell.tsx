import type { ReactNode } from "react";

/**
 * 主窗 tab 内容区滚动壳：统一水平内边距与区块间距，避免 Board 间 px-4/5、gap 漂移。
 *
 * - `board`：域页（内存主栏 / 存储 / 端口 / 网络）px-4
 * - `wide`：总览 / 设备 / 外设 px-5
 * - `section` = 9px（EUL 竖向骨架）；`tight` = 2.5（总览磁贴密度）
 */

const PAD = {
  board: "px-4 pb-3.5 pt-3",
  wide: "px-5 pt-3 pb-3",
} as const;

const GAP = {
  section: "gap-[9px]",
  tight: "gap-2.5",
} as const;

export function PageScrollShell({
  padding = "board",
  gap,
  className = "",
  children,
  "aria-busy": ariaBusy,
}: {
  padding?: keyof typeof PAD;
  gap?: keyof typeof GAP;
  className?: string;
  children: ReactNode;
  "aria-busy"?: boolean;
}) {
  const g = gap ? GAP[gap] : "";
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto ${PAD[padding]} ${g} ${className}`.trim()}
      aria-busy={ariaBusy}
    >
      {children}
    </div>
  );
}
