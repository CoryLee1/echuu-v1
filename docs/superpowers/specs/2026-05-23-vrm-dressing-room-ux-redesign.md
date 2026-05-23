# VRM Dressing Room — UX 重设计 (Design Spec)

**日期**：2026-05-23
**作者**：Cory + Claude (brainstorming)
**目标文件**：`echuu-ux-r3f-vite/src/components/VRMDressingRoom.tsx` (2015 行) → 模块化 ~40 文件
**路由**：`http://127.0.0.1:5177/vrm-dressing-room`

---

## 1. 概览

### 1.1 项目背景

`VRM Dressing Room` 是 ECHUU 项目下的一个独立 Lab 工具（位于 `echuu-ux-r3f-vite` 子项目），用于装载 VRM 模型、retarget FBX 动画、调相机、录视频、和 Blender 双向交换 JSON。它当前是一个 2015 行的单文件 React 组件，功能丰富但交互古早。

### 1.2 目标用户（优先级）

1. **开发者 / 高级动画师**（主）—— 在 R3F 生态里没有现成的 VRM 编辑器，开发者用它做 Blender ↔ R3F 数据互通和 retarget 验证
2. **VTuber 主播**（次）—— 想给自己的角色摆 pose、试镜头、录段子
3. **短视频剪辑师 / MCN**（再次）—— 批量产 VTuber 短视频/直播切片

工具定位是 **"R3F + VRM 的 Blender / DCC 工具"**，不是消费级剪辑器，但要把交互体验做到现代 DCC 工具水平（gizmo + 拖拽 + contextual panel）。

### 1.3 目标

- 把当前"按钮驱动 + 全局 active 态 + 6 tab 永远塞满"的交互，重构成 **"剪映/Sequencer 风的拖拽 + 上下文敏感的 panel + viewport gizmo"** 的现代 DCC 编辑器体验
- 保留所有现有能力（dollycurve、Blender JSON、5 种 avatar effect、retarget report 等），它们是这个工具的核心价值
- 把 2015 行单文件拆成 ~40 个 < 200 行的组件，引入 token 化设计系统，让 B/C 阶段可持续迭代

### 1.4 非目标 (Out of scope)

- 不重新设计 ECHUU 主站（`src/app/v1/*`）。Lab 是独立工具
- 不引入 monorepo / 共享 UI 包（成本超出本次 scope，未来再说）
- 不做多视图 PiP、空间音频、lip sync（C3 层，明确不做）

---

## 2. 问题诊断

### 2.1 当前一个典型 dev session

```
打开 /vrm-dressing-room
 ↓ Library 点 Import VRM → 文件框选 .vrm
 ↓ Library 点 Import FBX → 文件框选 .fbx
 ↓ 模型加载 …（无加载反馈）
 ↓ Inspector → Model tab → 调 Scale / Y offset 找位置
 ↓ Inspector → Camera tab → 6 视图按钮 + View Y / dist 试镜头
 ↓ 想录视频 → 滚到 Inspector → Export tab → Record Timeline
 ↓ 想给 Blender 导 JSON → 还在 Export tab → Export Blender JSON
 ↓ 看 retarget 对不对 → 切到 Inspector → Rig tab 看 report
 ↓ 想加第二个 motion clip → 滚到底部 Timeline → 点 + Motion Clip 按钮（用 active 资源）
 ↓ 想换 clip 的角色 → 选中 clip → 在 Inspector 字段里换 Character select
```

### 2.2 七大痛点

| ID | 痛点 | 现象 |
|---|---|---|
| **P1** | 心智模型分裂 | `activeCharacterId` / `activeAnimationId` 全局态 vs timeline clip 各自指定 character —— 两套真理来源 |
| **P2** | 资源 → 轨道完全断联 | 左侧 Library 和底部 Timeline 没有任何手势/视觉关联；`+ Motion Clip` 按钮不告诉你它会用哪个资源 |
| **P3** | Inspector 6 tab 既不按时间也不按对象 | Camera / Model / Render / FX / Export / Rig 混了"对象属性 + 全局设置 + 动作 + 诊断" |
| **P4** | Bottom dock 双范式 | Timeline tab clip-based vs Camera Curves tab keyframe-based，同区域两套交互 |
| **P5** | 无项目状态 / 无 undo | 刷新就丢；只能 JSON 导出；上传 file 用 `URL.createObjectURL` 会话级；没有 undo/redo |
| **P6** | 单文件 2015 行 + 大量裸 HTML | 18 个 useState 散布，零设计 token，零组件复用 |
| **P7** | 模型/相机无 viewport gizmo | 调 transform 只能 Inspector 输数字，违反 3D 编辑器最基本预期（W/E/R + gizmo） |

### 2.3 与剪映对比的差距

| 剪映/CapCut 有的 | 当前缺的 |
|---|---|
| 素材区拖到轨道 | ❌ 没有任何拖拽 |
| 拖动 clip body 移动 | ❌ clip 是 `<button>` 无法拖 |
| 拖动 clip 边缘 trim | ❌ |
| 多轨道堆叠 | ⚠ 现在只有 avatar / camera 两条 |
| 缩略图/波形预览 | ❌ clip 上只有文字 label |
| Hover 预览资源 | ❌ |
| Snap 吸附（playhead / 其他 clip） | ❌ |
| 撤销 / 重做 | ❌ |
| 项目保存 | ⚠ 只有 JSON 手动 export |

---

## 3. 分阶段策略

项目分 3 阶段渐进交付，每阶段独立 PR、独立可运行：

| 阶段 | 主题 | 风险 | 时间估算（1 人） |
|---|---|---|---|
| **A** | 拖拽 + 组件规范化 + 文件拆分 | 中（重构面广，行为对等回归） | 4-6 周 |
| **B** | Inspector 重组 + 信息架构 | 低 | 2-3 周 |
| **C** | 新功能（undo/项目/音频/字幕/blendshape...） | 中（每个 sub-feature 独立可控） | 4-8 周（看做到哪一层） |

---

## 4. A 阶段 —— 拖拽 + 组件规范化 + 文件拆分

### 4.1 Layout 重组

> 下图是 **A+B+C 全部完成后的终态布局**，便于一次看清楚整体结构。`(C)` 标记的元素在 C 阶段添加；`(B 阶段移过来)` 标记的是 B 阶段才落位的元素。A 阶段只搭骨架 + 已有内容（不含 audio / caption / 6-view HUD）。

```
┌─────────────────────────────────────────────────────────────────────┐
│ TOPBAR  | brand | project name (editable) | save | undo/redo |     │
│         | playback transport | record | export ▾ | help            │
├──────────┬──────────────────────────────────────────┬───────────────┤
│ LIBRARY  │              VIEWPORT (3D)               │   INSPECTOR   │
│ (tabbed) │   ┌─────────────────────────────────┐    │ (context-     │
│ char     │   │  6-view HUD  ←  (B 阶段移过来)  │    │  sensitive,   │
│ motion   │   │                                  │    │  4 阶段渐进)  │
│ camera   │   │       3D scene                   │    │               │
│ audio(C) │   │       (gizmo on selection)       │    │               │
│ hdr      │   │                                  │    │               │
│          │   │  status HUD                      │    │               │
│ 缩略图   │   └─────────────────────────────────┘    │               │
│ + 拖拽源 │                                          │               │
├──────────┴──────────────────────────────────────────┴───────────────┤
│ TIMELINE DOCK (always visible)                                       │
│  ── Ruler ─ Playhead ─────────────────────────────────────────────  │
│  🎬 cory       ▌▌▌▌  ▌▌▌      ▌▌▌▌▌▌                          x ☰ │
│  🎬 angel              ▌▌▌▌▌▌▌▌▌▌                              x ☰ │
│  📷 camera   [front]──[orbit]──[dolly inline expand ↕]         x ☰ │
│  🔊 audio (C)                                                   x ☰ │
│  💬 caption (C)                                                 x ☰ │
│  + Add Track                                                         │
└──────────────────────────────────────────────────────────────────────┘
```

**变化要点：**
- Library 改成 tabbed。**A 阶段激活 4 个 tab**：Character / Motion / Camera / HDR。Audio tab 在 C1.1 添加；Caption 不是 Library tab（是 timeline track，文本直接在 clip 上 inline 编辑）
- Library item **带缩略图**，是拖拽源（A 阶段先 placeholder 占位图标，C1.4 自动生成 VRM/FBX 缩略图）
- **Inspector 上下文敏感**：viewport 选中 VRM → Actor panel；选中 timeline clip → Clip panel；没选 → Scene panel
- **Topbar 整合**：play/pause/loop/speed/record/save/undo/redo/export 全在顶部
- **Timeline 是真主角**：常驻底部，多轨（角色 N 条 + camera 1 条 +(C) audio +(C) caption）

### 4.2 拖拽模型规格

#### 4.2.1 拖拽源 → 目标 矩阵

"Timeline 空白区"在此特指**所有 track 下方的空白行 / "+ Add Track" 区**，不是已有 track 内的空位。

| 拖拽源 | 目标 | 行为 |
|---|---|---|
| 桌面 `.vrm` 文件 | Library Character tab | 添加角色到库 |
| 桌面 `.vrm` 文件 | Timeline "+ Add Track" 区 | 添加角色 + 新建 character track |
| 桌面 `.fbx` 文件 | Library Motion tab | 添加 motion 到库 |
| 桌面 `.fbx` 文件 | Timeline avatar track | 添加 motion + 在落点 frame 创建 clip |
| Library Character item | Timeline "+ Add Track" 区 | 新建 character track，绑该角色 |
| Library Character item | 现有 avatar track header | 把那条 track 的角色换成它（保留 track 上所有 clip） |
| Library Motion item | avatar track 内 | 在落点 frame 创建 motion clip（character 由 track 决定） |
| Library Camera preset | camera track | 在落点 frame 创建 camera clip |
| Library Camera (dollycurve preset) | camera track | 创建 dolly clip |
| 视口选中对象 | (无拖拽) | 用 gizmo 移动/旋转/缩放 |

#### 4.2.2 Clip 本体手势

- **拖 body** → 整体移动（水平）；按 `Shift` 锁轨道（不切换 track）
- **拖左/右 edge** → trim（改 startFrame 或 endFrame）；按 `Alt` 改 offsetFrame 而不是 trim（offsetFrame = clip 内部播放偏移，例如让一个 motion 从第 30 帧开始播而非 0）
- **双击 clip** → 切到 Inspector 该 clip 的 props
- **右键 clip** → 上下文菜单（Duplicate / Delete / Split at playhead / Mute / Properties）
- **选中后键盘**：`Delete` 删除，`Cmd/Ctrl+D` 复制，`[` / `]` 设置 in/out point，`X` 在 playhead 切分

#### 4.2.3 Snap 吸附

- 吸附到 **playhead**（黄色磁吸线 ±3px）
- 吸附到 **其他 clip 的边缘**（紫色磁吸线）
- 吸附到 ruler **整秒/整帧**
- 按 `Cmd/Ctrl` 临时禁用吸附

#### 4.2.4 落点 frame 计算

拖入时鼠标 X 对应轨道时间映射，**先用鼠标 X 决定 frame**（不用 currentFrame）。这是与"剪映"对齐的核心：视觉预期是"放在哪它就在哪"。

#### 4.2.5 视觉反馈

- 拖出 Library item 时显示 ghost rectangle 跟随鼠标
- 进入 Timeline 区域时，鼠标下方的 track 高亮 + 落点 vertical line
- 不合法拖拽（如 FBX 拖到 camera track）显示 forbidden cursor + 红色边框

### 4.3 心智模型修正（解决 P1）

**砍掉 `activeCharacterId` / `activeAnimationId` 全局态**。

新模型：
- **Library** 是单纯的资源池，无"active"概念
- **Timeline** 是唯一事实来源：当前帧用什么 character + 什么 motion，完全由 timeline clip 决定
- **Viewport** 显示的是 timeline 当前帧的合成结果
- **Selection** 是单独的轻量概念：在 viewport / timeline 里点了什么，Inspector 就显示什么 —— 不影响播放

### 4.4 视觉系统 / 设计 token

**视觉参考方向**：
- 主参考：Linear / Vercel dashboard dark dense editor 风（高对比、紧凑 spacing、subtle border）
- Timeline 参考：Cavalry / After Effects / 剪映网页版
- Panel 参考：Spline 3D editor、shadcn 默认 dark 主题

**Design tokens** (`src/components/lab/tokens.css`)：

```css
:root {
  /* surfaces */
  --lab-bg:        #0a0e14;
  --lab-panel:     #11171f;
  --lab-panel-2:   #161d27;
  --lab-border:    #1f2a36;
  --lab-border-strong: #2c3a4a;

  /* text */
  --lab-text:      #e7eef5;
  --lab-text-mute: #7c8a9b;
  --lab-text-dim:  #4d5a6b;

  /* accents (沿用现有) */
  --lab-cyan:      #8bffea;   /* avatar track / primary */
  --lab-purple:    #3d0bc4;   /* camera track / secondary */
  --lab-amber:     #f6c177;   /* audio track (C) */
  --lab-violet:    #b48ead;   /* caption track (C) */
  --lab-red:       #ff6b6b;   /* error / forbidden */

  /* track */
  --track-h-character: 44px;
  --track-h-camera:    32px;
  --track-h-audio:     32px;
  --clip-radius:       4px;

  /* timing */
  --motion-fast: 120ms;
  --motion-base: 200ms;
}
```

### 4.5 组件库基础

**装 tailwind v3 (vite plugin)** + 选择性复制 shadcn primitive 到 `src/components/lab/ui/`：

| 来源 | 组件 |
|---|---|
| shadcn 复制 | Button, Tabs, Slider, DropdownMenu, ContextMenu, Tooltip, Toggle, ToggleGroup, Popover, Dialog, ScrollArea, Separator, Label, Input, Select |
| 自建 | IconButton, NumberInput, ColorSwatch, AssetTile, TrackHeader, ClipBody, DragGhost, EmptyState, FilePickerLabel |
| drei | TransformControls (gizmo) |

**为什么 shadcn**：复制粘贴而非 npm 包 → 体积可控；与 Next.js 主站视觉一致；完全可改样式。

### 4.6 状态管理

现状：主组件 18 个 `useState` + 6 个 `useRef` 散布。

新方案：4 个 Zustand store + 1 个 history 中间件（C0）。

```ts
useLibraryStore     // assets: VRMs, FBXs, cameras, audio, hdr — 资源池
useTimelineStore    // tracks, clips, currentFrame, playing, loop, timeScale
useSelectionStore   // 当前选中的 actor / clip / track / 空
useRenderStore      // settings: light, fx, exposure, grid 等
useHistoryStore     // (C0) snapshot 栈
```

**关键约束**：
- 高频读写（useFrame 里的 vrm transform）**仍走 useRef**，不进 store
- store 只放"用户编辑过的状态"和"派生需要快照的状态"
- 选中态独立 store —— 让"点选了什么"不污染主时间轴

### 4.7 文件拆分目录

```
echuu-ux-r3f-vite/src/components/lab/
├── VRMDressingRoom.tsx           # ~50 行：装配 shell
├── tokens.css                    # 设计 token
├── ui/                           # 10-12 个 shadcn primitive
├── shell/                        # 5 个布局壳
│   ├── LabShell.tsx              # grid layout
│   ├── Topbar.tsx
│   ├── LibraryPanel.tsx
│   ├── InspectorPanel.tsx
│   └── TimelineDock.tsx
├── library/                      # 7 个：Tabs / 4 个 tab 内容 / AssetTile / DropZone
├── timeline/                     # 10 个：Ruler / Track / Clip / Playhead / DragHandles / 拖拽工具
├── viewport/                     # 8 个：Canvas / VrmActor / DollyCameraRig / SceneLighting / SceneEffects / ViewportGrid / ViewportSelection (gizmo) / ViewportHud
├── inspector/                    # 6 个：Router / ScenePanel / ActorPanel / ClipPanel + shared 控件
├── topbar/                       # 5 个 Transport / History / Record / Export / ProjectTitle
├── store/                        # 4-5 个 zustand store
└── domain/                       # types.ts + 纯函数（timeline / frame / transferJson 等）
```

**拆分原则**：
- 每个 React 文件单一职责：要么"组件"，要么"hook"，要么"纯函数"
- `viewport/` 下面可以 import three.js，其他目录禁止 import three.js
- `store/` 不 import React 组件
- `domain/` 零 React、零 three.js（pure TS，方便单测）

### 4.8 迁移策略（A.1 - A.10）

```
A.1  引入 tailwind + 复制 shadcn primitive (10 个)，不动业务，跑得通
A.2  抽 domain/ + types.ts + 4 个 store；主组件改用 store 但 UI 不变（行为对等）
A.3  拆 shell/ 五个布局容器；UI 视觉变成 token-driven，但功能未动
A.4  拆 viewport/；加 ViewportSelection + TransformControls (gizmo)
A.5  拆 inspector/ 成 4 个 contextual panel 的 routing 框架（panel 内容在 B 重组）
A.6  拆 library/ + AssetTile 加（placeholder）缩略图；拖拽重排
A.7  ⭐ 实现拖拽核心：Library → Timeline 的 DnD（4.2.1 矩阵）
A.8  ⭐ 实现 Timeline clip 内部手势：拖 body / 拖 edge / snap / 右键菜单
A.9  彻底删除 `active*` 全局态、`+ Motion/Camera Clip` 按钮、Prev/Next/Move Up 按钮
A.10 键盘快捷键基础、空状态文案、加载反馈最小集
```

每个 sub-step 独立 commit / PR，出问题可 revert。A.1 - A.9 完成后行为应与现版本对等（A.7/A.8 引入了新增的拖拽能力）。

---

## 5. B 阶段 —— Inspector 重组 + 信息架构

不动功能本身，只把它们搬家、合并、解散。

### 5.1 信息架构对照

| 维度 | 现状 | B 阶段 |
|---|---|---|
| Inspector | 6 个常驻 tab | 3 个 contextual panel（Scene / Actor / Clip） |
| 6 视图相机预设 | Inspector → Camera tab | **viewport HUD** 顶部一排 |
| Render / Lighting / FX | Inspector 散在 3 个 tab | 收敛到 **Scene panel** |
| Export | Inspector → Export tab | **Topbar 的 Export ▾ 菜单** |
| Retarget report | Inspector → Rig tab | **Clip panel** 的 sub-section |
| Camera 心智 | 散在 3 处 | 唯一来源是 timeline camera track + Clip panel |
| dollycurve graph editor | Bottom dock 第 2 个 tab | timeline 内 **inline expand**（行高 3x） |
| Library 重排 | "Move Up" 按钮 | 拖拽重排（A.6 已做） |

### 5.2 Inspector 三 contextual panel

**Empty selection → Scene Panel**
```
Project          name (editable) / fps / frame range / canvas size / aspect
Stage            grid (show / fade dist / color) / show stats / transparent bg
Lighting & HDR   HDR file / environment intensity / ambient / key / rim / exposure
Global FX        mode (none / outline / poster / bitmap / ascii / sprint) / color / strength / granularity
```

**Actor selection (viewport 选中 VRM) → Actor Panel**
```
Header           cory.vrm · VRM 1.0 · [editable display name]
Transform        position X/Y/Z · rotation X/Y/Z (toggle euler/quat) · scale (uniform / per-axis)  (gizmo synced)
Geometry         VRM version / normalized facing (+Z) / bounds  (read-only)
Overrides        outline color / enable FX / (predict) mocap source
```

**Clip selection → Clip Panel**

Avatar motion clip:
```
Header           "Running cycle" · avatar track: cory
Source           motion: Running.fbx [change ▾] / character: cory (locked by track)
Timing           start / duration / offset / speed / blend in / blend out
Actions          enable/mute · duplicate · split at playhead · delete · reverse (C)
Retarget Report  raw tracks / mapped tracks / duration / error (collapsible)
```

Camera clip:
```
Header           "Dolly reveal" · camera track
Type             ◉ Preset [ Front / Back / Left / Right / Top / Bottom / Orbit ]
                 ○ Dollycurve [ Open inline editor ↓ ]
Timing           start / duration / blend in / blend out · enable/mute
```

### 5.3 Viewport HUD

```
┌──────────────────────────────────────────────────────────────┐
│ [Front] [Back] [Left] [Right] [Top] [Bot] │ [Orbit] [Free]  │  顶 HUD
│                                                              │
│                                                              │
│                     3D scene                                 │
│                                                              │
│                                              ┌────────────┐ │
│                                              │ ◎ cory     │ │  选中态 HUD
│                                              │ [W][E][R]  │ │  W=trans / E=rot / R=scale
│                                              └────────────┘ │
│                                                              │
│ ● Rec 00:12 │ FPS 60 │ Frame 045 │ cory + Running           │  底 HUD
└──────────────────────────────────────────────────────────────┘
```

`W/E/R` 是 Blender/Maya 的肌肉记忆，drei `TransformControls` mode 直接对应。

### 5.4 Camera Curves 收敛 —— inline expand

干掉 Bottom dock 的 "Camera Curves" tab。改成：

- camera track 上 dollycurve 类型 clip 显示迷你 graph icon
- 双击 dollycurve clip（或在 Clip panel 点 "Open inline editor"）→ camera track 行高从 32px 临时变成 ~180px，露出 mini graph editor（dollycurve 的 Timeline + GraphEditor 组件）
- 行外（关闭）按钮恢复 32px
- 同一时刻最多一个 dolly clip 展开 inline editor —— 选其他 clip 就自动收起

好处：单一时间轴范式、时间映射对齐主时间轴、不展开时占用空间和普通 clip 一样。

### 5.5 迁移策略（B.1 - B.8）

```
B.1  抽 InspectorRouter + 3 panel 框架（Scene / Actor / Clip）
B.2  移植 6 tab 内容到对应 panel（按对象/全局/clip 重分配）
B.3  Export 抬到 Topbar dropdown，Inspector Export tab 删除
B.4  Viewport HUD 重写：6-view 移过来，加 W/E/R 切换
B.5  dollycurve 改成 timeline inline expand；Bottom dock 取消 tab
B.6  retarget report 嵌入 Clip panel，Inspector Rig tab 删除
B.7  Library 拖拽重排（已 A.6 做，B 这里清理残留按钮）
B.8  selection ↔ Inspector 联动的完整通联测试
```

---

## 6. C 阶段 —— 新增功能

### 6.1 功能候选评分

| 功能 | 价值 | 成本 | 层级 |
|---|---|---|---|
| Undo / Redo | ★★★★★ | 中 | **C0** |
| 项目保存/加载 (localStorage + .echuu.json) | ★★★★★ | 低 | **C0** |
| 9:16 竖屏导出 | ★★★★★ | 低 | **C0** |
| 加载状态 / 进度反馈 | ★★★ | 低 | **C0** |
| 音频轨 + 视频导出含音 | ★★★★★ | 中 | **C1** |
| 字幕 / Caption 轨 | ★★★★ | 中 | **C1** |
| Blendshape / 表情轨 | ★★★★★ | 中-高 | **C1** |
| 资源缩略图自动生成 | ★★★★ | 中 | **C1** |
| 键盘快捷键全集 | ★★★★ | 低 | **C1** |
| 多分辨率导出 (4K/1080/720) | ★★★ | 低 | **C1** |
| HDR 预设库 | ★★★ | 低 | **C1** |
| 命令面板 Cmd+K | ★★★ | 中 | **C2** |
| Mocap 实时输入预览 | ★★★ | 高 | **C2** |
| 多视图 PiP | ★★ | 高 | **C3** 不做 |
| 空间音频 / lip sync | ★★ | 极高 | **C3** 不做 |

### 6.2 迁移策略

```
C0  ── 基础体验补足（A/B 完成后立即做）
  C0.1 history middleware + undo/redo (snapshot-based on store)
  C0.2 Project save/load: localStorage auto-save + .echuu.json file
       ⚠ 必须把 file 二进制存进 IndexedDB（不是 Object URL），否则重开打不开 asset
  C0.3 9:16 / 1:1 / 16:9 canvas size 切换 + 对应导出
  C0.4 加载状态：VRM/FBX/HDR loading skeleton + 进度

C1  ── 内容创作能力
  C1.1 Audio track + clip + WebAudio 播放管线 + 导出 muxer (ffmpeg.wasm)
  C1.2 Caption track + clip + 文本 inline 编辑 + 字幕样式
  C1.3 Blendshape track + 表情 preset (happy/angry/blink/aa) + curve edit
  C1.4 Asset 缩略图自动生成：VRM offscreen canvas snapshot；FBX 首帧渲染
  C1.5 键盘快捷键全集 + 帮助页
  C1.6 多分辨率导出 (4K/1080/720) + bitrate 选项
  C1.7 HDR 预设库（内置 4-6 张 + 自定义上传）

C2  ── 进阶（看用户反馈再启动）
  C2.1 Command palette (Cmd+K)
  C2.2 Mocap webcam → VRM realtime（从主站 dressing-room 移植 Kalidokit 管线）

C3  ── 不做：多视图 PiP / lip sync / 空间音频
```

---

## 7. 现有功能取舍清单

| 现有功能 | 处置 | 何时落地 |
|---|---|---|
| VRM 0.x/1.0 加载 + `rotateVRM0` 归一化 | ✅ 保留 | A |
| FBX retarget (`remapAnimationToVrm`) | ✅ 保留 | A |
| 6-view camera preset | ✅ 保留 → 移到 viewport HUD | B |
| Free observe / Orbit 3/4 | ✅ 保留 → HUD | B |
| dollycurve camera + GraphEditor | ✅ 保留 → inline expand | B |
| 5 种 avatar effect（outline/poster/bitmap/ascii/sprint）+ color/strength/granularity | ✅ 保留 → Scene panel | B |
| HDR background + envIntensity | ✅ 保留 → Scene panel | B |
| Grid / Stats / Transparent BG | ✅ 保留 → Scene panel | B |
| 3 灯（ambient/key/rim）+ Exposure | ✅ 保留 → Scene panel | B |
| Model transform 数字字段 | ✅ 保留 + 加 viewport gizmo | A |
| Play/Pause/Loop/Speed/Restart | ✅ 保留 → Topbar | A |
| Manual record (webm) | ✅ 保留 → Topbar | A |
| Record timeline (auto webm) | ✅ 保留 → Topbar | A |
| Export Blender JSON | ✅ 保留 → Topbar Export ▾ | B |
| Export / Import Camera JSON | ✅ 保留 → Export ▾ + Open ▾ | B |
| Export Migration JSON | ⚠ 改造 → 合并进 Save Project (.echuu.json) | C0 |
| Export Timeline JSON / Import Timeline JSON | ⚠ 改造 → 合并进 Save Project | C0 |
| Import Transfer JSON (含 Blender 反向导入) | ⚠ 改造 → 进 Open ▾ menu | B |
| Library 列表 + select dropdown | ⚠ 改造 → tile 缩略图栅格，select 删除 | A |
| Camera key jump F1/F55/F110 按钮 | ⚠ 改造 → ruler 上的 marker | B |
| `activeCharacterId` / `activeAnimationId` 全局态 | ❌ 删除 | A.9 |
| `Move Up` 按钮 | ❌ 删除 → 拖拽重排替代 | A.6 |
| `+ Motion Clip` / `+ Camera Clip` 按钮 | ❌ 删除 → 拖拽创建；保留右键 "Add at playhead" 快捷 | A.7 |
| `Prev / Next` character/animation 按钮 | ❌ 删除（无 active 概念） | A.9 |
| Inspector 顶部 6 tab | ❌ 删除 → contextual panel 替代 | B.1 |
| Bottom dock 的 "Camera Curves" tab | ❌ 删除 → inline expand 替代 | B.5 |

**统计**：保留 18 项 / 改造 7 项 / 删除 7 项。

---

## 8. 风险与取舍

### 8.1 风险

| 风险 | 描述 | 缓解 |
|---|---|---|
| **R1** A 阶段范围过大 | 10 个 sub-step、~40 个新文件，4-6 周一人 | 严格守住 A 不动 B/C 内容；每个 sub-step 独立 commit/PR |
| **R2** `active*` 全局态删除 | A.9 一刀切，UI 残留依赖会爆 | A.7/A.8 完成后做"全文 grep active 用法"清单，A.9 前确认无遗漏 |
| **R3** Object URL → IndexedDB 迁移 | C0.2 必须把 file 二进制存进 IndexedDB，否则保存的项目重开打不开 asset | C0.2 sub-step 内一并完成；可参考主站 `s3://nextjs-vtuber-assets/` 的 proxy 模式 |
| **R4** Blendshape 轨工程不确定性 | C1.3 涉及 VRM expression manager + curve evaluator | 先做 preset (happy/angry/aa/blink) MVP，curve edit 后续；可降级到 C2 |
| **R5** ffmpeg.wasm 体积 | C1.1 音视频合并要 ~25MB wasm | 用 dynamic import，仅 export 时拉；考虑服务端转码做备选 |
| **R6** tailwind 引入与现有 global.css 冲突 | A.1 装 tailwind 后可能影响其他 Lab 页面（loading / playground 等） | 通过 `content` 路径限制只扫 `src/components/lab/**`；其他页面 CSS 不变 |

### 8.2 关键取舍

- **不引入 monorepo**：`echuu-ux-r3f-vite` 和主站 `src/` 仍各自维护 UI；视觉趋同靠 token + shadcn 风格而非共享代码
- **保留全部 5 种 avatar effect**（含 ASCII / Sprint 偏 demo 风）：移走成本低，保留可玩性
- **9:16 不延后**：放 C0 而非 C1，因为 VTuber 短视频核心比例
- **mocap 实时输入降到 C2**：主站已有，Lab 不优先

---

## 9. 成功指标

A 阶段完成时应达到：
- [ ] 所有现有功能（取舍清单标 ✅ 的 18 项）行为对等
- [ ] 主组件文件 < 100 行；任一文件 < 200 行
- [ ] 单文件 18 个 useState 全部迁移到 4 个 store
- [ ] Library → Timeline 拖拽 4.2.1 矩阵的 10 行全部可用
- [ ] clip 拖 body / 拖 edge / snap 三种手势可用
- [ ] viewport 选中 VRM 可用 W/E/R + gizmo 编辑

B 阶段完成时：
- [ ] Inspector 6 tab 不复存在；Scene/Actor/Clip 三个 contextual panel 覆盖所有原 tab 内容
- [ ] 6-view 按钮在 viewport HUD；Export 在 Topbar
- [ ] dollycurve graph 改成 timeline inline expand；Bottom dock 单范式
- [ ] selection ↔ Inspector 联动通联无遗漏

C0 完成时：
- [ ] Undo/Redo 可工作（至少覆盖 timeline 操作 + transform）
- [ ] 项目可保存到 localStorage 自动 + 手动导出 .echuu.json
- [ ] IndexedDB asset 存储工作
- [ ] 9:16 / 1:1 / 16:9 切换 + 导出符合该比例

---

## 10. 待决问题（写完仍未决）

无。所有 P0 设计决策（用户、scope、轨道结构、组件库、Inspector 重组、Camera Curves 收敛、C 分层、取舍清单）已在 brainstorm 阶段全部确认。

实施细节（如 DnD 库选型 react-dnd vs dnd-kit、Zustand history middleware 选型 zundo vs 自建、ffmpeg.wasm 替代方案）放在 writing-plans 阶段决定。

---

## 附录 A：相关文件

- 主目标：`echuu-ux-r3f-vite/src/components/VRMDressingRoom.tsx`（2015 行）
- 配套 CSS：`echuu-ux-r3f-vite/src/components/VRMDressingRoom.css`
- App 入口：`echuu-ux-r3f-vite/src/App.tsx`
- Retarget 实现：`echuu-ux-r3f-vite/src/lib/vrmRetarget.ts`
- 依赖：`@pixiv/three-vrm` 3.4 / `@react-three/fiber` 8.18 / `@react-three/drei` 9.122 / `@react-three/postprocessing` 2.19 / `dollycurve` 0.1 / `zustand` 4.4 / `lucide-react` 0.536

## 附录 B：参考视觉

- Linear, Vercel dashboard（dark dense editor）
- Cavalry, After Effects（timeline / track / clip）
- Spline 3D editor（panel layout）
- shadcn/ui default dark（component baseline）
- CapCut 网页版（drag-to-track 交互）
