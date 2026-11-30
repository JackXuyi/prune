import type { ReactNode } from "react";

import type { NoParamKey } from "../../i18n/types";
import {
  ChipIcon,
  ExpandIcon,
  GearIcon,
  GlobeIcon,
  PortJackIcon,
  ScissorsIcon,
} from "../icons";
import type { SectionKey } from "./types";

export const SECTIONS: { key: SectionKey; labelKey: NoParamKey; icon: ReactNode }[] = [
  { key: "appearance", labelKey: "settings.group.appearance", icon: <GlobeIcon size={13} /> },
  { key: "system", labelKey: "settings.group.system", icon: <GearIcon size={13} /> },
  { key: "island", labelKey: "settings.island.title", icon: <ExpandIcon size={13} /> },
  { key: "hw", labelKey: "settings.hw.title", icon: <ChipIcon size={13} /> },
  { key: "probe", labelKey: "settings.nav.probe", icon: <PortJackIcon size={13} /> },
  { key: "about", labelKey: "settings.about.title", icon: <ScissorsIcon size={13} /> },
];