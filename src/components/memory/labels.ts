import type { I18n } from "../../i18n";
import type { WorkspaceSource } from "../../types/mem";

/** 工作区归属的置信度说明（UI 必须让用户知道这个路径是怎么来的） */
export function sourceLabel(s: WorkspaceSource, t: I18n["t"]): string {
  return s === "handle"
    ? t("memory.source.handle")
    : s === "label"
      ? t("memory.source.label")
      : t("memory.source.inherited");
}