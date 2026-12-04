import type { DiskSmart } from "../../types/hardware";

export type SmartStatus = DiskSmart["status"];

/**
 * SMART 最差态：failing > unsupported > verified。
 * DeviceRibbon / DeviceTiles 共用，避免两处归约分叉。
 */
export function smartWorstStatus(smart: DiskSmart[]): SmartStatus | null {
  if (smart.some((s) => s.status === "failing")) return "failing";
  if (smart.some((s) => s.status === "unsupported")) return "unsupported";
  if (smart.length > 0) return "verified";
  return null;
}
