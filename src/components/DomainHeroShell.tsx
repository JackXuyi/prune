import type { CSSProperties, ReactNode } from "react";

/**
 * 域 Hero 外壳（Mem / Storage / Ports / Lan 同构）。
 *
 * 只负责圆角、域色 wash、左右分栏皮；主读数 / 图例 / 右侧口径块由调用方组合。
 * 域色传 CSS 颜色（推荐 `var(--color-*)`），浅色主题靠变量翻转，不写死 hex。
 */

/** 域色边框 + 120° wash；四域 Hero 共用，改一处全站同步 */
export function heroDomainStyle(domainColor: string): CSSProperties {
  return {
    borderColor: `color-mix(in srgb, ${domainColor} 26%, transparent)`,
    backgroundImage: `linear-gradient(120deg, color-mix(in srgb, ${domainColor} 9%, transparent), color-mix(in srgb, ${domainColor} 2%, transparent) 46%, transparent 76%)`,
    backgroundColor: "var(--color-surface-raised)",
  };
}

const HEIGHT: Record<118 | 128, string> = {
  118: "h-[118px]",
  128: "h-[128px]",
};

export function DomainHeroShell({
  domainColor,
  height,
  title,
  className = "",
  children,
}: {
  domainColor: string;
  /** 固定高度；省略则随内容（如 MemHero 右侧压力环） */
  height?: 118 | 128;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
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
