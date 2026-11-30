import type { ReactNode } from "react";

import { CellBar } from "../CellBar";
import { AppIcon } from "../AppIcon";
import {
  ChevronRightIcon,
  ChipIcon,
  DatabaseIcon,
  DownloadIcon,
  LinkIcon,
  MemoryCloudIcon,
  PortJackIcon,
  StackIcon,
} from "../icons";
import { useI18n } from "../../i18n/store";
import { formatBytes } from "../../lib/format";
import { isExact } from "../../types/mem";
import { formatSpeed, type NetSpeedSample } from "../../types/net";
import type { SortKey } from "../../types/appsort";
import { compactSpeed, cpuShort, PROC_WARN, type Row } from "./sort";

/**
 * 一张卡（eul 式）：应用图标 + 名称 + 三枚「图标 + 数字」小簇（进程 / 端口 / 连接）
 * + 2×2 指标网格（域色图标 + 比例条 + mono 读数）。
 *
 * 纪律：卡内零文字标签（口径全进 tooltip）；顶缘洗光与底缘发丝线跟随当前排序
 * 的域色（透镜），激活指标数值同色加粗——「现在按什么看」不用读字。
 */
export function ResourceCard({
  row,
  icon,
  onOpen,
  denom,
  netStatus,
  bundleReady,
  portsReady,
  lensKey,
  lensColor,
}: {
  row: Row;
  /** 真实图标（data URL）；缺省落字母徽标 */
  icon?: string;
  /** 缺省时卡片不可点（面板等只读场景） */
  onOpen?: () => void;
  denom: { mem: number; cpu: number; disk: number; down: number; procs: number };
  netStatus: NetSpeedSample["status"] | null;
  bundleReady: boolean;
  portsReady: boolean;
  /** 当前排序维度：对应指标高亮 */
  lensKey: SortKey;
  /** 当前排序的域色：洗光 / 底缘 / 激活读数 */
  lensColor: string;
}) {
  const { family, mem, cpu, procs, disk, ports, exposed, conns, net } = row;
  const exact = isExact(family);
  const { t } = useI18n();

  // 读数只放数字与短单位；「为什么是 —」进 tooltip（零文字纪律 + 假事实红线）
  const netText =
    netStatus == null || netStatus === "warmup" || netStatus === "unavailable"
      ? "—"
      : net == null
        ? "—"
        : // 双向合并为一个短串：/s 只留一个尾缀（`↓3.8k ↑120/s`），完整读数在 hover 里
          `↓${compactSpeed(net.downBps)} ↑${compactSpeed(net.upBps)}/s`;

  const netTitle =
    netStatus == null
      ? t("resources.netShort.notSampled")
      : netStatus === "warmup"
        ? t("resources.netShort.sampling")
        : netStatus === "unavailable"
          ? t("resources.netShort.unreadable")
          : net
            ? t("resources.mesh.netHintWith", {
                down: formatSpeed(net.downBps),
                up: formatSpeed(net.upBps),
              })
            : t("resources.mesh.netHint");

  const diskText = disk
    ? `${disk.partial ? "≥ " : ""}${formatBytes(disk.bytes)}`
    : // 首次进入还在批量测量：说「测量中…」而不是「—」（— 的含义是「没有 .app」）
      !bundleReady
      ? t("common.progress.measuring")
      : "—";

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={!onOpen}
      aria-label={onOpen ? t("resources.ariaOpen", { name: family.name }) : undefined}
      className="group relative col-span-1 flex w-full flex-col overflow-hidden rounded-card border border-hairline-soft bg-surface-raised px-3 pt-2 pb-2.5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-hairline hover:shadow-lg hover:shadow-black/10 disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:border-hairline-soft disabled:hover:shadow-none"
    >
      {/* 透镜：顶缘域色洗光 + 底缘发丝线（跟当前排序），与首页磁贴同一套皮 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${lensColor} 6%, transparent), transparent 60%)`,
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${lensColor} 40%, transparent) 30%, color-mix(in srgb, ${lensColor} 40%, transparent) 70%, transparent)`,
        }}
      />

      {/* w-full：WKWebView 里 button 作 flex 容器时交叉轴 stretch 不生效（同 DomainCard） */}
      <div className="relative flex w-full items-center gap-2">
        <AppIcon
          family={family.name}
          icon={icon}
          size={28}
          className="shrink-0 transition-transform group-hover:scale-[1.03]"
        />
        <span className="min-w-0 flex-1 truncate text-[12.5px] leading-tight text-ink">
          {family.name}
        </span>
        {/* 三枚小簇：图标 + 数字，零文字（进程标警色只是提示，tooltip 里有明文） */}
        <Cluster
          icon={<StackIcon size={10} />}
          value={String(procs)}
          tone={procs >= PROC_WARN ? "warn" : undefined}
          title={
            procs >= PROC_WARN
              ? t("resources.procsTitleWarn", { n: procs })
              : t("resources.procsTitle", { n: procs })
          }
        />
        <Cluster
          icon={<PortJackIcon size={10} />}
          value={portsReady ? String(ports.length) : "—"}
          dot={exposed > 0}
          title={portsReady ? t("resources.portsTip") : t("resources.portsUnscannedTip")}
        />
        <Cluster
          icon={<LinkIcon size={10} />}
          value={conns == null ? "—" : String(conns.established)}
          title={portsReady ? t("resources.connsTip") : t("resources.connsUnscannedTip")}
        />
        <ChevronRightIcon
          size={11}
          className="shrink-0 text-ink-faint opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100"
        />
      </div>

      {/* 指标区：窄卡单列四行（图标 + 条 + 读数）——2×2 在 240px 卡里会把条压成 20px，
          量感全失；单列让条始终有足够长度，卡片宽度自适应时也不用改布局 */}
      <div className="relative mt-2 grid w-full grid-cols-1 gap-y-[5px]">
        <MetricCell
          icon={<ChipIcon size={11} />}
          color="var(--color-domain-cpu)"
          label={t("resources.metric.cpu")}
          hint={t("resources.mesh.cpuHint")}
          value={cpuShort(cpu)}
          danger={cpu != null && cpu >= 100}
          active={lensKey === "cpu"}
          lensColor={lensColor}
          bar={
            <CellBar
              ratio={denom.cpu > 0 && cpu != null ? cpu / denom.cpu : 0}
              tone="cpu"
              show={denom.cpu > 0 && cpu != null}
            />
          }
        />
        <MetricCell
          icon={<MemoryCloudIcon size={11} />}
          color="var(--color-info)"
          label={t("resources.metric.mem")}
          hint={t("resources.mesh.memHint")}
          value={`${exact ? "" : "≈"}${formatBytes(mem)}`}
          active={lensKey === "mem"}
          lensColor={lensColor}
          bar={<CellBar ratio={denom.mem > 0 ? mem / denom.mem : 0} tone="info" show={denom.mem > 0} />}
        />
        <MetricCell
          icon={<DatabaseIcon size={11} />}
          color="var(--color-accent)"
          label={t("resources.metric.disk")}
          hint={t("resources.mesh.diskHint")}
          value={diskText}
          active={lensKey === "disk"}
          lensColor={lensColor}
          bar={
            <CellBar
              ratio={denom.disk > 0 && disk ? disk.bytes / denom.disk : 0}
              tone={disk?.partial ? "warn" : "neutral"}
              show={denom.disk > 0 && !!disk}
            />
          }
        />
        <MetricCell
          icon={<DownloadIcon size={11} />}
          color="var(--color-domain-net)"
          label={t("resources.metric.net")}
          hint={netTitle}
          value={netText}
          active={lensKey === "down"}
          lensColor={lensColor}
          bar={
            <CellBar
              ratio={denom.down > 0 && net ? net.downBps / denom.down : 0}
              tone="net"
              show={denom.down > 0 && !!net && net.downBps > 0}
            />
          }
        />
      </div>
    </button>
  );
}

/** 卡头小簇：域色淡图标 + mono 数字（语义全在图表与 tooltip 里，不占字） */
function Cluster({
  icon,
  value,
  title,
  tone,
  dot = false,
}: {
  icon: ReactNode;
  value: string;
  title: string;
  tone?: "warn";
  /** 对外暴露端口标记点（琥珀） */
  dot?: boolean;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1" title={title}>
      <span aria-hidden className="inline-flex text-ink-faint">
        {icon}
      </span>
      <span
        className={`font-mono text-[10px] tabular-nums ${
          tone === "warn" ? "text-warn" : "text-ink-dim"
        }`}
      >
        {value}
      </span>
      {dot ? <i aria-hidden className="size-[3px] rounded-full bg-warn" /> : null}
    </span>
  );
}

/**
 * 卡内一格指标：域色图标（语义）+ 比例条（量感）+ mono 读数（精度）。
 * 激活维度（当前排序）读数同色加粗——透镜一眼可辨；超 100% CPU 用 danger 覆盖。
 */
function MetricCell({
  icon,
  color,
  label,
  hint,
  value,
  bar,
  active = false,
  lensColor,
  danger = false,
}: {
  icon: ReactNode;
  color: string;
  /** 无障碍名（图标无文字，读屏需要） */
  label: string;
  hint: string;
  value: string;
  bar: ReactNode;
  active?: boolean;
  lensColor: string;
  danger?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5" title={`${label} · ${hint}`}>
      <span aria-hidden className="inline-flex shrink-0" style={{ color }}>
        {icon}
      </span>
      <span className="min-w-0 flex-1" aria-hidden>
        {bar}
      </span>
      <span
        aria-label={`${label}: ${value}`}
        className={`shrink-0 font-mono text-[10.5px] tabular-nums ${
          danger ? "text-danger" : active ? "font-semibold" : "text-ink-dim"
        }`}
        style={!danger && active ? { color: lensColor } : undefined}
      >
        {value}
      </span>
    </div>
  );
}

/** 条形基准的小图形（两根等比横条）：代替「XX 条形基准」五个字，口径留在 tooltip */
export function BenchGlyph() {
  return (
    <span aria-hidden className="flex h-[9px] w-[9px] flex-col justify-between">
      <i className="h-[2px] w-full rounded-full bg-current" />
      <i className="h-[2px] w-2/3 rounded-full bg-current" />
    </span>
  );
}