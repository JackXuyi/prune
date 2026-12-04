import type { Readout, Tone } from "../../lib/statsReadout";

/** 主读数颜色：只有告警态才染色，正常占用保持中性，不制造焦虑 */
export function toneText(tone: Tone): string {
  if (tone === "danger") return "text-danger";
  if (tone === "warn") return "text-warn";
  if (tone === "accent") return "text-ink";
  return "text-ink";
}

/**
 * 大号读数（M16）：数值 + 单位 + 共用分母。
 *
 * 主窗口 24 px、面板 13.5 px，同一份 `Readout` 只是字号不同 —— 这是「两边一致」
 * 在视觉层的落点：数字的来源只有一个。
 */
export function Reading({
  readout,
  size = "lg",
}: {
  readout: Readout;
  size?: "lg" | "md" | "sm";
}) {
  const valueCls = size === "lg" ? "text-[24px]" : size === "md" ? "text-[19px]" : "text-[13.5px]";
  const unitCls = size === "lg" ? "text-[11px]" : size === "md" ? "text-[10px]" : "text-[10px]";
  return (
    <span className="flex items-baseline gap-1">
      <span className={`font-mono ${valueCls} leading-none tabular-nums ${toneText(readout.tone)}`}>
        {readout.main}
      </span>
      {readout.unit ? <span className={`${unitCls} text-ink-faint`}>{readout.unit}</span> : null}
      {readout.mainTail ? (
        <span className="text-[10px] text-ink-faint">{readout.mainTail}</span>
      ) : null}
    </span>
  );
}

/** 状态点（内存压力）：与 `PressureDot` 同一套视觉，但吃 `Readout.tag` */
export function TagDot({ tag }: { tag: NonNullable<Readout["tag"]> }) {
  const dot =
    tag.tone === "danger" ? "bg-danger" : tag.tone === "warn" ? "bg-warn" : "bg-accent";
  const text =
    tag.tone === "danger" ? "text-danger" : tag.tone === "warn" ? "text-warn" : "text-accent";
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span className={`size-1.5 rounded-full ${dot}`} />
      <span className={`text-[10px] font-medium ${text}`}>{tag.text}</span>
    </span>
  );
}
