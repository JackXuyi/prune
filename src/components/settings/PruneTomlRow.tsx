import { useState } from "react";

import { useI18n } from "../../i18n/store";
import { writeClipboard } from "../../lib/clipboard";
import { pruneTomlTemplate } from "../../lib/ipc";
import { CopyIcon } from "../icons";

/** W2/D-09 prune.toml 行：说明 + 「复制模板」。纪律（方案 §6.4）：
    Prune 永不写项目文件——模板进剪贴板，由用户自己落盘。 */
export function PruneTomlRow() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const copy = async () => {
    let template: string;
    try {
      template = await pruneTomlTemplate();
    } catch {
      setErr(t("settings.pruneToml.copyFailed", { err: "template" }));
      return;
    }
    const ok = await writeClipboard(template);
    if (ok) {
      setCopied(true);
      setErr(null);
      window.setTimeout(() => setCopied(false), 4000);
    } else {
      setErr(t("settings.pruneToml.copyFailed", { err: "clipboard" }));
    }
  };

  return (
    <div className="border-t border-hairline-soft">
      <div
        className="flex items-center justify-between gap-2.5 py-1"
        title={t("settings.pruneToml.desc")}
      >
        <span className="min-w-0 truncate text-[11.5px] text-ink">
          {t("settings.pruneToml.title")}
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          className="flex shrink-0 items-center gap-1 rounded-md bg-chip px-2.5 py-1 text-[10.5px] text-ink-dim transition-colors hover:bg-chip-hover hover:text-ink"
        >
          <CopyIcon size={11} />
          {t("settings.pruneToml.copyTemplate")}
        </button>
      </div>
      {copied ? (
        <p className="pb-1 text-[9.5px] leading-4 text-accent">{t("settings.pruneToml.copied")}</p>
      ) : null}
      {err ? <p className="pb-1 text-[9.5px] leading-4 text-danger">{err}</p> : null}
    </div>
  );
}