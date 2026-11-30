/**
 * 图表构件共用填充色（UX v3 §7.4，一页色阶 ≤ 2）。
 * 读数层仍用 `statsReadout.Tone`（语义档子集）；映射表来自 UiTone 权威源。
 */
import type { Tone } from "../../lib/statsReadout";
import { UI_TONE_FILL } from "../../lib/uiTone";

export const TONE_FILL: Record<Tone, string> = {
  accent: UI_TONE_FILL.accent,
  warn: UI_TONE_FILL.warn,
  danger: UI_TONE_FILL.danger,
  info: UI_TONE_FILL.info,
  neutral: UI_TONE_FILL.neutral,
};
