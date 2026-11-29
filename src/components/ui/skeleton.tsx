/**
 * Skeleton —— shadcn 同构的加载占位（不引入 @radix / cva）。
 * 尺寸必须由调用方给定，匹配真实内容布局（ui-ux-pro-max / shadcn Skeleton 准则）。
 */
import type { HTMLAttributes } from "react";

export function Skeleton({
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-ctl bg-chip ${className}`}
      {...rest}
    />
  );
}

/** 列表/表常见的「左图标 + 两行字 + 右侧读数」骨架行 */
export function SkeletonRow({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 px-2 py-2 ${className}`}>
      <Skeleton className="size-3 shrink-0 rounded-[3px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-2.5 w-[55%]" />
        <Skeleton className="h-2 w-[38%]" />
      </div>
      <Skeleton className="h-2.5 w-10 shrink-0" />
    </div>
  );
}

/** 磁贴/卡片骨架：标题条 + 大读数 + 底注 */
export function SkeletonTile({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex h-full min-h-[104px] flex-col gap-2.5 rounded-card border border-hairline-soft bg-surface-raised px-4 py-[14px] ${className}`}
    >
      <div className="flex items-center gap-2">
        <Skeleton className="size-5 rounded-[6px]" />
        <Skeleton className="h-2.5 w-16" />
      </div>
      <Skeleton className="mt-1 h-6 w-24" />
      <Skeleton className="mt-auto h-2 w-[70%]" />
    </div>
  );
}
