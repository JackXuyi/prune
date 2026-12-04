import type { I18n } from "../../i18n";
import type { NoParamKey } from "../../i18n/types";
import { formatBytes } from "../../lib/format";
import type {
  ArchiveEntry,
  ArchivePlan,
  ArchiveStage,
  ConfigNote,
  ProjectTrend,
  ProjectVerdict,
  RestorePreview,
} from "../../types/disk";
import type { Tone } from "../primitives";

/** 与 prune-core PROJECT_STALE_DAYS 对齐：依赖 60 天没重装即「久未重装」 */
export const STALE_DAYS = 60;

export const VERDICT_META: Record<
  ProjectVerdict,
  { tone: Tone; labelKey: NoParamKey; tipKey: NoParamKey }
> = {
  zombie: {
    tone: "danger",
    labelKey: "disk.project.verdict.zombie",
    tipKey: "disk.project.verdict.zombieTip",
  },
  heavy: {
    tone: "warn",
    labelKey: "disk.project.verdict.heavy",
    tipKey: "disk.project.verdict.heavyTip",
  },
  stale: {
    tone: "warn",
    labelKey: "disk.project.verdict.stale",
    tipKey: "disk.project.verdict.staleTip",
  },
  healthy: {
    tone: "neutral",
    labelKey: "disk.project.verdict.healthy",
    tipKey: "disk.project.verdict.healthyTip",
  },
};

/** 进度阶段 → 文案 key（plan 阶段没有总量，走不确定态） */
export const STAGE_KEY: Record<ArchiveStage, NoParamKey> = {
  plan: "disk.archive.stagePlan",
  pack: "disk.archive.stagePack",
  verify: "disk.archive.stageVerify",
  trash: "disk.archive.stageTrash",
};

/** R8b 熔断阈值的前端镜像（真实闸门在 prune-core::archive::breaker_error，由字节定） */
export const BREAKER_BYTES = 20 * 1024 * 1024 * 1024;

/** 归档确认对话框的三态（f14：三个动作都必须先预览再确认） */
export type DialogState =
  | { kind: "archive"; plan: ArchivePlan }
  | { kind: "restore"; preview: RestorePreview; overwrite: boolean }
  | { kind: "delete"; entry: ArchiveEntry };

export function installLabel(days: number, t: I18n["t"]): string {
  if (days <= 0) return t("disk.project.installToday");
  if (days === 1) return t("disk.project.installYesterday");
  if (days < 30) return t("disk.project.installDays", { n: days });
  if (days < 365) return t("disk.project.installMonths", { n: Math.round(days / 30) });
  return t("disk.project.installYears", { n: (days / 365).toFixed(1) });
}

export function activityLabel(days: number | null, t: I18n["t"]): string {
  if (days == null) return t("disk.project.activityNone");
  if (days <= 0) return t("disk.project.activityToday");
  if (days === 1) return t("disk.project.activityYesterday");
  if (days < 30) return t("disk.project.activityDays", { n: days });
  if (days < 365) return t("disk.project.activityMonths", { n: Math.round(days / 30) });
  return t("disk.project.activityYears", { n: (days / 365).toFixed(1) });
}

/** delta 的语义色：涨 = 警示（磁盘只会越涨越贵），缩 = 强调色（好消息），其余灰 */
export function deltaTone(tr: ProjectTrend): "warn" | "accent" | "faint" {
  if (tr.deltaBytes == null || tr.deltaBytes === 0) return "faint";
  return tr.deltaBytes > 0 ? "warn" : "accent";
}

/** 两个 YYYY-MM-DD 之间的天数（同日 = 0）。解析失败按 1 算，不显示 0 天 */
export function daySpan(from: string, to: string): number {
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

/**
 * 口径纪律（W2/D-08 §5.3，测试在 Rust 侧、文案义务在这边）：
 * - `deltaBytes == null`（样本 < 2）→ 「数据不足（N 天）」，绝不显示 0；
 * - 首末间隔写实际天数——窗口是 30 天但只有 3 个采样日时，标签写「3 天」，
 *   不许写「30 天涨了 X」（那是在替缺失的日子作证）。
 */
export function trendDeltaLabel(tr: ProjectTrend, t: I18n["t"]): string {
  if (tr.deltaBytes == null || tr.first == null || tr.last == null) {
    return t("disk.project.trend.insufficient", { n: tr.samples });
  }
  const days = daySpan(tr.first.day, tr.last.day);
  const size = formatBytes(Math.abs(tr.deltaBytes));
  if (tr.deltaBytes > 0) return t("disk.project.trend.deltaUp", { days, size });
  if (tr.deltaBytes < 0) return t("disk.project.trend.deltaDown", { days, size });
  return t("disk.project.trend.deltaFlat", { days });
}

/** W2/D-09 配置事件 → 本地化文案（Rust 侧只存结构化事实，句子在这边拼） */
export function configNoteText(n: ConfigNote, t: I18n["t"]): string {
  const line = n.line != null ? String(n.line) : null;
  switch (n.kind) {
    case "syntax":
      return line != null
        ? t("disk.project.config.syntaxFallback", { file: n.file, line, detail: n.detail ?? "" })
        : t("disk.project.config.syntaxFallbackNoLine", { file: n.file, detail: n.detail ?? "" });
    case "value":
      return t("disk.project.config.valueFallback", { file: n.file, line: line ?? "", detail: n.detail ?? "" });
    case "path":
      return t("disk.project.config.pathSkipped", { file: n.file, detail: n.detail ?? "" });
    default:
      // ignored 单独聚合计数，不逐条铺开
      return "";
  }
}

export function dialogBody(
  d: DialogState,
  t: I18n["t"],
): { title: string; line: string; confirmText: string } {
  if (d.kind === "archive") {
    return {
      title: t("disk.archive.planTitle"),
      line: t("disk.archive.planLine", {
        files: d.plan.files,
        size: formatBytes(d.plan.bytes),
      }),
      confirmText: t("disk.archive.confirm"),
    };
  }
  if (d.kind === "restore") {
    return {
      title: t("disk.archive.restoreTitle"),
      line: t("disk.archive.restoreLine", {
        files: d.preview.files,
        size: formatBytes(d.preview.bytes),
        target: d.preview.target,
      }),
      confirmText: t("disk.archive.confirm"),
    };
  }
  return {
    title: t("disk.archive.deleteTitle"),
    line: t("disk.archive.deleteLine"),
    confirmText: t("disk.archive.confirm"),
  };
}
