import type { I18n } from "../../i18n";
import { totalOf, type ProcMem } from "../../types/mem";

export function topByMem(processes: ProcMem[]): ProcMem | null {
  if (processes.length === 0) return null;
  let best: ProcMem | null = null;
  let bestBytes = -1;
  for (const p of processes) {
    const bytes = totalOf(p);
    if (bytes > bestBytes) {
      best = p;
      bestBytes = bytes;
    }
  }
  return bestBytes > 0 ? best : null;
}

export function topByCpu(processes: ProcMem[]): ProcMem | null {
  let best: ProcMem | null = null;
  let bestCpu = -1;
  for (const p of processes) {
    if (p.cpu == null || p.cpu <= 0) continue;
    if (p.cpu > bestCpu) {
      best = p;
      bestCpu = p.cpu;
    }
  }
  return best;
}

export function shortName(p: ProcMem): string {
  const raw = (p.family || p.name || "?").trim();
  return raw.length > 18 ? `${raw.slice(0, 17)}…` : raw;
}

export function cutEquivalence(totalBytes: number, t: I18n["t"]): string {
  const MOVIE = 4e9;
  const PHOTO = 3e6;
  if (totalBytes >= MOVIE) {
    return t("stats.scorecard.movies", { n: Math.max(1, Math.round(totalBytes / MOVIE)) });
  }
  return t("stats.scorecard.photos", { n: Math.max(1, Math.round(totalBytes / PHOTO)) });
}
