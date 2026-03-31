# GLB -> VRM Retarget 调试工作台总结

日期：2026-03-31  
适用范围：`src/app/[locale]/r3f-export-test` 调试页、Blender 导出桥接验证

## 目标

本次调试页的目标不是做生产 UI，而是建立一条可验证的桥接链路：

1. 在同一画面同时渲染 GLB 与 VRM。
2. 从 GLB 选择 clip，并将其重定向到 VRM。
3. 允许现场调试位移、表情、对象变换、层级结构。
4. 为 Blender -> 主程序流程提供可重复验证的观察面板。

## 已实现能力

## 1) 双模型并排 + 同 clip 重定向

- 左：`scene3.glb`
- 右：`Armature.vrm`
- 可从下拉选择 clip（按 index，避免同名 clip 冲突）
- 右侧 VRM 使用 `remapAnimationToVrm()` 播放重定向动画

## 2) 动画稳定性修正

- 支持锁定高度：
  - 当前默认策略为禁用重定向后 position 轨道，只保留旋转轨道，避免“播放后下沉”。
  - 这是为了对齐“GLB 脚底原点 vs VRM 胯原点”差异。
- 同时保留 `Y Offset` 手动补偿。

## 3) 表情迁移

- 当前样本 `scene3.glb` 无 weights 动画轨道（`r/t/w = 181/181/0`）。
- 但包含静态 morph 默认值，因此做了静态值迁移：
  - 示例：`Fcl_ALL_Joy -> happy/joy`
- 并提供面板实时调 expression。

## 4) 交互调试工作台

- 右上 `VRM Tuning Panel`
  - `Y Offset`
  - Expression 滑杆
- 右下 `Model Inspector`
  - 选中对象
  - 世界坐标/旋转/缩放
  - 可直接输入并应用世界变换
  - 层级树
  - Gizmo 模式（Move/Rotate/Scale）
  - Select GLB / Select VRM 显式切换

## 5) 选中高亮 + 头顶标签

- 选中对象有 outline 高亮（postprocessing）
- 头顶显示标签：`scene3.glb.GLB` / `Armature.vrm.VRM`

## 核心经验（重要）

## A. “animations 数量 > 0”不代表可播

必须看 clip 时长：

- `duration = 0`: 静态 pose（如 T-Pose）
- `duration > 0`: 才是时序动作

## B. 同名 clip 必须按 index 处理

许多导出文件中 clip 名会重复（如两个 `ArmatureAction`）。  
如果按 name 找 action，容易“看起来切换了但其实没有”。

## C. 原点策略必须先定

下沉/漂移问题通常来自根位移策略不一致：

- A 模型脚底为参考
- B 模型胯骨为参考

建议明确两种模式：

1. **In-place（推荐调试默认）**：禁 position 轨道，仅保留 rotation。
2. **Root motion**：允许 position 轨道，角色随动画位移。

## D. VRM 每帧更新不可省

仅 `AnimationMixer.update(delta)` 不够，需同步 `vrm.update(delta)`，否则结果可能与预期不一致。

## E. 表情迁移分两类

1. `weights` 轨道迁移（时序）
2. mesh 默认 morph 值迁移（静态）

当前样本是第 2 类，故表现为“表情能对齐，但不是随时间变化”。

## Blender 导出建议（为 1:1 remap 准备）

1. 明确坐标系与前向轴，导出前固定。
2. 统一骨骼命名风格，尽量贴近映射表。
3. 确保动作 clip 为非 0 时长。
4. 决定 root motion 策略并与程序侧一致。
5. 若要迁移表情动画，确保导出 `weights` 轨道，不只保留默认 morph 值。

## 多 VRM 复用策略

这条链路不仅适用于单一 VRM：

- 核心是“GLB/FBX -> 规范化骨架空间 -> VRM humanoid”。
- 对不同 VRM 需要保留模型级修正参数（offset/sign flip/height policy）。
- 这与 Mixamo -> VRM 的思路一致，本质是可扩展的通用 retarget 管线。

## 下一步建议

1. 增加 `Lock Height / Root Motion` 面板开关（当前是代码常量）。
2. 增加 `mapped/unmapped bones` 实时面板。
3. 增加时间轴 scrubber（定位某帧问题）。
4. 将调试参数导出为 JSON preset，便于复现与回归。

