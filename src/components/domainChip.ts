import type { CSSProperties } from "react";

/**
 * 域色图标芯片底衬（RibbonChip / InfoTile / 外设卡）。
 * mix / glow 可微调；默认对齐磁贴档（15% + 20% 光晕）。
 */
export function domainChipStyle(
  color: string,
  opts?: { mix?: number; glow?: number | false },
): CSSProperties {
  const mix = opts?.mix ?? 15;
  const glow = opts?.glow === false ? undefined : (opts?.glow ?? 20);
  return {
    background: `color-mix(in srgb, ${color} ${mix}%, transparent)`,
    color,
    boxShadow:
      glow != null ? `0 0 10px color-mix(in srgb, ${color} ${glow}%, transparent)` : undefined,
  };
}
