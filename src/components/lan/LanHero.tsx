import { useI18n } from "../../i18n/store";
import { formatClock } from "../../lib/format";
import { kindLabel, type LanSnapshot } from "../../types/lan";
import { DomainHeroShell } from "../DomainHeroShell";
import { HeroMetaPanel, HeroMetaRow } from "../HeroMetaPanel";
import { LegendDot, LegendRow } from "../LegendRow";
import { DotMatrix } from "../charts/DotMatrix";

/**
 * 局域网 Hero（eul 重设计 · ports-eul-mockup.html 局域网子页 ②）：
 * 设备点阵（一设备一点）+ 类型图例；右侧网段 / 扫描口径块。
 *
 * 点色：绿=本机 / 蓝=网关 / 黄=有入站连接 / 灰=其他在线 / 淡化=离线遗留。
 * 「扫描局域网」是本页唯一执行入口——进入分段绝不自动扫描（权限弹窗纪律）。
 */
export function LanHero({
  snapshot,
  scanning,
  onScan,
  tone = "net",
}: {
  snapshot: LanSnapshot;
  scanning: boolean;
  onScan: () => void;
  /** 域色：net = 端口页局域网子页（青）；device = 设备页（品红，页面主角） */
  tone?: "net" | "device";
}) {
  const { t, locale } = useI18n();
  const domainColor = tone === "device" ? "var(--color-domain-device)" : "var(--color-domain-net)";
  const devices = snapshot.devices;
  const self = devices.filter((d) => d.isSelf).length;
  const router = devices.filter((d) => d.isGateway).length;
  const inbound = devices.filter((d) => !d.isSelf && !d.isGateway && d.inbound.length > 0).length;
  const online = devices.filter((d) => d.online).length;
  const offline = devices.length - online;
  const otherOnline = Math.max(0, online - self - router - inbound);

  const dots = devices.map((d) => ({
    tone: (d.isSelf
      ? "accent"
      : d.isGateway
        ? "info"
        : d.inbound.length > 0
          ? "warn"
          : "neutral") as "accent" | "info" | "warn" | "neutral",
    dim: !d.online,
    title: `${d.ip} · ${d.hostname ?? d.vendor ?? kindLabel(d.kind, locale)}${
      d.isNew ? ` · ${t("lan.topo.legendNew")}` : ""
    }`,
  }));

  const scanMs = (snapshot.scanMs / 1000).toFixed(1);

  return (
    <DomainHeroShell domainColor={domainColor} height={128} title={t("lan.hero.tip")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-[25px] leading-none font-semibold tabular-nums text-ink">
            {online}
          </span>
          <span className="min-w-0 truncate text-[10px] text-ink-faint">
            {t("lan.hero.leadNote", {
              iface: snapshot.iface ?? "—",
              cidr: snapshot.cidr ?? "—",
            })}
          </span>
        </div>
        <DotMatrix
          className="mt-2.5"
          dot={7}
          gap={5}
          max={48}
          ariaLabel={t("lan.hero.dotAria", { self, router, inbound, online: otherOnline, offline })}
          items={dots}
        />
        <LegendRow>
          <LegendDot swatch="var(--color-accent)" label={t("lan.hero.legendSelf")} value={self} />
          <LegendDot swatch="var(--color-info)" label={t("lan.hero.legendRouter")} value={router} />
          <LegendDot swatch="var(--color-warn)" label={t("lan.hero.legendInbound")} value={inbound} />
          <LegendDot swatch="var(--color-chip)" label={t("lan.hero.legendOnline")} value={otherOnline} />
          <LegendDot swatch="var(--color-hatch)" label={t("lan.hero.legendOffline")} value={offline} />
        </LegendRow>
      </div>

      {/* 网段 / 扫描口径块 + 唯一执行入口 */}
      <HeroMetaPanel
        width={176}
        action={{
          label: scanning ? t("common.progress.scanning") : t("lan.scan"),
          busy: scanning,
          onClick: onScan,
          title: t("lan.hero.scanTip"),
        }}
      >
        <HeroMetaRow
          label={t("lan.hero.iface")}
          value={
            snapshot.iface ? `${snapshot.iface}${snapshot.cidr ? ` · ${snapshot.cidr}` : ""}` : "—"
          }
        />
        <HeroMetaRow
          label={t("lan.hero.lastScan")}
          value={`${formatClock(snapshot.at)} · ${scanMs}s`}
        />
        <HeroMetaRow
          label={t("lan.hero.method")}
          value={snapshot.scanned > 0 ? t("lan.hero.methodBoth") : t("lan.hero.methodNeighbors")}
          mono={false}
        />
      </HeroMetaPanel>
    </DomainHeroShell>
  );
}
