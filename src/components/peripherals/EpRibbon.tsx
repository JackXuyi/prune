import { useI18n } from "../../i18n/store";
import type { EpSnapshot } from "../../types/peripheral";
import { DeviceIcon, HeadphonesIcon, UsbIcon } from "../icons";
import { RibbonChip, RibbonSeg, RibbonShell, RibbonValue } from "../Ribbon";
import { MiniGauge } from "../stats/MiniGauge";

/** 外设域色（与 rail「外设」导航项同源） */
export const EP_COLOR = "var(--color-domain-device)";

/**
 * 四段摘要：计数三段（芯片图标，不套环）+ 最低配件电量一段（全页唯一百分比位）。
 * 源从未成功采集 → —；采集成功但 0 台 → 如实显示 0（0 是真话，不是占位）。
 */
export function EpRibbon({ snapshot }: { snapshot: EpSnapshot }) {
  const { t } = useI18n();

  const btOk = snapshot.btAt != null;
  const usbOk = snapshot.usbAt != null;
  const audioOk = snapshot.audioAt != null;

  // 最低配件电量：分件电量取最低（IOPS 语义，与设备页「最低设备」同口径）
  const lowest = snapshot.bt.reduce<number | null>((lo, d) => {
    const parts = [d.batteryLeft, d.batteryRight, d.batteryCase].filter(
      (v): v is number => v != null,
    );
    const min = parts.length > 0 ? Math.min(...parts) : null;
    return min != null && (lo == null || min < lo) ? min : lo;
  }, null);

  return (
    <RibbonShell ariaLabel={t("peripherals.ribbonAria")}>
      <RibbonSeg title={t("peripherals.ribbonBtTitle")}>
        <RibbonChip color={EP_COLOR} icon={<HeadphonesIcon size={13} />} />
        {btOk ? (
          <RibbonValue value={String(snapshot.bt.length)} unit={t("peripherals.btUnit")} />
        ) : (
          <RibbonValue value="—" />
        )}
      </RibbonSeg>
      <RibbonSeg title={t("peripherals.ribbonUsbTitle")}>
        <RibbonChip color={EP_COLOR} icon={<UsbIcon size={13} />} />
        {usbOk ? (
          <RibbonValue value={String(snapshot.usb.length)} unit={t("peripherals.usbUnit")} />
        ) : (
          <RibbonValue value="—" />
        )}
      </RibbonSeg>
      <RibbonSeg title={t("peripherals.ribbonAudioTitle")}>
        <RibbonChip color={EP_COLOR} icon={<DeviceIcon size={13} />} />
        {audioOk ? (
          <RibbonValue value={String(snapshot.audio.length)} unit={t("peripherals.audioUnit")} />
        ) : (
          <RibbonValue value="—" />
        )}
      </RibbonSeg>
      <RibbonSeg title={t("peripherals.ribbonLowTitle")}>
        {lowest != null ? (
          <>
            <MiniGauge
              ratio={lowest / 100}
              color={lowest <= 20 ? "var(--color-warn)" : EP_COLOR}
              size={26}
              icon={<HeadphonesIcon size={12} />}
              ariaLabel={t("peripherals.ribbonLowTitle")}
            />
            <RibbonValue value={String(lowest)} unit="%" tone={lowest <= 20 ? "warn" : undefined} />
          </>
        ) : (
          <>
            <RibbonChip color="var(--color-ink-faint)" icon={<HeadphonesIcon size={13} />} />
            <RibbonValue value="—" unit={t("peripherals.ribbonLowEmpty")} />
          </>
        )}
      </RibbonSeg>
    </RibbonShell>
  );
}
