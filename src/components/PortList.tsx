import { useEffect, useMemo, useRef, useState } from "react";

import { ChevronRightIcon } from "./icons";
import { Btn } from "./primitives";
import { EmptyState } from "./EmptyArt";
import { Alert } from "./ui/alert";
import { SkeletonRow } from "./ui/skeleton";
import { PORT_COL_PROJECT, PORT_ROW_COLS, PortRow } from "./ports/PortRow";
import { PortsHero } from "./ports/PortsHero";
import { PortsRibbon } from "./ports/PortsRibbon";
import { formatClock } from "../lib/format";
import { useI18n } from "../i18n/store";
import { usePortStore } from "../stores/portStore";
import {
  classifyIdleEvidence,
  invisibleCount,
  splitLayers,
  type PortBinding,
} from "../types/net";
import { useMemStore } from "../stores/memStore";

/**
 * 端口 tab 的整块内容（主窗口第 4 个 tab）。
 * M22（m22-port-lan-dedup-plan.md）：原「端口 / 局域网」双子页收敛为单页——
 * 局域网唯一入口在设备页（一页两域），端口页回归端口 / 监听 / 暴露面单域。
 */
export function PortBoard({
  onOpenProcess,
  onKill,
}: {
  onOpenProcess: (pid: number) => void;
  onKill: (binding: PortBinding, port: number, x: number, y: number) => void;
}) {
  const { t } = useI18n();
  const snapshot = usePortStore((s) => s.snapshot);
  const loading = usePortStore((s) => s.loading);
  const refreshing = usePortStore((s) => s.refreshing);
  const refresh = usePortStore((s) => s.refresh);
  const error = usePortStore((s) => s.error);
  const showFolded = usePortStore((s) => s.showFolded);
  const toggleFolded = usePortStore((s) => s.toggleFolded);
  const focusQuery = usePortStore((s) => s.focusQuery);
  const clearFocus = usePortStore((s) => s.clearFocus);
  const processes = useMemStore((s) => s.processes);
  const [query, setQuery] = useState("");
  /** 深链高亮的端口号（菜单栏/总览/灵动岛 → 本页）；几秒后熄灭，不挡后续操作 */
  const [highlightPort, setHighlightPort] = useState<number | null>(null);
  // ⌘F 聚焦搜索框（UX v3 §5.5）：主窗口全局派发 prune:focus-search
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const onFocus = () => searchRef.current?.focus();
    window.addEventListener("prune:focus-search", onFocus);
    return () => window.removeEventListener("prune:focus-search", onFocus);
  }, []);

  // 从总览/菜单栏/应用徽标跳进来：预填搜索词、高亮行并滚入视口（≤2 次点击验收）。
  // 有查询词时 visible = 跨层 filtered，折叠层命中也会出现，不必强行展开折叠区。
  useEffect(() => {
    if (!focusQuery) return;
    setQuery(focusQuery);
    const n = Number(focusQuery);
    if (Number.isFinite(n) && n > 0) setHighlightPort(n);
    clearFocus();
  }, [focusQuery, clearFocus]);

  useEffect(() => {
    if (highlightPort == null) return;
    const timer = window.setTimeout(() => setHighlightPort(null), 4500);
    return () => window.clearTimeout(timer);
  }, [highlightPort]);

  useEffect(() => {
    if (highlightPort == null || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-port="${highlightPort}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [highlightPort, query]);

  // 搜索：端口号 / 进程名 / 项目名 / pid 都能搜——用户手里只有其中一种线索
  const entries = snapshot?.entries ?? [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        String(e.port).includes(q) ||
        e.listeners.some(
          (b) =>
            b.comm.toLowerCase().includes(q) ||
            (b.projectLabel ?? "").toLowerCase().includes(q) ||
            (b.project ?? "").toLowerCase().includes(q) ||
            String(b.pid ?? "").includes(q),
        ),
    );
  }, [entries, query]);

  const { watched, folded } = splitLayers(filtered);
  // 搜索时跨层：用户手里有明确线索（端口号/进程名）时，折叠区里的命中也必须出现
  const searching = query.trim() !== "";
  const visible = searching ? filtered : watched;
  const invisible = snapshot ? invisibleCount(snapshot.coverage) : 0;

  // W2/D-09（§4.3）：用户在 prune.toml 里配置的关注端口，空闲也要显示——
  // 用户主动关注的要能看到状态变化（服务没起），而不是静默消失
  const configuredIdle = useMemo(() => {
    const configured = snapshot?.configuredWatchPorts ?? [];
    if (configured.length === 0) return [];
    const busy = new Set(entries.map((e) => e.port));
    return configured.filter((p) => !busy.has(p));
  }, [snapshot, entries]);

  /** 闲置 / 孤儿嫌疑证据带（与 MCP idle_servers / prune port --idle 同源口径） */
  const idleEvidence = useMemo(() => {
    const ppid = new Map<number, number>();
    for (const p of processes) ppid.set(p.pid, p.ppid);
    return classifyIdleEvidence(entries, ppid).slice(0, 6);
  }, [entries, processes]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[9px] overflow-x-hidden overflow-y-auto px-4 pb-3.5 pt-3">
      {/* ⓪ 搜索行（M22 后无子页分段，只留端口搜索框） */}
      <div className="flex shrink-0 items-center gap-2.5">
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("ports.searchPlaceholder")}
          aria-label={t("ports.searchPlaceholder")}
          name="port-search"
          autoComplete="off"
          spellCheck={false}
          className="ml-auto h-[27px] w-[min(200px,42vw)] rounded-lg border border-hairline bg-surface-sunk px-2.5 text-[11px] text-ink placeholder:text-ink-faint focus:border-accent/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
        />
      </div>

      {error ? (
        <Alert
          tone="danger"
          className="shrink-0"
          onRetry={() => void refresh()}
        >
          {error}
        </Alert>
      ) : null}

      {loading && !snapshot ? (
        <div
          className="mt-2 flex flex-col gap-0.5"
          role="status"
          aria-busy="true"
          aria-label={t("ports.scanning")}
        >
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : !snapshot ? (
        <EmptyState
          art="scan"
          title={t("ports.emptyNeverScanned")}
          description={t("common.state.notScannedHint")}
          action={
            <Btn variant="primary" onClick={() => void refresh()} loading={loading}>
              {t("common.action.scanNow")}
            </Btn>
          }
        />
      ) : (
        <>
          {/* ① 状态带 + ② Hero：首屏读数区（一屏装下，不滚动；变长内容在下方整页滚动） */}
          <PortsRibbon snapshot={snapshot} />
          {entries.length > 0 ? (
            <PortsHero
              snapshot={snapshot}
              refreshing={refreshing}
              onRescan={() => void refresh()}
            />
          ) : null}

          {/* 覆盖面受限必须说出来：非 root 的 lsof 对别的用户的进程静默跳过 */}
          {snapshot.coverage.note ? (
            <p className="shrink-0 rounded-[10px] bg-warn/[0.07] px-3 py-[7px] text-[10.5px] leading-relaxed text-warn">
              {snapshot.coverage.note}
            </p>
          ) : null}
          {invisible > 0 ? (
            <p className="shrink-0 rounded-[10px] bg-warn/[0.07] px-3 py-[7px] text-[10.5px] leading-relaxed text-warn">
              {t("ports.invisibleLead", {
                total: snapshot.coverage.listenTotal,
                invisible,
              })}{" "}
              <code className="font-mono text-[10px]">sudo lsof -nP -iTCP -sTCP:LISTEN</code>
              {t("ports.invisibleTail")}
            </p>
          ) : null}
          {configuredIdle.length > 0 ? (
            <p
              className="shrink-0 rounded-[10px] bg-accent/[0.07] px-3 py-[7px] text-[10.5px] leading-relaxed text-ink-dim"
              aria-label={t("ports.configIdleAria", { n: configuredIdle.length })}
            >
              {t("ports.configIdle", {
                ports: configuredIdle.map((p) => `:${p}`).join(" "),
              })}
            </p>
          ) : null}
          {idleEvidence.length > 0 ? (
            <div
              className="shrink-0 rounded-[10px] border border-warn/25 bg-warn/[0.06] px-3 py-2"
              aria-label={t("ports.idleEvidence.aria", { n: idleEvidence.length })}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10.5px] font-medium text-warn">
                  {t("ports.idleEvidence.title", { n: idleEvidence.length })}
                </span>
                <span className="text-[9.5px] text-ink-faint">{t("ports.idleEvidence.note")}</span>
              </div>
              <ul className="mt-1 space-y-0.5">
                {idleEvidence.map((it) => (
                  <li key={it.port}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(String(it.port));
                        setHighlightPort(it.port);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-0.5 py-0.5 text-left transition-colors hover:bg-chip-hover"
                    >
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink">
                        :{it.port}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink-dim">
                        {it.comm}
                        {it.pid != null ? (
                          <span className="ml-1.5 font-mono text-[10px] text-ink-faint">{it.pid}</span>
                        ) : null}
                        {it.projectLabel ? ` · ${it.projectLabel}` : ""}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        {it.tags.includes("idle_now") ? (
                          <span className="rounded-full bg-warn/15 px-1.5 py-px text-[9px] text-warn">
                            {t("ports.idleEvidence.idleNow")}
                          </span>
                        ) : null}
                        {it.tags.includes("orphan_suspect") ? (
                          <span className="rounded-full bg-danger/12 px-1.5 py-px text-[9px] text-danger">
                            {t("ports.idleEvidence.orphan")}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {/* TIME_WAIT：会占端口但没有任何进程持有——不渲染成「被占用」，也不给结束入口 */}
          {snapshot.timeWait ? (
            <p className="shrink-0 rounded-[10px] bg-chip px-3 py-[7px] text-[10.5px] leading-relaxed text-ink-dim">
              {t("ports.timeWait", {
                n: snapshot.timeWait,
                ports:
                  snapshot.timeWaitPorts.length > 0
                    ? t("ports.timeWaitPorts", {
                        ports:
                          snapshot.timeWaitPorts.slice(0, 8).join(" / ") +
                          (snapshot.timeWaitPorts.length > 8 ? " …" : ""),
                      })
                    : "",
              })}
            </p>
          ) : null}

          {filtered.length === 0 ? (
            entries.length === 0 ? (
              <EmptyState
                title={t("ports.emptyCleanTitle")}
                description={t("ports.emptyCleanNote")}
              />
            ) : (
              <EmptyState
                art="search"
                title={t("ports.noMatchTitle", { query })}
                description={t("ports.noMatchNote")}
                action={
                  <Btn
                    variant="ghost"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                  >
                    {t("ports.clearSearch")}
                  </Btn>
                }
              />
            )
          ) : (
            <>
              <div
                className={`${PORT_ROW_COLS} shrink-0 border-b border-hairline-soft px-2 pb-1.5 pt-1 text-[9.5px] text-ink-faint`}
              >
                <span>{t("ports.col.port")}</span>
                <span>{t("ports.col.exposure")}</span>
                <span>{t("ports.col.process")}</span>
                <span className={PORT_COL_PROJECT}>{t("ports.col.project")}</span>
                <span className="text-right">{t("ports.col.conns")}</span>
              </div>
              <ul ref={listRef}>
                {visible.map((e) => (
                  <PortRow
                    key={`${e.port}-${e.proto}`}
                    entry={e}
                    highlighted={highlightPort === e.port}
                    onOpenProcess={onOpenProcess}
                    onKill={onKill}
                  />
                ))}
              </ul>

              {!searching && folded.length > 0 ? (
                <div className="mt-2 border-t border-hairline-soft pt-2">
                  <button
                    type="button"
                    onClick={toggleFolded}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] text-ink-dim transition-colors hover:bg-chip hover:text-ink"
                  >
                    <ChevronRightIcon
                      size={11}
                      className={`shrink-0 text-ink-faint transition-transform ${showFolded ? "rotate-90" : ""}`}
                    />
                    {t("ports.folded", { n: folded.length })}
                    <span className="text-[10px] text-ink-faint">{t("ports.foldedNote")}</span>
                  </button>
                  {showFolded ? (
                    <ul>
                      {folded.map((e) => (
                        <PortRow
                          key={`${e.port}-${e.proto}`}
                          entry={e}
                          highlighted={highlightPort === e.port}
                          onOpenProcess={onOpenProcess}
                          onKill={onKill}
                        />
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <p className="mt-2 px-2 text-[9.5px] text-ink-faint">
                {t("ports.footer", {
                  ports: snapshot.entries.length,
                  watched: snapshot.entries.filter((e) => e.watched).length,
                  ms: snapshot.scanMs,
                  clock: formatClock(snapshot.at),
                })}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
