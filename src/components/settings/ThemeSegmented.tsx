import { useEffect, useState } from "react";

import { useI18n } from "../../i18n/store";
import { getTheme, setTheme, subscribeTheme, type ThemeMode } from "../../lib/theme";

/** 三态主题分段控件（跟随系统 / 浅色 / 深色）。订阅模式变化，HMR 安全。 */
export function ThemeSegmented() {
  const { t } = useI18n();
  const [mode, setMode] = useState<ThemeMode>(() => getTheme());

  useEffect(() => subscribeTheme(setMode), []);

  const items: { key: ThemeMode; label: string }[] = [
    { key: "system", label: t("settings.theme.system") },
    { key: "light", label: t("settings.theme.light") },
    { key: "dark", label: t("settings.theme.dark") },
  ];
  return (
    <div
      role="radiogroup"
      aria-label={t("settings.theme.title")}
      className="flex shrink-0 rounded-full bg-chip p-0.5"
    >
      {items.map((it) => {
        const active = mode === it.key;
        return (
          <button
            key={it.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setMode(it.key);
              setTheme(it.key);
            }}
            className={`rounded-full px-2.5 py-1 text-[10.5px] transition-colors ${
              active ? "bg-chip-hover font-medium text-ink" : "text-ink-faint hover:text-ink-dim"
            }`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}