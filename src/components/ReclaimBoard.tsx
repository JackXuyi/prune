import { useEffect, useMemo, useRef, useState } from "react";

import { useI18n } from "../i18n/store";
import { formatBytes } from "../lib/format";
import { isTauri, activationReport, reclaimPreview, reclaimExecute, diskReport, type ActivationSummary } from "../lib/ipc";
import { writeClipboard } from "../lib/clipboard";
import { useDiskStore } from "../stores/diskStore";
import { EmptyState } from "./EmptyArt";
import { ProjectHealthCard } from "./ProjectHealthCard";
import { StRibbon } from "./storage/StRibbon";
import { SmartBand } from "./storage/SmartBand";
import { StHero } from "./storage/StHero";
import { OpenFilesBand } from "./storage/OpenFilesBand";
import { StTiles } from "./storage/StTiles";
import { type Level, type ReclaimItem } from "../types/disk";
import { RefreshIcon } from "./icons";
import { Btn, toast } from "./primitives";
import { Alert } from "./ui/alert";
import { ActivationGuideCard, ActivationScorecardModal } from "./storage/reclaim/activation";
import { CleanDrawer } from "./storage/reclaim/CleanDrawer";
import { reclaimableOf } from "./storage/reclaim/helpers";
import { TierCard } from "./storage/reclaim/TierCard";

/** 分级固定顺序：从「零后悔」到「只给命令」，与安全分级同源 */
const TIERS: Level[] = ["l1", "l2", "l3", "l4"];

/**
 * 存储 tab（eul 重设计 · storage-eul-mockup.html）。
 *
 * 版式骨架：Ribbon（4 段）→ SMART 条件带 → Hero（可回收大数字 + L1–L4 构成）
 * → 占用反查带（卷芯片点选）→ 磁贴（死重比/重复依赖，全宽堆叠）→ 分级列表
 * → 底部操作栏。**整页一个滚动容器**（用户定稿）：页内不再有嵌套滚动区，
 * 底部操作栏 sticky 钉底，始终可达。
 *
 * **三段链路是唯一正确形态**（旧版画成「四个勾选框 → 一键清理」是错的）：
 * ① 分级构成（只读 + 勾选决定预览范围）
 * ② 分组预览（展开某一级，逐组勾选/右键定位）
 * ③ 底部抽屉确认（逐条取消勾选 + L4 二次确认 + 主按钮）
 *
 * 为什么不能一步清理：L1 是「零后悔」但 L2/L3 删除后要重装或丢状态，
 * L4 只给命令不执行。把四档压成一个按钮，等于把风险选择权从用户手里拿走。
 */
export function ReclaimBoard() {
  const report = useDiskStore((s) => s.report);
  const scanning = useDiskStore((s) => s.scanning);
  const progress = useDiskStore((s) => s.progress);
  const error = useDiskStore((s) => s.error);
  const preview = useDiskStore((s) => s.preview);
  const previewLoading = useDiskStore((s) => s.previewLoading);
  const lastReclaimed = useDiskStore((s) => s.lastReclaimed);
  const busy = useDiskStore((s) => s.busy);
  const refresh = useDiskStore((s) => s.refresh);
  const loadPreview = useDiskStore((s) => s.loadPreview);
  const clearPreview = useDiskStore((s) => s.clearPreview);
  const execute = useDiskStore((s) => s.execute);
  const clearReclaimed = useDiskStore((s) => s.clearReclaimed);
  const i18n = useI18n();
  const { t } = i18n;

  /** 已勾选的分组 key（级 ↔ 组双向同步的唯一真相） */
  const [picked, setPicked] = useState<Set<string>>(new Set());
  /** 当前展开的级 */
  const [openTier, setOpenTier] = useState<Level | null>(null);
  const [drawer, setDrawer] = useState(false);
  // ------------------------------------------------- M2 激活闭环（DP-3 裁 B）
  /** 激活读数：firstCutTs == null = 从未清理过 → 首扫完成页显示引导卡 */
  const [activation, setActivation] = useState<ActivationSummary | null>(null);
  /** 成绩单弹窗：一键🟢 成功后即时呈现（R07），非阻塞、可关 */
  const [scorecard, setScorecard] = useState<{ bytes: number; moved: number } | null>(null);
  /** 引导卡关闭（localStorage 记忆；一旦清理过就永久不再出现——链路是单向的） */
  const [guideDismissed, setGuideDismissed] = useState(
    () => localStorage.getItem("prune.guide.dismissed") === "1",
  );
  /** 一键🟢 进行中 */
  const [greenBusy, setGreenBusy] = useState(false);
  /** 征募点「复制 6 个数字」成功标记 */
  const [copied, setCopied] = useState(false);

  // 激活读数只在挂载时取一次（首扫完成页判定 + 征募点数字）
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    activationReport()
      .then((a) => alive && setActivation(a))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => report?.groups ?? [], [report]);

  // 清理成功 → toast「已清理 X，进入废纸篓」；用 ref 去重，避免重挂载时把旧结果再播一次
  const seenReclaim = useRef<typeof lastReclaimed>(null);
  useEffect(() => {
    if (!lastReclaimed || seenReclaim.current === lastReclaimed) return;
    seenReclaim.current = lastReclaimed;
    toast(t("disk.drawer.done", { size: formatBytes(lastReclaimed.bytes) }), "ok");
  }, [lastReclaimed, t]);

  // 报告换了（重扫/清理后）就清空选择：旧 key 可能已经不存在
  const scannedAt = report?.scannedAt;
  useEffect(() => {
    setPicked(new Set());
    setOpenTier(null);
  }, [scannedAt]);

  if (error) {
    return (
      <div className="m-4">
        <Alert tone="danger" onRetry={() => void refresh()}>
          {error}
        </Alert>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4">
        {/* 页名在顶栏（spec §1.3）；这里只留扫描状态 —— 它是状态不是标题 */}
        <p className="text-[11px] text-ink-faint">
          {scanning
            ? progress
              ? t("disk.scanningWith", { done: progress.done, total: progress.total })
              : t("disk.scanning")
            : t("common.hint.firstScan")}
        </p>
        <Btn
          className="mt-3"
          onClick={() => void refresh()}
          disabled={scanning}
          icon={<RefreshIcon size={12} className={scanning ? "animate-spin" : ""} />}
        >
          {scanning ? t("common.progress.scanning") : t("common.action.scanNow")}
        </Btn>
        {/* UI v4（§6.7）：剪刀线稿空态——等待扫描也有情绪 */}
        {!scanning ? (
          <EmptyState
            art="scan"
            title={t("disk.empty.noReportTitle")}
            description={t("disk.empty.noReportNote")}
          />
        ) : null}
      </div>
    );
  }

  const a1 = groups.find((g) => g.deadweight != null) ?? null;
  const totals = report.totals;

  /**
   * 某一级下面列出的分组。
   *
   * 关键纠偏：L1「跨平台二进制」不是一个目录，而是缓存目录里被标记为死重的
   * 那部分条目 —— 它寄居在 Yarn 缓存（level=l2）里。所以：
   *   L1 → 带 deadweight 的分组（大小取死重切片，不是整组）
   *   L2/L3/L4 → 本级没有死重切片的分组（避免同一个组在两个级里出现两次）
   */
  const groupsOfTier = (level: Level) =>
    level === "l1"
      ? groups.filter((g) => g.deadweight != null)
      : groups.filter((g) => g.level === level && g.deadweight == null);

  const pickedGroups = groups.filter((g) => picked.has(g.key));
  // 「能删多少」按分组自身口径累加（含 deadweight 时只算可删的那一块），
  // 不用 totals：totals 是「可回收」记账口径，两者会差在不可删的部分上。
  const pickedBytes = pickedGroups.reduce((n, g) => n + reclaimableOf(g), 0);

  const toggleGroup = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const openDrawer = async () => {
    const keys = pickedGroups.map((g) => g.key);
    if (keys.length === 0) return;
    setDrawer(true);
    await loadPreview(keys);
  };

  const closeDrawer = () => {
    setDrawer(false);
    clearPreview();
  };

  // ------------------------------------------------- M2 激活闭环（DP-3 裁 B）

  /** L1 零后悔组：有死重切片的分组，「一键🟢」只碰这些（绝不替用户做 L2+ 的主） */
  const l1Groups = groups.filter((g) => g.deadweight != null && reclaimableOf(g) > 0);
  const l1Bytes = l1Groups.reduce((n, g) => n + reclaimableOf(g), 0);
  /** 引导卡只出现在「首扫完成 → 从未清理」这个窗口（firstCutTs == null），
   *  链路闭环（清理过）或用户明确关掉后不再打扰——不在「惊讶」前设卡（DP-3） */
  const showGuide =
    !scanning && l1Bytes > 0 && !guideDismissed && activation != null && activation.firstCutTs == null;

  const dismissGuide = () => {
    setGuideDismissed(true);
    localStorage.setItem("prune.guide.dismissed", "1");
  };

  /** 一键🟢：L1 组走既有 dry-run → 执行链路（confirmed=true；L1 无需确认但无害），
   *  成功后即时呈现成绩单弹窗（R07），并刷新激活读数（firstCutTs 落定 → 卡片退场） */
  const oneClickGreen = async () => {
    const keys = l1Groups.map((g) => g.key);
    if (keys.length === 0 || greenBusy) return;
    setGreenBusy(true);
    try {
      const preview = await reclaimPreview(keys);
      if (preview.items.length === 0) {
        toast(t("disk.guide.nothing"), "info");
        return;
      }
      const result = await reclaimExecute(preview.items, true);
      setScorecard({ bytes: result.bytes, moved: result.moved });
      setActivation(await activationReport().catch(() => null));
      // 清理后 Rust 侧会自动增量重扫并推 disk://done；这里拉一次兜底
      const rep = await diskReport().catch(() => null);
      if (rep) useDiskStore.setState({ report: rep });
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setGreenBusy(false);
    }
  };

  /**
   * 征募点（RK-5 红线内）：只在首扫完成页出现，只提供「复制 6 个数字」——
   * 零遥测，数字不出剪贴板就不出设备。M-B 访谈（v0.10.0 发布后第 2–4 周）用。
   */
  const copySixNumbers = async () => {
    if (!activation || !report) return;
    const vol = report.volume;
    const usedPct =
      vol && vol.totalBytes > 0
        ? Math.round(
            (Math.max(0, vol.totalBytes - vol.userAvailableBytes) / vol.totalBytes) * 100,
          )
        : -1;
    const days =
      activation.firstScanTs != null
        ? Math.max(0, Math.floor((Date.now() / 1000 - activation.firstScanTs) / 86_400))
        : -1;
    const in24h =
      activation.firstCutTs != null &&
      activation.firstBootTs != null &&
      activation.firstCutTs - activation.firstBootTs <= 86_400
        ? 1
        : 0;
    const text = [
      usedPct,
      report.totals.reclaimable,
      activation.cutTotalBytes,
      activation.cutSessions,
      days,
      in24h,
    ].join(", ");
    const ok = await writeClipboard(text);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[9px] overflow-x-hidden overflow-y-auto px-4 pt-3">
      {/* ① 状态带：只放本页任务内读数（卷环/可用/可回收/L1；I/O 与 SMART 不进本页） */}
      <StRibbon volume={report.volume ?? null} totals={totals} />

      {/* SMART 条件提醒带：已验证 = 健康态 = 整条不渲染 */}
      <SmartBand />

      {/* ② Hero：可回收大数字 + L1–L4 构成条 + 扫描口径块 */}
      <StHero
        totals={totals}
        scannedAt={report.scannedAt}
        scanElapsedMs={report.scanElapsedMs}
        incremental={!!report.incremental}
        groupCount={groups.length}
        scanning={scanning}
        onRescan={() => void refresh()}
      />

      {/* M2 引导卡（DP-3 裁 B）：首扫完成页的「惊讶时刻」顺势承接——
          只报零后悔（L1）体量，一键🟢 只碰 L1，绝不替用户做 L2+ 的主 */}
      {showGuide ? (
        <ActivationGuideCard
          l1Bytes={l1Bytes}
          l1GroupCount={l1Groups.length}
          greenBusy={greenBusy}
          busy={busy}
          copied={copied}
          onOneClickGreen={() => void oneClickGreen()}
          onDismiss={dismissGuide}
          onCopySixNumbers={() => void copySixNumbers()}
        />
      ) : null}

      {/* 清理完成条：「已移入废纸篓 N 项」+ 从右上浮起的 +N GB */}
      {lastReclaimed ? (
        <div className="relative flex shrink-0 items-center gap-2.5 rounded-card bg-accent/[0.08] px-3 py-2 text-[11px] text-accent">
          {lastReclaimed.bytes > 0 ? (
            <span
              className="prune-float-up pointer-events-none absolute top-0.5 right-20 font-mono text-[13px] font-semibold tabular-nums"
              aria-hidden
            >
              +{formatBytes(lastReclaimed.bytes)}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate">
            {t("disk.reclaimed.moved", {
              n: lastReclaimed.moved,
              size: formatBytes(lastReclaimed.bytes),
            })}
            {lastReclaimed.skipped > 0
              ? t("disk.reclaimed.skipped", { n: lastReclaimed.skipped })
              : ""}
            {lastReclaimed.failed.length > 0
              ? t("disk.reclaimed.failed", { n: lastReclaimed.failed.length })
              : ""}
          </span>
          <button
            type="button"
            onClick={clearReclaimed}
            className="shrink-0 text-[10px] text-ink-dim transition-colors hover:text-ink"
          >
            {t("disk.reclaimed.dismiss")}
          </button>
        </div>
      ) : null}

      {/* ②b 占用反查带：Hero 正下方；路径 = 卷芯片点选，免输入 */}
      <OpenFilesBand />

      {/* ③ 磁贴：死重比 / 重复依赖；无数据整行消失 */}
      <StTiles deadweightGroup={a1} dup={report.dup} />

      {/* ④ 分级列表 + 项目体检：随整页滚动，不再嵌套独立滚动区 */}
      <section className="flex flex-col">
        {totals.reclaimable === 0 ? (
          // 扫完了但确实没有可回收项 —— 「很干净」是正反馈，不是缺数据
          <div className="rounded-card border border-hairline-soft bg-surface-raised py-2">
            <EmptyState
              art="scan"
              title={t("disk.empty.cleanTitle")}
              description={t("disk.empty.cleanNote")}
            />
          </div>
        ) : (
          <>
            <div className="sticky top-0 z-10 flex shrink-0 items-baseline gap-2 bg-surface pb-1">
              <span className="text-[11px] font-semibold text-ink-dim">{t("disk.tiers.head")}</span>
              <span className="min-w-0 flex-1 text-[9.5px] text-ink-faint">{t("disk.stage.pickHint")}</span>
            </div>

            {TIERS.map((level) => (
              <TierCard
                key={level}
                level={level}
                bytes={
                  level === "l1"
                    ? totals.deadweight
                    : level === "l2"
                      ? totals.l2
                      : level === "l3"
                        ? totals.l3
                        : totals.l4
                }
                members={groupsOfTier(level)}
                picked={picked}
                expanded={openTier === level}
                onToggleExpand={() => setOpenTier((cur) => (cur === level ? null : level))}
                onToggleGroup={toggleGroup}
              />
            ))}

            {/* 扫描进度（轻量一行，不抢视线） */}
            {scanning ? (
              <div className="mt-1.5 text-[10px] text-ink-faint">
                {progress
                  ? t("disk.progressLine", {
                      done: progress.done,
                      total: progress.total,
                      phase: progress.phase,
                      bytes: formatBytes(progress.bytesSoFar),
                    })
                  : t("common.progress.scanning")}
              </div>
            ) : null}

            {/* F9 项目体检：把「N 个 node_modules 共 X GB」拆成按项目的账本 */}
            <div className="mt-2.5">
              <ProjectHealthCard projects={report.projects ?? []} />
            </div>

            <p className="mt-2.5 px-1 pb-3.5 text-[9.5px] leading-relaxed text-ink-faint">
              {t("disk.tiers.foot")}
            </p>
          </>
        )}
      </section>

      {/* ⑤ 底部操作栏：选中态是唯一的执行入口；整页滚动后 sticky 钉底始终可达。
          全出血（-mx-4/px-4）+ 自带 pb：root 不留底 padding，钉底时下面不漏内容 */}
      {totals.reclaimable > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t border-hairline-soft bg-surface px-4 pt-2.5 pb-3.5">
          <span className="text-[11px] text-ink-dim">
            {pickedGroups.length === 0
              ? t("disk.bar.pickedNone")
              : t("disk.bar.picked", { n: pickedGroups.length, size: formatBytes(pickedBytes) })}
          </span>
          <div className="grow" />
          <Btn
            variant="primary"
            disabled={pickedGroups.length === 0}
            onClick={() => void openDrawer()}
          >
            {t("disk.bar.clean")}
          </Btn>
        </div>
      ) : null}

      <CleanDrawer
        open={drawer || previewLoading}
        loading={previewLoading}
        preview={preview}
        busy={busy}
        onClose={closeDrawer}
        onExecute={(items: ReclaimItem[], confirmed: boolean) => {
          void execute(confirmed, items).then(() => setPicked(new Set()));
        }}
      />

      {/* M2 成绩单弹窗（R07 即时呈现）：一键🟢 成功后弹出；累计数字来自本地
          activation_report（零遥测），与本页 toast 互不替代 */}
      {scorecard ? (
        <ActivationScorecardModal
          scorecard={scorecard}
          activation={activation}
          onClose={() => setScorecard(null)}
        />
      ) : null}
    </div>
  );
}