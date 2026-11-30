import { useI18n } from "../../i18n/store";
import { ToggleRow, RuleLine } from "./kit";

export function ProbeSection({
  autoProbe,
  setAutoProbe,
}: {
  autoProbe: boolean;
  setAutoProbe: (v: boolean) => void;
}) {
  const { t } = useI18n();

  return (
    <section
      className="rounded-xl border border-hairline bg-surface-raised px-3 pb-2 pt-1.5"
      title={t("settings.portsProbe.standalone")}
    >
      <ToggleRow
        label={t("settings.portsProbe.rowLabel")}
        desc={t("settings.portsProbe.desc")}
        checked={autoProbe}
        onChange={setAutoProbe}
        ariaLabel={t("settings.portsProbe.enable")}
      />
      <RuleLine>{t("settings.portsProbe.rule")}</RuleLine>
    </section>
  );
}