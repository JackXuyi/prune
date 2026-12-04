import type { ReactNode } from "react";

/**
 * 说明型提示条（非 Alert）：无图标、无重试。
 * Alert = 可行动错误；CalloutBar = 覆盖面说明 / 口径注脚。
 */

const TONE = {
  warn: "bg-warn/[0.07] text-warn",
  info: "bg-info/[0.07] text-info",
  accent: "bg-accent/[0.07] text-ink-dim",
  chip: "bg-chip text-ink-dim",
} as const;

export function CalloutBar({
  tone = "chip",
  children,
  className = "",
  "aria-label": ariaLabel,
}: {
  tone?: keyof typeof TONE;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <p
      className={`rounded-[10px] px-3 py-[7px] text-[10.5px] leading-relaxed ${TONE[tone]} ${className}`.trim()}
      aria-label={ariaLabel}
    >
      {children}
    </p>
  );
}
