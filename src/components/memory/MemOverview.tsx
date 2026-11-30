import { LeakStrip } from "./LeakStrip";
import { MemHero } from "./MemHero";
import { MemRibbon } from "./MemRibbon";
import { MemTiles } from "./MemTiles";
import { VictimsBoard } from "./VictimsBoard";
import { SkeletonTile } from "../ui/skeleton";
import { useI18n } from "../../i18n/store";
import { useMemStore } from "../../stores/memStore";
import type { ProcMem } from "../../types/mem";
import { useSwapRates } from "./useSwapRates";

export function Overview({ onKillMenu }: { onKillMenu: (proc: ProcMem, x: number, y: number) => void }) {
  const snapshot = useMemStore((s) => s.snapshot);
  const swapRates = useSwapRates();
  const select = useMemStore((s) => s.select);
  const { t } = useI18n();
  if (!snapshot) {
    return (
      <div
        className="grid min-h-0 flex-1 grid-cols-2 gap-2.5 content-start"
        role="status"
        aria-busy
        aria-label={t("common.progress.sampling")}
      >
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <MemRibbon snapshot={snapshot} />
      <MemHero snapshot={snapshot} />
      <MemTiles snapshot={snapshot} swapRates={swapRates} />
      {/* 泄漏带：有命中或「无法判定」才出现，沉默即正常 */}
      <LeakStrip report={snapshot.leaks} onOpen={(pid) => select(pid)} />
      {/* 换出大户：thrash 缺口径（Windows）→ 整节不画 */}
      {snapshot.thrash != null ? (
        <VictimsBoard snapshot={snapshot} swapRates={swapRates} onKillMenu={onKillMenu} />
      ) : null}
      {!snapshot.deepAvailable ? (
        <p className="shrink-0 text-[10px] leading-relaxed text-warn">
          {t("memory.deepUnavailable")}
        </p>
      ) : null}
    </div>
  );
}