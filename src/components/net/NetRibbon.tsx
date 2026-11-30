import { useMemo } from "react";

import { formatBytes } from "../../lib/format";
import { useI18n } from "../../i18n/store";
import { useNetTotalStore } from "../../stores/netTotalStore";
import { formatSpeed, splitIfaces, type NetTotalStatus } from "../../types/net";
import { DownloadIcon, RouterIcon, UploadIcon } from "../icons";
import { RibbonChip, RibbonSeg, RibbonShell, RibbonValue } from "../Ribbon";

/**
 * 监测页速读条（ui-polish-v6 P1）：↓即时 · ↑即时 · 今日↓ · 今日↑ · 物理网卡数。
 * 全部非百分比 → RibbonChip，不套环；warmup/unavailable 读数一律「—」。
 */
export function NetRibbon() {
  const { t } = useI18n();
  const sample = useNetTotalStore((s) => s.sample);
  const status: NetTotalStatus = sample?.status ?? "warmup";
  const ready = status === "ok";
  const { physical } = useMemo(
    () => splitIfaces(sample?.ifaces ?? []),
    [sample?.ifaces],
  );
  const today = sample?.today ?? null;

  const tipWhy =
    status === "unavailable"
      ? t("net.unavailable", { why: sample?.note ?? t("net.unavailableFallback") })
      : status === "warmup"
        ? t("common.progress.sampling")
        : undefined;

  const dash = "—";

  return (
    <RibbonShell ariaLabel={t("net.monitor.ribbonAria")}>
      <RibbonSeg
        title={[t("net.down"), tipWhy ?? t("net.monitor.downTip")].filter(Boolean).join(" · ")}
      >
        <RibbonChip color="var(--color-domain-net)" icon={<DownloadIcon size={13} />} />
        {ready ? (
          <RibbonValue {...splitSpeedParts(sample!.downBps)} />
        ) : (
          <RibbonValue value={dash} />
        )}
      </RibbonSeg>

      <RibbonSeg
        title={[t("net.up"), tipWhy ?? t("net.monitor.upTip")].filter(Boolean).join(" · ")}
      >
        <RibbonChip color="var(--color-domain-net-up)" icon={<UploadIcon size={13} />} />
        {ready ? (
          <RibbonValue {...splitSpeedParts(sample!.upBps)} />
        ) : (
          <RibbonValue value={dash} />
        )}
      </RibbonSeg>

      <RibbonSeg title={t("net.agg.todayTitle")}>
        <RibbonChip color="var(--color-domain-net)" icon={<DownloadIcon size={12} />} />
        <RibbonValue value={today ? formatBytes(today.downBytes) : dash} />
      </RibbonSeg>

      <RibbonSeg title={t("net.agg.todayTitle")}>
        <RibbonChip color="var(--color-domain-net-up)" icon={<UploadIcon size={12} />} />
        <RibbonValue value={today ? formatBytes(today.upBytes) : dash} />
      </RibbonSeg>

      <RibbonSeg title={t("net.iface.hint")}>
        <RibbonChip color="var(--color-domain-net)" icon={<RouterIcon size={13} />} />
        <RibbonValue
          value={sample != null ? String(physical.length) : dash}
          unit={t("net.monitor.nicUnit")}
        />
      </RibbonSeg>
    </RibbonShell>
  );
}

function splitSpeedParts(bps: number): { value: string; unit: string } {
  const full = formatSpeed(bps);
  const m = full.match(/^([\d.]+)\s*(.*)$/);
  if (!m) return { value: full, unit: "" };
  return { value: m[1], unit: m[2] };
}
