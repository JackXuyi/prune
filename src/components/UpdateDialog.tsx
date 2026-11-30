/**
 * 主窗口内「检查更新」模态（docs/updater-plan.md）。
 *
 * 替代独立 `update` WebView：托盘 / 设置点检查更新 → Rust 亮主窗并 emit
 * `update://dialog` → 本组件开 overlay。四态与版式沿用原 UpdateWindow。
 *
 * 浏览器预览：`?updateDialog=1`（已是最新）/ `checking` / `available` / `error` /
 * `installing`。
 */
import { useCallback, useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";

import { Markdown } from "./Markdown";
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  RefreshIcon,
  ScissorsIcon,
  WarnTriangleIcon,
} from "./icons";
import { useI18n } from "../i18n/store";
import {
  DEV_UPDATE_AVAILABLE,
  DEV_UPDATE_CHECKING,
  DEV_UPDATE_DIALOG,
  DEV_UPDATE_ERROR,
} from "../lib/devFixture";
import { useDialogA11y } from "../lib/dialogA11y";
import {
  isTauri,
  updateCheckDialog,
  updateDialogData,
  updateInstall,
  type UpdateDialogPayload,
} from "../lib/ipc";

type Progress = { downloaded: number; total: number | null };

const EVENT_DIALOG = "update://dialog";
const EVENT_PROGRESS = "update://progress";
const EVENT_INSTALLED = "update://installed";

function fmt(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const BTN = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-ctl px-4 text-[12px] font-medium";
const BTN_SECONDARY = `${BTN} border border-hairline-soft text-ink-dim transition-colors hover:border-hairline hover:text-ink`;
const BTN_PRIMARY = `${BTN} bg-accent font-semibold text-accent-ink transition-opacity hover:opacity-90`;

function devPayload(): UpdateDialogPayload {
  const params = new URLSearchParams(window.location.search);
  const state = params.get("updateDialog");
  if (state === "checking" || params.get("checking") === "1") {
    return DEV_UPDATE_CHECKING as UpdateDialogPayload;
  }
  switch (state) {
    case "available":
    case "installing":
      return DEV_UPDATE_AVAILABLE as UpdateDialogPayload;
    case "error":
      return DEV_UPDATE_ERROR as UpdateDialogPayload;
    default:
      return DEV_UPDATE_DIALOG as UpdateDialogPayload;
  }
}

function shouldOpenDev(): boolean {
  if (isTauri()) return false;
  const v = new URLSearchParams(window.location.search).get("updateDialog");
  return v !== null && v !== "0" && v !== "false";
}

function VersionFlow({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="font-mono text-[14px] font-medium text-ink-faint">v{from}</span>
      <svg
        width="18"
        height="10"
        viewBox="0 0 24 12"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-ink-faint"
        aria-hidden="true"
      >
        <path d="M2 6h18m0 0-5-5m5 5-5 5" />
      </svg>
      <span className="whitespace-nowrap font-mono text-[26px] font-semibold tabular-nums text-current">
        <span className="mr-1 font-mono text-[12px] font-medium text-ink-faint">v</span>
        {to}
      </span>
    </div>
  );
}

export function UpdateDialog() {
  const { t } = useI18n();
  const [open, setOpen] = useState(shouldOpenDev);
  const [payload, setPayload] = useState<UpdateDialogPayload | null>(
    shouldOpenDev() ? devPayload() : null,
  );
  const [installing, setInstalling] = useState(
    !isTauri() && new URLSearchParams(window.location.search).get("updateDialog") === "installing",
  );
  const [progress, setProgress] = useState<Progress | null>(
    installing ? { downloaded: 16_400_000, total: 38_200_000 } : null,
  );
  const [done, setDone] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const dialogRef = useDialogA11y<HTMLDivElement>(open);

  const pull = useCallback(() => {
    if (!isTauri()) return;
    void updateDialogData()
      .then(setPayload)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    const unlisteners: Array<() => void> = [];
    void listen(EVENT_DIALOG, () => {
      setOpen(true);
      pull();
    }).then((u) => unlisteners.push(u));
    void listen<Progress>(EVENT_PROGRESS, (e) => setProgress(e.payload)).then((u) =>
      unlisteners.push(u),
    );
    void listen(EVENT_INSTALLED, () => {
      setInstalling(false);
      setDone(true);
    }).then((u) => unlisteners.push(u));
    return () => unlisteners.forEach((u) => u());
  }, [pull]);

  const resetInstallState = useCallback(() => {
    setInstalling(false);
    setDone(false);
    setInstallError(null);
    setProgress(null);
  }, []);

  const close = useCallback(() => {
    resetInstallState();
    setPayload(isTauri() ? { status: "checking" } : shouldOpenDev() ? devPayload() : null);
    setOpen(false);
  }, [resetInstallState]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !installing) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, installing]);

  const install = useCallback(async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      await updateInstall();
    } catch (e) {
      setInstalling(false);
      setInstallError(String(e));
    }
  }, []);

  const retry = useCallback(() => {
    resetInstallState();
    if (isTauri()) {
      void updateCheckDialog().catch(() => {});
    } else {
      setPayload(devPayload());
    }
  }, [resetInstallState]);

  if (!open) return null;

  const available = payload?.status === "available" ? payload.data : null;
  const upToDate = payload?.status === "upToDate" ? payload.data : null;
  const errorData = payload?.status === "error" ? payload.data : null;
  const isChecking = payload === null || payload.status === "checking";
  const isAvailable = available !== null;
  const isError = errorData !== null;

  const tone: "info" | "accent" | "danger" =
    isError || installError ? "danger" : isChecking ? "info" : isAvailable || done ? "accent" : "info";
  const toneText = { info: "text-info", accent: "text-accent", danger: "text-danger" }[tone];
  const toneChip = {
    info: "bg-info/15 text-info",
    accent: "bg-accent/15 text-accent",
    danger: "bg-danger/15 text-danger",
  }[tone];

  const stateline = done
    ? t("update.done")
    : installing
      ? t("update.downloading")
      : isChecking
        ? t("update.titleChecking")
        : isError
          ? t("update.titleError")
          : isAvailable
            ? t("update.titleAvailable")
            : t("update.titleUpToDate");

  const badge = installing
    ? progress?.total
      ? t("update.pkgSize", { size: fmt(progress.total) })
      : null
    : isAvailable
      ? t("update.stateUpdatable")
      : null;

  const cal = isChecking
    ? t("update.checkHint")
    : isError || installError
      ? t("update.noImpact")
      : installing
        ? t("update.autoRestart")
        : isAvailable && available?.date
          ? t("update.releasedOn", { d: available.date.slice(0, 10) })
          : null;

  const notesMd = available?.notesMd ?? upToDate?.notesMd ?? null;
  const errMessage = installError ?? errorData?.message ?? null;

  const topIco =
    isChecking ? (
      <RefreshIcon size={13} className="animate-spin" />
    ) : isError || installError ? (
      <WarnTriangleIcon size={13} />
    ) : isAvailable || done ? (
      <DownloadIcon size={13} />
    ) : (
      <CheckIcon size={13} />
    );

  const footer =
    done || installing ? null : isChecking ? (
      <button type="button" onClick={close} className={BTN_SECONDARY}>
        {t("update.later")}
      </button>
    ) : isAvailable ? (
      <>
        <button type="button" onClick={close} className={BTN_SECONDARY}>
          {t("update.later")}
        </button>
        <button type="button" onClick={() => void install()} className={BTN_PRIMARY}>
          <DownloadIcon size={13} />
          {t("update.installNow")}
        </button>
      </>
    ) : isError ? (
      <>
        <button type="button" onClick={retry} className={BTN_SECONDARY}>
          <RefreshIcon size={13} />
          {t("update.retry")}
        </button>
        <button type="button" onClick={close} className={BTN_PRIMARY}>
          {t("update.close")}
        </button>
      </>
    ) : (
      <button type="button" onClick={close} className={BTN_PRIMARY}>
        {t("update.close")}
      </button>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div
        className="prune-fade-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!installing) close();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!installing) close();
        }}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("update.dialogTitle")}
        className="relative flex max-h-[min(600px,calc(100vh-48px))] w-full max-w-[560px] flex-col overflow-hidden overscroll-contain rounded-[14px] border border-hairline bg-overlay shadow-float"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-[46px] shrink-0 items-center gap-2.5 border-b border-hairline-soft px-3.5">
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${toneChip}`}>
            {topIco}
          </span>
          <span className="text-[12.5px] font-medium text-ink-dim">{t("update.dialogTitle")}</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={close}
            disabled={installing}
            aria-label={t("common.action.close")}
            className="grid h-6 w-6 place-items-center rounded-[7px] text-ink-faint transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
          >
            <CloseIcon size={12} />
          </button>
        </div>

        <div
          className={`mx-3.5 mt-3 flex h-[92px] shrink-0 items-center gap-4 rounded-[16px] border px-[22px] ${toneText}`}
          style={{
            borderColor: "color-mix(in srgb, currentColor 26%, transparent)",
            background:
              "linear-gradient(120deg, color-mix(in srgb, currentColor 8%, transparent), transparent 72%)",
          }}
        >
          {isChecking ? (
            <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
              <circle cx="28" cy="28" r="23" fill="none" stroke="var(--color-chip)" strokeWidth="4" />
              <circle
                cx="28"
                cy="28"
                r="23"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="54 90.5"
                transform="rotate(-90 28 28)"
                className="origin-center animate-spin"
                style={{ animationDuration: "1.1s" }}
              />
            </svg>
          ) : (
            <span
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-[14px] border border-hairline-soft bg-surface ${toneText}`}
            >
              <ScissorsIcon size={28} />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <b className="whitespace-nowrap text-[15px] font-semibold text-ink">{stateline}</b>
              {badge ? (
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${toneChip}`}>
                  {badge}
                </span>
              ) : null}
            </div>
            <div className="mt-2">
              {available ? (
                <VersionFlow from={available.currentVersion} to={available.version} />
              ) : upToDate ? (
                <span className="font-mono text-[22px] font-semibold tabular-nums text-ink">
                  <span className="mr-1 font-mono text-[12px] font-medium text-ink-faint">v</span>
                  {upToDate.currentVersion}
                </span>
              ) : null}
            </div>
          </div>

          {cal ? (
            <span className="hidden shrink-0 whitespace-nowrap text-[10px] text-ink-faint sm:inline">
              {cal}
            </span>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-1.5 pt-3.5">
          {errMessage ? (
            <div className="mt-1 rounded-card border border-danger/30 bg-danger/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <WarnTriangleIcon size={13} className="text-danger" />
                <b className="text-[12px] font-semibold text-danger">{t("update.titleError")}</b>
              </div>
              <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-ink-dim">
                {errMessage}
              </p>
            </div>
          ) : notesMd ? (
            <>
              <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                {t("update.releaseNotes")}
              </div>
              <Markdown source={notesMd} />
            </>
          ) : upToDate ? (
            <p className="mt-1 text-[12px] text-ink-faint">{t("update.noNotes")}</p>
          ) : null}
        </div>

        <div className="flex h-14 shrink-0 items-center gap-3.5 border-t border-hairline-soft pl-5 pr-3.5">
          {installing ? (
            <div className="flex min-w-0 flex-1 flex-col gap-1.5" title={t("update.progressTip")}>
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-ink-dim">{t("update.downloading")}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-ink-faint">
                  {progress?.total ? (
                    <>
                      <b className="mr-1.5 font-mono text-[12px] font-semibold text-accent">
                        {Math.min(100, Math.round((progress.downloaded / progress.total) * 100))}%
                      </b>
                      {fmt(progress.downloaded)} / {fmt(progress.total)}
                    </>
                  ) : (
                    fmt(progress?.downloaded ?? 0)
                  )}
                </span>
              </div>
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-200"
                  style={{
                    width: progress?.total
                      ? `${Math.min(100, (progress.downloaded / progress.total) * 100)}%`
                      : "30%",
                  }}
                />
              </div>
            </div>
          ) : (
            <span className="flex-1" />
          )}
          {installing && !done ? (
            <button type="button" disabled className={`${BTN_SECONDARY} opacity-55`}>
              {t("update.downloadingBtn")}
            </button>
          ) : (
            footer
          )}
        </div>
      </div>
    </div>
  );
}
