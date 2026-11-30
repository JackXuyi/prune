export const SAVE_DEBOUNCE_MS = 400;

/** f26 硬件模块：UI 呈现顺序与文案键（键名即 settings.json 键） */
export const HW_SECTIONS = [
  { key: "hw.diskIo.enabled", titleKey: "settings.hw.diskIo.title", descKey: "settings.hw.diskIo.desc", enableKey: "settings.hw.diskIo.enable" },
  { key: "hw.smart.enabled", titleKey: "settings.hw.smart.title", descKey: "settings.hw.smart.desc", enableKey: "settings.hw.smart.enable" },
  { key: "hw.power.enabled", titleKey: "settings.hw.power.title", descKey: "settings.hw.power.desc", enableKey: "settings.hw.power.enable" },
  { key: "hw.cpuTemp.enabled", titleKey: "settings.hw.cpuTemp.title", descKey: "settings.hw.cpuTemp.desc", enableKey: "settings.hw.cpuTemp.enable" },
  { key: "net.publicIp.enabled", titleKey: "settings.hw.pubIp.title", descKey: "settings.hw.pubIp.desc", enableKey: "settings.hw.pubIp.enable" },
] as const;