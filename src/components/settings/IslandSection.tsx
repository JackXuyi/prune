import { ActivityIcon } from "../icons";
import { SettingsGroup, Slider, StatusDot, Switch, ToggleRow, RuleLine } from "./kit";
import { useI18n } from "../../i18n/store";
import type { IslandSettings, IslandStatus } from "./types";

export function IslandSection({
  cfg,
  status,
  disabled,
  update,
}: {
  cfg: IslandSettings;
  status: IslandStatus | null;
  disabled: boolean;
  update: (patch: Partial<IslandSettings>) => void;
}) {
  const { t } = useI18n();

  return (
    <>
      {/* 无头卡：主开关 + 三条提报通道（说明全降级 tooltip，行自带标签） */}
      <section
        className="rounded-xl border border-hairline bg-surface-raised px-3 py-1.5"
        title={t("settings.island.desc")}
      >
        {/* 主开关行：可用性点徽来自 island_status（刘海实测尺寸）。
            无刘海机型徽标变 warn，其余不动——诚实口径 */}
        <div className="flex items-center justify-between gap-2.5 py-1">
          <span className="text-[11.5px] text-ink">{t("settings.group.mainRow")}</span>
          <span className="flex shrink-0 items-center gap-2">
            {status && !status.available ? (
              <StatusDot
                tone="warn"
                title={t("settings.island.noNotchHint")}
              >
                {t("settings.island.noNotch")}
              </StatusDot>
            ) : status?.available ? (
              <StatusDot title={t("settings.island.notchHint")}>
                {t("settings.island.ready")} · {t("settings.island.notchSize", {
                  w: Math.round(status.notchW),
                  h: Math.round(status.notchH),
                })}
              </StatusDot>
            ) : null}
            <Switch
              checked={cfg.enabled}
              onChange={(v) => update({ enabled: v })}
              label={t("settings.island.enable")}
            />
          </span>
        </div>
        <div className={disabled ? "transition-opacity opacity-40" : "transition-opacity"}>
          <ToggleRow
            label={t("settings.portGuard.title")}
            desc={t("settings.portGuard.desc")}
            checked={cfg.portGuard}
            onChange={(v) => update({ portGuard: v })}
            ariaLabel={t("settings.portGuard.enable")}
            dim={disabled}
          />
          <ToggleRow
            label={t("settings.lanWatch.title")}
            desc={t("settings.lanWatch.desc")}
            checked={cfg.lanWatch}
            onChange={(v) => update({ lanWatch: v })}
            ariaLabel={t("settings.lanWatch.enable")}
            dim={disabled}
          />
          {/* F18 闲置 dev server 提报（实验功能，默认关）：路线图「冻结第五类事件」
              的 opt-in 通道——默认值翻转到 M-B 访谈判定通过后（f18 方案 §1 门禁） */}
          <ToggleRow
            label={t("settings.idleServer.title")}
            tag={t("settings.idleServer.tag")}
            desc={t("settings.idleServer.desc")}
            checked={cfg.idleServer}
            onChange={(v) => update({ idleServer: v })}
            ariaLabel={t("settings.idleServer.enable")}
            dim={disabled}
          />
        </div>
      </section>

      {/* 提报阈值：六条滑杆单行化，hint 进 tooltip；两条规则口径句在场。
          保留组头：六滑杆 + 两规则句需要子标题辅助扫读，右注 = 诚实口径 */}
      <SettingsGroup
        icon={<ActivityIcon size={13} />}
        title={t("settings.group.thresholds")}
        note={t("settings.group.thresholdsNote")}
      >
        <Slider
          label={t("settings.cpu.threshold")}
          hint={t("settings.cpu.thresholdHint")}
          value={cfg.cpuPct}
          min={60}
          max={100}
          step={1}
          suffix="%"
          disabled={disabled}
          onChange={(v) => update({ cpuPct: v })}
        />
        <Slider
          label={t("settings.cpu.window")}
          hint={t("settings.cpu.windowHint")}
          value={cfg.cpuSustainSec}
          min={10}
          max={600}
          step={10}
          suffix={t("common.unit.seconds")}
          disabled={disabled}
          onChange={(v) => update({ cpuSustainSec: v })}
        />
        <Slider
          label={t("settings.cpu.tolerance")}
          hint={t("settings.cpu.toleranceHint")}
          value={cfg.cpuTolerancePct}
          min={50}
          max={100}
          step={5}
          suffix="%"
          disabled={disabled}
          onChange={(v) => update({ cpuTolerancePct: v })}
        />
        <Slider
          label={t("settings.cpu.maxPerHour")}
          hint={t("settings.cpu.maxPerHourHint")}
          value={cfg.maxPerHour}
          min={1}
          max={30}
          step={1}
          suffix={t("common.unit.times")}
          disabled={disabled}
          onChange={(v) => update({ maxPerHour: v })}
        />
        <RuleLine>
          {t("settings.cpu.rule", {
            window: cfg.cpuSustainSec,
            tolerance: cfg.cpuTolerancePct,
            threshold: cfg.cpuPct,
            reset: Math.max(0, cfg.cpuPct - 10),
          })}
        </RuleLine>
        <Slider
          label={t("settings.mem.swapThreshold")}
          hint={t("settings.mem.swapHint")}
          value={cfg.swapPct}
          min={50}
          max={95}
          step={5}
          suffix="%"
          disabled={disabled}
          onChange={(v) => update({ swapPct: v })}
        />
        <Slider
          label={t("settings.mem.window")}
          hint={t("settings.mem.windowHint")}
          value={cfg.memSustainSec}
          min={10}
          max={300}
          step={5}
          suffix={t("common.unit.seconds")}
          disabled={disabled}
          onChange={(v) => update({ memSustainSec: v })}
        />
        <RuleLine>
          {t("settings.mem.rule", {
            swap: cfg.swapPct,
            window: cfg.memSustainSec,
            reset: Math.max(50, cfg.swapPct - 10),
          })}
        </RuleLine>
      </SettingsGroup>
    </>
  );
}