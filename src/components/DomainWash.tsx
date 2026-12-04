import { ChevronRightIcon } from "./icons";

/**
 * 可交互卡共用皮：顶缘域色洗光 + 底缘发丝线。
 * InfoTile（default）与 ResourceCard 同一套；compact 磁贴不画。
 */
export function DomainWash({ color }: { color: string }) {
  return (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${color} 6%, transparent), transparent 60%)`,
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${color} 40%, transparent) 30%, color-mix(in srgb, ${color} 40%, transparent) 70%, transparent)`,
        }}
      />
    </>
  );
}

/** 可下钻卡右上角 hint chevron；依赖父级 `group` + hover */
export function CardOpenChevron({ size = 11 }: { size?: number }) {
  return (
    <ChevronRightIcon
      size={size}
      className="shrink-0 text-ink-faint opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100"
    />
  );
}
