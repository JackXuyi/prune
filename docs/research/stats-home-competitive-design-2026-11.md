# 总览首页 · 竞品设计调研（UI / IA）

> **日期**：2026-11-30  
> **目的**：回答「有没有竞争产品、它们首页怎么设计、Prune 总览该借什么」  
> **功能全景**见既有 [`competitive-landscape-2026-11.md`](./competitive-landscape-2026-11.md)（本文只谈**设计模式**）  
> **落地承接**：[`docs/stats-home-v7-plan.md`](../stats-home-v7-plan.md) · wireframe `output/design/stats-home-v7-wireframe.html`

---

## 0. 结论先行

有，而且分三条赛道同时压在「总览」这一页上：

| 赛道 | 代表 | 首页主锚 | 对 Prune 的含义 |
|---|---|---|---|
| **开发者清理** | DevCleaner、CacheCleaner、Mole Clean | **可回收 GB + 风险分级 + 一键安全清理** | 最近直接对手；Hero CTA 几乎成为品类标配 |
| **开发者监测** | Vitals、MPM、Stats/iStat/eul | **多域活值 +「数字背后是谁」** | 磁贴若只报 % 会像廉价 Stats 克隆 |
| **通用清理套件** | CleanMyMac、Sensei、DaisyDisk | Smart Care 总结 / 单视觉主导 | 可学「一个主叙事」，不可学「魔法一键删」 |

**Prune 总览不应做 Mole Status 那种等权 bento，也不应做 CleanMyMac 那种首页执行删除。**  
正确杂交是：**DevCleaner 式行动主数字（诚实分级）× Vitals 式域卡归因一句 × eul/Quiet Cockpit 图形纪律** —— 即 v7 Action Cockpit，并补一条「磁贴口径行尽量带 culprit」。

---

## 1. 竞品地图（与总览相关的子集）

```
                    行动强
                       │
         DevCleaner ●  │  ● CleanMyMac (Smart Care)
         CacheCleaner  │
                       │
    清理侧重 ──────────┼────────── 监测侧重
                       │
              Mole ●   │   ● Vitals (Overview tiles)
           (Clean/Status 分家)
                       │
         DaisyDisk ●   │   ● Stats / iStat / eul
         (单视觉主导)  │     (菜单栏为主，无强首页)
                       │
                    行动弱
```

Prune 目标落点：**偏左上象限（有明确清理行动）但执行下沉到存储页**；监测信息保留为次锚（Ribbon + 2×2），避免滑向右下「又一个 Stats」。

---

## 2. 逐产品 · 首页/总览设计模式

### 2.1 DevCleaner（直接竞品 · 清理 UX 标杆）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **菜单栏徽章 = 可回收 GB** | 未打开主窗也能看见浪费量 | 已有菜单栏面板；主窗 Hero 应对齐同一数字 |
| **风险即产品** | Safe / Warning / Danger；Safe 预勾选 | Prune L1–L4 同源；Hero 只展开 L1–L3，L4 不占行 |
| **Quick Clean** | 面板内一键清 Safe | **不可**在总览直接删；改为「去清理」导航（护栏底线） |
| **Hall of Shame** | 工具占用排行 | 成绩单 / 存储页 Top；总览只留一行累计 |
| **30 日清理史** | 图表 | Score strip 已有累计；不做图（高度账） |

**启示**：用户打开工具时期望的第一句话是「能拿回多少 + 安不安全」，不是「CPU 多少」。

### 2.2 Mole（五合一 · Status / Clean 分家）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **Clean ≠ Status** | 行星隐喻拆功能；Status 是 bento 监测墙 | **可借分家思想**：总览主叙事=可回收，监测降权为 Ribbon+四卡 |
| **Health score** | 综合健康分 | **不可借**（合成分违反诚实红线） |
| **Show plan before delete** | 确认前展示删除计划 | 已是存储页纪律；总览只承诺「去看计划」 |
| **Quiet / 稳定占位** | 异步不抖布局 | 可借：Hero/Score 定高，空态不换块级插画 |
| **Treemap Analyze** | 磁盘地图 | 产品明确不做 |

**启示**：Mole 用「分家」解决监测与清理抢首屏；Prune 用**同一页内主次**解决，而不是再加一个 Status tab。

### 2.3 Vitals（直接竞品 · 监测 UX 标杆）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **Overview 磁贴** | 每域：主读数 + 细分 + **背后最忙的 App** | **强烈可借**：Mem/CPU 口径行加一行 culprit（现有 snapshot 派生，零新 IPC） |
| **红只在越界时** | 常态冷静，异常变红 | 已有 warn/hot；保持，勿常驻彩色 |
| **下拉 Overview** | 菜单栏点开即磁贴墙 | Prune 主窗总览承担；菜单栏保持紧凑 |
| **年史 / Projects** | 深历史、dev servers | 功能债，不进 v7 版式 |

**启示**：等权监测墙是 Vitals 的主产品；对 Prune 只适合作为**第二层**。但「数字背后是谁」应渗进四卡，否则总览输在可解释性。

### 2.4 CleanMyMac（通用套件 · 消费者总结页）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **Smart Care** | 一屏总结五类扫描结果 | 可借「一个总结区」= Hero |
| **结果磁贴 + Review / Remove** | 每类扫描一张卡、两按钮 | Remove **不可**上总览；Review ≈ 下钻 |
| **大按钮哲学** | 一键修 | 与零权限/废纸篓/确认流冲突 |

### 2.5 DaisyDisk（磁盘可视化 · 单隐喻）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **整页一个环/旭日** | 视觉即产品 | **可借**：Hero 环必须是首屏唯一大图形；删 Disk 磁贴防双环叙事 |
| **先看见再决定删** | 无魔法清理 | 与 Prune 诚实叙事一致 |

### 2.6 Stats / iStat Menus / eul（通用菜单栏监测）

| 模式 | 做法 | 可借 / 不可借 |
|---|---|---|
| **图标 + mono 读数** | 零文字标签、tooltip 口径 | **已是设计语言**（eul） |
| **模块可拼装** | 用户自选菜单栏件 | 主窗不开放拼装（控高） |
| **无强 CTA** | 只观察 | 总览若学这个会丢掉清理赛道 |

### 2.7 CacheCleaner / Sensei（补充）

- **CacheCleaner**：默认全不勾选、只读优先 —— 强化「总览不预勾删除」。  
- **Sensei**：维护套件侧栏多工具 —— 印证 rail IA 可留，首页不必塞设备/外设卡。

---

## 3. 模式对照 · Prune 现状 vs 品类标配

| 设计问题 | 品类赢家做法 | Prune 现状 | v7 应对 |
|---|---|---|---|
| 打开主窗第一眼 | 可回收 GB（DevCleaner）或 Smart Care | Ribbon 抢先 + Hero 与 Disk 卡重复 | Hero 升为唯一磁盘叙事 + 显式 CTA |
| 风险表达 | 色点分级，危险不预选 | L1–L4 四行占高 | L1–L3 可见，L4 tip |
| 监测密度 | Vitals 多域详卡 / Mole Status 墙 | 六卡同权 + 7 段 Ribbon | Ribbon 合并 Net；四卡；删 Disk/Device |
| 数字归因 | Vitals「谁在后面」 | 磁贴多为止口径/微图 | Mem/CPU/Ports 口径行带 culprit（D5） |
| 清理执行入口 | Quick Clean / Remove | 整卡可点、无按钮文案 | 「去清理」导航；不执行 |
| 历史成就 | 30 日图 / Hall of Shame | 成绩单偏高 | 单行 40px |
| 合成健康分 | Mole Health | 无 | 继续不做 |

---

## 4. 差异化守住（竞品有、Prune 故意不做）

1. **总览一键删除**（DevCleaner Quick Clean / CMM Remove）— 执行只在存储页确认流。  
2. **Health / 综合分**（Mole）— 不可审计。  
3. **Treemap 当首页**（DaisyDisk / Mole Analyze）— 路线图非目标。  
4. **等权八域 Status 墙当默认首页**（Mole Status / 纯 Vitals）— 与「浪费探测器」主张冲突。  
5. **常驻花哨动效 / 宠物** — Quiet Cockpit 纪律。

---

## 5. 反哺 v7 的增量（相对原 Action Cockpit）

原方案 A 在竞品对照下**方向正确**，追加：

| ID | 增量 | 来源 | 成本 |
|---|---|---|---|
| **D5** | Mem / CPU 磁贴 `sub` 行优先显示「头号占用进程/App」；Ports 显示「冲突或对外暴露数」若有 | Vitals Overview | S · 现有 store 派生，无则回退现口径 |
| **D6** | Hero 主按钮文案区分：有 L1 量用「去清理」；仅 L3/L4 用「去复核」（避免 Safe Quick Clean 错觉） | DevCleaner 风险语义 | S · i18n |
| — | 其余 D1–D4 不变 | — | — |

---

## 6. 信息来源

- 仓库内：`docs/research/competitive-landscape-2026-11.md`、`prune-sellable-position-2026-11.md`  
- DevCleaner：官网 / Product Hunt / 教程页（风险分级 + Quick Clean + 菜单栏徽章）  
- Mole：mole.fit docs /《Designing Mole to Stay Out of the Way》（Status bento、确认前计划、Quiet）  
- Vitals：vitalsmac.com Overview 磁贴文案结构（主读数 + 细分 + 背后 App）  
- CleanMyMac：Macworld 2025 评测（5.0 磁贴化 Smart Care）  
- DaisyDisk：官网（单环隐喻、先看见再删）  
- Stats / iStat Menus：官网与对比文（菜单栏模块化）

---

## 7. 一句话给设计拍板

> 竞品证明：**清理赛道首页 = 可回收主数字 + 分级 + 强 CTA**；**监测赛道首页 = 多域 + 归因**。  
> Prune 总览用前者做主骨架、后者做四卡增强，就能同时不像 CleanMyMac、也不像又一个 Stats。
