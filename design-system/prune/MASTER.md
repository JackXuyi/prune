# Prune Design System · Quiet Cockpit

> 来源：`docs/ui-eul-design-language.md` + `docs/ui-v5-implementation-spec.md`  
> 检索对齐：ui-ux-pro-max（developer tool / dark dense dashboard，density 9 / motion 3）  
> **不以检索结果覆盖产品既定语言**——JetBrains Mono / slate-900 套装与 macOS 原生驾驶舱气质冲突，已弃用。

## Product

- **是什么**：开发机资源驾驶舱 + 诚实的浪费探测器（Tauri 2 桌面端）
- **不是什么**：通用清理工具 / 营销落地页 / 移动 App
- **画布**：主窗 1000×700（min 720×480）；菜单栏面板 380×560

## Aesthetic

**Quiet Cockpit（安静驾驶舱）**：低饱和深色、信息密度优先、图形先于文字。  
域色即语义；状态色（warn/danger）不参与域身份。

| Dial | Value | Why |
|---|---|---|
| Variance | 4 | 平衡、克制，不做不对称炫技 |
| Motion | 3 | 微动效：抬升 / 扫光 / count-in；尊重 `prefers-reduced-motion` |
| Density | 9 | 一屏看完；Ribbon → Hero → 内容三段式 |

## Tokens（权威在 `src/index.css` `@theme`）

| 角色 | Token | 深色 | 浅色 |
|---|---|---|---|
| Surface | `--color-surface` | `#0e1114` | `#f4f6f8` |
| Raised | `--color-surface-raised` | `#14181d` | `#ffffff` |
| Ink | `--color-ink` | `#e8ebee` | `#171c21` |
| Accent / 可回收 | `--color-accent` | `#34d399` | `#0e9e6e` |
| CPU | `--color-domain-cpu` | `#a78bfa` | `#7c5cd6` |
| Mem / info | `--color-info` | `#6aa9ff` | `#2273cc` |
| Net | `--color-domain-net` | `#22d3ee` | `#0e9cba` |
| Port | `--color-domain-port` | `#f2a35c` | `#b87333` |
| Device | `--color-domain-device` | `#f072a8` | `#bf4f87` |

圆角：`--radius-hero` 18 / `--radius-card` 13 / `--radius-ctl` 7 / `--radius-pop` 8  
字体：系统栈（SF Pro / PingFang），数字 `font-mono` + `tabular-nums`  
阴影：`--shadow-float` / `--shadow-pop`（见 index.css）

## Component map

| Need | Use |
|---|---|
| 卡片 / 按钮 / 徽标 / Toast / 菜单 | `components/primitives.tsx` |
| Skeleton / Alert | `components/ui/*`（shadcn 同构、零 Radix） |
| 空态 | `components/EmptyArt.tsx` → `EmptyState` |
| Ribbon / 环 / 磁贴 | `Ribbon` / `MiniGauge` / `InfoTile` |

## Anti-patterns

- 假事实：读不到画 0 / 假弧
- Inter / 紫渐变 / 嵌套卡片堆叠 / emoji 当图标
- 引入完整 shadcn CLI 覆盖现有 primitives
- 为「移动端」拆桌面 IA；响应式只服务 720–1000 窗宽

## Breakpoints（窗口宽）

| | 窗口 | 内容宽约 | 行为 |
|---|---|---|---|
| sm | 720–779 | 660+ | 2 列磁贴；侧栏收窄；隐藏次要表列 |
| md | 780–959 | 720+ | 2–3 列；侧栏 228–260 |
| lg+ | ≥960 | 900+ | 默认设计态 |
