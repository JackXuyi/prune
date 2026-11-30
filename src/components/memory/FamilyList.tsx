import { useMemo } from "react";

import { AppIcon } from "../AppIcon";
import { useI18n } from "../../i18n/store";
import { formatBytes, formatPercent } from "../../lib/format";
import { useAppIcons } from "../../lib/useAppIcons";
import { isExact, swappedRatio, totalOf, type FamilyMem, type ProcMem } from "../../types/mem";
import { sourceLabel } from "./labels";

/**
 * 家族列表（eul 重设计 · memory-eul-mockup.html 左栏）：
 * AppIcon 字母徽标（真实图标优先）+ 进程数徽标 + 总量右对齐 + 换出占比细条——
 * 一眼分清「谁在吃内存」和「谁被换出去了」。图标批量取一次（useAppIcons
 * 模块级缓存，只增不改），不逐行发 IPC。
 */
export function FamilyList({
  families,
  processes,
  expanded,
  selectedPid,
  selectedFamily,
  onPickFamily,
  onSelect,
  onKillMenu,
}: {
  families: FamilyMem[];
  processes: ProcMem[];
  expanded: string | null;
  selectedPid: number | null;
  /** 当前选中的家族名（应用层级选中态，与 selectedPid 并存时进程详情优先） */
  selectedFamily: string | null;
  onPickFamily: (name: string) => void;
  onSelect: (pid: number | null) => void;
  onKillMenu: (proc: ProcMem, x: number, y: number) => void;
}) {
  // 每个家族拿一个「有 exe 的代表进程」去换图标；家族内没有 exe → 字母徽标
  const icons = useAppIcons(
    useMemo(
      () =>
        families.map((f) => ({
          family: f.name,
          exe: processes.find((p) => p.family === f.name && p.exe)?.exe ?? null,
        })),
      [families, processes],
    ),
  );

  return (
    <ul>
      {families.map((f) => (
        <FamilyRow
          key={f.name}
          family={f}
          icon={icons[f.name]}
          open={expanded === f.name}
          active={selectedFamily === f.name}
          selectedPid={selectedPid}
          processes={processes}
          onPick={() => onPickFamily(f.name)}
          onSelect={onSelect}
          onKillMenu={onKillMenu}
        />
      ))}
    </ul>
  );
}

/** 进程数徽标：≥20 转琥珀警示（Chrome / Electron 家族的「进程爆炸」信号） */
const PROC_WARN = 20;

function FamilyRow({
  family,
  icon,
  open,
  active,
  selectedPid,
  processes,
  onPick,
  onSelect,
  onKillMenu,
}: {
  family: FamilyMem;
  /** 真实图标（data URL）；缺省落字母徽标（AppIcon 内部处理） */
  icon?: string;
  open: boolean;
  /** 家族行选中态（应用层级） */
  active: boolean;
  selectedPid: number | null;
  processes: ProcMem[];
  onPick: () => void;
  onSelect: (pid: number | null) => void;
  onKillMenu: (proc: ProcMem, x: number, y: number) => void;
}) {
  const total = totalOf(family);
  const ratio = swappedRatio(family);
  const exact = isExact(family);
  const i18n = useI18n();
  const { t } = i18n;
  const children = useMemo(
    () =>
      processes
        .filter((p) => p.family === family.name)
        .sort((a, b) => totalOf(b) - totalOf(a)),
    [processes, family.name],
  );

  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-expanded={open}
        title={t("memory.families.expandHint")}
        className={`group flex w-full items-center gap-2 rounded-lg px-1.5 py-[5px] text-left transition-colors ${
          active ? "bg-info/[0.12]" : "hover:bg-chip"
        }`}
      >
        <AppIcon family={family.name} icon={icon} size={28} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate text-[12.5px] leading-tight text-ink">
              {family.name}
            </span>
            <span
              className={`shrink-0 rounded-[4px] px-1 py-[2.5px] font-mono text-[9.5px] leading-none ${
                family.processCount >= PROC_WARN
                  ? "bg-warn/[0.14] text-warn"
                  : "bg-chip text-ink-faint"
              }`}
              title={t("memory.families.procBadgeTip", { n: family.processCount })}
            >
              {family.processCount}
            </span>
          </span>
          <span className="mt-[2.5px] flex items-center gap-1 text-[9.5px] text-ink-faint">
            {family.footprint == null ? (
              <span title={t("memory.badgeRssTip")}>RSS</span>
            ) : exact ? null : (
              <span title={t("memory.families.count", { n: family.processCount })}>≈</span>
            )}
            {ratio != null ? (
              <span
                className={ratio >= 0.4 ? "text-warn" : undefined}
                title={t("memory.onDisk", { pct: formatPercent(ratio) })}
              >
                {t("memory.families.swapPct", { pct: formatPercent(ratio) })}
              </span>
            ) : null}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-mono text-[11.5px] leading-none tabular-nums text-ink">
            {exact ? "" : "≈"}
            {formatBytes(total)}
          </span>
          {/* 换出占比细条：ratio 读不到整段不画（ui-polish-v6：禁 0 宽假弧） */}
          {ratio != null ? (
            <span className="mt-[5px] block h-[2.5px] w-[46px] overflow-hidden rounded-[2px] bg-chip">
              <span
                className="block h-full rounded-[2px] bg-warn"
                style={{ width: `${Math.min(100, ratio * 100)}%` }}
              />
            </span>
          ) : null}
        </span>
      </button>

      {open ? (
        <ul className="mb-1 ml-[15px] border-l border-hairline-soft pl-1.5">
          {children.map((p) => {
            const isActive = p.pid === selectedPid;
            return (
              <li key={`${p.pid}-${p.startTime}`}>
                <button
                  type="button"
                  onClick={() => onSelect(p.pid)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onKillMenu(p, e.clientX, e.clientY);
                  }}
                  title={t("memory.rowHint")}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                    isActive ? "bg-info/[0.12] text-ink" : "text-ink-dim hover:bg-chip-hover"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate text-[11.5px]">
                    {p.name}
                    {p.workspace ? (
                      <span
                        className="ml-1.5 text-[10px] text-ink-faint"
                        title={t("memory.workspaceTitle", {
                          path: p.workspace.path,
                          why: sourceLabel(p.workspace.source, t),
                        })}
                      >
                        {p.workspace.label}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-ink-faint">
                    {formatBytes(totalOf(p))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}