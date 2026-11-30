import { useI18n } from "../../../i18n/store";
import { formatBytes } from "../../../lib/format";
import type { CacheGroup, Level } from "../../../types/disk";
import { ChevronRightIcon } from "../../icons";
import { GroupPick } from "./GroupPick";

/** 级 → 色（L4 只给命令，点也用斜纹，不伪装成可执行量） */
const TIER_COLORS: Record<Level, string> = {
  l1: "var(--color-accent)",
  l2: "var(--color-info)",
  l3: "var(--color-warn)",
  l4: "var(--color-danger)",
};

/* ==========================================================================
   ① + ② 分级卡片 → 分组预览（行 = 级，展开 = 组勾选）
   ========================================================================== */

export function TierCard({
  level,
  bytes,
  members,
  picked,
  expanded,
  onToggleExpand,
  onToggleGroup,
}: {
  level: Level;
  /** 本级可回收量（与 Hero 构成条同源 = report.totals） */
  bytes: number;
  /** 本级下的分组（L1 = 带死重切片的组，见 groupsOfTier） */
  members: CacheGroup[];
  picked: Set<string>;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleGroup: (key: string) => void;
}) {
  const { t, locale } = useI18n();
  const hint = t(
    level === "l1"
      ? "disk.tier.l1Hint"
      : level === "l2"
        ? "disk.tier.l2Hint"
        : level === "l3"
          ? "disk.tier.l3Hint"
          : "disk.tier.l4Hint",
  );
  const color = TIER_COLORS[level];
  const isL4 = level === "l4";
  const actionable = members.filter((g) => g.cleanable && !isL4).length;
  const max = Math.max(bytes, 1);
  const pickedHere = members.filter((g) => picked.has(g.key)).length;

  return (
    <div className="shrink-0 overflow-hidden rounded-[11px] border border-hairline-soft bg-surface-raised">
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={expanded}
        title={hint}
        className="grid w-full grid-cols-[14px_minmax(0,1fr)_64px_14px] items-center gap-2 px-2.5 py-[7px] text-left transition-colors hover:bg-chip board-sm:grid-cols-[14px_minmax(0,1fr)_64px_44px_14px] board-md:grid-cols-[14px_150px_minmax(0,1fr)_92px_64px_44px_14px]"
      >
        <i
          className="size-[8px] shrink-0 rounded-[2.5px]"
          style={{
            background: isL4
              ? "repeating-linear-gradient(45deg, color-mix(in srgb, var(--color-ink-faint) 55%, transparent) 0 2.5px, transparent 2.5px 5px)"
              : color,
          }}
          aria-hidden
        />
        <span className="min-w-0">
          <span className="block truncate text-[11.5px] font-medium text-ink">
            <span className="mr-1 font-mono text-[10px] text-ink-faint">{level.toUpperCase()}</span>
            {t(`disk.tier.${level}` as const)}
          </span>
          <span className="block truncate text-[9.5px] text-ink-faint board-md:hidden">{hint}</span>
        </span>
        <span className="hidden min-w-0 truncate text-[9.5px] text-ink-faint board-md:block">
          {isL4
            ? t("disk.stage.commandOnly")
            : actionable > 0
              ? t("disk.stage.cleanable", { n: actionable })
              : t("disk.stage.statsOnly")}
        </span>
        <span className="hidden h-[4px] shrink-0 overflow-hidden rounded-[2px] bg-chip board-md:block">
          <i
            className="block h-full rounded-[2px]"
            style={{
              width: `${Math.max(2, (bytes / max) * 100)}%`,
              background: isL4
                ? "repeating-linear-gradient(90deg, color-mix(in srgb, var(--color-ink-faint) 60%, transparent) 0 3px, transparent 3px 6px)"
                : color,
              opacity: isL4 ? 1 : 0.85,
            }}
          />
        </span>
        <span
          className={`shrink-0 text-right font-mono text-[11.5px] tabular-nums ${isL4 ? "text-ink-faint" : "text-ink"}`}
        >
          {formatBytes(bytes)}
        </span>
        <span
          className={`hidden shrink-0 text-right font-mono text-[9.5px] tabular-nums board-sm:block ${
            pickedHere > 0 ? "text-accent" : "text-transparent"
          }`}
          aria-hidden
        >
          {pickedHere > 0 ? `${pickedHere}/${members.length}` : "—"}
        </span>
        <ChevronRightIcon
          size={12}
          className={`shrink-0 text-ink-faint transition-transform ${expanded ? "rotate-90" : ""}`}
        />
      </button>

      {expanded ? (
        <div className="border-t border-hairline-soft bg-surface-sunk/40 px-2 py-1">
          {members.length === 0 ? (
            <p className="px-1 py-1.5 text-[10px] text-ink-faint">{t("disk.group.statsOnlyTip")}</p>
          ) : (
            members.map((g) => (
              <GroupPick
                key={g.key}
                group={g}
                selectable={g.cleanable && !isL4}
                checked={picked.has(g.key)}
                onToggle={() => onToggleGroup(g.key)}
                locale={locale}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}