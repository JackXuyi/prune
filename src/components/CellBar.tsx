/**
 * 卡片内比例条的轨道（M10）。间距由调用方控制，这里只管「一根 3 px 的条」。
 *
 * 缺失值不画条——「没有数据」不能长得像「0」；分母为 0 时整列不画。
 * tone 走 `UiTone`（Phase 0）：内存域用 `info`，不再使用别名 `mem`。
 */
import { UI_TONE_VAR, type UiTone } from "../lib/uiTone";

export function CellBar({
  ratio,
  tone = "neutral",
  show = true,
}: {
  /** 0–1；调用方保证已除以分母 */
  ratio: number;
  /** UI v4：域色与语义档统一走 UiTone */
  tone?: UiTone;
  show?: boolean;
}) {
  if (!show) return <div className="h-[3px] w-full" aria-hidden />;

  const width = Math.max(0, Math.min(1, ratio)) * 100;
  const token = UI_TONE_VAR[tone];
  const color = `color-mix(in srgb, ${token} ${tone === "neutral" ? 45 : 80}%, transparent)`;

  return (
    <div className="h-[3px] w-full overflow-hidden rounded-full bg-chip" aria-hidden>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${width}%`, background: color }}
      />
    </div>
  );
}
