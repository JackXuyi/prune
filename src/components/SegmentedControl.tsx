import type { ReactNode } from "react";

/**
 * 分段控件两态：
 * - `SegmentedControl`：轨道 + pill（网络二级页 / 主题三态）
 * - `AccentChip`：无轨道、accent 激活（局域网筛选 / 视图切换）
 *
 * 以前 NetBoard / ThemeSegmented / LanBoard 各写一套，激活态与字号漂移。
 */

type SegItem<T extends string> = { key: T; label: string };

export function SegmentedControl<T extends string>({
  value,
  onChange,
  items,
  ariaLabel,
  role = "tablist",
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  items: SegItem<T>[];
  ariaLabel: string;
  /** tablist = 页切换；radiogroup = 互斥设置（主题） */
  role?: "tablist" | "radiogroup";
  /** md = 网络二级页；sm = 设置主题 */
  size?: "sm" | "md";
}) {
  const itemRole = role === "radiogroup" ? "radio" : "tab";
  const sizeCls = size === "sm" ? "px-2.5 py-1 text-[10.5px]" : "px-3 py-1 text-[11px]";

  return (
    <div role={role} aria-label={ariaLabel} className="flex shrink-0 rounded-full bg-chip p-0.5">
      {items.map((it) => {
        const active = value === it.key;
        return (
          <button
            key={it.key}
            type="button"
            role={itemRole}
            aria-selected={role === "tablist" ? active : undefined}
            aria-checked={role === "radiogroup" ? active : undefined}
            onClick={() => onChange(it.key)}
            className={`rounded-full transition-colors ${sizeCls} ${
              active
                ? "bg-chip-hover font-medium text-ink"
                : "text-ink-faint hover:text-ink-dim"
            }`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/** 局域网筛选 / 视图 chip：accent 激活，可选计数与 dim */
export function AccentChip({
  active,
  label,
  count,
  dim = false,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  dim?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-[10.5px] transition-colors ${
        active
          ? "bg-accent/[0.14] font-medium text-accent"
          : dim
            ? "text-ink-faint/60 hover:text-ink-dim"
            : "text-ink-faint hover:bg-chip hover:text-ink-dim"
      }`}
    >
      {label}
      {count != null ? (
        <>
          {" "}
          <span className="tabular-nums">{count}</span>
        </>
      ) : null}
    </button>
  );
}

/** 可选：一组 AccentChip 的 tablist 外壳（筛选条 / 视图切换） */
export function AccentChipGroup({
  ariaLabel,
  children,
}: {
  ariaLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-1" role="tablist" aria-label={ariaLabel}>
      {children}
    </div>
  );
}
