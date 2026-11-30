# Prune UI Polish v6 · 设计一致性规格书

> **来源**：2026-11-29 Quiet Cockpit / eul 设计评审（8 项优先优化）  
> **权威叠加层**：`docs/ui-eul-design-language.md`（与本文冲突时以 eul 为准）  
> **Token 底座**：`docs/ui-v5-implementation-spec.md` §2、`src/index.css`、`design-system/prune/MASTER.md`  
> **状态**：**已实施**（2026-11-30）· **零 Rust / 零 IPC 契约改动**  
> **一句话**：把已落地的 Quiet Cockpit 收口到「骨架一致 · 状态一致 · 窄窗不破 · 域色诚实」，不重做产品 IA。

---

## 0. 边界

### 0.1 写权限

| 层 | 路径 | 允许动作 |
|---|---|---|
| Token | `src/index.css` | 追加阴影/断点/可选 net-up 色；**不删旧名** |
| 状态基元 | `src/components/ui/*`、`EmptyArt.tsx`、`primitives.tsx` | 扩展 Skeleton/Alert 变体；旧 props 兼容 |
| 版式 | `src/components/**`、`src/windows/MainWindow.tsx`、`src/panels/**` | 结构重排、列断点、空态/加载接线 |
| 文案 | `src/i18n/messages/namespaces/*` | **只加 key**，不改既有 key 语义 |
| 文档 | `docs/ui-polish-v6-spec.md`、可选 mockup | 本规格 + 必要时补设计稿 |

### 0.2 冻结项

| 冻结 | 原因 |
|---|---|
| `src-tauri/**`、`crates/**` | 纯前端呈现 |
| `src/lib/ipc.ts` 签名与返回结构 | 不牵动 Rust |
| `src/types/*.ts` 字段名 | 只允许前端展示派生，不改 serde 源类型 |
| store state 形状 | 只消费；不重构采样节奏 |
| `tauri.conf.json` 窗口尺寸 | 主窗 1000×700 / min 720×480 既定 |
| 一级导航 IA（8 tab） | 不增不删 tab；网络仍是监测/测试二态 |

### 0.3 非目标

- 不为「手机 Web」拆桌面 IA；响应式只服务 **720–1000 窗宽**
- 不引入完整 shadcn CLI / Radix 依赖树
- 不换系统字体为 Google Fonts
- 不做 v5 原型到源码的二次对齐审计（那是历史文档）

---

## 1. 总原则（验收时对着这三条判）

1. **骨架**：凡一级 tab 的「主读数页」必须可指认出 Ribbon（或等价状态带）→ Hero → 内容；监测页当前不合格。
2. **状态**：Loading 用 Skeleton（保布局）、Empty 用 `EmptyState`（含 art + 可选 CTA）、Error 用 `Alert`（可重试，不自动消失）。
3. **诚实 + 域色**：读不到显示 `—`；百分比才套环；**域色不得跨借**（上传不得再用 `domain-cpu`）。

断点沿用已落地的 Tailwind token（与 v5 §1.2 对齐，数值以 `index.css` 为准）：

| Token | 窗口宽 | 用途 |
|---|---|---|
| 默认 / `< board-sm` | 720–779 | 破版兜底 |
| `board-sm` | ≥780 | 侧栏 / 2 列起步 |
| `board-md` | ≥900 | 3 列磁贴、表次要列恢复 |
| `board-lg` | ≥960 | 默认设计态 |

---

## 2. 工作包总览

| ID | 标题 | 优先级 | 预估 | 依赖 |
|---|---|---|---|---|
| P1 | 网络监测页 eul 骨架 | P0 | M | 无 |
| P2 | 总览首屏控高 + 磁贴栅格 | P0 | S | 无 |
| P3 | 外设三态 EmptyState | P0 | S | 无 |
| P4 | 720 窗破版三连 | P0 | M | 无 |
| P5 | Error/Loading 基元铺全 | P0 | M | `ui/alert`、`ui/skeleton` 已有 |
| P6 | 字号下限 + 上传域色 | P1 | S | 可选新 token |
| P7 | Rail 顶距 + 阴影 token 化 | P1 | S | 无 |
| P8 | ProcessInspector / AppDetail 减文 | P2 | M | 最好先有 mockup |

推荐实施序：**P1 → P3 → P5 → P6 → P4 → P2 → P7 → P8**  
（先统一气质与状态，再抠破版与密度，最后啃详情页文案。）

---

## 3. P1 · 网络监测页对齐 eul 骨架

### 3.1 问题

`NetBoard` 监测页是「副标 + Segmented + `DirectionReading` 散文块 + `SectionHead` 分区」，与总览/内存/端口的 Ribbon → Hero → 内容断裂。上传色借用 `domain-cpu`（见 P6）。

### 3.2 目标结构

```
NetBoard
├── 顶行：Segmented（监测 | 测试）—— 保留，移到与其它页一致的紧凑顶栏
└── MonitorPage（监测）
    ├── ① NetRibbon     h=62  4–6 段
    ├── ② NetMonitorHero 双轨速率主读数（↓/↑）+ 双 spark/area
    ├── ③ 聚合磁贴行（今日累计 / 均值 / 网卡数…）InfoTile 或等宽 Chip 行
    └── ④ 变长区（日柱 / 网卡表 / 应用排名）整页滚动
```

测试页（`TestPage`）已有 `TestRibbon` / `SpeedHero`，**本包不重做测试页**；只保证监测页气质对齐。

### 3.3 NetRibbon（新组件）

| 项 | 规格 |
|---|---|
| 文件 | `src/components/net/NetRibbon.tsx`（或 `MonitorRibbon.tsx`） |
| 基元 | 必须用 `RibbonShell` / `RibbonSeg` / `RibbonChip` / `RibbonValue` |
| 建议段 | ↓ 即时 · ↑ 即时 · 今日下行累计 · 今日上行累计 · 物理网卡数（可选第 6 段：采样状态） |
| 段内 | **禁止名词标签**；语义靠图标 + `title` |
| 数据 | 只读 `useNetTotalStore`；`warmup` → 读数 `—`；`unavailable` → `—` + tip 原因 |
| 高度 | `h-[62px]`，与 eul §2.1 一致 |

### 3.4 NetMonitorHero

| 项 | 规格 |
|---|---|
| 布局 | `board-md:` 左右双列；窄窗上下堆叠（已有 `board-sm:grid-cols-2` 可复用） |
| 图形锚 | 每侧：`UploadIcon`/`DownloadIcon`（成对，禁 rotate）+ mono 大读数 + AreaChart/Sparkline |
| 色 | ↓ `domain-net`；↑ 见 P6（`domain-net-up` 或 net 浅档），**禁止 `domain-cpu`** |
| 诚实 | `warmup` / `unavailable` 中央 `—`，不画 0 弧、不写 `0 B/s` |
| 替代 | 吸收现 `DirectionReading`；吸收后删除箭头字符 `↓`/`↑` 作为主锚（可留在 tooltip） |

### 3.5 下方分区

| 现有 | 改法 |
|---|---|
| `SectionHead` + 长 hint | hint 全部进 `title` tooltip；标题降为 11px `text-ink-dim` 一行 |
| `Aggregates` MiniStat | 改为带图标芯片的只读行或 2–3 个 `InfoTile`；禁止「只有灰标签 + 数字」无图形 |
| unavailable 横幅 | 换成 `Alert tone="warn" onRetry={refreshNet}` |

### 3.6 验收

- [ ] 监测页截图可指认 Ribbon / Hero / 内容三段
- [ ] 去掉所有可见文字仍能靠图标+走势认出上下行
- [ ] `warmup` / `unavailable` 无假零
- [ ] 深/浅主题对比可读；无 `domain-cpu` 出现在网络监测主路径

### 3.7 设计稿

按 eul W1：先出 `output/design/net-monitor-eul-mockup.html`（双主题截图），确认后再落码。  
若排期紧：**允许**以总览 `stats-eul-mockup` + 现有 `net-test-eul-mockup` 为参照直接落码，但 PR 必须附 720/1000 双宽截图。

---

## 4. P2 · 总览首屏控高 + 磁贴栅格

### 4.1 问题

`StatsBoard` = Ribbon + Hero + 六磁贴 + 成绩单 + 脚注；660 内容高下成绩单常挤出首屏。磁贴写死 `grid-cols-2` / `board-md:grid-cols-3`，与 eul「`auto-fill minmax(240px)`」不一致。

### 4.2 高度总账（目标）

```
660 ≈ Ribbon 62 + gap 9 + Hero ≤150 + gap 9 + 磁贴区 ≈280 + gap 9 + 成绩单条带 ≤90 + 脚注 0（进 tooltip）
```

超账时**先砍成绩单视觉重量**，不缩字号。

### 4.3 磁贴栅格

```tsx
// 目标（示意）
className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5"
```

- 卡片：`h-full min-h-[104px]`，禁止定高 + `overflow-hidden` 裁口径行
- 窄窗自然 2 列、宽窗 3 列；**不**再手写 `board-md:grid-rows-2` 强行两行六格（行数由内容决定）

### 4.4 成绩单

| 状态 | 表现 |
|---|---|
| 有记录 | 单行紧凑带：奖章图标 + CountUp + Top1 缩写；Top2/3 进展开或 tooltip |
| 无记录 | `EmptyState art="no-record"` + CTA「去存储」（现有 goStorage 逻辑保留） |
| 占位策略 | 若 Ribbon+Hero+磁贴已吃满首屏：成绩单允许在首屏下方、随整页滚——但**不得**再叠第四段脚注明文（脚注进 Hero/`title`） |

### 4.5 验收

- [ ] 1000×700 深色：打开总览，**不滚动**能读完 Ribbon + Hero + 全部磁贴主读数
- [ ] 720×480：磁贴不重叠、口径行不被裁成 1px
- [ ] 成绩单空态有 art + CTA

---

## 5. P3 · 外设三态 EmptyState

### 5.1 问题

`PeripheralsBoard` 在「采样未到 / 开关关闭 / 无设备」三态均为居中灰字，无图形锚点，违反 eul §1.1 / Empty 规范。

### 5.2 状态机

| 条件 | art | title | description | action |
|---|---|---|---|---|
| `!snapshot && enabled` | `scan` | `peripherals.waiting` | 可补一句「约 15s 门控采样」新 key | 无（或禁用态刷新说明） |
| `!snapshot && !enabled` | `no-device` | `peripherals.switchOff` | 说明去设置打开 | CTA → 打开设置（派发既有设置入口，**不新 IPC**） |
| `snapshot && entries.length===0` | `no-device` | `peripherals.noneFound` | 保持现文案 | 无 |

实现：直接换 `EmptyState`；保留 `EpRibbon` 在有 snapshot 时渲染。

### 5.3 i18n

- 优先复用现有 `peripherals.*` key
- 若需「去设置」按钮文案：新增 `peripherals.goSettings`（zh/en 同步）
- CTA 行为：`window` 自定义事件或回调 prop 由 `MainWindow` 打开设置——与齿轮同源，禁止第二套设置状态

### 5.4 验收

- [ ] 三态均有线稿插画，无「只有一行灰字」
- [ ] 开关关闭态一点即可到设置
- [ ] `aria-busy` 在等待采样时为 true（外层容器）

---

## 6. P4 · 720 窗破版三连

### 6.1 AppDetail 资源四联卡

**现状**：`AppDetail.tsx` `grid-cols-4`  
**目标**：

```
grid-cols-2 board-md:grid-cols-4
```

- 每卡保持 `InfoTile`/`ResourceTile` 契约；窄窗 2×2，不缩小字号
- History / ProcTable 次要列：参照端口表，`board-md` 以下隐藏至少一列（具体列名在落码时按「磁盘 IO / 端口」优先级删）

### 6.2 局域网卡片网格

**现状**：`LanBoard` `minmax(330px, 1fr)` → 内容宽 ~660 时几乎单列且偏撑  
**目标**：`minmax(240px, 1fr)`（与 eul §2.3 / 应用网格对齐）

- 卡片内部已有 `min-w-0` / truncate 的保持
- 拓扑视图不改布局算法（仅卡片网格）

### 6.3 存储分级行（ReclaimBoard）

**现状**：`grid-cols-[14px_150px_minmax(0,1fr)_92px_64px_44px_14px]` 七列  
**目标列策略**：

| 窗口 | 可见列 |
|---|---|
| ≥ `board-md` | 全列（勾选 · 名称 · 路径/说明 · 大小 · 级别 · 操作 · chevron） |
| `board-sm`–`board-md` | 隐藏「路径/说明」或压缩为 hover `title` |
| `< board-sm` | 再隐藏「级别」徽标文字，只留色点；操作列保留 |

表头与行必须共用同一常量（仿 `PORT_ROW_COLS` / `PORT_COL_PROJECT`）。

### 6.4 验收

- [ ] 主窗拖到 720×480：应用详情、设备页局域网、存储分级列表无横向溢出、无字叠字
- [ ] 1000 宽视觉回归：三处与改前信息等价（只是窄窗藏列）

---

## 7. P5 · Error / Loading 基元铺全

### 7.1 统一契约

| 状态 | 组件 | 规则 |
|---|---|---|
| Loading（首屏无数据） | `Skeleton` / `SkeletonRow` / `SkeletonTile` | 尺寸贴近真实内容；`role="status"` + `aria-busy` + `aria-label` |
| Loading（刷新中已有数据） | 顶栏按钮 spin / 局部 opacity | **不**整页替换为 Skeleton（防闪） |
| Empty | `EmptyState` | 必有 art；有下一步则给 CTA |
| Error | `Alert` | `role="alert"`；持久至重试成功或用户忽略；有恢复动作就传 `onRetry` |

### 7.2 接线清单

| 位置 | 现状 | 目标 |
|---|---|---|
| `ReclaimBoard` 错误 | 手写红底 p | `Alert tone="danger" onRetry={refresh}` |
| `MainWindow` `Overview` | `!snapshot → return null` | 右栏 `SkeletonTile`×2 + Ribbon 骨架，或整栏 `EmptyState art="scan"` |
| `SettingsBoard` 加载 | 纯文字 | `SkeletonRow`×4 或设置侧栏骨架 |
| `MonitorPage` unavailable | 手写 warn 条 | `Alert tone="warn"`（P1 一并做） |
| `AppResourceGrid` 首采 | 依赖上层 | 无家族且 loading 时 `SkeletonTile` 网格 6 格 |
| 外设等待 | 灰字 | 见 P3 |

### 7.3 验收

- [ ] 上表每一行有对应实现或显式「不适用」注释（PR 说明）
- [ ] 错误条均可键盘聚焦到「重试」
- [ ] 无「空白主区超过 300ms 且无 status」的路径（手测）

---

## 8. P6 · 字号下限 + 上传域色

### 8.1 字号

eul §4.1：**徽标/脚注下限 9.5px**；新代码禁止 7–9px（灵动岛固定材质除外，已豁免）。

| 动作 | 说明 |
|---|---|
| 扫描 | `rg 'text-\[([89]|7)px\]' src`（排除 `Island.tsx`） |
| 替换 | `text-[9px]` → `text-[9.5px]`；`text-[8px]` → `text-[9.5px]` 或删除该层信息 |
| 门禁（可选） | 在 `scripts/check-design.mjs` 增 R3：**阻断** `src/` 下非豁免文件的 `text-[8px]`/`text-[9px]`/`text-[7px]` |

### 8.2 上传色（域色诚实）

**禁止**：网络域任何上下行主色使用 `--color-domain-cpu`。

**方案 A（推荐）**：在 `@theme` 增加网域配对色，浅色主题同步覆盖：

```css
--color-domain-net-up: #67e8f9; /* 深色：比 net 更亮一档的青，仍属网域 */
--color-net-up-soft: rgba(103, 232, 249, 0.12);
```

浅色示例：`#0891b2`（需过 4.5:1 对 `surface` 校验后再锁值）。

**方案 B**：上行用 `domain-net` + 不同图形（实心/虚线、UploadIcon）；颜色完全同一色相，靠图标区分（a11y 更佳，但扫读弱于双色）。

本规格默认 **方案 A**；落码前用深/浅截图验对比度，不通过则回退 B。

### 8.3 波及文件（至少）

- `net/MonitorPage.tsx`、`SpeedHero.tsx`、`MonitorCharts.tsx`、`TestRibbon.tsx`（若 Router 误用 cpu 色仅作装饰则改为 net）
- `StatsBoard.tsx` 上传磁贴图标/条
- 任何 `chartColor="var(--color-domain-cpu)"` 且语义为上行的调用

CPU 域（应用页、CPU 磁贴）**继续**使用 `domain-cpu`，不受影响。

### 8.4 验收

- [ ] `rg domain-cpu` 在 `src/components/net/**` 与总览上传磁贴路径为 0
- [ ] 非 Island 文件无 `text-[7px|8px|9px]`（或门禁绿）
- [ ] 色弱可读：上行仍有 UploadIcon，不只靠颜色

---

## 9. P7 · Rail 顶距 + 阴影 token 化

### 9.1 Rail

v5 spec §1.3：`padding: 44px 0 8px` 给 macOS 红绿灯让位。  
**现状**：`RailNav` `py-3`。

| 改法 | 规格 |
|---|---|
| 类名 | `pt-[44px] pb-2`（或 `pt-11 pb-2`）替代 `py-3` |
| Logo | 仍在 tablist 之上；不计入 44px 交通灯区之外的可点区域 |
| Windows | 44px 顶距可接受留白（不单独分支）；若日后嫌空，再用平台检测收紧——**本包不做** |

### 9.2 阴影

已有 `--shadow-float` / `--shadow-pop`。  
扫描并替换残留：

```bash
rg 'shadow-\[' src --glob '*.tsx'
```

| 场景 | Token |
|---|---|
| Toast / 设置弹层 / 面板浮层 | `shadow-float` |
| 右键菜单 / PopMenu | `shadow-pop` |
| 开关圆钮 1px 微影 | 可保留极小局部值，或新增 `--shadow-knob`（可选） |

### 9.3 验收

- [ ] macOS 红绿灯不与 Logo/第一枚 tab 重叠（真机或截图）
- [ ] `rg 'shadow-\[' src/components src/windows src/panels` 仅剩豁免清单内条目

---

## 10. P8 · ProcessInspector / AppDetail 减文加重图

### 10.1 问题

进程详情多段标题 + 说明 + `dl` 超过「文字 ≤ 三层」；AppDetail 四联卡已有图，仍有重复 note/hint。

### 10.2 ProcessInspector 信息架构

```
① 顶行：AppIcon + 名 + pid + 返回
② Hero：构成 StackBar（RSS/换出/…）+ 主 footprint 读数
③ 一行口径 Badge（footprint/RSS）—— 禁止第二段散文解释
④ 可选：4h Sparkline
⑤ 监听端口：徽标行（有则显示，无则整段隐藏）
⑥ 「详情」折叠（默认收起）：原 dl 字段（路径、父进程、源…）
```

- 删除与 Badge tooltip 重复的正文段落
- 换出比例条：`ratio == null` 时**不渲染条**（避免 0 宽假弧）

### 10.3 AppDetail

- 四联卡：每卡只留标题 + 主读数 + 一行口径；多余 hint 进 `title`
- 历史轨道区：保留图表；删重复说明句
- 配合 P4 的 2×2 栅格

### 10.4 设计稿

P8 **建议**先出 `output/design/memory-inspector-eul-mockup.html`（可基于现有 `memory-eul-mockup` 加详情态），确认后再改 `MainWindow.tsx` 内联组件。

### 10.5 验收

- [ ] 详情默认屏文字层 ≤ 3；折叠内不计入
- [ ] 扫一眼能读出 footprint 与构成
- [ ] 无数据段整段隐藏（诚实红线）

---

## 11. 跨包工程约束

### 11.1 i18n

- 新文案只进 `src/i18n/messages/namespaces/*.ts`，zh/en 成对
- `pnpm check:i18n` 必须绿
- 不改既有 key 的英文/中文含义（可新增并列 key）

### 11.2 设计门禁

- 每次 PR：`pnpm check:design` + `pnpm exec tsc --noEmit`
- 合并前：`pnpm build`（含 docs honesty）
- P6 完成后视情况打开字号 R3

### 11.3 无障碍底线（Web Interface Guidelines 子集）

- Icon-only 按钮有 `aria-label`
- 搜索框有 `aria-label` + `autoComplete="off"` + `spellCheck={false}`
- 禁止无替代的 `transition-all`（列属性）
- 弹层 `overscroll-contain`；`prefers-reduced-motion` 已有全局兜底，新动画必须可被关掉

### 11.4 Impeccable

- 改动文件：`npx impeccable detect <paths>`
- 合并前对 `http://localhost:1430/?window=main` 跑一次完整 detect（tiny-text / contrast）

---

## 12. DoD（整包完成定义）

1. P1–P7 全部勾选各自验收；P8 可拆第二 PR，但不得无 mockup 直接大改详情
2. 深色 + 浅色各一张：总览 / 监测 / 外设空态 / 720 宽存储列表
3. `pnpm build` 全绿
4. 无新增 Rust/IPC；无新 npm 依赖（除非评审显式批准）
5. 本规格「波及文件」中的域色与状态反模式清零

---

## 13. 文件地图（实施索引）

| 包 | 主要文件 |
|---|---|
| P1 | `NetBoard.tsx`、`net/MonitorPage.tsx`、`net/MonitorCharts.tsx`、新建 `net/NetRibbon.tsx`、`net/*.ts` i18n |
| P2 | `StatsBoard.tsx`、`stats/*`、`stats` i18n（空态 CTA 若缺） |
| P3 | `peripherals/PeripheralsBoard.tsx`、`peripherals` i18n、`MainWindow` 设置入口钩子 |
| P4 | `appdetail/AppDetail.tsx`、`LanBoard.tsx`、`ReclaimBoard.tsx` |
| P5 | `ReclaimBoard.tsx`、`MainWindow.tsx`、`SettingsBoard.tsx`、`AppResourceGrid.tsx` |
| P6 | `index.css`、`net/*`、`StatsBoard.tsx`、可选 `check-design.mjs` |
| P7 | `RailNav.tsx`、`MenuBarPanel.tsx`、其它 `shadow-[` 命中处 |
| P8 | `MainWindow.tsx`（ProcessInspector）、`appdetail/AppDetail.tsx`、设计稿 |

---

## 14. 修订记录

| 日期 | 变更 |
|---|---|
| 2026-11-29 | 初稿：评审 8 项 → 可实施规格；绑定 eul / v5 token / 现有 ui/Skeleton·Alert |
