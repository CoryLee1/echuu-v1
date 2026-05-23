# Multi-source motion → VRM mapping: professional path survey

> 写于 2026-05-23。配合 `echuu-ux-r3f-vite/src/lib/vrmRetarget.ts` 重构。

VRM 是目标 (target)。常见的 source 一共可以归为五类，每类的"靠谱度"和实现成本不同。下面按**可靠性高→低**排，并给出建议管线。

---

## 0. 高层结论 (TL;DR)

| 通道 | 可靠性 | 实现成本 | 推荐场景 |
|------|--------|----------|----------|
| **VRMA (VRM Animation)** | ⭐⭐⭐⭐⭐ | 🟢 低 — 装 `@pixiv/three-vrm-animation` | 任何已转 VRMA 的素材，**首选** |
| **glTF 含 humanoid extension** | ⭐⭐⭐⭐⭐ | 🟢 低 | VRoid Studio 导出、社区 VRM 资源 |
| **FBX with Mixamo rig** | ⭐⭐⭐⭐ | 🟡 中 — 已实现 | Mixamo Library, Mixamo Auto-Rigger 输出 |
| **FBX with Unity Humanoid** | ⭐⭐⭐⭐ | 🟡 中 | Unity Animation Asset Store、KAWAII |
| **FBX with UE4/UE5 skeleton** | ⭐⭐⭐ | 🟡 中 — 需新 preset | UE Marketplace 动画、MetaHuman |
| **BVH (BioVision)** | ⭐⭐⭐ | 🟡 中 — 需 BVHLoader + 名映射 | CMU Mocap, Truebones, Carnegie Mellon |
| **Rokoko / Xsens / OptiTrack 原始 FBX** | ⭐⭐⭐ | 🟠 中高 — 命名各异 | 真人捕捉室录制 |
| **SMPL / SMPL-X** | ⭐⭐ | 🔴 高 — 需先 → FBX 或 retarget pipeline | AI 生成动作 (MotionGPT、HumanML3D) |
| **iPhone Live Link / ARKit** | ⭐⭐⭐⭐ (脸) / ⭐ (身) | 🟢 低（脸）/ 🔴 高（身） | 表情用 blendshape，身体只有几个骨头 |
| **DeepMimic / mujoco joint angles** | ⭐⭐ | 🔴 极高 | RL 训练出的动作，需要工具脚本 |

**强烈建议**：把 **VRMA** 设为「黄金通路」，FBX → 用 rig preset 系统识别归一，BVH 单独 loader + 命名映射。SMPL/iPhone 体感属于另一管线。

---

## 1. VRMA：唯一无需重定向的格式

[`@pixiv/three-vrm-animation`](https://github.com/pixiv/three-vrm/tree/main/packages/three-vrm-animation) 是 pixiv 官方推动的 VRM **Animation** 扩展，文件后缀 `.vrma`。它把动作以「VRM 标准 humanoid bone 名 + 旋转 + hips 位移 + 表情 + lookAt」记录，**任何 VRM 0.x / 1.0 模型直接 play 即可**，骨骼长度差由 normalizedHumanoid 自动补偿。

### 接入

```bash
npm install @pixiv/three-vrm @pixiv/three-vrm-animation
```

```ts
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from '@pixiv/three-vrm-animation';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
loader.register((p) => new VRMLoaderPlugin(p));
loader.register((p) => new VRMAnimationLoaderPlugin(p));

const gltf = await loader.loadAsync('walk.vrma');
const vrmAnim = gltf.userData.vrmAnimations[0];
const clip = createVRMAnimationClip(vrmAnim, vrm);   // ready-to-play AnimationClip
mixer.clipAction(clip).play();
```

### 哪里能拿到 VRMA

- **VRoid Hub** 提供 VRMA 动作库（含表情）
- 用 **VRM4U (Unreal)** / **UniVRM (Unity)** 把任何 humanoid 动作导出为 VRMA
- **Blender + VRM addon 1.x** 直接导出 VRMA
- **online tool: vrm-animation-creator.com**（社区作品）

**建议**：在 echuu 里加一个 "Convert this FBX to VRMA" 的 server-side 工具（用 UniVRM headless 跑一次），之后所有素材统一 VRMA。这样 retarget 代码路径只剩一条。

---

## 2. FBX with Mixamo (现状)

- 命名：`mixamorigHips`, `mixamorigSpine`, `mixamorigLeftArm`...
- 坐标：Y-up
- 已工作。

### 注意点

- Mixamo 自动绑骨可以把任意 humanoid 模型变成 mixamo rig — 这是给**自定义角色加身体动作**的便利通道
- 缺点：Mixamo 没有表情、没有眼神 lookAt、Hand IK 不准

---

## 3. FBX with UE5 / MetaHuman skeleton

UE5 标准 humanoid skeleton（Manny/Quinn 共用）的命名规约：

```
root
└── pelvis
    ├── spine_01 → spine_02 → spine_03 → spine_04 → spine_05
    │   ├── neck_01 → neck_02 → head
    │   ├── clavicle_l → upperarm_l → lowerarm_l → hand_l → (lots of finger bones)
    │   └── clavicle_r → upperarm_r → lowerarm_r → hand_r → (lots of finger bones)
    └── thigh_l/r → calf_l/r → foot_l/r → ball_l/r
```

### Mapping table (UE5 → VRM Humanoid)

| UE5 bone | VRM humanoid |
|----------|--------------|
| pelvis | hips |
| spine_01 | spine |
| spine_02 | chest |
| spine_03 | upperChest |
| spine_04 / spine_05 | (合并到 upperChest 或丢弃) |
| neck_01 | neck |
| neck_02 | (合并) |
| head | head |
| clavicle_l/r | left/rightShoulder |
| upperarm_l/r | left/rightUpperArm |
| lowerarm_l/r | left/rightLowerArm |
| hand_l/r | left/rightHand |
| thigh_l/r | left/rightUpperLeg |
| calf_l/r | left/rightLowerLeg |
| foot_l/r | left/rightFoot |
| ball_l/r | left/rightToes |
| thumb_01/02/03_l | leftThumb Metacarpal/Proximal/Distal |
| index_01/02/03_l | leftIndex Proximal/Intermediate/Distal |
| middle_01/02/03_l | leftMiddle ... |
| ring_01/02/03_l | leftRing ... |
| pinky_01/02/03_l | leftLittle ... |
| ... | (右手对称) |

### 关键差异

- **Z-up**：UE5 内部 Z-up，导出 FBX 时通常会反转为 Y-up，但**根节点 quaternion 仍带 -90° X 旋转**，Three.js FBXLoader 会保留。处理方式与 KAWAII 相同（`detectFbxSceneZUp`）。
- **多 spine 节段**：UE5 有 5 段 spine，VRM 只有 spine/chest/upperChest 三段。要么合并（`spine_04` 和 `spine_05` 的旋转聚合到 upperChest），要么丢弃多余段（保留前 3 段即可视觉接近）。
- **A-pose vs T-pose**：UE5 Manny/Quinn 是 **A-pose**（手臂略向下 45°）；VRoid 默认 **T-pose**。Rest 差异要在第一帧补偿 —— 我们当前用 world rest-pose 公式已经能吸收掉这个差。
- **足部偏移**：UE 角色 root 位于地面（脚底），VRM hips 位于盆骨 —— hipsPositionScale 已经处理这种缩放。

### MetaHuman 额外注意

- 表情用单独的 ARKit-compatible blendshape facemap（不在 skeleton 里）
- 头部还有 face control rig（不需要重定向到 VRM）

---

## 4. BVH

BVH 是文本格式的层级骨骼 + 角度数据。常见来源：

- **CMU Mocap Library**（卡内基梅隆，最丰富的开放 mocap）
- **Truebones**（付费但量大）
- **HDM05 / HumanML3D / KIT-ML** AI mocap 数据集
- **Rokoko** 可直接导出 BVH

### Three.js 支持

`three/examples/jsm/loaders/BVHLoader.js` 直接出 `THREE.AnimationClip` 和一个 skeleton object。

```ts
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';

const loader = new BVHLoader();
loader.load('walk.bvh', (result) => {
  // result.clip  — AnimationClip
  // result.skeleton — Three.Skeleton
});
```

BVH track 名格式：`<JointName>.position` / `.quaternion`。轴用源 BVH 文件声明，但 BVHLoader 把它转成 Y-up。

### Mapping 难点

BVH 文件里的 joint name 完全自由 — 每个 mocap studio 都不一样。常见命名约定：

| 风格 | hips | spine | left arm | head |
|------|------|-------|----------|------|
| CMU classic | Hips | LowerBack/Spine | LeftArm | Head |
| Biped (3ds Max) | Bip01_Pelvis | Bip01_Spine | Bip01_L_UpperArm | Bip01_Head |
| Daz Genesis | hip | abdomen/chest | lShldr | head |
| Rokoko | hip | spine_01 | leftArm | head |

**策略**：在 BVH 导入时跑一遍**模糊匹配 + 用户确认**：

1. 自动检测：用正则模式分类 `pelvis|hip|root`, `spine|chest|back`, `L|left.*arm|shoulder` 等
2. 弹出确认 UI：左侧列出检测出的 source bone，右侧 VRM humanoid 槽位，允许拖拽修正
3. 保存为 user-defined RigPreset，以后同源 BVH 自动识别

---

## 5. Unity Humanoid (Mecanim) FBX

Unity 用 Mecanim 把任意 humanoid 转成统一的 Humanoid bones。导出 FBX 时骨骼名往往是源模型本身的命名，但加上 Unity 的 humanoid mask 后**重命名为 Mecanim 名**：`Hips`, `Spine`, `Chest`, `UpperChest`, `Neck`, `Head`, `LeftShoulder`, `LeftUpperArm`, `LeftLowerArm`, `LeftHand`, `LeftUpperLeg`, `LeftLowerLeg`, `LeftFoot`, `LeftToes`, 手指 `Left*Proximal/Intermediate/Distal`...

**好消息**：**Mecanim 命名 = VRM humanoid 命名（仅大小写差异）**。所以 Unity Humanoid → VRM 的 mapping 几乎是恒等：

```ts
const UNITY_HUMANOID_VRM_MAP: Record<string, string> = {
  Hips: 'hips',
  Spine: 'spine',
  Chest: 'chest',
  UpperChest: 'upperChest',
  Neck: 'neck',
  Head: 'head',
  LeftShoulder: 'leftShoulder',
  LeftUpperArm: 'leftUpperArm',
  LeftLowerArm: 'leftLowerArm',
  LeftHand: 'leftHand',
  // ... etc, basically lowercase first letter
};
```

**坐标**：Unity 也是 Y-up + 左手系，导出 FBX 时 Y-up 保留。**注意 Unity 是左手系，Three.js 是右手系，导致 Z 轴方向相反**。但 FBX exporter 会处理这层，导出的 FBX 在 Three.js 里通常正确。如果出现整体镜像，需要给 hips 加一次 Z 翻转。

---

## 6. Rokoko / Xsens / OptiTrack 原始捕捉

这些专业 mocap 系统输出的 FBX 命名各家不同，但都遵循 humanoid 模式。Rokoko 输出可能用：

- `Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`
- 或 `RokokoHips`, `RokokoSpine`... (取决于版本)
- Xsens 用 `Pelvis`, `L3`, `L1`, `T8`, `Neck`, `Head` (用脊椎椎骨编号)

**策略**：他们都支持导出为 **Mixamo-compatible** 或 **Unity-Mecanim** 格式（在软件设置里勾选），强烈建议用户从源软件先 normalize。然后我们这边只维护 mixamo + unity 两个 preset 就能覆盖。

---

## 7. SMPL / SMPL-X (AI 生成动作)

SMPL 是研究界的标准 body model（24 个关节），SMPL-X 加了手 + 脸。MotionGPT、HumanML3D、TM2T 这些模型输出都是 SMPL 格式。

**它本质是 numpy 数组**（轴角或四元数 per joint per frame），不是 FBX/BVH。需要：

1. 用 **SMPL Blender Addon** 或 **smplx → fbx** 工具（如 [smplx-blender](https://github.com/Meshcapade/SMPL_blender_addon)）导出为 FBX
2. 导出后骨骼名是 SMPL 标准的：`pelvis`, `left_hip`, `right_hip`, `spine1`, ... — 提供专门 preset
3. 或者写个 Python 转换脚本跑在服务器侧，输出 VRMA

**SMPL → VRM bone map**：

| SMPL | VRM |
|------|-----|
| pelvis | hips |
| spine1 | spine |
| spine2 | chest |
| spine3 | upperChest |
| neck | neck |
| head | head |
| left_collar | leftShoulder |
| left_shoulder | leftUpperArm |
| left_elbow | leftLowerArm |
| left_wrist | leftHand |
| left_hip | leftUpperLeg |
| left_knee | leftLowerLeg |
| left_ankle | leftFoot |
| left_foot | leftToes |
| (右手镜像) | |
| SMPL-X 手指 | VRM 手指 (15 个完整对应) |

---

## 8. iPhone Live Link / ARKit

- **Face**：ARKit 提供 52 个 blendshape (jawOpen, eyeBlinkLeft, mouthSmileLeft...)。VRM 1.0 expression 系统支持 ARKit-compatible expression set 直接映射。**这是最稳的链路**。
- **Body**：iPhone 的 body tracking 只有 17 个 joint（COCO 关键点风格），太稀疏，不适合用作 VRM 全身动画源。建议改用 LiDAR + ARKit body 4.0 之后的 92 关节，或上 Rokoko Smartsuit Pro。

---

## 9. DeepMimic / MuJoCo / Bullet (RL 训练)

RL 训练出来的动作通常是 **joint angles + root position + root velocity per timestep**，存在 `.npz` 或 `.bin`。这类需要：

1. 写脚本把 RL trajectory → BVH 或 FBX
2. 用 Blender + Auto-Rig Pro 重定向到 humanoid
3. 导出 VRMA

属于离线管线，echuu 不适合实时支持。

---

## 10. 推荐管线

```
┌─────────────────────────────────────────────────────────────┐
│                       echuu motion library                  │
└──────────┬────────────┬───────────┬─────────┬───────────────┘
           │            │           │         │
       ┌───▼──┐    ┌────▼──┐  ┌─────▼───┐ ┌───▼────┐
       │ VRMA │    │  FBX  │  │  BVH    │ │ iPhone │
       └───┬──┘    └────┬──┘  └─────┬───┘ └───┬────┘
           │            │           │         │
           │     ┌──────▼──────┐    │         │ ARKit
           │     │ rig detector │   │         │ expressions
           │     └──────┬──────┘    │         │ → VRM 1.0
           │            │           │         │   expression
           │   ┌────────┼───────┐   │         │
           │   │        │       │   │         │
           ▼   ▼        ▼       ▼   ▼         ▼
        ┌──────────────────────────────────────┐
        │     unified retarget kernel          │
        │  (rest-pose + parent-rotation + scale)│
        │           preset-driven              │
        └──────────────────────────────────────┘
                          │
                          ▼
                  ┌──────────────┐
                  │  VRM target  │
                  └──────────────┘
```

### Phase 1（现在做）

- ✅ Mixamo FBX（已有）
- 🆕 Rig preset 抽象 + UE5 / Unity Humanoid / BVH 标准 preset
- 🆕 `@pixiv/three-vrm-animation` 接入 VRMA

### Phase 2（按需）

- 🆕 BVH loader + 命名模糊匹配 + 用户确认 UI
- 🆕 SMPL preset（前提是用户先导出为 FBX）
- 🆕 ARKit expression map for VRM 1.0 expression

### Phase 3（理想态）

- 🆕 server-side 「任意源 → VRMA」转换（Blender headless + UniVRM CLI）
- 🆕 retarget 完成后自动跑「动作完整性检查」：每个 VRM bone 是否都有 track、hips 位移是否合理、关节角度是否超过解剖极限

---

## 11. 实施代码骨架

```ts
// src/lib/retarget/types.ts
export type RigUpAxis = 'y' | 'z';
export type RootMotionMode = 'preserve' | 'origin' | 'normalize';

export type RigPreset = {
  id: string;
  displayName: string;
  upAxis: RigUpAxis;
  prefixStrip: RegExp[];                       // strip from raw bone name
  boneMap: Record<string, string>;             // raw bone name → VRM humanoid
  hipsNodeNames: string[];                     // ranked list of names for the hips node
  rootMotionMode: RootMotionMode;
  isHandednessMirrored?: boolean;              // unity → three
  description?: string;
};

// src/lib/retarget/presets.ts
export const PRESETS: RigPreset[] = [mixamoPreset, ue5Preset, unityHumanoidPreset, bvhStandardPreset, vroidPreset];

// src/lib/retarget/detect.ts
export function detectRigPreset(fbxScene: THREE.Group): RigPreset | null { ... }

// src/lib/retarget/retarget.ts
export function remapAnimationToVrm(vrm, fbxScene, preset?: RigPreset) {
  const p = preset ?? detectRigPreset(fbxScene) ?? mixamoPreset;
  // ... unified algorithm using p
}
```

UI 侧：

- `<MotionLibrary>` 加一个「source rig」下拉，默认 "auto-detect"
- 导入 FBX 时显示 detected preset 标签
- 重定向后显示 quality score（mapped bones / total VRM bones）
