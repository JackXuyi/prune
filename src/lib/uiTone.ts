/**
 * UI 呈现层色档（component-architecture-refactor-plan §3.1 / Phase 0）。
 *
 * - 语义档：accent / warn / danger / info / neutral
 * - 域色档：cpu / port / net / device（颜色即语义，见 ui-redesign-v4）
 *
 * `lib/statsReadout.Tone` 是语义档子集（读数层不写域色）；图表与卡片
 * 需要域色时用本类型。Toast 的 ok|error 仍独立，不并入此表。
 */

export type UiTone =
  | "accent"
  | "warn"
  | "danger"
  | "info"
  | "neutral"
  | "cpu"
  | "port"
  | "net"
  | "device";

/** 实心填充（进度条 / 点） */
export const UI_TONE_FILL: Record<UiTone, string> = {
  accent: "bg-accent",
  warn: "bg-warn",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-ink-faint",
  cpu: "bg-domain-cpu",
  port: "bg-domain-port",
  net: "bg-domain-net",
  device: "bg-domain-device",
};

/** Badge 淡底 + 字色 */
export const UI_TONE_BADGE: Record<UiTone, string> = {
  accent: "bg-accent/12 text-accent",
  warn: "bg-warn/12 text-warn",
  danger: "bg-danger/12 text-danger",
  info: "bg-info/12 text-info",
  neutral: "bg-chip text-ink-dim",
  cpu: "bg-cpu-soft text-domain-cpu",
  port: "bg-port-soft text-domain-port",
  net: "bg-net-soft text-domain-net",
  device: "bg-device-soft text-domain-device",
};

/** 主数字字色（Stat 等） */
export const UI_TONE_TEXT: Record<UiTone, string> = {
  accent: "text-accent",
  warn: "text-warn",
  danger: "text-danger",
  info: "text-info",
  neutral: "text-ink",
  cpu: "text-domain-cpu",
  port: "text-domain-port",
  net: "text-domain-net",
  device: "text-domain-device",
};

/** CSS 变量（CellBar 等需要 color-mix 的场景） */
export const UI_TONE_VAR: Record<UiTone, string> = {
  accent: "var(--color-accent)",
  warn: "var(--color-warn)",
  danger: "var(--color-danger)",
  info: "var(--color-info)",
  neutral: "var(--color-ink-faint)",
  cpu: "var(--color-domain-cpu)",
  port: "var(--color-domain-port)",
  net: "var(--color-domain-net)",
  device: "var(--color-domain-device)",
};
