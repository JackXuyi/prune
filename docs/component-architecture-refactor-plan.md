# 组件架构复用治理方案（Component Architecture Refactor）

> 状态：已实施（2026-11-30；tsc / check-design / check-i18n / build 绿；ProjectHealthCard 已于 2026-12-04 拆至 `src/components/projectHealth/`）  
> 日期：2026-11-30（ProjectHealth 追记 2026-12-04）  

> 来源：`component-architecture` + `frontend-design-extractor` 对当前仓的 review；`figma-generate-library` 仅作 Reuse/Wrap/Rebuild 决策透镜（本方案**不**改 Figma）  
> 关联：`docs/ui-redesign-v4-plan.md`（域色 / Quiet Cockpit）· `design-system/prune/MASTER.md` · `src/components/primitives.tsx`（UI v5 地基）· `src/components/Ribbon.tsx`

## 0. 一句话

**地基（atoms / Ribbon / tokens）已经够用；要治的是 Board / Window 级上帝组件与三套进度条 tone 词汇表。**  
本方案只动**文件边界与组合方式**，不改产品行为、不改公开 props 语义、不引入新 UI 库。

---

## 1. 诊断摘要

### 1.1 库存规模（2026-11-30 实测）

| 层级 | 代表 | 现状 |
|------|------|------|
| Tokens | `src/index.css` `@theme` + light/`island` | 语义完整，可复用 |
| Atoms | `primitives.tsx`（Badge/Meter/Card/Btn/PopMenu/Toast…） | 签名稳定，variant 用 union |
| Molecules | `Ribbon.tsx`、`settings/kit.tsx`、`charts/*` | 跨域复用已成立 |
| Organisms | `*Board` / `*Hero` / 域 `*Ribbon` | 多数已 Ribbon→Hero→内容；部分文件过肥 |
| Pages | `MainWindow` / `Island` / `MenuBarPanel` | 主窗仍内嵌整段内存子树 |

### 1.2 过肥文件（拆分优先级）

| 文件 | 行数 | 主要问题 |
|------|------|----------|
| `src/windows/MainWindow.tsx` | 1319 | 路由壳 + `FamilyList`/`FamilyRow`/`Overview`/`ProcessInspector`/`ProcKillMenu` 同文件 |
| `src/components/ReclaimBoard.tsx` | 1175 | 编排 + `TierCard`/`GroupPick` + `CleanDrawer` + 激活成绩单同文件 |
| `src/panels/Island.tsx` | 937 | 面板专用材质；**本波次不动**（island tokens 独立，防误并入 primitives） |
| `src/components/AppResourceGrid.tsx` | 835 | 排序透镜 + spotlight + `ResourceCard`/`MetricCell` 同文件 |
| `src/components/ProjectHealthCard.tsx` | 746 | 单卡承载趋势/配置注记/列表；可后置 |
| `src/components/SettingsBoard.tsx` | 724 | 已有 `settings/kit`；板面可按组切文件 |

### 1.3 进度条三件套（保留分离、统一 tone）

| 组件 | 输入 | 差异化职责（不得合并） |
|------|------|------------------------|
| `primitives.Meter` | `ratio` | 调用方已算好比例；不做「读不到」语义 |
| `charts/MeterBar` | `value/max` + thresholds | 空值不画填充；虚线刻度 |
| `CellBar` | `ratio` + `show` | 卡内 3px 轨；缺值留空轨 |

问题不在「三件太多」，而在 **tone 词汇表分叉**：

- `lib/statsReadout.Tone` = `accent|warn|danger|info|neutral`
- `primitives.Tone` = 上列 + `cpu|port`
- `CellBar.tone` = `neutral|accent|warn|danger|mem|cpu|net`（`mem`≈info，`net` 缺于 primitives）

### 1.4 已成立、禁止推倒重来的约定

1. Board 只组合，不写一次性样式（`primitives` 头注释）。  
2. Ribbon：壳在 `Ribbon.tsx`，域内容 Wrap 壳（Status / Mem / St / Ports / Lan / Device / Net / Peripherals）。  
3. 「环=占比」：百分比用 `MiniGauge`，速率/计数用 `RibbonChip`。  
4. 空值 ≠ 0；`—` 与隐藏的语义纪律。  
5. i18n / `check-design` / `check-i18n` 门禁；组件内禁止中文字面量。

---

## 2. 目标与非目标

### 2.1 目标

| # | 目标 | 可测信号 |
|---|------|----------|
| G1 | `MainWindow.tsx` ≤ ~650 行，只保留 tab 编排 / 顶栏 / 共享 kill 菜单挂载 | 内存子树迁入 `memory/` |
| G2 | `ReclaimBoard.tsx` ≤ ~450 行 orchestrator | 列表 / 抽屉 / 激活 UI 分文件 |
| G3 | `AppResourceGrid.tsx` ≤ ~400 行 orchestrator | Sort / Card / helpers 分文件 |
| G4 | 进度条 tone 单一词汇表；调用方零行为回归 | `tsc` + 设计门禁绿；视觉走查清单通过 |
| G5 | `SettingsBoard` 按组切分，kit 继续为唯一控件源 | 无新 Switch/Slider 私货 |

### 2.2 非目标（明确不做）

- 不引入 shadcn/MUI；不扩充 `ui/` 为完整组件库（本波只治复用边界）。  
- 不合并 Meter / MeterBar / CellBar。  
- 不改 Rust / IPC / store 契约。  
- 不动 `Island.tsx`、不重写 Figma（可另开「代码→Figma 对齐」议题）。  
- 不重命名对外导出符号（`AppResourceBoard`、`ReclaimBoard` 等）除非同 PR 内全仓改完且注明 breaking。  
- 不做「为原子而原子」：连贯的 40–80 行小组件不拆。

---

## 3. 设计决策

| # | 决策 | 说明 |
|---|------|------|
| D1 | **机械搬迁优先于逻辑重写** | 先 `mv` 同文件内函数到新文件并修正 import；行为字节级等价后再谈二次提炼 |
| D2 | **目录继续按域，不按 atomic 文件夹硬切** | 保持 `memory/`、`storage/`、`resources/`；atoms 仍集中在 `primitives` / `Ribbon` / `charts` / `settings/kit` |
| D3 | **Tone 统一到「语义档 + 域色档」一张表** | 以 `primitives.Tone` 为 UI 层权威；`statsReadout.Tone` 保持读数层子集（通过兼容映射）；CellBar 的 `mem`→`info`，`net`→新增 `net` 或映射 `info` 的域扩展——见 §5 Phase 0 |
| D4 | **新域页模板冻结** | `RibbonShell` → 条件带 → Hero → Tiles/List → sticky 操作栏（对齐 storage eul） |
| D5 | **Figma 透镜：Reuse / Wrap / Rebuild** | Tokens+atoms = Reuse；域 Ribbon = Wrap 壳；上帝 Board = Rebuild（先拆代码，再考虑设计稿） |
| D6 | **每 Phase 可独立合并** | 单 PR 一门禁集；禁止「五大 Phase 捆一个 PR」 |
| D7 | **Island / 面板材质隔离** | `--island-*` 与主窗 tokens 分轨；禁止为「复用」把岛控件抽进 `primitives` |

### 3.1 Tone 统一方案（Phase 0 详案）

**权威类型（UI 呈现层）** 落在 `primitives.tsx`（或抽 `src/lib/uiTone.ts` 若想避免 primitives↔stats 循环依赖）：

```ts
/** 语义档 + 域色档。读数层 statsReadout.Tone 是其子集。 */
export type UiTone =
  | "accent" | "warn" | "danger" | "info" | "neutral"
  | "cpu" | "port" | "net" | "device";
```

映射规则：

| 旧写法 | 新写法 | 备注 |
|--------|--------|------|
| CellBar `mem` | `info` | 内存域色即 info（v4 已定） |
| CellBar `net` | `net` | 补齐域档，对应 `--color-domain-net` |
| statsReadout `Tone` | 不变 | charts 继续用；与 UiTone 子集兼容 |
| Badge/Meter `cpu`/`port` | 保留 | 已是域档 |

**不做：** 把 Toast 的 `ok|error` 并进 UiTone（反馈通道独立）。

实施时优先抽 `uiTone.ts` + `toneFill`/`toneSoft` 表，再让 Meter / MeterBar（经 charts/tone）/ CellBar / Badge 共用填充映射；`statsReadout.Tone` 可 `extends` 或保持并集检查。

---

## 4. 分 Phase 落点

### Phase 0 — Tone 对齐（低风险，建议先做）

**动机：** 后续拆文件时不再复制错误 tone 字面量。

| 文件 | 改动 |
|------|------|
| 新增 `src/lib/uiTone.ts`（或扩 `charts/tone.ts`） | `UiTone` + `TONE_FILL` / soft / text 映射；文档注释写清与 statsReadout 关系 |
| `CellBar.tsx` | tone 改用 UiTone；`mem` 调用点改为 `info` |
| `AppResourceGrid.tsx` 等 CellBar 调用方 | 字面量替换 |
| `primitives.tsx` | 可选：`Tone` re-export 自 `uiTone`，避免双定义 |
| `charts/tone.ts` | 与 UiTone 对齐；域色档按需扩展 |

**验收：** 全仓无 `tone="mem"`；三件进度条视觉与改前截图一致（同数据）。

**预估：** 0.5–1 人日。

---

### Phase 1 — 拆 `MainWindow` 内存子树（高杠杆）

**目标结构：**

```
src/components/memory/
  MemHero.tsx          (已有)
  MemRibbon.tsx        (已有)
  MemTiles.tsx         (已有)
  VictimsBoard.tsx     (已有)
  FamilyInspector.tsx  (已有)
  FamilyList.tsx       ← 新：从 MainWindow 656–851
  FamilyRow.tsx        ← 可与 List 同文件若 <250 行
  MemOverview.tsx      ← 新：原 Overview 853–918
  ProcessInspector.tsx ← 新：920–1170
  ProcKillMenu.tsx     ← 新：1191–1318（若仅主窗用，可放 memory/）
  useSwapRates.ts      ← 新：894–918 hook
```

`MainWindow.tsx` 保留：

- `MainTab` / `TAB_*` / `mapExternalTab`
- 顶栏、Rail、tab 内容 switch
- kill 菜单状态提升（若多处触发）或只 import `ProcKillMenu`
- `sourceLabel`：若仅 Family 用，随迁；若顶栏也用则留窗或抽 `memory/labels.ts`

**纪律：**

- 导出名称可与现内联函数同名，避免无意义 rename。  
- `FamilyInspector` 已在 memory/——确认与新建 `FamilyList` 无职责重叠（Inspector 是侧栏/详情，List 是主列表）。  
- 不在本 Phase 改布局或文案。

**验收：**

- [ ] `MainWindow.tsx` 行数 ≤ 700  
- [ ] 内存 tab：列表 / 家族行 / Overview / 进程详情 / 结束进程菜单行为与现网一致  
- [ ] `tsc` / `check-i18n` / `check-design` / `npm run build` 绿  

**预估：** 1–1.5 人日。

---

### Phase 2 — 拆 `ReclaimBoard`

**目标结构：**

```
src/components/storage/
  StHero / StRibbon / StTiles / SmartBand / OpenFilesBand  (已有)
  ReclaimBoard.tsx     ← 瘦身 orchestrator（state + 布局骨架）
  reclaim/TierCard.tsx
  reclaim/GroupPick.tsx   （含 Check / GroupDetails / formatAge 若仅此用）
  reclaim/CleanDrawer.tsx （含 DrawerItem / PathMenu / FileList）
  reclaim/activation.tsx  ← 成绩单弹层 + 引导卡（现 Board 内激活闭环 UI）
  reclaim/helpers.ts      ← reclaimableOf / joinPath
```

**状态归属（关键）：**

| 状态 | 留在 Board | 下沉子组件 |
|------|------------|------------|
| `picked` / `openTier` / `drawer` | ✓（跨列表与抽屉） | |
| `preview` / `execute` 来自 store | ✓ 经 props 下传 | |
| `scorecard` / `guideDismissed` / `greenBusy` / `activation` | 可留 Board 或整包进 `activation` | 若进 activation，Board 只挂载 |
| 右键 `PathMenu` 坐标 | | CleanDrawer / GroupPick 局部 |

**不做：** 改三段清理链路（构成→预览→抽屉确认）的产品逻辑。

**验收：**

- [ ] `ReclaimBoard.tsx` ≤ 450 行  
- [ ] L1–L4 勾选同步、抽屉确认、L4 二次确认、一键🟢 成绩单、引导卡 dismiss 行为不变  
- [ ] 门禁全绿 + 存储页真机走查  

**预估：** 1.5–2 人日。

---

### Phase 3 — 拆 `AppResourceGrid`

**目标结构：**

```
src/components/resources/
  AppSummaryRibbon.tsx   (已有)
  AppResourceBoard.tsx   ← 现 AppResourceGrid.tsx 改名或 re-export 保持符号
  sort.ts                ← SORTS / SPOTS / sortValue / buildRows
  ResourceCard.tsx       ← ResourceCard + MetricCell + Cluster + BenchGlyph
  format.ts              ← cpuShort / compactSpeed（若未进 lib/format）
```

**符号稳定：** 继续 `export function AppResourceBoard`；文件可仍叫 `AppResourceGrid.tsx` 做薄 re-export，避免全仓改 import 路径（D1）。

**验收：**

- [ ] 排序透镜 / spotlight / 默认 12 卡 / 「更多」展开 / 下钻 AppDetail 不变  
- [ ] CellBar tone 已走 Phase 0  
- [ ] 门禁绿  

**预估：** 1 人日。

---

### Phase 4 — `SettingsBoard` 切分 +（可选）`ProjectHealthCard`

**Settings：**

```
src/components/settings/
  kit.tsx          (已有)
  SettingsBoard.tsx  ← 编排 + 弹层壳
  sections/
    GeneralSection.tsx   （主题 / 语言入口等）
    AutostartSection.tsx
    …按现有 SettingsGroup 边界切
  ThemeSegmented.tsx
  PruneTomlRow.tsx
```

**ProjectHealthCard（可选 / 可后置）：**

- 先抽 `projectHealth/labels.ts`（installLabel / activityLabel / trend 文案）  
- 列表行 vs 趋势块 vs 配置注记三分组件；**不改** f9 产品语义  

**验收：** 设置弹层各开关/滑杆/主题切换；项目健康卡展开与趋势色不变。

**预估：** Settings 0.5–1 人日；ProjectHealth 0.5–1 人日。

---

## 5. 实施顺序与依赖

```
Phase 0 (tone)
    │
    ├─► Phase 1 (MainWindow)     ── 可与 0 前后，但 0 先更干净
    │
    ├─► Phase 3 (AppResource)    ── 依赖 0（CellBar tone）
    │
    └─► Phase 2 (Reclaim)        ── 独立；可与 1 并行（不同目录）
            │
            └─► Phase 4 (Settings / ProjectHealth)
```

推荐默认顺序：**0 → 1 → 3 → 2 → 4**（先主窗可维护性，再应用页，再存储大件，最后设置细切）。

---

## 6. 风险与处置

| 风险 | 处置 |
|------|------|
| 搬迁时漏改相对 import / 循环依赖 | 每 Phase 只扩目录、禁止 primitives↔domain 新环；`tsc` 为硬门禁 |
| `ProcKillMenu` 与 `PopMenu` 双轨 | 本方案不合并菜单实现；仅文件搬家。若后续统一，另开议题 |
| Tone 映射改错域色 | Phase 0 做前后截图对照（总览 MeterBar、应用 CellBar、外设电量） |
| HMR / toast 单例假设被破坏 | 不碰 `toast` / `ToastHost`；不移动 primitives 模块边界除非必要 |
| 大 PR review 疲劳 | 严格执行 D6：一 Phase 一 PR |
| 误删「看似死代码」的休眠功能 | 不扫 `LanTopology` 等已声明休眠资产；本方案文件列表白名单外不删 |
| i18n 键误伤 | 纯搬迁不改键；若抽文案函数仍用同一 `t(key)` |

---

## 7. 验收总清单（全波次结束后）

- [x] `MainWindow.tsx` ≤ 700（619）；`ReclaimBoard.tsx` ≤ 450（445）；`AppResourceGrid` orchestrator ≤ 400（398）；`settings/SettingsBoard` 359  
- [x] 全仓进度条 tone 无 `mem` 别名；`src/lib/uiTone.ts` 权威源齐全  
- [x] `npm run build`（含 `tsc` / `check-i18n` / `check-docs` / `check-design`）绿（2026-11-30）  
- [ ] 真机走查：总览 / 应用 / 内存（含杀进程）/ 存储三段链路 / 设置主题与开关  
- [x] 无新依赖；无新 styling 系统；Island 未改  
- [x] 本方案文档状态改为「已实施」；CHANGELOG 条目可选（无产品行为变更，按需补）

---

## 8. 后续可选（不在本方案承诺范围）

1. **Figma 库对齐：** 用 `figma-generate-library` 对 tokens + Btn/Badge/Card/RibbonShell 做 Reuse；域页 Rebuild 跟 Phase 完成后的代码 inventory。  
2. **`frontend-design-extractor` 产出 `ui-ux-spec/`：** 供跨项目复用文档；与本治理正交。  
3. **Island 拆分：** 独立里程碑，需单独 a11y / 原生 popover 回归。  
4. **MenuItem vs PopMenu 统一：** 行为与样式差异需产品确认后再做。

---

## 9. 确认项（实施前需你点头）

1. **默认顺序 0→1→3→2→4 是否接受？** 若只想先做主窗，可跳过 0 的严格统一、在 1 内局部不碰 CellBar。  
2. **Tone：是否采纳补齐 `net`/`device` 的 `UiTone`？** 否决则仅做 `mem`→`info` 别名消除。  
3. **`AppResourceBoard` 文件名：** 保持 `AppResourceGrid.tsx` 薄封装，还是改名并全仓改 import？  
4. **本波是否包含 ProjectHealthCard？** 默认建议 Phase 4 可选、可砍。
