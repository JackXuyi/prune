import { useEffect, useState } from "react";

import { isTauri, swapRateReport } from "../../lib/ipc";
import type { SwapRateReport } from "../../types/mem";

export function useSwapRates(): SwapRateReport | null {
  const [report, setReport] = useState<SwapRateReport | null>(null);
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    const load = () =>
      swapRateReport(24)
        .then((r) => {
          if (alive) setReport(r);
        })
        .catch(() => {});
    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return report;
}