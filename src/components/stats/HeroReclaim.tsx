import { useI18n } from "../../i18n/store";
import { formatBytes } from "../../lib/format";
import { CountUp } from "../charts/CountUp";
import { RingGauge, type RingSegment } from "../charts/RingGauge";
import { heroDomainStyle } from "../DomainHeroShell";
import { Btn } from "../primitives";

/** Hero：环区+图例可点；右侧独立 CTA（D3 / D6） */
export function HeroReclaim({
  totals,
  segments,
  onDrill,
}: {
  totals: { reclaimable: number; deadweight: number; l2: number; l3: number; l4: number };
  segments: RingSegment[];
  onDrill: () => void;
}) {
  const { t } = useI18n();
  const isClean = totals.reclaimable <= 0;
  const preferReview = !isClean && totals.deadweight <= 0;
  const ctaLabel = isClean
    ? t("stats.hero.ctaDetail")
    : preferReview
      ? t("stats.hero.ctaReview")
      : t("stats.hero.ctaClean");
  const ctaTip = isClean
    ? t("stats.hero.cleanNote")
    : preferReview
      ? t("stats.hero.ctaReviewTip")
      : t("stats.hero.ctaCleanTip");
  const l4Tip = t("stats.hero.l4Tip", { size: formatBytes(totals.l4) });
  const max = tierMax(totals);

  return (
    <div
      className="mt-1 grid min-h-[108px] w-full grid-cols-[104px_minmax(0,1fr)] items-center gap-3 rounded-hero border px-4 py-2.5 board-sm:min-h-[132px] board-sm:grid-cols-[120px_minmax(0,1fr)_auto] board-sm:gap-4 board-sm:px-5"
      style={heroDomainStyle("var(--color-accent)")}
      title={l4Tip}
    >
      <button
        type="button"
        onClick={onDrill}
        className="grid shrink-0 cursor-pointer place-items-center rounded-xl border-0 bg-transparent p-0 text-left"
        style={{ filter: "drop-shadow(0 0 16px color-mix(in srgb, var(--color-accent) 22%, transparent))" }}
        aria-label={t("stats.hero.aria", {
          total: formatBytes(totals.reclaimable),
          l1: formatBytes(totals.deadweight),
          l2: formatBytes(totals.l2),
          l3: formatBytes(totals.l3),
          l4: formatBytes(totals.l4),
        })}
      >
        <RingGauge segments={segments} size={112} stroke={8} gapDeg={2} className="prune-anim">
          <span className="flex flex-col items-center">
            <CountUp
              value={totals.reclaimable}
              format={formatBytes}
              className="font-mono text-[20px] leading-none font-semibold tabular-nums text-ink"
            />
            <span className="mt-1 text-[9.5px] text-ink-faint">
              {isClean ? t("stats.hero.cleanTitle") : t("stats.hero.reclaimable")}
            </span>
          </span>
        </RingGauge>
      </button>

      <button
        type="button"
        onClick={onDrill}
        className="min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left"
        title={t("stats.hero.title")}
      >
        {isClean ? (
          <div>
            <div className="text-[13px] font-medium text-ink">{t("stats.hero.cleanTitle")}</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-ink-faint">{t("stats.hero.cleanNote")}</p>
          </div>
        ) : (
          <>
            <div className="grid content-start gap-1.5">
              <TierRow
                lv="L1"
                label={t("stats.tier.l1")}
                value={formatBytes(totals.deadweight)}
                bytes={totals.deadweight}
                max={max}
                color="var(--color-accent)"
              />
              <TierRow
                lv="L2"
                label={t("stats.tier.l2")}
                value={formatBytes(totals.l2)}
                bytes={totals.l2}
                max={max}
                color="var(--color-info)"
              />
              <TierRow
                lv="L3"
                label={t("stats.tier.l3")}
                value={formatBytes(totals.l3)}
                bytes={totals.l3}
                max={max}
                color="var(--color-warn)"
              />
            </div>
            <p className="mt-2 text-[9.5px] leading-none text-ink-faint" title={l4Tip}>
              {t("stats.hero.noteShort")}
            </p>
          </>
        )}
      </button>

      <div className="col-span-2 flex flex-col items-stretch gap-1.5 board-sm:col-span-1 board-sm:min-w-[108px]">
        <Btn variant={isClean ? "ghost" : "primary"} onClick={onDrill} title={ctaTip}>
          {ctaLabel}
        </Btn>
        <span className="text-center text-[9.5px] leading-snug text-ink-faint">{ctaTip}</span>
      </div>
    </div>
  );
}

function tierMax(totals: { deadweight: number; l2: number; l3: number; l4: number }): number {
  return Math.max(totals.deadweight, totals.l2, totals.l3, totals.l4, 1);
}

function TierRow({
  lv,
  label,
  value,
  bytes,
  max,
  color,
}: {
  lv: string;
  label: string;
  value: string;
  bytes: number;
  max: number;
  color: string;
}) {
  const share = max > 0 ? Math.max(0.02, bytes / max) : 0;
  return (
    <span
      className="grid grid-cols-[8px_16px_minmax(0,1fr)_auto] items-center gap-2 board-sm:grid-cols-[8px_16px_minmax(0,110px)_auto]"
      title={label}
    >
      <i
        className="size-2 shrink-0 rounded-[2.5px]"
        style={{
          background: color,
          boxShadow: `0 0 6px color-mix(in srgb, ${color} 35%, transparent)`,
        }}
        aria-hidden
      />
      <span className="font-mono text-[9.5px] leading-none text-ink-faint">{lv}</span>
      <span className="hidden h-1 overflow-hidden rounded-full bg-chip board-sm:block">
        <i
          className="block h-full rounded-full"
          style={{
            width: `${share * 100}%`,
            background: `linear-gradient(90deg, color-mix(in srgb, ${color} 55%, transparent), color-mix(in srgb, ${color} 18%, transparent))`,
          }}
          aria-hidden
        />
      </span>
      <span className="shrink-0 text-right font-mono text-[12.5px] font-medium tabular-nums text-ink">
        {value}
      </span>
    </span>
  );
}
