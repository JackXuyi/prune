import { useI18n } from "../../i18n/store";
import { formatClock } from "../../lib/format";
import type { PortSnapshot } from "../../types/net";
import { DomainHeroShell } from "../DomainHeroShell";
import { HeroMetaPanel, HeroMetaRow } from "../HeroMetaPanel";
import { LegendDot, LegendRow } from "../LegendRow";
import { DotMatrix } from "../charts/DotMatrix";

/**
 * 端口 Hero（eul 重设计 · ports-eul-mockup.html ②）：
 * 点阵图是主角（一端口一点），点色 琥珀=对外暴露 / 绿=关注 / 灰=其他。
 * 右侧是扫描口径块——「重新扫描」从隐形快捷键变成显性按钮（本页唯一执行入口）。
 */
export function PortsHero({
  snapshot,
  refreshing,
  onRescan,
}: {
  snapshot: PortSnapshot;
  refreshing: boolean;
  onRescan: () => void;
}) {
  const { t } = useI18n();
  const entries = snapshot.entries;
  const exposed = entries.filter((e) => e.exposure === "any").length;
  const watched = entries.filter((e) => e.watched).length;
  const other = Math.max(0, entries.length - exposed - watched);

  const dots = entries.map((e) => {
    const primary = e.listeners.find((b) => b.pid != null) ?? null;
    return {
      tone: (e.exposure === "any" ? "warn" : e.watched ? "accent" : "neutral") as
        | "warn"
        | "accent"
        | "neutral",
      title: `${e.port} · ${primary ? primary.comm : t("ports.row.kernelOwned")}`,
    };
  });

  return (
    <DomainHeroShell
      domainColor="var(--color-domain-port)"
      height={128}
      title={t("ports.hero.tip")}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-[25px] leading-none font-semibold tabular-nums text-ink">
            {entries.length}
          </span>
          <span className="min-w-0 truncate text-[10px] text-ink-faint">
            {t("ports.hero.leadNote")}
          </span>
        </div>
        <DotMatrix
          className="mt-2.5"
          dot={7}
          gap={5}
          max={48}
          ariaLabel={t("ports.hero.dotAria", { exposed, watched, other })}
          items={dots}
        />
        <LegendRow>
          <LegendDot swatch="var(--color-warn)" label={t("ports.hero.legendExposed")} value={exposed} />
          <LegendDot swatch="var(--color-accent)" label={t("ports.hero.legendWatched")} value={watched} />
          <LegendDot swatch="var(--color-hatch)" label={t("ports.hero.legendOther")} value={other} />
        </LegendRow>
      </div>

      {/* 扫描口径块：何时 / 耗时 / 归属 —— 重扫是显性入口（原 ⌘R 只在快捷键里） */}
      <HeroMetaPanel
        width={168}
        action={{
          label: refreshing ? t("common.progress.scanning") : t("ports.hero.rescan"),
          busy: refreshing,
          onClick: onRescan,
        }}
      >
        <HeroMetaRow label={t("ports.hero.scanAt")} value={formatClock(snapshot.at)} />
        <HeroMetaRow label={t("ports.hero.scanMs")} value={`${snapshot.scanMs} ms`} />
        <HeroMetaRow
          label={t("ports.hero.attribution")}
          value={`${snapshot.coverage.attributed} / ${snapshot.coverage.listenTotal}`}
        />
      </HeroMetaPanel>
    </DomainHeroShell>
  );
}
