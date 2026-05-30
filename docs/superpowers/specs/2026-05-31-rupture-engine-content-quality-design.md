# Rupture Engine V2 — 内容质感重构 Design Spec

- **Date:** 2026-05-31
- **Builds on:** `docs/superpowers/specs/2026-05-30-echuu-rupture-engine-design.md`（V1 骨架）
- **Repo:** `echuu-agent/` 子模块（分支 `refactor/rupture-engine`）
- **状态:** Approved（待用户复核 spec）

## 北极星（创作目标）

产出**康熙来了级别**的单人直播剧本——编剧要有**詹仁雄 / 王伟忠**那种综艺编剧功力：
金句精彩、故事讲得让人忍不住截图做表情包，有强烈的**活人感**与**综艺感**。

验收以**人工试听**为准（主观），配一份**软自查清单**作为写手 prompt 的指导与审稿辅助，不作硬性门禁。

## 问题（V1 现状）

1. `PersonaModel` 只抽 `identity/belief/flaw/visual_anchor/title_hook`——**没有语癖、没有情境化弱点、没有反差/悬疑**。
2. `ScriptGeneratorV5` 存了 `example_sampler` 却**从不注入示例** → 零活人感接地。
3. `UnitPlanner` 硬编码 `axis=[身份,信念,信念,弱点]` → "这段=这个轴"的机械感。
4. `example_sampler.sample_diverse` 有三个根因 bug（见 §6），few-shot 即便接上也抽不对。
5. `StructureBreaker` 强制每单元末行 `is_rupture=True` → 弱点是硬塞的，不是有机浮现。

数据集 `data/vtuber_raw_clips_for_notebook_full_30_cleaned.jsonl`（10 中 + 20 英）每条带
`notes.habit`(语癖) / `notes.structure` / `notes.emotion` / `transcript`——现成的活人素材，全未利用。

## 架构

保留 V1 的 **4-Unit 时间/音色骨架**（5 分钟节奏 + per-unit acoustic 递进），把叙事智能从
"硬编排"迁移到"**两个 agent 综合考虑、编剧从故事内核创作**"。

```
用户设定 (name / persona / topic / background / voice)
   │
[1] PersonaAnalyst (agent①, LLM)
   │     → RichPersona  （语癖 / 情境弱点 / 反差悬疑 / 生活化锚点 + 身份/信念/弱点）
   │     → StoryCore    （主线 / 核心反差 / 情绪暗线 / 金句种子 / 钩子角度）
   │
[2] UnitPlanner (退化, 确定性)
   │     → 4 个 Unit 的时间窗 + 音色曲线 + 软能量提示（节奏护栏，不再有 axis 硬映射）
   │
[3] ScriptWriter (agent②, LLM + few-shot)
   │     → 通盘规划叙事(起承转合 / 钩 / 纠结 / 金句 / 碎碎念)并映射进 4 Unit，
   │        连贯成篇，写出台词
   │
[4] StructureBreaker (放宽)
   │     → 去升华扫描；弱点有机浮现（移除"末行强制 rupture"）
   │
  Show(persona=RichPersona, story_core=StoryCore, units=[...])
   │
  engine.run() 逐行渲染 + per-unit tts.update_session(acoustic)   ← 不变
```

**两个 agent 综合考虑**：①只产出"讲什么、为什么有意思"（内核），不预定"第几段放什么"；
②是独立编剧，**同时**通盘考虑"故事怎么起承转合"和"怎么落进 4 个时间/音色桶"，输出直接按
Unit 组织（保证音色切换可用），但段与段连贯、由内核整体编出。

## 组件与接口

### 1. `RichPersona`（`echuu/core/persona_model.py`，取代 `PersonaModel` 在主管线的角色）

```python
@dataclass(frozen=True)
class RichPersona:
    identity: str
    belief: str
    flaw: str                          # I4: 永不为 None/空
    verbal_tics: list[str]             # 语癖，如 ["我跟你讲", "对吧", "那种感觉"]
    situational_weaknesses: list[str]  # 情境弱点，"一遇到 X 就 Y"，具体可演
    contrast_hook: str                 # 反差/悬疑：让观众"等下，这人怎么…"的张力
    life_anchors: list[str]            # 生活化具体物品/场景（话题相关，喂写手做细节）
    title_hook: str
    visual_anchor: str
```

- 旧 `PersonaModel` 保留作**降级兜底**：`RichPersona` 分析失败时回退到最小占位（`flaw` 仍非空）。

### 2. `StoryCore`（新增于 `echuu/core/story_core.py`）

```python
@dataclass(frozen=True)
class StoryCore:
    spine: str                  # 一句话主线：这人在这话题上要讲的核心故事
    central_contrast: str       # 核心反差/悬念
    emotional_undercurrent: str # 情绪暗线（从哪走到哪）
    punchline_seeds: list[str]  # 金句种子（粗胚，writer 再打磨）
    hook_angle: str             # 开场钩子角度（前 30-60s 怎么抓人）
```

### 3. `PersonaAnalyst`（agent①，`echuu/core/persona_analyst.py`）

- `analyze(name, persona, topic, background, llm) -> tuple[RichPersona, StoryCore]`
- **单次 LLM 调用**，输出严格 JSON（两块）。Prompt 要求：从用户设定**自动推导**语癖、情境弱点、
  反差悬疑、生活化锚点；并提炼"这个人在这个话题上凭什么值得讲"的故事内核。
- **降级**（spec §5 对齐）：LLM 调用异常或 JSON 不合法 → 重试一次 → 仍失败则返回占位
  `RichPersona`（`flaw` 非空）+ 最小 `StoryCore`，绝不抛错崩 `setup()`。

### 4. `ScriptWriter`（agent②，`echuu/generators/script_writer.py`，取代 `ScriptGeneratorV5` 在管线中的角色）

- `write(rich_persona, story_core, unit_skeleton, examples, topic, llm) -> list[Unit]`
  （返回 lines 填好的 4 个 Unit）
- **单次 LLM 调用**。输入：`RichPersona` + `StoryCore` + 4 个 Unit 的时间/音色/能量护栏
  + 2-3 条 `sample_relevant` 抽出的真实 clip（带 `habit`/`transcript`）。
- **创作人格 = 詹仁雄/王伟忠级综艺编剧**。Prompt 硬要求：
  - 前 60s 内必须有钩/爆梗（`StoryCore.hook_angle`）
  - 起承转合、**段间连贯**，整体是一个故事不是 4 段拼贴
  - 语癖（`verbal_tics`）自然织入、写**碎碎念**、写**自我拉扯的纠结点**
  - 金句（screenshot-worthy，打磨 `punchline_seeds`）
  - **生活化具体细节**：具体到身边物品、与话题相关、对当时状况的实际描写
  - filler（嗯/那个）/停顿（——/…）写进 `line.text`；**绝不写情绪标签或括号说明；绝不写升华**
  - 输出按 4 Unit 组织，每 Unit 3-4 行，落进时间/音色桶
- **降级**：重试一次 → 仍失败则占位填充（复用 V1 的 placeholder 形态），`setup()` 不崩。

### 5. `UnitPlanner`（退化，`echuu/core/unit_planner.py`）

- 只产出 4 个 Unit 的 `time_window` + `acoustic`（音色曲线）+ 软 `energy` 提示（high/high/medium/low
  作为节奏暗示传给写手）。**移除 `axis` 硬映射**与 rupture_slots 预分配。
- `Unit` dataclass：`axis` 字段可保留为可选/弃用，不再驱动逻辑。

### 6. `sample_relevant`（修 `echuu/generators/example_sampler.py`）

新增真·相关性采样，修三个根因：

```python
def sample_relevant(self, topic, persona, emotion=None, n=3,
                    language=None, hard_language=False,
                    temperature=0.6, seed=None) -> list[dict]:
    ...
```

- **根因 A（硬语言过滤）**：`hard_language=False` 时语言只作**软加权**，后 20 条英文 clip 可达。
- **根因 B（死的 digressive 轴）**：不再依赖 `by_structure["digressive"]`（中文 clip 的 structure
  字段无"跑题"词 → 该桶恒空）。改为对全池按相关性打分。
- **根因 C（无相关性）**：按 `topic`/`persona`/`emotion` 与 clip 的 `title`/`notes`/`transcript`
  做 token 重叠打分，`temperature` 控制相关性 vs 多样性（0=纯相关，0.6=相关为主留多样），
  `seed` 可复现；零重叠时优雅退化为近似随机（不崩）。
- 旧 `sample_diverse` 保留（避免破坏其它调用方），但管线改用 `sample_relevant`。

### 7. `StructureBreaker`（放宽，`echuu/core/structure_breaker.py`）

- **移除**"每单元末行强制 `is_rupture=True`"（`inject_flaw_rupture` 不再在管线调用，可保留供测试）。
- **保留** `delete_sublimation_in_unit`（去升华扫描覆盖全行）。
- 弱点/纠结由 `StoryCore` + `ScriptWriter` 有机安排，不再硬塞。

## 数据流与兼容

- `Show` 增加 `story_core: StoryCore`；`persona` 类型变为 `RichPersona`。
- **WS v2 `step` schema 不变**（`unit`/`line`/`show`/`speech`），前端、TTS、`run()` 不动。
- `_build_step_event` 不需要 `story_core`（保持 WS 精简）；`demo.py` 的 Show JSON dump 包含
  `rich_persona` 与 `story_core` 便于调试。
- LLM 接口沿用 `.generate(prompt)` 适配（`_LLMGenerateAdapter` 已就位）。

## 承重不变量（相对 V1 的调整）

| 不变量 | V1 | V2 |
|---|---|---|
| I1 恰好 4 Unit | ✅ | ✅（时间/音色桶） |
| I2 每 Unit ≥1 rupture slot | ✅ | ❌ 取消（rupture 槽不再预分配） |
| I3 Unit[3] flaw rupture 在末行 | ✅ | **放宽**：弱点在后半程**有机浮现**，无硬末行 rupture |
| I4 flaw 永不为空 | ✅ | ✅（RichPersona 降级也保 flaw） |
| I5 acoustic 合法区间 | ✅ | ✅ |

## 降级路径（spec §5 对齐）

- PersonaAnalyst LLM 失败 → 占位 RichPersona（flaw 非空）+ 最小 StoryCore，不崩。
- ScriptWriter LLM 失败 → 重试一次 → 占位台词填满 4 Unit，不崩。
- `sample_relevant` 零相关命中 → 近似随机返回，不崩。
- 全程：LLM 不可用时 `engine.setup()` 仍跑通（V1 已修的"调用异常即降级"保持）。

## 测试策略

- `test_persona_analyst.py`：happy path（FakeLLM 返回富 JSON → RichPersona+StoryCore 填满）；
  降级（坏 JSON / 抛异常 → 占位，flaw 非空，StoryCore 最小）。
- `test_script_writer.py`：happy path（4 Unit×3-4 行）；prompt 含 persona 语癖/StoryCore/few-shot
  示例；降级（坏 JSON → 占位填满，不崩）。
- `test_example_sampler_relevant.py`：英文池可达（`hard_language=False` 能抽到后 20 条）；
  相关性（学术话题拉出个人经历类 clip）；`seed` 可复现；零重叠不崩。
- `test_structure_breaker.py`：去升华仍生效；不再强制末行 rupture。
- 既有 `tests/`：保留或迁移 PersonaModel/V5 测试（作为降级兜底仍在）。

## 验收

**主**：人工试听若干条（不同 persona/topic），达到康熙来了 / 詹仁雄·王伟忠 级活人感+综艺感，
金句与故事有截图欲。
**软自查清单**（写手 prompt 指导 + 审稿辅助，非硬门）：
- [ ] 钩/爆梗落在前 60s
- [ ] 角色语癖被自然用到 ≥3 次
- [ ] ≥1 个明确纠结点 + 碎碎念
- [ ] ≥2 个与话题相关的具体生活细节/身边物品
- [ ] 无升华口号
- [ ] 弱点有机浮现（非硬塞末行）
- [ ] 至少 1 句"想截图"的金句

## 范围外（YAGNI）

- 不引入多 agent 编排框架（两个 agent 用顺序 LLM 调用即可）。
- 不上向量 embedding 检索（`sample_relevant` 的 token 打分对 mockup 足够）。
- 不把 4 Unit 改成动态数量。
- 不改 TTS / 前端 / WS schema / 音色曲线。

## 受影响文件（预判）

**新增**：`echuu/core/story_core.py`、`echuu/core/persona_analyst.py`、
`echuu/generators/script_writer.py`、对应 4 个测试文件。
**修改**：`echuu/core/persona_model.py`（RichPersona）、`echuu/generators/example_sampler.py`
（sample_relevant）、`echuu/core/unit_planner.py`（退化）、`echuu/core/structure_breaker.py`
（放宽）、`echuu/core/unit.py`（Show 加 story_core）、`echuu/live/engine.py`（管线接 Analyst+Writer）、
`echuu/__init__.py`（导出）、`demo.py`（dump rich_persona+story_core）。
