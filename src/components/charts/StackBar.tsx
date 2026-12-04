/**
 * StackBar：构成关系堆叠条（UX v3 §7.2 / §7.6）。
 *
 * 用于「合计有意义」的构成：可回收 L1–L4、内存已用/缓存/可用、磁盘三层。
 * 规范（§7.4）：段间不留缝（容器裁剪即分隔）；某段 < 1.2% 宽时**不画色块但
 * 保留数字**（数字由调用方的图例承担，不为可见性虚增比例）；muted 段用斜纹
 * 表示「不计入主数字」（如 L4 Docker / 推导缓存）。
 * 总量为 0 / 不可读时整体不渲染——不画一条空轨道冒充数据。
 */
import { useI18n } from "../../i18n/store";
import type { Tone } from "../../lib/statsReadout";
import { HATCH_FILL } from "./hatch";
import { TONE_FILL } from "./tone";

export interface StackSegment {
  key: string;
  /** 图例与 aria 文本用 */
  label: string;
  value: number;
  tone?: Tone;
  /** true = 斜纹段，语义「不计入合计」（如 L4 只给命令） */
  muted?: boolean;
  /** 自定义填充（渐变等）；优先于 tone / muted 默认 */
  fill?: string;
}

export function StackBar({
  segments,
  total,
  height = 6,
  ariaLabel,
  className = "",
}: {
  segments: StackSegment[];
  /** 缺省 = 各段之和 */
  total?: number;
  height?: number;
  ariaLabel?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const sum = total ?? segments.reduce((s, x) => s + (x.value > 0 ? x.value : 0), 0);
  if (!(sum > 0) || !Number.isFinite(sum)) return null;
  const legend = segments
    .filter((s) => s.value > 0)
    .map((s) =>
      `${s.label} ${Math.round((s.value / sum) * 100)}%${s.muted ? t("chart.stack.mutedSuffix") : ""}`,
    )
    .join(t("chart.stack.join"));
  const visible = segments.filter((s) => s.value > 0 && (s.value / sum) * 100 >= 1.2);
  return (
    <div
      role="img"
      aria-label={ariaLabel ?? legend}
      className={`flex w-full overflow-hidden rounded-full bg-chip ${className}`}
      // spec §11.2：分段之间留 2px 间隙（border 会在 3px 高度上吃掉 1px）；
      // 只有一段时不加，避免左右各空白一截
      style={{ height, gap: visible.length > 1 ? 2 : 0 }}
    >
      {segments.map((seg) => {
        if (!(seg.value > 0)) return null;
        const pct = (seg.value / sum) * 100;
        // < 1.2% 的段不画色块：宁可缺一段色，也不虚增比例
        if (pct < 1.2) return null;
        const custom = seg.fill ?? (seg.muted ? HATCH_FILL : undefined);
        return (
          <div
            key={seg.key}
            title={seg.muted ? `${seg.label}${t("chart.stack.mutedSuffix")}` : seg.label}
            className={custom ? "" : TONE_FILL[seg.tone ?? "neutral"]}
            style={{
              width: `${pct}%`,
              ...(custom ? { background: custom } : {}),
            }}
          />
        );
      })}
    </div>
  );
}
