import type { CSSProperties, ReactNode } from "react";

/**
 * 域 Hero 外壳（Mem / Storage / Ports / Lan / Speed 同构）。
 *
 * 只负责圆角、域色 wash、分栏皮；主读数 / 图例 / 右侧口径块由调用方组合。
 * 域色传 CSS 颜色（推荐 `var(--color-*)`），浅色主题靠变量翻转，不写死 hex。
 *
 * 网络监测双轨卡（↓/↑）刻意不走本壳——成对方向卡见 `heroDirectionStyle`。
 */

/** 域色边框 + 120° wash；分栏 Hero 共用，改一处全站同步 */
export function heroDomainStyle(domainColor: string): CSSProperties {
  return {
    borderColor: `color-mix(in srgb, ${domainColor} 26%, transparent)`,
    backgroundImage: `linear-gradient(120deg, color-mix(in srgb, ${domainColor} 9%, transparent), color-mix(in srgb, ${domainColor} 2%, transparent) 46%, transparent 76%)`,
    backgroundColor: "var(--color-surface-raised)",
  };
}

/**
 * 监测页单方向卡洗光（135°、略重边框）。
 * 与 `heroDomainStyle` 分轨：双轨并列不是左右分栏 Hero。
 */
export function heroDirectionStyle(domainColor: string): CSSProperties {
  return {
    backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${domainColor} 10%, transparent), transparent 70%)`,
    borderColor: `color-mix(in srgb, ${domainColor} 28%, var(--color-hairline-soft))`,
    backgroundColor: "var(--color-surface-raised)",
  };
}

const HEIGHT: Record<118 | 128, string> = {
  118: "h-[118px]",
  128: "h-[128px]",
};

const SPLIT_HEIGHT: Record<118 | 128, string> = {
  118: "h-auto min-h-[118px] board-md:h-[118px]",
  128: "h-auto min-h-[128px] board-md:h-[128px]",
};

export function DomainHeroShell({
  domainColor,
  height,
  title,
  className = "",
  layout = "row",
  children,
}: {
  domainColor: string;
  /** 固定高度；省略则随内容（如 MemHero 右侧压力环）。`split` 布局下为 board-md 固定、窄屏 min-h */
  height?: 118 | 128;
  title?: string;
  className?: string;
  /**
   * row = 左右 flex（默认，Mem/St/Ports/Lan）；
   * split = 响应式双栏网格（测速：窄屏堆叠、宽屏右栏 232px）
   */
  layout?: "row" | "split";
  children: ReactNode;
}) {
  if (layout === "split") {
    const h = height != null ? SPLIT_HEIGHT[height] : "h-auto";
    return (
      <section
        className={`relative grid shrink-0 grid-cols-1 items-stretch gap-5 overflow-hidden rounded-[16px] border px-[18px] py-3 board-md:grid-cols-[minmax(0,1fr)_232px] ${h} ${className}`.trim()}
        style={heroDomainStyle(domainColor)}
        title={title}
      >
        {children}
      </section>
    );
  }

  const h = height != null ? HEIGHT[height] : "";
  return (
    <section
      className={`relative flex shrink-0 items-center gap-4 overflow-hidden rounded-[16px] border px-[18px] py-3 ${h} ${className}`.trim()}
      style={heroDomainStyle(domainColor)}
      title={title}
    >
      {children}
    </section>
  );
}
