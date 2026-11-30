import type { ReactNode } from "react";

/** 右内容区分区头（settings-sidebar-eul-mockup）：图标锚点 + 标题 + 一行右注口径 */
export function SectionHead({
  icon,
  title,
  note,
}: {
  icon: ReactNode;
  title: string;
  note?: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 px-0.5">
      <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md bg-chip text-ink-dim">
        {icon}
      </span>
      <span className="text-[13.5px] font-semibold text-ink">{title}</span>
      {note ? (
        <span className="min-w-0 truncate text-[9.5px] text-ink-faint">{note}</span>
      ) : null}
    </div>
  );
}