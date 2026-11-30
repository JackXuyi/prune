import { useI18n } from "../../i18n/store";
import { HW_SECTIONS } from "./constants";
import { ToggleRow } from "./kit";

export function HwSection({
  hwFlagsMap,
  setHwFlag,
}: {
  hwFlagsMap: Map<string, boolean> | null;
  setHwFlag: (key: string, v: boolean) => void;
}) {
  const { t } = useI18n();

  return (
    <section className="rounded-xl border border-hairline bg-surface-raised px-3 py-1.5">
      {hwFlagsMap == null ? (
        <p className="py-1 text-[11px] text-ink-faint">{t("settings.loading")}</p>
      ) : (
        HW_SECTIONS.map((s, i) => (
          <div
            key={s.key}
            className={i > 0 ? "border-t border-hairline-soft" : undefined}
          >
            <ToggleRow
              label={t(s.titleKey)}
              desc={t(s.descKey)}
              checked={hwFlagsMap.get(s.key) ?? true}
              onChange={(v) => setHwFlag(s.key, v)}
              ariaLabel={t(s.enableKey)}
            />
          </div>
        ))
      )}
    </section>
  );
}