import { useEffect, useRef, useState } from "react";

import { useI18n } from "../../../i18n/store";
import type { I18n } from "../../../i18n";
import { formatBytes } from "../../../lib/format";
import { cacheLabel, type CacheGroup, type DetailItem } from "../../../types/disk";
import { toast } from "../../primitives";
import { PathMenu } from "./PathMenu";

/** A4 活跃度分界（与 prune-core STALE_DAYS 对齐）：超过即标灰 */
const STALE_DAYS = 180;

function formatAge(days: number, t: I18n["t"]): string {
  if (days <= 0) return t("disk.age.recent");
  if (days < 30) return t("common.unit.unchanged", { n: days });
  if (days < 365) return t("common.unit.unchangedMonths", { n: Math.round(days / 30) });
  return t("common.unit.unchangedYears", { n: (days / 365).toFixed(1) });
}

/** 勾选框：原生 input 才能拿到 indeterminate 与键盘可达 */
export function Check({
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label={label}
      className="size-[13px] shrink-0 cursor-pointer rounded-[3px] accent-[var(--color-accent)] disabled:cursor-default disabled:opacity-25"
    />
  );
}

/** 一个可清理分组：勾选 + 名称 + 路径 + 体积；右键定位 */
export function GroupPick({
  group,
  selectable,
  checked,
  onToggle,
  locale,
}: {
  group: CacheGroup;
  selectable: boolean;
  checked: boolean;
  onToggle: () => void;
  locale: I18n["locale"];
}) {
  const { t } = useI18n();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const details = group.details ?? [];
  const rootIsDir = group.cleanable && group.level !== "l4";
  // 有死重切片的分组挂在这一级的「可删量」是切片，而不是整个缓存目录
  const shownBytes = group.deadweight ? group.deadweight.bytes : group.totalBytes;

  return (
    <div
      className="group/row flex items-center gap-2 rounded-ctl px-1 py-[3px] pr-1 transition-colors hover:bg-chip"
      title={t("disk.fileList.title", { path: group.root, tip: t("disk.pathMenu.rootTip") })}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!rootIsDir) {
          // 聚合项没有单一路径 —— 伪造一个会让「在 Finder 中打开」打到 home
          toast(t("disk.pathMenu.aggregateTip"));
          return;
        }
        setMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <Check checked={checked} disabled={!selectable} onChange={onToggle} label={cacheLabel(group, locale)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11px] text-ink">
          {cacheLabel(group, locale)}
          {group.deadweight ? (
            <span className="ml-1.5 text-[9.5px] text-accent/80">{t("disk.stage.slice")}</span>
          ) : null}
        </span>
        <span className="block truncate font-mono text-[9.5px] text-ink-faint">
          {group.entryCount > 0 ? `${t("disk.group.entryCount", { n: group.entryCount })} · ` : ""}
          {rootIsDir ? group.root : t("disk.group.statsOnlyTip")}
        </span>
      </span>
      {details.length > 0 ? <GroupDetails details={details} /> : null}
      <span className="w-14 shrink-0 text-right font-mono text-[11px] tabular-nums text-ink-dim">
        {formatBytes(shownBytes)}
      </span>
      {menu ? (
        <PathMenu x={menu.x} y={menu.y} path={group.root} isDir onClose={() => setMenu(null)} />
      ) : null}
    </div>
  );
}

/** A4/A5 明细：按体积降序（Rust 侧已排），Top 20 + 「N 天未改动」，>180 天标灰 */
function GroupDetails({ details }: { details: DetailItem[] }) {
  const { t } = useI18n();
  const stale = details.filter((d) => d.ageDays > STALE_DAYS).length;
  const shown = details.slice(0, 20);
  const [menu, setMenu] = useState<{ x: number; y: number; path: string } | null>(null);
  return (
    <details className="shrink-0">
      <summary className="cursor-pointer list-none text-[9.5px] text-ink-faint transition-colors hover:text-ink-dim">
        {t("disk.details.summary", { n: details.length })}
        {stale > 0 ? t("disk.details.stale", { n: stale, days: STALE_DAYS }) : ""}
      </summary>
      <div className="mt-1 space-y-0.5 rounded-ctl bg-surface-sunk px-2 py-1">
        {shown.map((d) => (
          <div
            key={d.path}
            className="flex items-baseline gap-2 text-[10px]"
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY, path: d.path });
            }}
            title={t("disk.fileList.title", { path: d.path, tip: t("disk.pathMenu.rootTip") })}
          >
            <span className="w-14 shrink-0 text-right font-mono tabular-nums text-ink-dim">
              {formatBytes(d.bytes)}
            </span>
            <span className="w-20 shrink-0 text-ink-faint">{formatAge(d.ageDays, t)}</span>
            <span
              className={`min-w-0 flex-1 truncate ${d.ageDays > STALE_DAYS ? "text-ink-faint" : "text-ink-dim"}`}
            >
              {d.note ?? d.name}
            </span>
          </div>
        ))}
        {details.length > shown.length ? (
          <p className="text-[9.5px] text-ink-faint">{t("disk.details.more", { n: details.length - shown.length })}</p>
        ) : null}
      </div>
      {menu ? (
        <PathMenu
          x={menu.x}
          y={menu.y}
          path={menu.path}
          isDir
          onClose={() => setMenu(null)}
        />
      ) : null}
    </details>
  );
}