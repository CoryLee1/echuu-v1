# echuu-agent · Rupture Engine 重构设计

> 状态：Draft（2026-05-30）
> 关联输入：
> - `C:\Users\95801\Downloads\echuu_elegant_structure.md`
> - `C:\Users\95801\Downloads\echuu_5min_mockup_worksheet.md`
> - 用户对话：https://claude.ai/share/280d0dd6-cc68-4168-879d-679bfe6a03d9
> 后继：执行计划由 `superpowers:writing-plans` 生成。

---

## 0 · 背景与动机

elegant_structure.md 提出的核心组织原则：**整个系统围绕「断点(Rupture)」组织**。把王伟忠的"结构方法"（钩-垫-翻、4 单元、密度曲线）和詹仁雄的"人物方法"（身份/信念/弱点三轴、反完美、弱点闪现）挂在同一根脊柱上，让"可看性"不再依赖事后调整，而是结构性预留好的缺口。

当前 `echuu-agent/` 存在的具体问题：

1. **三份并行 echuu 包**：`echuu-sdk-release/echuu/` 与 `public/echuu/` 几乎完全重复（diff 仅 `__init__.py` 版权声明），`workflow/backend/echuu_live_engine.py` 是 37 行 shim。所有调用方都假设系统里只有一个 `echuu` 包，但物理上有两个副本会让任何 PR 都要双倍修改。
2. **缺人物抽象**：当前 pipeline 只有"故事内核"层（StoryNucleus 的 6 种戏剧模式），没有"人"——三轴（身份/信念/弱点）从未被显式建模。
3. **缺单元抽象**：当前 ScriptGeneratorV4 输出 8-10 行扁平 line，没有"单元"概念，导致：
   - 没有结构不变量保证（30s 自包含、≥3 个封面瞬间、换人讲会不会变）
   - 没有梗的密度曲线（前密后疏）
   - 没有 axis 派轴（U1 身份 / U2 梗递进 / U3 信念 / U4 弱点）
4. **TTS 一段到底**：当前 `engine.py` 把整段文本喂 TTS，不切段、不切声学——5min 听感平铺直叙。
5. **测试稀缺**：仅 `tests/test_performer_cue.py` 一个文件，新加任何能力都没有回归保护。

本 spec 解决以上 5 点，**不解决** clip_score / CameraCue / 6 特征向量层 / CLS 驱动镜头 / DirectorLayer / virality 标注 / A-B 实验（见 §8 V2 边界）。

---

## 1 · 架构脊柱

整个系统围绕 **Show → Unit → Rupture → Line** 这根脊柱组织：

```
Show (5min)
└─ Unit × 4                            王伟忠：60-90s 自带结构的切片单元
   ├─ skeleton: 钩 → 垫 → 翻            王伟忠：每单元的骨架
   ├─ persona_axis ∈ {身份|信念|弱点}    詹仁雄：这个单元让哪一轴浮现
   ├─ density: 前密后疏                 王伟忠：梗不平均分配
   ├─ acoustic_hint {pitch, speech_rate, volume}   段级声学旋钮（V1）
   └─ Rupture × ≥1
       └─ Line × n                     现有 ScriptLineV4 的位置
           └─ PerformerCue             emotion / gesture / look（保留）
```

**Axis 派轴（V1 固定模式）**——下文 U1-U4 是 1-based 人类语言（对照 worksheet 第 1 节），代码里对应 `Unit[0]`-`Unit[3]`：
- U1 / `Unit[0]` 0:00-1:30 `identity`（身份亮相 + 第一梗）
- U2 / `Unit[1]` 1:30-3:00 `belief`（第二梗，比 U1 更夸张，递进）
- U3 / `Unit[2]` 3:00-4:00 `belief`（信念外露，深度高）
- U4 / `Unit[3]` 4:00-5:00 `flaw`（第三梗 + 弱点闪现 + 下一集钩子）

**Density 曲线（V1 固定）**：`[high, high, medium, low]`（前密后疏）

**Rupture 是数据槽，不是行为**——它标记"这里应该裂"，"怎么裂"由 StructureBreaker 算子库提供（沿用 StoryNucleus 的 6 种戏剧模式 + 新增 `inject_flaw_rupture` 算子）。这就是 elegant_structure.md 的"人 = PersonaModel，人怎么裂开 = StoryNucleus，两者正交不重复"。

**与现有代码对应**：
- 旧 `List[ScriptLineV4]` 扁平 8-10 行 → 新 `Show { units: List[Unit { rupture_slots, lines: List[ScriptLine] } ] }`
- 旧 `script_generator_v4.py` 一次生成全部 line → 新 `script_generator_v5.py` 按单元生成（每单元 3-4 行钩-垫-翻）
- 旧 `structure_breaker.py` 删/注/糊 → 保留 + 新增 `inject_flaw_rupture(Unit[3], persona_model)`

**保留不动**：`EmotionMixer`、`TriggerBank`、`DigressionDB`、`PerformerCue`、`VRMExpressionMapper`、`PerformerV3`、`DanmakuHandler`、`PatternAnalyzer`、`DramaAmplifier`、`ExampleSampler`。它们的输入语义从"行"变成"行 in 单元"，但接口签名不变。

**承重不变量**（I1-I3 是 elegant_structure.md 三个自检问题的结构化形式）：
- I1：每个 Unit 必须 30s 自包含（由 Unit 抽象在 ScriptGenerator prompt 中保证）
- I2：每个 Unit 至少 1 个 Rupture，4 个 Unit 至少 4 个可截图瞬间
- I3：`Unit[3].rupture_slots` 必须含 `kind='flaw'`（弱点轴承重）
- I4：PersonaModel.flaw 字段不可为 `None`（可以是占位文本）
- I5：声学曲线在合法区间（pitch_rate / speech_rate 0.7-1.3，volume 0-100）

---

## 2 · 模块（dataclass 签名）

### 2.1 新增

```python
# echuu/core/persona_model.py
@dataclass
class PersonaModel:
    identity: str          # 身份（观众秒认）
    belief: str            # 信念（中段外露）
    flaw: str              # 弱点（末段闪现，来自 StoryNucleus 反常点）
    visual_anchor: str     # 贯穿性视觉锚（配饰/小动作）
    title_hook: str        # 标题式开场第一句

    @classmethod
    def from_persona_text(cls, persona: str, llm) -> "PersonaModel":
        """单次 LLM 调用抽 3 轴 + 视觉锚 + 标题钩，输出 strict JSON。失败退化见 §5。"""
```

```python
# echuu/core/unit.py
@dataclass
class AcousticHint:
    pitch_rate: float = 1.0        # 0.7-1.3 → Qwen update_session.pitch_rate
    speech_rate: float = 1.0       # 0.7-1.3 → Qwen update_session.speech_rate
    volume: int = 50               # 0-100   → Qwen update_session.volume

@dataclass
class Rupture:
    kind: Literal["meme", "flaw"]                       # 前 3 单元 meme，U4 flaw
    nucleus_mode: str                                   # slippery_slope / anger_armor / tiny_shame / ...
    intensity: float                                    # 0-1，U4 必须最高

@dataclass
class ScriptLine:                                       # 取代 ScriptLineV4 在 Show 内的角色
    id: str
    text: str                                           # 已含 filler / 全角省略号 / 破折号
    stage: Literal["hook", "pad", "turn"]               # 钩 / 垫 / 翻（unit 内 line 级）
    is_rupture: bool                                    # turn 行通常 True
    interruption_cost: float                            # 保留 V4 语义
    cue: PerformerCue | None = None                     # 保留 V4 语义

@dataclass
class Unit:
    index: int                                          # 0..3
    time_window: tuple[float, float]                    # (0, 90) / (90, 180) / (180, 240) / (240, 300)
    axis: Literal["identity", "belief", "flaw"]
    density: Literal["high", "medium", "low"]
    acoustic: AcousticHint
    rupture_slots: list[Rupture]                        # ≥1，Unit[3] 必须含 kind='flaw'
    lines: list[ScriptLine]                             # 由 ScriptGenerator 填充

@dataclass
class Show:
    persona: PersonaModel
    topic: str
    units: list[Unit]                                   # 恰好 4 个
```

```python
# echuu/core/unit_planner.py
class UnitPlanner:
    """纯结构化排版逻辑，不调用 LLM。V1 固定模板。"""

    AXIS_SEQUENCE = ["identity", "belief", "belief", "flaw"]
    DENSITY_CURVE = ["high", "high", "medium", "low"]
    TIME_WINDOWS  = [(0, 90), (90, 180), (180, 240), (240, 300)]
    ACOUSTIC_CURVE = [
        AcousticHint(pitch_rate=1.10, speech_rate=1.10, volume=60),  # U1 兴奋
        AcousticHint(pitch_rate=1.05, speech_rate=1.05, volume=55),  # U2 递进
        AcousticHint(pitch_rate=0.92, speech_rate=0.92, volume=45),  # U3 认真
        AcousticHint(pitch_rate=0.88, speech_rate=0.88, volume=50),  # U4 弱点闪现
    ]

    def plan(self, persona: PersonaModel, topic: str) -> list[Unit]:
        """输出恰好 4 个 Unit，axis/density/acoustic 全部固定。
        rupture_slots：Unit[0..2] 各 1 个 meme rupture，Unit[3] 1 个 flaw rupture。"""
```

### 2.2 改造

```python
# echuu/core/structure_breaker.py
class StructureBreaker:
    def inject_flaw_rupture(self, unit: Unit, persona: PersonaModel) -> Unit:
        """在 Unit[3] 最后一行（stage='turn'）注入弱点轴的显式裂开。
        裂法 = StoryNucleus 6 种戏剧模式之一（按 persona.flaw 内容选）。
        找不到匹配模式时降级到 'tiny_shame'。"""

    # 现有 delete_sublimation / inject_digression / break_closure 保留
    # 接口签名从 List[ScriptLineV4] 改为 Show
```

```python
# echuu/generators/script_generator_v5.py（新文件，v4 物理删除）
class ScriptGeneratorV5:
    def generate(self, persona: PersonaModel, units: list[Unit]) -> list[Unit]:
        """单次 LLM 调用生成完整 show（4 unit × 3-4 line）。
        - prompt 包含 persona.identity/belief/flaw/visual_anchor/title_hook
        - 每个 unit 给出 axis/density/acoustic + 该 unit 的 rupture_slots
        - LLM 输出严格 JSON，每个 line 已含 filler / 全角省略号 / 破折号
        - 单元间需要递进（U2 比 U1 更夸张）→ 单次调用才能保证
        失败退化见 §5。"""
```

```python
# echuu/live/engine.py
class EchuuLiveEngine:
    def _render_unit(self, unit: Unit) -> Iterator[StepEvent]:
        """按单元渲染：
        1. tts.update_session(**asdict(unit.acoustic))  ← 段级声学切换
        2. for line in unit.lines:
            audio = tts.synthesize(line.text)            ← 文本已含 filler
            cue   = performer_cue.infer(line, unit.axis)
            yield self._build_step_event(unit, line, cue, audio)
        DanmakuHandler 仍可在 line 间触发 response，但不破坏 unit 边界。"""
```

```python
# echuu/live/state.py
@dataclass
class PerformanceState:
    show: Show                          # 取代旧 script_lines: List[ScriptLineV4]
    current_unit_idx: int               # 0..3
    current_line_in_unit: int           # 0..len(unit.lines)-1
    memory: PerformerMemory             # 保留
    danmaku_queue: list[Danmaku]        # 保留
```

### 2.3 关键判断（已对齐）

- **UnitPlanner 不调 LLM**——纯结构化、可单测、保证 4 单元 / axis 顺序 / density 曲线的不变量。V2 才让 LLM 调整。
- **ScriptGeneratorV5 单次 LLM 调用**——保证 unit 间递进逻辑（U2 比 U1 夸张）。
- **PersonaModel 一次抽完锁定全程不变**——对应 worksheet 第 0 节"开拍前定，全程不变"。

---

## 3 · 数据流 + WebSocket schema

### 3.1 一条 pass 的完整序列

```
用户输入: {persona, topic, voice, ...}
        ↓
┌─────────────────────────────────────────────────────────┐
│ Phase 1: 离线（剧本生成阶段）                            │
├─────────────────────────────────────────────────────────┤
│ PersonaModel.from_persona_text(persona, llm)            │
│   → {identity, belief, flaw, visual_anchor, title_hook} │
│                                                          │
│ UnitPlanner.plan(persona_model, topic)  [无 LLM]        │
│   → [Unit×4]  axis/density/acoustic 全固定              │
│   → rupture_slots（Unit[0..2]: meme, Unit[3]: flaw）    │
│                                                          │
│ ScriptGeneratorV5.generate(persona, units)  [1 次 LLM]  │
│   → 填 unit.lines（每 unit 3-4 行钩-垫-翻）             │
│   → line.text 已含 filler / 省略号 / 破折号             │
│                                                          │
│ StructureBreaker.apply(show)                            │
│   保留: delete_sublimation / inject_digression          │
│   新增: inject_flaw_rupture(Unit[3], persona_model)     │
│                                                          │
│ Show 对象固化（4 unit × 3-4 line ≈ 12-16 行）           │
└─────────────────────────────────────────────────────────┘
        ↓
┌─────────────────────────────────────────────────────────┐
│ Phase 2: 在线（实时表演阶段）                            │
├─────────────────────────────────────────────────────────┤
│ for unit in show.units:                                 │
│   tts.update_session(**asdict(unit.acoustic))           │
│   for line in unit.lines:                               │
│     audio = tts.synthesize(line.text)                   │
│     cue   = PerformerCue.infer(line.text, unit.axis)    │
│     yield StepEvent(unit, line, cue, audio)             │
│     # DanmakuHandler 可在 line 间插入 response          │
└─────────────────────────────────────────────────────────┘
```

### 3.2 WebSocket `step` 事件新 schema（破坏性）

```typescript
{
  type: 'step',
  show: {
    total_units: 4,
    total_lines: number,
  },
  unit: {
    index: 0 | 1 | 2 | 3,
    axis: 'identity' | 'belief' | 'flaw',
    density: 'high' | 'medium' | 'low',
    time_window: [number, number],          // 秒
    acoustic: { pitch_rate, speech_rate, volume },
    rupture_kind?: 'meme' | 'flaw',         // 仅在 rupture line 上
  },
  line: {
    index_in_unit: number,
    stage: 'hook' | 'pad' | 'turn',         // 钩 / 垫 / 翻
    text: string,                            // 含 filler / 省略号
    is_rupture: boolean,
    cue: { emotion, gesture, look },        // PerformerCue 现状不变
  },
  speech: string,                            // 兼容别名 = line.text，仅为 audio-caption sync 不翻车
}
```

### 3.3 不变的 WS 事件

`reasoning` / `ready` / `memory` / `success` / `error` / `danmaku` / `user_count` / `cursor` / `info` — 接口不变。

### 3.4 前端跟改清单

- `src/hooks/use-echuu-websocket.ts` — `step` handler 改用 `event.unit` / `event.line` 嵌套字段
- `src/lib/memory-diary.ts` — diary 条目按 unit 分组（4 段一节）
- `src/app/v1/live/1/page.tsx` 侧面板 — 进度从"line idx / total"改为"unit idx / 4 · line in unit"
- `EchuuLiveAudio` / `CaptionTypewriter` — 不变（继续吃 `step.speech` 别名）

---

## 4 · 物理目录与迁移（方案 A 阶段 0）

### 4.1 目标布局

```
echuu-agent/
├── echuu/                         ← 唯一真相源（从 echuu-sdk-release/echuu/ git mv）
│   ├── __init__.py
│   ├── core/
│   │   ├── persona_model.py       新
│   │   ├── unit.py                新（Unit/AcousticHint/Rupture/ScriptLine/Show dataclass）
│   │   ├── unit_planner.py        新
│   │   ├── story_nucleus.py
│   │   ├── structure_breaker.py   改（+ inject_flaw_rupture）
│   │   ├── trigger_bank.py
│   │   ├── emotion_mixer.py
│   │   ├── performer_cue.py
│   │   ├── pattern_analyzer.py
│   │   ├── drama_amplifier.py
│   │   └── digression_db.py
│   ├── generators/
│   │   ├── script_generator_v5.py  新（取代 v4，v4 文件 PR6 物理删除）
│   │   └── example_sampler.py
│   ├── live/
│   │   ├── engine.py              改（按 unit 喂 TTS）
│   │   ├── performer.py
│   │   ├── state.py               改（Show/Unit/Rupture 进入 state）
│   │   ├── danmaku.py
│   │   ├── response_generator.py
│   │   ├── llm_client.py / llm_factory.py / gemini_client.py
│   │   ├── tts_client.py          薄包装（仍 import workflow/backend/tts_client）
│   │   ├── audio_player.py
│   │   └── language.py
│   └── vrm/
│       ├── mapper.py
│       └── presets.py
├── echuu-web/                     ← 不动（只改 import 路径）
├── workflow/
│   ├── backend/
│   │   ├── tts_client.py          保留（CosyVoiceTTS 实际实现）
│   │   ├── echuu_demo.py / echuu_interactive.py / app.py / test_integration.py / fix_audio_files.py
│   │   └── echuu_live_engine.py   ← 删（37 行 shim）
│   ├── data-annotation-process/
│   └── jupyter_notebook/
├── tests/
│   ├── test_persona_model.py      新
│   ├── test_unit_planner.py       新
│   ├── test_structure_breaker.py  新
│   ├── test_script_generator_v5.py 新
│   ├── test_engine_unit_render.py 新
│   └── test_performer_cue.py      保留
├── scripts/
│   ├── cleanup.py
│   └── release.py                 新（从 echuu/ 导出 SDK / public 两份发行版）
├── data/  output/  docs/  demo.py  pyproject.toml  requirements.txt
└── （删）echuu-sdk-release/  public/
```

### 4.2 迁移步骤（在 PR 1 中）

1. `git mv echuu-sdk-release/echuu echuu/` — 保留 git history
2. `git rm -r echuu-sdk-release/` `git rm -r public/` `git rm workflow/backend/echuu_live_engine.py`
3. `pyproject.toml` package root 改成 `echuu`（从仓库根算）
4. 全仓 `from echuu.*` 路径 **不需要改**——所有调用方早已用 `from echuu.live.engine import EchuuLiveEngine`，只需 `echuu/` 在 PYTHONPATH 即可
5. `echuu-web/backend` 接入方式按 **PR 0 audit 结果** 调整（用户记忆是"写了 sdk 然后 import"，可能是 `pip install -e echuu-sdk-release/` 之类，迁移后改为 `pip install -e ../echuu-agent`）
6. 新建 `scripts/release.py` —— 从 `echuu/` 复制 + 替换 `__init__.py` 版权声明，导出到 `dist/echuu-sdk/` 和 `dist/echuu-public/`，发行时跑

### 4.3 阶段 0 必须先做的 audit（PR 0）

**审计范围**：
- `echuu-web/backend` 当前怎么 import echuu 包？检查启动脚本、pyproject、requirements、Dockerfile、`.env`、`sys.path` 调用
- `workflow/backend/*.py` 怎么 import？是否依赖 `workflow/backend/echuu_live_engine.py` 的 sys.path 副作用？
- `demo.py` 在仓库根跑时，`from echuu.live.engine` 怎么找到包？

**审计产出**：`docs/echuu-import-audit.md`，列出每个调用方的具体 import 机制（pip install / sys.path hack / PYTHONPATH 环境变量），以及迁移后每个调用方需要做的具体改动。

### 4.4 跨目录依赖（不变）

`echuu/live/tts_client.py` 用 `importlib.util.spec_from_file_location` 从 `workflow/backend/tts_client.py` 加载 `CosyVoiceTTS`。这条跨目录依赖丑但能跑，**V2 才把 CosyVoiceTTS 提到 `echuu/live/tts_backend.py`**。

---

## 5 · 错误处理与退化策略

**总原则**：**结构不变量 > 内容完美**。宁可降级内容，不破坏 4-unit / ≥1-rupture / U4=flaw 三个硬约束。

| 失败点 | 检测 | 退化策略 |
|---|---|---|
| `PersonaModel.from_persona_text` LLM 返回非合法 JSON 或缺字段 | jsonschema 校验 | 重试 1 次 → 仍失败则兜底模板：identity 取 persona 文本前 N 字，belief/flaw 用占位文本（**flaw 必有占位，不可 None**），并在 reasoning 事件告警 |
| `UnitPlanner.plan` 输出 ≠ 4 Unit | dataclass 后置断言 | **assert 失败直接崩** — 纯逻辑代码，不退化 |
| `ScriptGeneratorV5.generate` LLM 返回 < 4 unit 或单元内 < 3 line | 后置结构校验 | 重试 1 次 → 仍失败则用 PatternAnalyzer 从真实切片填空白单元（沿用现 V4 的 example-based 兜底） |
| LLM 返回的 line 没有"翻"（无 stage='turn'） | 后置扫描 | 强制把每单元最后一行标 `stage='turn'` + `is_rupture=true` |
| `StructureBreaker.inject_flaw_rupture` 找不到匹配 nucleus_mode | StoryNucleus 返回空 | 降级到 `nucleus_mode='tiny_shame'`（最弱、最普适的弱点模式） |
| `TTS.update_session(**acoustic)` 被 Qwen 拒绝（参数超界等） | dashscope SDK 抛异常 | clip 到合法区间（0.7-1.3 / 0-100）后重试 → 再失败用默认 1.0/1.0/50（等于不变声学） |
| `TTS.synthesize` 单 line 失败 | 现有 try/except | 现有逻辑保留（返回 None，前端 audio queue 跳过该 line 但仍推 step 事件） |
| WebSocket 断流后客户端重连 | 客户端原有逻辑 | `step` 事件含 `unit.index` + `line.index_in_unit`，重连后精确恢复到 unit 内 line |
| `echuu-web/backend` 启动 `import echuu` 失败 | 启动期 import 异常 | `backend/main.py` 起手 `from echuu import __version__` smoke import，失败 fail-fast 退出 |

**两条硬约束**：
1. **Unit[3] 弱点裂开是硬不变量**——即使 LLM 完全失败，`Unit[3]` 也要输出 `[占位文本]` + `rupture_kind='flaw'` + `acoustic.pitch_rate=0.88`。宁可空也要有结构。
2. **TTS 失败不阻塞 step 事件**——前端逐 line UI 不能因 TTS 抖动而卡住，audio_url=null 时前端跳过音频但仍显字幕。

**不退化（错就崩）**：
- UnitPlanner 输出不是 4 个 Unit
- PersonaModel 任意字段为 `None`（应是空字符串或占位文本）
- WebSocket step 事件缺必填字段（事件构建器做 schema check）

---

## 6 · 测试范围

| 测试文件 | 覆盖的不变量 | Fixture |
|---|---|---|
| `tests/test_persona_model.py` | (1) LLM 合法 JSON → 三轴全填 (2) 缺 flaw → 退化路径下 flaw 是占位非 None (3) visual_anchor / title_hook 也有占位 | mock LLM 返回固定 JSON |
| `tests/test_unit_planner.py` | (1) 恰好 4 个 Unit (2) axis 顺序固定 `[identity, belief, belief, flaw]` (3) density 曲线 `[high, high, medium, low]` (4) 每个 Unit ≥ 1 个 rupture_slot，`Unit[3]` 必须含 `kind='flaw'` (5) acoustic 在合法区间 | 无 LLM，纯结构 |
| `tests/test_structure_breaker.py` | (1) `inject_flaw_rupture` 在 `Unit[3]` 最后一行标 `is_rupture=true` (2) `delete_sublimation` 不删 rupture line (3) `PersonaModel.flaw` 为占位时仍能注入 (4) nucleus_mode 找不到时降级到 `tiny_shame` | 手工构造 Show |
| `tests/test_script_generator_v5.py` | (1) LLM 完整 4×3 结构 → 正确解析到 unit.lines (2) LLM < 4 unit → PatternAnalyzer 兜底 (3) 强制最后一行 `stage='turn'` + `is_rupture=true` (4) prompt 包含 persona + 4 unit 的 axis/density/acoustic | mock LLM（完整 / 残缺 / 非法 JSON 三种） |
| `tests/test_engine_unit_render.py` | (1) 每个 unit 边界恰好 1 次 `tts.update_session` (2) update_session kwargs == unit.acoustic (3) StepEvent schema 完备（unit/line/cue 三嵌套全非空） (4) TTS 单 line 失败仍 yield StepEvent（audio=None） (5) DanmakuHandler response 不破坏 unit 边界 | mock TTSClient + mock LLM |
| `tests/test_performer_cue.py` | 保留不动 | — |
| `echuu-web/backend/tests/test_step_event_schema.py` | 构造 mock Show，跑 engine，断言每个 step 事件符合新 schema | mock 上游 |
| `src/hooks/__tests__/use-echuu-websocket.test.ts` | 喂 mock WS 消息，断言 store 状态正确分解 unit/line/cue（不验证 UI 渲染） | mock WebSocket |

**不写的测试**（明确排除）：
- 真实 LLM 调用
- 真实 TTS 合成
- 真实音频质量评估 / 听感主观打分
- Qwen TTS update_session 真实响应
- 前端 visual regression

**验收 demo**（PR 8）：
1. `python demo.py` 跑出完整 5min show（输出 JSON + mp3）
2. JSON 满足：`len(units)==4`、各 unit `axis` 正确、`Unit[3]` 含 `flaw` rupture
3. mp3 听感：4 段声学曲线有差异（U1 兴奋 vs U3 认真 vs U4 弱点闪现）
4. 前端 `live/1` 页面：能看到 unit 进度（Unit 1/4 → Unit 4/4）和 unit 边界处的声学切换

---

## 7 · PR 序列

8 个 PR，每个独立 review / 独立合并 / 独立回滚。

| # | PR 标题 | 内容 | 引入新能力 | 依赖 |
|---|---|---|---|---|
| 0 | `chore: audit echuu import mechanism` | 不改代码。审计 echuu-web / workflow / demo.py 怎么 import echuu。写到 `docs/echuu-import-audit.md` | 否 | — |
| 1 | `refactor: consolidate echuu/ as single source of truth` | `git mv echuu-sdk-release/echuu echuu/`、删 public/echuu/、删 workflow shim、改 pyproject、echuu-web import 接入（按 PR 0 audit）、新建 `scripts/release.py` | 否（纯位移） | PR 0 |
| 2 | `feat(core): add PersonaModel` | 新 `persona_model.py` + 单测。**不接入主 pipeline** | 是（孤立） | PR 1 |
| 3 | `feat(core): add UnitPlanner + Unit dataclasses` | 新 `unit.py` + `unit_planner.py` + 单测。**不接入主 pipeline** | 是（孤立） | PR 1 |
| 4 | `feat(core): add inject_flaw_rupture to StructureBreaker` | 改 `structure_breaker.py` + 单测。新算子作用于 Unit，旧 `break_structure` 保留 | 是（孤立） | PR 3 |
| 5 | `feat(generators): ScriptGeneratorV5 unit-based` | 新 `script_generator_v5.py` + 单测。**v4 文件保留**让旧 engine 仍跑 | 是（孤立） | PR 3 |
| 6 | `feat(live): engine unit-by-unit rendering + acoustic switching` | 改 `engine.py` 用 v5 + 段级 `tts.update_session`、`state.py` 改用 Show/Unit/Line。删 `script_generator_v4.py`。**第一个改变 engine 行为的 PR** | 是（接入） | PR 2, 4, 5 |
| 7 | `feat(ws): step event schema v2 (breaking)` | 前后端联合：`echuu-web/backend/routers/websocket.py` + `api.py` 改新 schema、`use-echuu-websocket.ts` + `memory-diary.ts` + `live/1/page.tsx` 跟改、`step.speech` 兼容别名保留 | 是（接入） | PR 6 |
| 8 | `chore: e2e demo + acceptance` | `demo.py` 跑通输出 JSON + mp3 + 验收报告 | 否 | PR 7 |

**回滚策略**：
- PR 0-5 任一回滚 = 删 commit，无影响
- PR 6 回滚 = engine 退回旧 v4，前端不感知
- PR 7 回滚 = 前后端一起 revert，回到 PR 6 稳态。**PR 7 不混入其他改动。**

**节奏估算**（仅量级参考，非承诺）：PR 0-1 共 0.5-1 day / PR 2-5 各 0.5-1 day / PR 6 1 day / PR 7 0.5-1 day / PR 8 0.5 day。合计 ~ 1 周。

---

## 8 · V2 边界（不做的事）

明确从 V1 范围排除，列在这里防止 scope creep：

- `clip_score`（逐断点强度量化）
- `CameraCue` 生成（V2 的 DirectorLayer，连镜头一起换）
- 6 特征向量层 / CLS 驱动镜头
- A-B 实验框架 / virality 标注
- Worksheet 第 2 节的 Tempo / Energy / Breath 三列声学特征（V1 只做 Pitch / Pause-via-text / Filler-via-text，对应 pitch_rate / speech_rate / volume）
- W3C SSML 行内标记（Qwen TTS Realtime 协议不支持，做了也被丢）
- 跨 unit 的 LLM 动态调整（UnitPlanner V1 写死，V2 才让 LLM 调）
- 4 次 LLM 调用（每 unit 一次）的精修 prompt（V1 单次调用）
- 把 `CosyVoiceTTS` 实际实现从 `workflow/backend/tts_client.py` 提到 `echuu/live/tts_backend.py`（V1 保留跨目录 importlib 加载）
- worksheet 第 2 节"按情绪突变切折点 6-10 个精细 timestamp"
- 把 PersonaModel 暴露给前端做"OC 选择"流程的人工覆盖 / 锁定 UI（V2 做产品化）

V2 的前提是 V1 验收过：**预留好的缺口真的能让人想看下去**。

---

## 9 · 验收标准

一句话：**主线 = 一台断点制造机；7 月只证一件事——预留好的缺口真的能让人想看下去。**

可验证的硬指标：
- [ ] 8 个 PR 全部合入
- [ ] `tests/` 下 6 个测试文件全绿（pytest）
- [ ] `python demo.py` 跑出完整 5min show 不崩
- [ ] 输出 JSON 满足 §6 验收 demo 的 4 项
- [ ] `echuu-web` 前端 `live/1` 页面能看到 unit 进度和 unit 边界处的声学切换
- [ ] `git log` 显示 `echuu-sdk-release/` 与 `public/echuu/` 已删除
- [ ] `echuu-agent/echuu/` 是唯一 echuu 包，所有调用方 import 一致

软指标（人工验收）：
- 5min mp3 4 段声学曲线有可听感的差异
- `Unit[3]` 的弱点闪现有人物质感（不像 AI 念稿）
- 4 unit × 3-4 line 的结构在前端进度条上清晰可见

---

## 附录 A · 与 elegant_structure.md 的对应

| elegant_structure.md 章节 | 本 spec 章节 |
|---|---|
| §1 核心抽象（断点+单元） | §1 架构脊柱 |
| §2 三个自检 → 不变量 | §1 承重不变量 I1-I5 |
| §3 模块归位 | §2 模块（+ §8 排除 clip_score / CameraCue） |
| §4 数据流（pass 序列） | §3.1 |
| §5 7月构建顺序 | §7 PR 2-6 |
| §5 不做清单 | §8 V2 边界 |
| §6 一句话验收 | §9 验收标准 |

## 附录 B · 与 5min mockup worksheet 的对应

| Worksheet 字段 | 落地位置 |
|---|---|
| §0 身份 | `PersonaModel.identity` |
| §0 信念 | `PersonaModel.belief` |
| §0 弱点 | `PersonaModel.flaw` |
| §0 视觉锚 | `PersonaModel.visual_anchor`（V1 仅传递给前端展示，不驱动镜头） |
| §0 标题钩 | `PersonaModel.title_hook` → ScriptGenerator U1 第一行 |
| §1 Unit A/B/C/D | `Show.units[0..3]` |
| §1 钩 / 垫 / 翻 | `ScriptLine.stage` |
| §1 折点 | `is_rupture=true` 的 line |
| §2 Pitch 范围 | `AcousticHint.pitch_rate`（段级） |
| §2 Tempo 波动 | `AcousticHint.speech_rate`（段级） |
| §2 Pause 密度 | 文本内 `——` / `…` / 空格 |
| §2 Filler 频率 | 文本内 `嗯` / `啊` / `那个` |
| §2 Energy | `AcousticHint.volume` |
| §2 Breath | V2（Qwen TTS 无 API） |
| §2 镜头 | V2（DirectorLayer） |
| §2 Pose / 视觉锚点 | `PerformerCue.gesture`（保留现状） |
| §2 可截图? | `Line.is_rupture`（标记位） |
| §3 表演脚本 SSML | V2（Qwen 不支持 SSML） |
| §4 60 分自检 | §1 承重不变量 I1-I5 |
