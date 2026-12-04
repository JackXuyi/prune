import { useI18n } from "../../i18n/store";
import {
  localServiceEntries,
  portConflicts,
  type PortEntry,
  type PortSnapshot,
} from "../../types/net";

/**
 * W2/D-07 本地服务卡：关注层 ∪ 冲突的常驻读数。
 *
 * - 快照为空 → 「正在采集」，不留空栏；
 * - coverage.note → 显示原因，绝不显示 0；
 * - 行文案带 pid + 项目，点一下进端口页即可复核（≤2 次点击验收）。
 */
export function LocalServiceCard({
  ports,
  onOpenPort,
}: {
  ports: PortSnapshot | null;
  onOpenPort: (port: string) => void;
}) {
  const { t } = useI18n();

  if (!ports) {
    return (
      <div className="rounded-[11px] border border-hairline-soft bg-surface-raised px-3.5 py-2.5">
        <span className="text-[11px] font-medium tracking-wide text-ink-dim">
          {t("stats.localService.title")}
        </span>
        <p className="mt-1 text-[10.5px] text-ink-faint">{t("stats.localService.collecting")}</p>
      </div>
    );
  }

  const watched = ports.entries.filter((e) => e.watched);
  const conflicts = portConflicts(ports.entries);
  const conflictPorts = new Set(conflicts.map((c) => c.port));
  const rows = localServiceEntries(ports.entries);
  const shown = rows.slice(0, 4);
  const hasConflict = conflicts.length > 0;

  return (
    <div
      className={`rounded-[11px] border bg-surface-raised px-3.5 py-2.5 ${
        hasConflict ? "border-danger/35" : "border-hairline-soft"
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-medium tracking-wide text-ink-dim">
          {t("stats.localService.title")}
        </span>
        <span
          className={`font-mono text-[10.5px] tabular-nums ${
            hasConflict ? "text-danger" : "text-ink-dim"
          }`}
        >
          {t("stats.localService.summary", {
            watched: watched.length,
            conflicts: conflicts.length,
          })}
        </span>
      </div>

      {ports.coverage.note ? (
        <p className="mt-1 text-[10.5px] leading-relaxed text-warn">
          {t("stats.localService.unreadable", { note: ports.coverage.note })}
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-1 text-[10.5px] text-ink-faint">{t("stats.localService.empty")}</p>
      ) : (
        <ul className="mt-1 space-y-0.5">
          {shown.map((e) => (
            <li key={`${e.port}-${e.proto}`}>
              <button
                type="button"
                onClick={() => onOpenPort(String(e.port))}
                title={t("stats.localService.rowAria", {
                  port: e.port,
                  comm: primaryComm(e),
                })}
                className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-chip-hover"
              >
                <span
                  className={`shrink-0 font-mono text-[11px] tabular-nums ${
                    conflictPorts.has(e.port) ? "text-danger" : "text-ink"
                  }`}
                >
                  :{e.port}
                </span>
                <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink-dim">
                  {primaryComm(e)}
                  {primaryPid(e) != null ? (
                    <span className="ml-1.5 font-mono text-[10px] text-ink-faint">
                      {primaryPid(e)}
                    </span>
                  ) : null}
                  {e.listeners[0]?.projectLabel
                    ? ` · ${e.listeners[0].projectLabel}`
                    : ""}
                </span>
                {conflictPorts.has(e.port) ? (
                  <span className="shrink-0 rounded-full bg-danger/12 px-1.5 py-px text-[9px] font-medium text-danger">
                    {t("stats.localService.conflictMark")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
          {rows.length > shown.length ? (
            <li>
              <button
                type="button"
                onClick={() => onOpenPort("")}
                className="px-1 pt-0.5 text-[10px] text-ink-faint transition-colors hover:text-ink-dim"
              >
                {t("stats.localService.more", { n: rows.length - shown.length })}
              </button>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}

/** 主展示进程名（卡里只要一个名字） */
function primaryComm(e: PortEntry): string {
  const b = e.listeners.find((x) => x.pid != null) ?? e.listeners[0];
  return b?.comm || "—";
}

function primaryPid(e: PortEntry): number | null {
  return e.listeners.find((x) => x.pid != null)?.pid ?? null;
}
