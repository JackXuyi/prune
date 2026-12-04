import type { ReactNode } from "react";

import { RefreshIcon } from "./icons";
import { Btn } from "./primitives";

/**
 * 域 Hero 右侧扫描 / 口径块（Storage / Ports / Lan 同构）。
 *
 * 上半由调用方组合（KV 行或自定义摘要），底部统一 ghost 重扫按钮 ——
 * 不再各写一份原生 `<button>`，focus / disabled / 圆角与全局 Btn 对齐。
 */

const WIDTH: Record<168 | 176, string> = {
  168: "w-[168px]",
  176: "w-[176px]",
};

export function HeroMetaPanel({
  width = 168,
  children,
  action,
}: {
  width?: 168 | 176;
  children: ReactNode;
  action?: {
    label: string;
    busy: boolean;
    onClick: () => void;
    title?: string;
  };
}) {
  return (
    <div className={`flex ${WIDTH[width]} shrink-0 flex-col gap-1.5`}>
      {children}
      {action ? (
        <Btn
          variant="ghost"
          size="sm"
          className="mt-0.5 w-full"
          icon={<RefreshIcon size={11} />}
          loading={action.busy}
          onClick={action.onClick}
          title={action.title}
        >
          {action.label}
        </Btn>
      ) : null}
    </div>
  );
}

/** 标签左 / mono 值右；`mono={false}` 用于非数值口径（如扫描方法文案） */
export function HeroMetaRow({
  label,
  value,
  mono = true,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between text-[9.5px] text-ink-faint">
      <span className="shrink-0">{label}</span>
      <b
        className={`min-w-0 truncate pl-2 font-medium text-ink-dim ${
          mono ? "font-mono text-[10.5px] tabular-nums" : "text-[10px]"
        }`}
      >
        {value}
      </b>
    </div>
  );
}
