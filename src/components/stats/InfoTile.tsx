import type { ReactNode } from "react";

import type { Tone } from "../../lib/statsReadout";
import { domainChipStyle } from "../domainChip";
import { ChevronRightIcon } from "../icons";
import { MiniGauge } from "./MiniGauge";

/** 主读数行（InfoTile）：数值 + 弱化单位 + 共用分母；由调用方从 Readout 拆出 */
export interface TileMain {
  value: string;
  unit?: string;
  tail?: string;
  tone?: Tone;
}

/**
 * InfoTile（eul 式图标优先 · 首页重设计）：总览磁贴统一形态。
 *
 * - `default`：总览 / 外设等完整磁贴（洗光、min-h、23px 主读数）
 * - `compact`：网络监测聚合格等密排（无洗光、14px 主读数）
 */
export function InfoTile({
  title,
  caption,
  color,
  icon,
  gaugeRatio,
  main,
  note,
  mainSlot,
  badge,
  sub,
  viz,
  footer,
  density = "default",
  onOpen,
}: {
  title: string;
  /** hover tooltip（完整口径） */
  caption: string;
  /** 域色（CSS 颜色，推荐传 var(--color-*)） */
  color: string;
  /** 图标（环心或芯片内容，调用方定好尺寸：环心约 12，芯片 13） */
  icon: ReactNode;
  /** 传了就渲染环形仪表；不传渲染图标芯片 */
  gaugeRatio?: number | null;
  /** 主读数；缺省时显示 `note`（读不到的原因，绝不显示 0） */
  main?: TileMain;
  /** main 缺省时的状态说明 */
  note?: string;
  /** 自定义主区（优先于 main/note；外设 AirPods 环等） */
  mainSlot?: ReactNode;
  /** 标题行右侧状态徽标（外设已连接 / 默认设备） */
  badge?: ReactNode;
  /** 读数下方的一行口径（10px faint，单行截断）；位于 viz 之前 */
  sub?: ReactNode;
  /** 卡底微图表位 */
  viz?: ReactNode;
  /** viz 之后的底栏口径（带顶部分隔线） */
  footer?: ReactNode;
  /** default = 完整磁贴；compact = 监测页聚合格 */
  density?: "default" | "compact";
  /** 存在时整卡可点（只导航，不做任何清理动作——红线不变） */
  onOpen?: () => void;
}) {
  const compact = density === "compact";
  const toneText =
    main?.tone === "danger"
      ? "text-danger"
      : main?.tone === "warn"
        ? "text-warn"
        : main?.tone === "info"
          ? "text-info"
          : main?.tone === "accent"
            ? "text-accent"
            : "text-ink";

  const chip = gaugeRatio != null ? (
    <MiniGauge
      ratio={gaugeRatio}
      color={color}
      size={compact ? 20 : 24}
      stroke={compact ? 2 : 2.4}
      icon={icon}
    />
  ) : (
    <span
      className={
        compact
          ? "grid size-5 shrink-0 place-items-center rounded-[6px]"
          : "grid size-[24px] shrink-0 place-items-center rounded-[7px]"
      }
      style={domainChipStyle(color, compact ? { mix: 14, glow: false } : undefined)}
      aria-hidden
    >
      {icon}
    </span>
  );

  const head = (
    <div className={`relative flex w-full items-center ${compact ? "gap-1.5" : ""}`}>
      {chip}
      <span
        className={
          compact
            ? "min-w-0 flex-1 truncate text-[10.5px] text-ink-dim"
            : "ml-2 min-w-0 flex-1 truncate text-left text-[11px] font-semibold text-ink-dim"
        }
      >
        {title}
      </span>
      {badge}
      {onOpen ? (
        <ChevronRightIcon
          size={11}
          className="shrink-0 text-ink-faint opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100"
        />
      ) : null}
    </div>
  );

  const mainValueCls = compact
    ? `font-mono text-[14px] leading-none tabular-nums ${toneText}`
    : `font-mono text-[23px] leading-none font-semibold tabular-nums ${toneText}`;

  const mainBlock = mainSlot ? (
    <div className="relative mt-1.5 w-full">{mainSlot}</div>
  ) : (
    <div className="relative mt-1.5 w-full">
      {main ? (
        <span className="flex items-baseline gap-1">
          <span className={mainValueCls}>{main.value}</span>
          {main.unit ? (
            <span className={`${compact ? "text-[10px]" : "text-[11px]"} text-ink-faint`}>
              {main.unit}
            </span>
          ) : null}
          {main.tail ? <span className="text-[10px] text-ink-faint">{main.tail}</span> : null}
        </span>
      ) : (
        <p
          className={`truncate leading-tight text-ink-faint ${compact ? "text-[10.5px]" : "text-[11px]"}`}
          title={note}
        >
          {note ?? "—"}
        </p>
      )}
    </div>
  );

  const body = (
    <>
      {head}
      {mainBlock}
      {sub ? (
        <div
          className={
            compact
              ? "relative mt-1 w-full shrink-0 truncate text-[9.5px] leading-snug text-ink-faint"
              : "relative mt-1.5 w-full shrink-0 truncate text-[10px] leading-tight text-ink-faint"
          }
          title={typeof sub === "string" ? sub : undefined}
        >
          {sub}
        </div>
      ) : null}
      {viz ? <div className="relative mt-auto w-full shrink-0 pt-1.5">{viz}</div> : null}
      {footer != null ? (
        <div className="relative mt-1.5 w-full shrink-0 border-t border-hairline-soft pt-1.5">
          {typeof footer === "string" ? (
            <span className="block truncate text-[10px] leading-none text-ink-faint" title={footer}>
              {footer}
            </span>
          ) : (
            footer
          )}
        </div>
      ) : null}
    </>
  );

  const wash = compact ? null : (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${color} 6%, transparent), transparent 60%)`,
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${color} 40%, transparent) 30%, color-mix(in srgb, ${color} 40%, transparent) 70%, transparent)`,
        }}
      />
    </>
  );

  const shell = compact
    ? "relative flex w-full flex-col overflow-hidden rounded-card border border-hairline-soft bg-surface-raised px-3 py-2.5 text-left"
    : "group relative flex h-full min-h-[104px] w-full flex-col overflow-hidden rounded-card border border-hairline-soft bg-surface-raised px-3.5 py-2.5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-hairline hover:shadow-lg hover:shadow-black/10";

  if (!onOpen) {
    return (
      <div className={shell} title={caption}>
        {wash}
        {body}
      </div>
    );
  }
  return (
    <button type="button" onClick={onOpen} title={caption} className={shell}>
      {wash}
      {body}
    </button>
  );
}
