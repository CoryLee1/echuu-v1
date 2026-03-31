# GLB -> VRM Retarget 调试手册

本文基于 `r3f-export-test` 页面的实战排查，总结 Blender 导出到主程序桥接时的关键经验。

## 1. 目标与结论

- 目标：把 `scene3.glb` 的骨骼动画重定向到 `Armature.vrm`，并在同一场景中对照调试。
- 结论：路径可行，但要稳定达到接近 1:1 的效果，必须同时处理：
  - 骨骼映射
  - 坐标系与根位移策略
  - 表情/Blendshape 映射
  - 交互调试工具（选中、gizmo、可视化面板）

## 2. 最小可行链路（MVP）

1. 左侧加载 GLB，右侧加载 VRM。
2. 从 GLB 当前 clip 生成临时 source（只挂当前 clip）。
3. 调用 `remapAnimationToVrm(vrm, source)` 得到 VRM clip。
4. 用 `AnimationMixer` 在 VRM 场景播放重定向后的 clip。
5. 每帧执行：
   - `glbMixer.update(delta)`
   - `vrmMixer.update(delta)`
   - `vrm.update(delta)`（关键）

## 3. 常见问题与根因

### 3.1 看起来有 animations，但模型不动

- 现象：`animations > 0`，仍然 T-Pose。
- 根因：clip `duration=0`，本质是静态姿态快照，不是时间动画。
- 处理：优先选择 `duration > 0` 的 clip。

### 3.2 选 clip 看起来没变化

- 现象：切换下拉项但动作几乎不变。
- 根因：同名 clip 覆盖（例如多个 `ArmatureAction`）。
- 处理：按 `index` 选 clip，不按 `name`。

### 3.3 VRM 重定向后“下沉”

- 现象：手动调了 Y，播放后又往下掉。
- 根因：动画位置轨道（尤其 hips/root）每帧覆盖高度。
- 处理策略：
  - 调试阶段：禁用 VRM clip 的 `position` 轨道（只保留旋转）。
  - 或只锁定 hips Y 分量（保留 X/Z root motion）。

### 3.4 VRM 能渲染但看似不更新

- 根因：只 `mixer.update()`，未 `vrm.update(delta)`。
- 处理：两者都要执行。

### 3.5 点不到模型

- 根因：仅靠 mesh 原生事件时，命中会受层级与控制器抢事件影响。
- 处理：在 Canvas 层统一做 raycast 选中，并保留按钮兜底。

## 4. Blendshape / Expression 迁移经验

### 4.1 当前资产情况

- `scene3.glb` 可播动作轨道以骨骼为主（rotation/translation）。
- `weights` 动画轨道可能为 0（即没有随时间变化的 blendshape）。
- 但 mesh 上可能有静态 morph 默认值（例如 `Fcl_ALL_Joy` 非 0）。

### 4.2 实战映射做法

- 先读取 GLB mesh 的 `morphTargetDictionary + morphTargetInfluences`。
- 汇总同名 morph 的最大值（跨 mesh）。
- 按语义映射写入 VRM expression：
  - `Fcl_ALL_Joy -> happy/joy`
  - `Fcl_ALL_Angry -> angry`
  - `Fcl_ALL_Sorrow -> sad`
  - `Fcl_ALL_Surprised -> surprised`
  - `Fcl_ALL_Fun -> relaxed`

### 4.3 重要边界

- 没有 `weights` 动画轨道时，只能迁移静态初值，不能还原时序表情变化。
- 若要做完整表情动画迁移，Blender 导出必须包含 `weights` 动画。

## 5. Blender 导出建议（桥接主程序）

### 5.1 骨架与动作

- 保持稳定骨骼命名（尽量贴近已有映射规则）。
- 明确动作是 in-place 还是 root motion。
- 避免导出重复同名 clip（或在导出前重命名）。
- 确保要播放的 clip 有非零时长。

### 5.2 坐标与原点

- 确认角色原点策略（脚底或髋部）并与主程序统一。
- 如果主程序走“锁高度”，导出时建议动作尽量 in-place，减少位移冲突。

### 5.3 表情

- 若要迁移时序表情，确保导出 `weights` 轨道。
- 维护一份 Morph 名称到 VRM 表情名的映射表（可配置）。

## 6. 多 VRM 复用（不仅一个模型）

建议采用“通用重定向 + 模型校正配置”：

- 通用层：
  - 自动骨骼映射
  - 坐标系统一
  - clip 选择策略
- 模型层（每个 VRM）：
  - Y offset
  - per-bone sign flips
  - 位置轨道策略（禁用/锁 Y/保留）

这样可以把同一 GLB 动作稳定迁移到多种 VRM。

## 7. 当前测试页调试能力

- GLB/VRM 并排对照
- clip index 切换
- VRM Y Offset 实时调节
- expression 面板
- 模型点选 + gizmo（move/rotate/scale）
- 世界坐标可编辑并应用
- 选中高亮（outline）
- 头顶名称标签（`xxx.类型`）
- 层级树展示（便于排查节点结构）

## 8. 下一步建议

1. 增加 `mapped/unmapped bones` 面板（映射命中率可视化）。
2. 增加 `Lock Height / Root Motion` 开关。
3. 增加时间轴 scrubber（单帧对比 GLB vs VRM）。
4. 增加配置导出（JSON preset），沉淀每个 VRM 的校正参数。

---

如果后续需要把该调试链路接入主场景，建议先抽成独立调试组件（Inspector + Retarget Debug Panel），再按 feature flag 控制启用范围。
