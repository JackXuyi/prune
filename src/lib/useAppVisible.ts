import { useEffect, useRef } from "react";

import { getCurrentWindow } from "@tauri-apps/api/window";

import { isTauri } from "./ipc";

/**
 * App / 窗口重新展示时触发回调。
 *
 * 与 tab 内 `setActive` 门控正交：后者管「省电采样」，本 hook 管
 * 「醒过来补一拍」。短暂切出不刷；连续抖动合并成一次。
 *
 * 触发源：
 * - `document.visibilitychange`（hidden → visible）——主路径
 * - Tauri `onFocusChanged(true)`——补强（部分场景 visibility 不变）
 */
export interface AppVisibleOptions {
  /** 隐藏多久才算「真的离开过」，默认 15s */
  minHiddenMs?: number;
  /** 两次触发最短间隔，默认 5s（防 Alt-Tab 抖动） */
  minIntervalMs?: number;
}

const DEFAULT_MIN_HIDDEN_MS = 15_000;
const DEFAULT_MIN_INTERVAL_MS = 5_000;

export function useAppVisible(
  onVisible: () => void,
  options: AppVisibleOptions = {},
): void {
  const minHiddenMs = options.minHiddenMs ?? DEFAULT_MIN_HIDDEN_MS;
  const minIntervalMs = options.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
  const cbRef = useRef(onVisible);
  cbRef.current = onVisible;

  useEffect(() => {
    let hiddenAt: number | null =
      typeof document !== "undefined" && document.visibilityState === "hidden"
        ? Date.now()
        : null;
    let lastFireAt = 0;
    let debounceTimer: number | null = null;

    const tryFire = () => {
      const now = Date.now();
      // 从未离开过（冷启动 focus 噪声）→ 不刷
      if (hiddenAt == null) return;
      if (lastFireAt > 0 && now - lastFireAt < minIntervalMs) return;
      const hiddenFor = now - hiddenAt;
      if (hiddenFor < minHiddenMs) {
        // 短暂切出：清标记，等下次真正离开
        hiddenAt = null;
        return;
      }
      hiddenAt = null;
      lastFireAt = now;
      cbRef.current();
    };

    const scheduleFire = () => {
      if (debounceTimer != null) window.clearTimeout(debounceTimer);
      // 短防抖：focus + visibility 可能同拍连发
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        tryFire();
      }, 120);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (hiddenAt == null) hiddenAt = Date.now();
        return;
      }
      scheduleFire();
    };

    document.addEventListener("visibilitychange", onVisibility);

    let unFocus: (() => void) | undefined;
    if (isTauri()) {
      void getCurrentWindow()
        .onFocusChanged(({ payload: focused }) => {
          if (!focused) {
            if (hiddenAt == null) hiddenAt = Date.now();
            return;
          }
          // 已可见才用 focus 补强；纯后台聚焦噪声忽略
          if (document.visibilityState === "visible") scheduleFire();
        })
        .then((un) => {
          unFocus = un;
        })
        .catch(() => {
          // 订阅失败只丢补强通道，visibilitychange 仍可用
        });
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (debounceTimer != null) window.clearTimeout(debounceTimer);
      unFocus?.();
    };
  }, [minHiddenMs, minIntervalMs]);
}
