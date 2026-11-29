/**
 * Alert —— 内联错误 / 提示条（shadcn Alert 同构，无 Radix 依赖）。
 * 持久错误不自动消失：带重试 / 忽略动作，符合 UX 「Persistent Error Messages」。
 */
import type { ReactNode } from "react";

import { useI18n } from "../../i18n/store";

type AlertTone = "danger" | "warn" | "info";

const toneClass: Record<AlertTone, string> = {
  danger: "border-danger/25 bg-danger/10 text-danger",
  warn: "border-warn/25 bg-warn/[0.07] text-warn",
  info: "border-info/25 bg-info/10 text-info",
};

export function Alert({
  tone = "danger",
  title,
  children,
  onRetry,
  onDismiss,
  className = "",
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[11px] leading-relaxed ${toneClass[tone]} ${className}`}
    >
      <AlertIcon tone={tone} />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>
      </div>
      {onRetry || onDismiss ? (
        <div className="flex shrink-0 items-center gap-1">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="cursor-pointer rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors hover:bg-chip-hover"
            >
              {t("common.action.retry")}
            </button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              className="cursor-pointer rounded px-1.5 py-0.5 text-[10.5px] opacity-70 transition-colors hover:bg-chip-hover hover:opacity-100"
            >
              {t("common.action.dismiss")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function AlertIcon({ tone }: { tone: AlertTone }) {
  if (tone === "info") {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="mt-0.5 shrink-0">
        <circle cx="6" cy="6" r="4.6" stroke="currentColor" strokeWidth="1.1" />
        <path d="M6 5.3v3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="6" cy="3.6" r="0.65" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="mt-0.5 shrink-0">
      <path d="M6 1.6 L11 10.4 H1 Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M6 4.7 v2.4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="6" cy="9" r="0.6" fill="currentColor" />
    </svg>
  );
}
