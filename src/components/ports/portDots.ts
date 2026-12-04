import type { PortEntry } from "../../types/net";

export type PortDotTone = "warn" | "accent" | "neutral";

/** 点色：对外暴露 > 关注 > 其他 */
export function portDotTone(entry: Pick<PortEntry, "exposure" | "watched">): PortDotTone {
  if (entry.exposure === "any") return "warn";
  if (entry.watched) return "accent";
  return "neutral";
}

/** 端口点阵 items；title 由调用方定（Hero 与总览文案格式不同） */
export function portDotsFromEntries(
  entries: PortEntry[],
  titleOf: (entry: PortEntry) => string,
): { tone: PortDotTone; title: string }[] {
  return entries.map((e) => ({
    tone: portDotTone(e),
    title: titleOf(e),
  }));
}
