import { useEffect, useState } from "react";

import { useI18n } from "../../i18n/store";
import { getTheme, setTheme, subscribeTheme, type ThemeMode } from "../../lib/theme";
import { SegmentedControl } from "../SegmentedControl";

/** 三态主题分段控件（跟随系统 / 浅色 / 深色）。订阅模式变化，HMR 安全。 */
export function ThemeSegmented() {
  const { t } = useI18n();
  const [mode, setMode] = useState<ThemeMode>(() => getTheme());

  useEffect(() => subscribeTheme(setMode), []);

  return (
    <SegmentedControl
      value={mode}
      onChange={(next) => {
        setMode(next);
        setTheme(next);
      }}
      role="radiogroup"
      size="sm"
      ariaLabel={t("settings.theme.title")}
      items={[
        { key: "system", label: t("settings.theme.system") },
        { key: "light", label: t("settings.theme.light") },
        { key: "dark", label: t("settings.theme.dark") },
      ]}
    />
  );
}
