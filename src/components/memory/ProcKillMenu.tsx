import { useEffect, useState } from "react";

import { useI18n } from "../../i18n/store";
import { killProcess } from "../../lib/ipc";
import { useMemStore } from "../../stores/memStore";
import { usePortStore } from "../../stores/portStore";

/** 右键「结束进程」的目标：哪个进程、菜单弹在哪 */
export type KillTarget = { pid: number; name: string; mem: string; x: number; y: number };

/**
 * 进程右键菜单：结束进程（SIGTERM）/ 强制结束（SIGKILL）。
 * 破坏性操作走两步确认——先选项、再确认，防误杀。SIGTERM 给应用优雅退出的机会，
 * 卡死的进程才需要 SIGKILL。执行成功后清空选中并刷新一轮采样。
 */
export function ProcKillMenu({ target, onClose }: { target: KillTarget; onClose: () => void }) {
  const [phase, setPhase] = useState<"idle" | "confirm" | "confirm-force">("idle");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useMemStore((s) => s.refresh);
  const select = useMemStore((s) => s.select);
  const refreshPorts = usePortStore((s) => s.refresh);
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 视口内收口，避免贴边弹出被裁掉
  const x = Math.min(target.x, window.innerWidth - 210);
  const y = Math.min(target.y, window.innerHeight - 140);

  const run = async (force: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      await killProcess(target.pid, force);
      select(null);
      await refresh();
      // 从端口 tab 结束进程后，端口必须重扫——否则用户会看到一个已死的 pid 还占着 3000
      await refreshPorts();
      onClose();
    } catch (e) {
      setErr(String(e));
      setBusy(false);
    }
  };

  return (
    <>
      {/* 全屏透明层：点任意处关闭，同时挡住下层的点击 */}
      <div className="fixed inset-0 z-40" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div
        className="fixed z-50 w-[196px] rounded-lg border border-hairline bg-surface-raised py-1 shadow-2xl shadow-black/50"
        style={{ left: x, top: y }}
      >
        {phase === "idle" ? (
          <>
            <MenuItem
              label={t("memory.kill.term")}
              hint={t("memory.kill.termHint")}
              onClick={() => setPhase("confirm")}
            />
            <MenuItem
              label={t("memory.kill.force")}
              hint={t("memory.kill.forceHint")}
              tone="danger"
              onClick={() => setPhase("confirm-force")}
            />
          </>
        ) : (
          <div className="px-3 py-1.5">
            <p className="text-[11px] leading-snug text-ink-dim">
              {phase === "confirm"
                ? t("memory.kill.confirmTerm", {
                    name: target.name,
                    pid: target.pid,
                    mem: target.mem,
                  })
                : t("memory.kill.confirmForce", {
                    name: target.name,
                    pid: target.pid,
                    mem: target.mem,
                  })}
            </p>
            <p className="mt-0.5 text-[10px] leading-snug text-ink-faint">
              {phase === "confirm" ? t("memory.kill.termNote") : t("memory.kill.forceNote")}
            </p>
            {err ? <p className="mt-1 text-[10px] leading-snug text-danger">{err}</p> : null}
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(phase === "confirm-force")}
                className="flex-1 rounded-md bg-danger/90 px-2 py-1 text-[10.5px] text-danger-ink transition-colors hover:bg-danger disabled:opacity-50"
              >
                {busy ? t("common.action.executing") : t("common.action.confirm")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => (err ? onClose() : setPhase("idle"))}
                className="flex-1 rounded-md border border-hairline px-2 py-1 text-[10.5px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink disabled:opacity-50"
              >
                {err ? t("common.action.close") : t("common.action.cancel")}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function MenuItem({
  label,
  hint,
  tone = "default",
  onClick,
}: {
  label: string;
  hint: string;
  tone?: "default" | "danger";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full flex-col items-start px-3 py-1.5 text-left transition-colors ${
        tone === "danger"
          ? "text-danger hover:bg-danger/[0.08]"
          : "text-ink hover:bg-chip-hover"
      }`}
    >
      <span className="text-[11.5px] leading-tight">{label}</span>
      <span className="text-[9.5px] leading-tight text-ink-faint">{hint}</span>
    </button>
  );
}