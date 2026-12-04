import type { Dispatch, RefObject, SetStateAction } from "react";

import { useI18n } from "../../i18n/store";
import { formatBytes } from "../../lib/format";
import type { ArchiveProgress } from "../../types/disk";
import {
  BREAKER_BYTES,
  STAGE_KEY,
  dialogBody,
  type DialogState,
} from "./labels";

/** M30 归档 / 恢复 / 删除确认弹窗（含进度与熔断勾选） */
export function ArchiveDialog({
  dialog,
  dialogRef,
  busy,
  canceling,
  breakerOk,
  setBreakerOk,
  progress,
  pct,
  eta,
  setDialog,
  onDismiss,
  onCancelTask,
  onConfirm,
}: {
  dialog: DialogState;
  dialogRef: RefObject<HTMLDivElement | null>;
  busy: boolean;
  canceling: boolean;
  breakerOk: boolean;
  setBreakerOk: (v: boolean) => void;
  progress: ArchiveProgress | null;
  pct: number;
  eta: number | null;
  setDialog: Dispatch<SetStateAction<DialogState | null>>;
  onDismiss: () => void;
  onCancelTask: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const body = dialogBody(dialog, t);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-6">
      <div
        className="prune-fade-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => (busy ? undefined : onDismiss())}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={body.title}
        className="relative w-full max-w-sm rounded-xl border border-hairline bg-surface-overlay p-4 shadow-2xl"
      >
        <p className="text-[12.5px] font-medium text-ink">{body.title}</p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-ink-dim">{body.line}</p>
        {dialog.kind === "restore" && dialog.preview.conflict ? (
          <div className="mt-2 rounded-md border border-danger/30 bg-danger/[0.08] p-2">
            <p className="text-[10.5px] leading-relaxed text-danger">{t("disk.archive.conflict")}</p>
            <label className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-ink-dim">
              <input
                type="checkbox"
                checked={dialog.overwrite}
                onChange={(e) =>
                  setDialog({ ...dialog, overwrite: e.currentTarget.checked })
                }
              />
              {t("disk.archive.overwrite")}
            </label>
          </div>
        ) : null}
        {dialog.kind === "archive" && dialog.plan.bytes > BREAKER_BYTES ? (
          <div className="mt-2 rounded-md border border-warn/30 bg-warn/[0.08] p-2">
            <p className="text-[10.5px] leading-relaxed text-warn">{t("disk.archive.breakerNote")}</p>
            <label className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-ink-dim">
              <input
                type="checkbox"
                checked={breakerOk}
                onChange={(e) => setBreakerOk(e.currentTarget.checked)}
              />
              {t("disk.archive.breakerCheck")}
            </label>
          </div>
        ) : null}
        {busy ? (
          <div className="mt-2.5" aria-live="polite">
            <div className="flex items-baseline justify-between gap-2 text-[10px] text-ink-dim">
              <span>{t(progress ? STAGE_KEY[progress.stage] : "disk.archive.stagePlan")}</span>
              <span className="font-mono tabular-nums text-ink-faint">
                {progress && progress.totalBytes > 0
                  ? `${pct}% · ${t("disk.archive.progressLine", {
                      done: formatBytes(progress.doneBytes),
                      total: formatBytes(progress.totalBytes),
                    })}`
                  : t("disk.archive.measuring")}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/10">
              <div
                className={`h-full rounded-full bg-ink transition-[width] duration-200 ${
                  progress && progress.totalBytes > 0 ? "" : "animate-pulse opacity-40"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {eta != null ? (
              <p className="mt-1 font-mono text-[9.5px] tabular-nums text-ink-faint">
                {t("disk.archive.eta", { sec: eta })}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => (busy ? onCancelTask() : onDismiss())}
            disabled={canceling}
            className="rounded-ctl border border-hairline-soft px-2.5 py-1 text-[11px] text-ink-dim transition-colors hover:bg-chip disabled:opacity-40"
          >
            {busy
              ? canceling
                ? t("disk.archive.canceling")
                : t("disk.archive.cancelTask")
              : t("disk.archive.cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={
              busy ||
              (dialog.kind === "restore" && dialog.preview.conflict && !dialog.overwrite) ||
              (dialog.kind === "archive" && dialog.plan.bytes > BREAKER_BYTES && !breakerOk)
            }
            className="rounded-ctl bg-ink px-2.5 py-1 text-[11px] text-surface transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            {busy ? t("disk.archive.busy") : body.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
