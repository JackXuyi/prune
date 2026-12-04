import { useEffect, useRef, useState } from "react";

import { listen } from "@tauri-apps/api/event";

import { useI18n } from "../../i18n/store";
import { formatBytes, formatDayClock } from "../../lib/format";
import {
  archiveCancel,
  archiveCreate,
  archiveDelete,
  archiveList,
  archivePlan,
  archiveRestore,
  archiveRestorePreview,
  isTauri,
  projectTrends,
  revealPath,
} from "../../lib/ipc";
import { useDialogA11y } from "../../lib/dialogA11y";
import type {
  ArchiveEntry,
  ArchiveProgress,
  ConfigNote,
  ProjectHealth,
  ProjectTrend,
} from "../../types/disk";
import { useDiskStore } from "../../stores/diskStore";
import { Badge } from "../primitives";
import { ArchiveDialog } from "./ArchiveDialog";
import { TrendDialog } from "./TrendDialog";
import {
  BREAKER_BYTES,
  STALE_DAYS,
  VERDICT_META,
  activityLabel,
  configNoteText,
  deltaTone,
  installLabel,
  trendDeltaLabel,
  type DialogState,
} from "./labels";

/**
 * F9 项目健康卡（M24）+ M30 休眠归档（f14）。
 *
 * 体检部分只陈述事实、不代删；归档是**独立通道**：只打包依赖目录
 * （node_modules），校验通过才删原件，归档区可完整还原——与清理通道
 * （白名单 + 废纸篓）是两套语义，互不替代。
 */
export function ProjectHealthCard({ projects }: { projects: ProjectHealth[] }) {
  const [toast, setToast] = useState<string | null>(null);
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  /** W2/D-08：root → 趋势（进入页面拉一次账本，只读不触发扫描） */
  const [trends, setTrends] = useState<Map<string, ProjectTrend>>(new Map());
  /** 趋势弹窗当前打开的项目 */
  const [trendOpen, setTrendOpen] = useState<ProjectTrend | null>(null);
  /** 已归档的项目根：归档后按钮立即消失，不依赖下一轮扫描 */
  const [archivedRoots, setArchivedRoots] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busy, setBusy] = useState(false);
  /** R8b：超 20 GB 归档的二次确认勾选（对话框打开即重置，不残留上次会话） */
  const [breakerOk, setBreakerOk] = useState(false);
  /** 正在统计的项目根（归档预览前的 0.7 s，冷缓存更久，必须有反馈） */
  const [planning, setPlanning] = useState<string | null>(null);
  const [progress, setProgress] = useState<ArchiveProgress | null>(null);
  const [canceling, setCanceling] = useState(false);
  /** 进度起点：算 ETA 用，不参与渲染决策 */
  const startedAt = useRef<number | null>(null);
  /** 本次任务是否由用户点了取消：决定失败时给「已取消」还是原始错误 */
  const cancelRequested = useRef(false);
  const { t, locale } = useI18n();
  const dialogRef = useDialogA11y<HTMLDivElement>(dialog != null);
  /** W2/D-08 趋势弹窗的 a11y（独立于归档弹窗：两个 dialog 不能共用焦点陷阱） */
  const trendDialogRef = useDialogA11y<HTMLDivElement>(trendOpen != null);
  /** W2/D-09：扫描报告里的 prune.toml 配置事件 */
  const configNotes: ConfigNote[] = useDiskStore((s) => s.report)?.configNotes ?? [];
  const ignoredCount = configNotes.filter((n) => n.kind === "ignored").length;

  // 提示条 3 s 自走：Finder 打开失败是一次性事件，不该常驻在左下角
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 归档账本：进桌面端就拉一次（浏览器预览没有 IPC，静默跳过）
  useEffect(() => {
    if (!isTauri()) return;
    archiveList()
      .then((list) => {
        setEntries(list);
        setArchivedRoots(new Set(list.map((e) => e.projectRoot)));
      })
      .catch(() => setEntries([]));
  }, []);

  // W2/D-08：30 天趋势。拉不到（库刚建 / 扫描没跑过）就静默保持空——
  // 没有趋势行就没有 delta 标签，绝不显示 0 变化
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    projectTrends(30)
      .then((list) => {
        if (!alive) return;
        setTrends(new Map(list.map((tr) => [tr.root, tr])));
      })
      .catch(() => {
        if (alive) setTrends(new Map());
      });
    return () => {
      alive = false;
    };
  }, []);

  // 归档进度：后端按 200 ms 节流推事件（十几万条目逐条发会把渲染线程打满）
  useEffect(() => {
    if (!isTauri()) return;
    const un = listen<ArchiveProgress>("archive://progress", (e) => setProgress(e.payload));
    return () => {
      void un.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setDialog(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, busy]);

  // 趋势弹窗的 Escape 通道（独立弹窗独立监听，避免和归档弹窗互相干扰）
  useEffect(() => {
    if (!trendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTrendOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trendOpen]);

  if (projects.length === 0) return null;

  const totalBytes = projects.reduce((acc, p) => acc + p.depsBytes, 0);
  const zombies = projects.filter((p) => p.verdict === "zombie");
  const zombieBytes = zombies.reduce((acc, p) => acc + p.depsBytes, 0);
  const multi = projects.filter((p) => p.multiManager);
  const shown = projects.slice(0, 6);
  const archiveBytes = entries.reduce((acc, e) => acc + e.bytes, 0);

  // 进度条：plan 阶段没有总量（不确定态）；ETA 用「已处理字节 / 已用时间」估
  const pct =
    progress && progress.totalBytes > 0
      ? Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100))
      : 0;
  const eta = (() => {
    if (!progress || !startedAt.current || progress.totalBytes <= 0) return null;
    if (progress.doneBytes <= 0) return null;
    const elapsed = (Date.now() - startedAt.current) / 1000;
    if (elapsed < 1.5) return null; // 刚开始的速率噪声太大，不显示
    const speed = progress.doneBytes / elapsed;
    const remain = (progress.totalBytes - progress.doneBytes) / speed;
    return remain >= 1 ? Math.round(remain) : null;
  })();

  const open = async (p: ProjectHealth) => {
    if (!isTauri()) {
      setToast(t("disk.err.needsDesktop"));
      return;
    }
    try {
      await revealPath(p.root);
    } catch (e) {
      setToast(String(e));
    }
  };

  /** 归档入口：先拿 dry-run 预览，再弹确认（绝不直接执行） */
  const beginArchive = async (p: ProjectHealth) => {
    if (!isTauri()) {
      setToast(t("disk.err.needsDesktop"));
      return;
    }
    if (planning || busy) return; // 防连点：统计要遍历整棵依赖树
    setPlanning(p.root);
    try {
      setDialog({ kind: "archive", plan: await archivePlan(p.root) });
    } catch (e) {
      setToast(String(e));
    } finally {
      setPlanning(null);
    }
  };

  const beginRestore = async (entry: ArchiveEntry) => {
    if (!isTauri()) {
      setToast(t("disk.err.needsDesktop"));
      return;
    }
    try {
      setDialog({ kind: "restore", preview: await archiveRestorePreview(entry.id), overwrite: false });
    } catch (e) {
      setToast(String(e));
    }
  };

  const runDialog = async (d: DialogState) => {
    setBusy(true);
    setBreakerOk(false);
    setProgress(null);
    setCanceling(false);
    cancelRequested.current = false;
    startedAt.current = Date.now();
    try {
      if (d.kind === "archive") {
        // R8b：超阈值必须带二次确认；阈值内传 true（后端对 ≤20 GB 不读这个位）
        const over = d.plan.bytes > BREAKER_BYTES;
        const entry = await archiveCreate(d.plan.projectRoot, true, over ? breakerOk : true);
        setEntries((prev) => [entry, ...prev]);
        setArchivedRoots((prev) => new Set(prev).add(entry.projectRoot));
        setToast(t("disk.archive.doneArchive", { size: formatBytes(entry.bytes) }));
      } else if (d.kind === "restore") {
        const rep = await archiveRestore(d.preview.id, true, d.overwrite);
        setArchivedRoots((prev) => {
          const next = new Set(prev);
          for (const e of entries) {
            if (e.id === d.preview.id) next.delete(e.projectRoot);
          }
          return next;
        });
        setEntries((prev) => prev.filter((e) => e.id !== d.preview.id));
        setToast(t("disk.archive.doneRestore", { files: rep.filesRestored }));
      } else {
        await archiveDelete(d.entry.id, true);
        setEntries((prev) => prev.filter((e) => e.id !== d.entry.id));
        setToast(t("disk.archive.doneDelete"));
      }
      setDialog(null);
    } catch (e) {
      setToast(cancelRequested.current ? t("disk.archive.cancelled") : String(e));
    } finally {
      setBusy(false);
      setProgress(null);
      setCanceling(false);
      cancelRequested.current = false;
      startedAt.current = null;
    }
  };

  /** 归档/恢复跑到一半的取消：不允许「关掉对话框假装取消」 */
  const requestCancel = async () => {
    if (canceling) return;
    cancelRequested.current = true;
    setCanceling(true);
    try {
      await archiveCancel();
    } catch (e) {
      setToast(String(e));
      setCanceling(false);
    }
  };

  return (
    <section className="mt-4 rounded-xl border border-hairline-soft bg-chip-soft p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[12px] font-medium text-ink">{t("disk.project.title")}</h2>
        <span className="font-mono text-[11px] tabular-nums text-ink-dim">
          {t("disk.project.meta", { n: projects.length, size: formatBytes(totalBytes) })}
        </span>
      </div>

      <p className="mt-1 text-[10.5px] leading-relaxed text-ink-faint">
        {zombies.length > 0 ? (
          <>
            <span className="text-danger">{t("disk.project.zombies", { n: zombies.length })}</span>
            {t("disk.project.zombiesNote", {
              size: formatBytes(zombieBytes),
              days: STALE_DAYS,
            })}
          </>
        ) : (
          <>{t("disk.project.noZombies")}</>
        )}
        {multi.length > 0 ? t("disk.project.multi", { n: multi.length }) : ""}
      </p>

      <ul className="mt-2.5 space-y-0.5">
        {shown.map((p) => {
          const meta = VERDICT_META[p.verdict];
          const archived = archivedRoots.has(p.root);
          const trend = trends.get(p.root);
          return (
            <li key={p.root} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void open(p)}
                title={t("disk.fileList.title", {
                  path: p.depsPath,
                  tip: t("disk.pathMenu.openWithTip"),
                })}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1.5 text-left transition-colors hover:bg-chip-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] text-ink">{p.name}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-ink-faint">
                    {t("disk.project.line", {
                      install: installLabel(p.depsAgeDays, t),
                      activity: activityLabel(p.activityAgeDays, t),
                    })}
                  </span>
                </span>
                {p.multiManager ? (
                  <Badge
                    tone="info"
                    title={t("disk.project.multiTip", { files: p.lockfiles.join(" / ") })}
                  >
                    {t("disk.project.multiBadge")}
                  </Badge>
                ) : null}
                <Badge tone={meta.tone} title={t(meta.tipKey)}>
                  {t(meta.labelKey)}
                </Badge>
                <span className="w-20 shrink-0 text-right">
                  <span className="block font-mono text-[11.5px] tabular-nums text-ink">
                    {formatBytes(p.depsBytes)}
                  </span>
                  {/* W2/D-08：delta 标签。null = 样本不足 → 「数据不足」，不显示 0 */}
                  {trend ? (
                    <span
                      className={`mt-0.5 block text-[9.5px] leading-tight ${
                        deltaTone(trend) === "warn"
                          ? "text-warn"
                          : deltaTone(trend) === "accent"
                            ? "text-accent"
                            : "text-ink-faint"
                      }`}
                    >
                      {trendDeltaLabel(trend, t)}
                    </span>
                  ) : null}
                </span>
              </button>
              {trend ? (
                <button
                  type="button"
                  onClick={() => setTrendOpen(trend)}
                  title={t("disk.project.trend.openTip")}
                  className="shrink-0 rounded-ctl border border-hairline-soft bg-chip px-1.5 py-0.5 text-[10px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
                >
                  {t("disk.project.trend.openTip")}
                </button>
              ) : null}
              {p.verdict !== "healthy" && !archived ? (
                <button
                  type="button"
                  onClick={() => void beginArchive(p)}
                  disabled={planning != null || busy}
                  title={t("disk.archive.entryTip")}
                  className="shrink-0 rounded-ctl border border-hairline-soft bg-chip px-1.5 py-0.5 text-[10px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink disabled:opacity-40 disabled:hover:bg-chip"
                >
                  {planning === p.root ? t("disk.archive.measuring") : t("disk.archive.entry")}
                </button>
              ) : null}
            </li>
          );
        })}
        {projects.length > shown.length ? (
          <li className="px-1 pt-1 text-[10px] text-ink-faint">
            {t("disk.project.more", { n: projects.length - shown.length })}
          </li>
        ) : null}
      </ul>

      {/* M30 归档区：已归档的依赖可恢复 / 删除（删除也先确认） */}
      <div className="mt-3 border-t border-hairline-soft pt-2">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[11px] font-medium text-ink">{t("disk.archive.title")}</h3>
          <span className="font-mono text-[10.5px] tabular-nums text-ink-dim">
            {t("disk.archive.meta", { n: entries.length, size: formatBytes(archiveBytes) })}
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="mt-1 text-[10px] text-ink-faint">{t("disk.archive.empty")}</p>
        ) : (
          <ul className="mt-1.5 space-y-0.5">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2 px-1 py-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] text-ink">{e.projectName}</span>
                  <span className="mt-0.5 block truncate font-mono text-[9.5px] tabular-nums text-ink-faint">
                    {t("disk.archive.listLine", {
                      size: formatBytes(e.bytes),
                      files: e.files,
                      date: formatDayClock(e.archivedAt, locale),
                    })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void beginRestore(e)}
                  className="shrink-0 rounded-ctl border border-hairline-soft bg-chip px-1.5 py-0.5 text-[10px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
                >
                  {t("disk.archive.restore")}
                </button>
                <button
                  type="button"
                  onClick={() => setDialog({ kind: "delete", entry: e })}
                  className="shrink-0 rounded-ctl border border-danger/30 px-1.5 py-0.5 text-[10px] text-danger transition-colors hover:bg-danger/[0.12]"
                >
                  {t("disk.archive.delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* W2/D-09：prune.toml 配置事件。被忽略的项目不在列表里（不进账本），
          所以这里只报「跳过了几个 + 哪些配置没生效」——沉默的忽略不是透明 */}
      {ignoredCount > 0 || configNotes.length > 0 ? (
        <div className="mt-2 rounded-md bg-chip/70 px-2 py-1.5">
          {ignoredCount > 0 ? (
            <p className="text-[10.5px] text-ink-dim">
              {t("disk.project.config.ignored", { n: ignoredCount })}
            </p>
          ) : null}
          {configNotes
            .filter((n) => n.kind !== "ignored")
            .slice(0, 4)
            .map((n, i) => (
              <p
                key={`${n.file}-${n.line ?? "f"}-${i}`}
                className="mt-0.5 truncate text-[9.5px] text-ink-faint"
                title={configNoteText(n, t)}
              >
                {configNoteText(n, t)}
              </p>
            ))}
        </div>
      ) : null}

      <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">
        {t("disk.project.footnote")}
      </p>

      {trendOpen ? (
        <TrendDialog
          trend={trendOpen}
          dialogRef={trendDialogRef}
          onClose={() => setTrendOpen(null)}
        />
      ) : null}

      {dialog ? (
        <ArchiveDialog
          dialog={dialog}
          dialogRef={dialogRef}
          busy={busy}
          canceling={canceling}
          breakerOk={breakerOk}
          setBreakerOk={setBreakerOk}
          progress={progress}
          pct={pct}
          eta={eta}
          setDialog={setDialog}
          onDismiss={() => setDialog(null)}
          onCancelTask={() => void requestCancel()}
          onConfirm={() => void runDialog(dialog)}
        />
      ) : null}

      {toast ? (
        <div className="fixed bottom-16 left-5 z-50 rounded-md border border-danger/30 bg-danger/[0.12] px-3 py-2 text-[10.5px] text-danger shadow-xl">
          {toast}
        </div>
      ) : null}
    </section>
  );
}
