import { useEffect, useState } from "react";

import { useI18n } from "../../../i18n/store";
import { formatBytes } from "../../../lib/format";
import { useDialogA11y } from "../../../lib/dialogA11y";
import { isTauri, reclaimChildren, revealPath } from "../../../lib/ipc";
import {
  reclaimNoteText,
  type ReclaimChild,
  type ReclaimItem,
} from "../../../types/disk";
import { useDiskStore } from "../../../stores/diskStore";
import { ChevronRightIcon, FileIcon, FolderIcon } from "../../icons";
import { Btn, toast } from "../../primitives";
import { Check } from "./GroupPick";
import { joinPath } from "./helpers";
import { PathMenu } from "./PathMenu";

/* ==========================================================================
   ③ 清理抽屉
   ========================================================================== */

export function CleanDrawer({
  open,
  loading,
  preview,
  busy,
  onClose,
  onExecute,
}: {
  open: boolean;
  loading: boolean;
  preview: ReturnType<typeof useDiskStore.getState>["preview"];
  busy: boolean;
  onClose: () => void;
  onExecute: (items: ReclaimItem[], confirmed: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const report = useDiskStore((s) => s.report);
  const groups = report?.groups ?? [];
  /** 抽屉内逐条勾选：默认全选，取消的条目不会传给后端 */
  const [drop, setDrop] = useState<Set<string>>(new Set());
  const [confirmed, setConfirmed] = useState(false);
  /** 模态 a11y（§11.2）：焦点陷阱 + 关闭后焦点回到触发元素 */
  const dialogRef = useDialogA11y<HTMLDivElement>(open);

  // 每次拿到新清单都重置勾选与二次确认（旧状态套新清单 = 静默漏删/多删）
  const items = preview?.items;
  useEffect(() => {
    setDrop(new Set());
    setConfirmed(false);
  }, [items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // 清理中禁止关闭：避免「以为取消了其实还在删」
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;
  // 清理成功后 store 会清空 preview —— 此时抽屉必须消失，不能停在骨架屏上
  if (!loading && !preview) return null;

  const list = (preview?.items ?? []).filter((it) => !drop.has(it.path));
  const size = list.reduce((n, it) => n + it.bytes, 0);
  const l4Count = list.filter((it) => it.level === "l4").length;
  const needsConfirm = !!preview?.needsConfirm || l4Count > 0;

  return (
    <div className="absolute inset-0 z-[82] flex flex-col justify-end">
      <div
        className="prune-fade-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => (busy ? undefined : onClose())}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("disk.drawer.title")}
        className="prune-drawer-in relative flex max-h-[70%] flex-col rounded-t-2xl border-t border-hairline bg-surface-overlay shadow-float"
      >
        <div className="flex items-start gap-3 px-5 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-ink">{t("disk.drawer.title")}</span>
            </div>
            <p className="mt-0.5 text-[10px] text-ink-faint">
              {loading
                ? t("disk.preview.building")
                : t("disk.drawer.summary", { n: list.length, size: formatBytes(size) })}
              {" · "}
              {t("disk.drawer.sub")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid size-6 shrink-0 place-items-center rounded-ctl text-ink-faint transition-colors hover:bg-chip hover:text-ink disabled:opacity-40"
            title={t("common.action.cancel")}
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5">
          {loading || !preview ? (
            <div className="space-y-1.5 py-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="size-3 shrink-0 animate-pulse rounded-[3px] bg-chip" />
                  <span className="h-2.5 w-56 animate-pulse rounded bg-chip" />
                  <span className="ml-auto h-2.5 w-12 shrink-0 animate-pulse rounded bg-chip" />
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-0.5 pb-1">
              {preview.items.map((it) => (
                <DrawerItem
                  key={it.path}
                  item={it}
                  checked={!drop.has(it.path)}
                  onToggle={() =>
                    setDrop((prev) => {
                      const next = new Set(prev);
                      if (next.has(it.path)) next.delete(it.path);
                      else next.add(it.path);
                      return next;
                    })
                  }
                />
              ))}
            </ul>
          )}
          {preview?.notes.map((n, i) => (
            <p key={`${n.code}-${i}`} className="mb-1 text-[9.5px] leading-snug text-warn/90">
              {reclaimNoteText(n, locale, groups)}
            </p>
          ))}
        </div>

        <div className="shrink-0 border-t border-hairline-soft px-5 py-2.5">
          {needsConfirm ? (
            <label className="mb-2 flex items-start gap-2 rounded-ctl border border-warn/25 bg-warn/[0.08] px-2.5 py-1.5">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-[1px] size-3 shrink-0 accent-[var(--color-warn)]"
              />
              <span className="text-[9.5px] leading-snug text-warn">{t("disk.drawer.l4warn", { n: l4Count })}</span>
            </label>
          ) : null}
          <div className="flex items-center gap-2.5">
            <span className="min-w-0 flex-1 truncate text-[9.5px] text-ink-faint">
              {t("disk.drawer.recycleNote")}
            </span>
            <Btn onClick={onClose} disabled={busy}>
              {t("common.action.cancel")}
            </Btn>
            <Btn
              variant={needsConfirm ? "danger" : "primary"}
              loading={busy}
              disabled={list.length === 0 || (needsConfirm && !confirmed)}
              onClick={() => onExecute(list, confirmed)}
            >
              {busy
                ? t("disk.drawer.cleaning")
                : list.length === 0
                  ? t("disk.drawer.empty")
                  : t("disk.drawer.clean", { size: formatBytes(size) })}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 抽屉里的一行：勾选 + 名称 + 体积；可展开一级子项（按需加载，不预取 50 次 IPC） */
function DrawerItem({
  item,
  checked,
  onToggle,
}: {
  item: ReclaimItem;
  checked: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  return (
    <li>
      <div
        className="flex items-center gap-2 rounded-ctl px-1 py-[3px] transition-colors hover:bg-chip"
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        <Check checked={checked} onChange={onToggle} label={item.label} />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          title={t("disk.drawer.itemTip")}
        >
          <ChevronRightIcon
            size={10}
            className={`shrink-0 text-ink-faint transition-transform ${open ? "rotate-90" : ""}`}
          />
          <span className={`min-w-0 flex-1 truncate text-[10.5px] ${checked ? "text-ink-dim" : "text-ink-faint line-through"}`}>
            {item.label}
          </span>
        </button>
        <span className="w-14 shrink-0 text-right font-mono text-[10.5px] tabular-nums text-ink-dim">
          {formatBytes(item.bytes)}
        </span>
      </div>
      {open ? (
        <div className="ml-[21px] pb-1">
          <FileList root={item.path} />
        </div>
      ) : null}
      {menu ? (
        <PathMenu x={menu.x} y={menu.y} path={item.path} isDir onClose={() => setMenu(null)} />
      ) : null}
    </li>
  );
}

/**
 * 一级子项列表：像 Finder 一样逐条列出文件/目录。
 * 只在用户点开某条时挂载 —— 旧版对清单里每条都无条件拉一次 `reclaim_children`，
 * 50 条清单就是 50 次 du，抽屉一开就卡。
 */
function FileList({ root }: { root: string }) {
  const [children, setChildren] = useState<ReclaimChild[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; path: string; isDir: boolean } | null>(null);
  const { t } = useI18n();

  useEffect(() => {
    let alive = true;
    if (!isTauri()) {
      // 浏览器 dev 模式：演示数据
      setChildren([
        { name: "content-v2", bytes: 7.6 * 1024 ** 3, isDir: true },
        { name: "index-v5", bytes: 0.4 * 1024 ** 3, isDir: true },
        { name: "tmp", bytes: 0, isDir: true },
      ]);
      return;
    }
    reclaimChildren(root)
      .then((c) => {
        if (alive) setChildren(c);
      })
      .catch((e) => {
        if (alive) setErr(String(e));
      });
    return () => {
      alive = false;
    };
  }, [root]);

  return (
    <>
      <ul className="mt-0.5 max-h-32 overflow-y-auto rounded-ctl bg-surface-sunk py-0.5">
        {children === null ? (
          err ? (
            <li className="px-2 py-1 text-[9.5px] text-danger">{err}</li>
          ) : (
            [0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-2 px-2 py-[3px]">
                <span className="size-3 shrink-0 animate-pulse rounded-sm bg-chip" />
                <span className="h-2 w-40 animate-pulse rounded bg-chip" />
                <span className="ml-auto h-2 w-10 shrink-0 animate-pulse rounded bg-chip" />
              </li>
            ))
          )
        ) : (
          children.map((c) => {
            const full = joinPath(root, c.name);
            return (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() =>
                    void (isTauri()
                      ? revealPath(full).catch((e) => toast(String(e), "error"))
                      : toast(t("disk.err.needsDesktop"), "error"))
                  }
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setMenu({ x: e.clientX, y: e.clientY, path: full, isDir: c.isDir ?? false });
                  }}
                  className="flex w-full items-center gap-2 px-2 py-[2px] text-left text-[9.5px] text-ink-dim transition-colors hover:bg-chip hover:text-ink"
                >
                  {c.isDir ? (
                    <FolderIcon size={10} className="shrink-0 text-accent/70" />
                  ) : (
                    <FileIcon size={10} className="shrink-0 text-ink-faint" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-mono">{c.name}</span>
                  <span className="shrink-0 font-mono tabular-nums text-ink-faint">
                    {c.bytes > 0 ? formatBytes(c.bytes) : "—"}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
      {menu ? (
        <PathMenu
          x={menu.x}
          y={menu.y}
          path={menu.path}
          isDir={menu.isDir}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </>
  );
}