/**
 * 本机开机信息：挂载时拉一次 `bootAtSec`，此后每分钟用墙钟推算 uptime。
 * 不轮询 IPC——开机时刻进程内不变；读失败 → 两者均为 null（显示 —）。
 */
import { useEffect, useState } from "react";

import { hostBoot, isTauri } from "./ipc";

export function useHostBoot(): {
  bootAtSec: number | null;
  uptimeSec: number | null;
} {
  const [bootAtSec, setBootAtSec] = useState<number | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    void hostBoot()
      .then((info) => {
        if (!cancelled) setBootAtSec(info.bootAtSec);
      })
      .catch(() => {
        if (!cancelled) setBootAtSec(null);
      });
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const uptimeSec =
    bootAtSec != null ? Math.max(0, nowSec - bootAtSec) : null;

  return { bootAtSec, uptimeSec };
}
