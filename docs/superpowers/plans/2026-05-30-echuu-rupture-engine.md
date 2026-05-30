# Echuu Rupture Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize `echuu-agent/` around the Rupture abstraction defined in `docs/superpowers/specs/2026-05-30-echuu-rupture-engine-design.md`, replacing flat 8-10 line scripts with a `Show → Unit × 4 → Rupture → Line` skeleton, adding `PersonaModel` for identity/belief/flaw axes, segment-level acoustic switching for Qwen TTS, and a breaking WebSocket schema v2.

**Architecture:** 8 atomic PRs. PR 0-1 consolidate duplicate `echuu-sdk-release/` and `public/` into a single `echuu-agent/echuu/`. PR 2-5 add isolated new modules (`PersonaModel`, `UnitPlanner`, `inject_flaw_rupture`, `ScriptGeneratorV5`) without touching the live pipeline. PR 6 wires them into `EchuuLiveEngine` with per-unit `tts.update_session(...)`. PR 7 flips the WebSocket `step` schema breakingly and updates the Next.js frontend in the same PR. PR 8 is acceptance.

**Tech Stack:** Python 3.10+, pytest, dashscope (Qwen TTS Realtime), Anthropic/Gemini/OpenAI SDKs, FastAPI/WebSocket, Next.js 14, TypeScript, Zustand. Spec invariants I1-I5 are referenced as "I-N" throughout.

**Spec reference:** `docs/superpowers/specs/2026-05-30-echuu-rupture-engine-design.md` (read it first).

---

## File Structure

**Created**

| Path | Responsibility |
|---|---|
| `echuu-agent/echuu/core/persona_model.py` | `PersonaModel` dataclass + LLM 抽取 + 退化路径 |
| `echuu-agent/echuu/core/unit.py` | `AcousticHint` / `Rupture` / `ScriptLine` / `Unit` / `Show` dataclass |
| `echuu-agent/echuu/core/unit_planner.py` | `UnitPlanner` (无 LLM、纯结构化) |
| `echuu-agent/echuu/generators/script_generator_v5.py` | unit-based ScriptGenerator (单次 LLM 调用) |
| `echuu-agent/scripts/release.py` | 从 `echuu/` 导出 SDK / public 两份发行版 |
| `echuu-agent/tests/test_persona_model.py` | PersonaModel 单测 |
| `echuu-agent/tests/test_unit_planner.py` | UnitPlanner 单测 (I1/I2/I3/I5) |
| `echuu-agent/tests/test_structure_breaker.py` | inject_flaw_rupture 单测 |
| `echuu-agent/tests/test_script_generator_v5.py` | ScriptGeneratorV5 单测 |
| `echuu-agent/tests/test_engine_unit_render.py` | engine 段切换单测 |
| `echuu-agent/echuu-web/backend/tests/test_step_event_schema.py` | WS schema 单测 |
| `echuu-agent/docs/echuu-import-audit.md` | PR 0 审计产出 |

**Modified**

| Path | 改动 |
|---|---|
| `echuu-agent/echuu/core/structure_breaker.py` | 新增 `inject_flaw_rupture(unit, persona)`，旧 `break_structure` 保留 |
| `echuu-agent/echuu/live/engine.py` | 用 `ScriptGeneratorV5`；`run()` 按 unit 调 `tts.update_session` |
| `echuu-agent/echuu/live/state.py` | `PerformanceState.show: Show` 替换 `script_lines: List[V4]` |
| `echuu-agent/echuu/__init__.py` | 导出新类型 (Show/Unit/Rupture/PersonaModel/UnitPlanner) |
| `echuu-agent/pyproject.toml` | package root → `echuu` |
| `echuu-agent/echuu-web/backend/services/live_service.py` | `step` event 用 v2 嵌套 schema |
| `echuu-agent/echuu-web/backend/routers/api.py` | 同上 |
| `src/hooks/use-echuu-websocket.ts` | `case 'step'` 改读 `event.unit` / `event.line` 嵌套 |
| `src/lib/memory-diary.ts` | diary 按 unit 分组 |
| `src/app/v1/live/1/page.tsx` | 进度条 "Unit N/4 · line M" |

**Deleted**

| Path | 原因 |
|---|---|
| `echuu-agent/echuu-sdk-release/` (整个目录) | git mv 到 `echuu-agent/echuu/` 后删除 |
| `echuu-agent/public/echuu/` | sdk-release 的镜像副本，删除 |
| `echuu-agent/public/` (整个目录) | 含旧版镜像 + examples，迁到 `echuu-agent/examples/`（或随 release.py 重新生成） |
| `echuu-agent/workflow/backend/echuu_live_engine.py` | 37 行 shim，已无意义 |
| `echuu-agent/echuu/generators/script_generator_v4.py` | PR 6 中删除（PR 2-5 期间保留） |

---

## Pre-flight

- [ ] **Verify branch + worktree**

Run: `git branch --show-current`
Expected: 当前分支名（建议新建分支 `refactor/echuu-rupture-engine`，或继续在 `refactor/ui-layout-decompose` 上）

- [ ] **Verify Python env**

Run: `cd echuu-agent && python -c "import sys; print(sys.version)"`
Expected: Python 3.10 或更高

- [ ] **Verify pytest available**

Run: `cd echuu-agent && python -m pytest --version`
Expected: `pytest 7.x` 或更高。如未安装，`pip install pytest`

- [ ] **Verify existing tests pass before any changes**

Run: `cd echuu-agent && python -m pytest tests/ -v`
Expected: `tests/test_performer_cue.py` 全绿（既有唯一测试），no regressions baseline.

---

## PR 0 — Audit echuu import mechanism

**目标：** 不改代码，搞清楚 `echuu-web/backend`、`workflow/backend/*`、`demo.py` 当前怎么找到 `echuu` 包。这是 PR 1 物理迁移的前置。

### Task 0.1: Audit all `from echuu` callers

**Files:**
- Create: `echuu-agent/docs/echuu-import-audit.md`

- [ ] **Step 1: List all import sites**

Run from repo root: `grep -rn "^\(from\|import\) echuu" --include="*.py" echuu-agent/ src/ | grep -v ".venv" | grep -v "__pycache__"`
Record output.

- [ ] **Step 2: Identify import resolution mechanism for each caller**

For each caller, determine ONE of:
1. **pip install -e**: 看 `pyproject.toml`、`requirements.txt`、CI/Dockerfile，搜 `-e echuu-sdk-release` 或类似
2. **PYTHONPATH env**: 看 `start.sh`、`.env`、Dockerfile、`launch.json`
3. **sys.path hack**: grep `sys.path.insert\|sys.path.append`
4. **In-process import**: 同进程内被另一个文件导入

Check files:
- `echuu-agent/pyproject.toml`
- `echuu-agent/requirements.txt`
- `echuu-agent/echuu-sdk-release/pyproject.toml`
- `echuu-agent/public/pyproject.toml`
- `echuu-agent/echuu-web/backend/main.py`
- `echuu-agent/Dockerfile`
- `echuu-agent/start.sh`
- `echuu-agent/workflow/backend/app.py`
- `echuu-agent/workflow/backend/echuu_live_engine.py` (note 37-line shim, see `sys.path.insert` at lines 9-11)

- [ ] **Step 3: Write audit report**

Create `echuu-agent/docs/echuu-import-audit.md` with:

```markdown
# echuu import mechanism audit (2026-05-30)

## Callers
| File | Import statement | Resolution |
|---|---|---|
| `echuu-agent/demo.py` | `from echuu.live.engine import EchuuLiveEngine` | [pip install -e ./echuu-sdk-release/ OR sys.path hack OR ...] |
| `echuu-agent/echuu-web/backend/state.py` | `from echuu.live.engine ...` | [...] |
| `echuu-agent/workflow/backend/app.py` | `from echuu.live.engine ...` | [...] |
| `echuu-agent/workflow/backend/echuu_live_engine.py` | `from echuu.live.engine ...` | sys.path hack at line 9-11 (PROJECT_ROOT = parents[2]) |
| ... | ... | ... |

## Active install (current state)
[run `pip show echuu` from each relevant env; record output]

## Migration plan for PR 1
- Old: [describe]
- New: pip install -e `<repo>/echuu-agent/` (after `pyproject.toml` package root = echuu)
- Files to update: [list]
```

- [ ] **Step 4: Run smoke import from each entry point to confirm baseline**

```bash
cd echuu-agent && python -c "from echuu.live.engine import EchuuLiveEngine; print(EchuuLiveEngine)"
cd echuu-agent/echuu-web/backend && python -c "from echuu.live.engine import EchuuLiveEngine; print(EchuuLiveEngine)"
```

Both should print the class. Record results in the audit doc under "Baseline smoke imports".

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/docs/echuu-import-audit.md
git commit -m "chore: audit echuu import mechanism

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 1 — Consolidate `echuu/` as single source of truth

**目标：** 物理位移，不引入新能力。所有调用方必须仍然能 `from echuu.live.engine import EchuuLiveEngine`。

### Task 1.1: git mv sdk-release/echuu → echuu/

**Files:**
- Modify: `echuu-agent/echuu/` (whole tree, by mv)

- [ ] **Step 1: Confirm starting state**

Run: `ls echuu-agent/echuu-sdk-release/echuu/ && ls echuu-agent/echuu/ 2>&1`
Expected: sdk-release/echuu has core/, generators/, live/, vrm/; echuu-agent/echuu/ doesn't exist yet (or exists from prior failed attempt — delete first).

- [ ] **Step 2: Move the package**

```bash
cd echuu-agent
git mv echuu-sdk-release/echuu echuu
```

- [ ] **Step 3: Verify history preserved**

Run: `git log --follow echuu-agent/echuu/live/engine.py | head -20`
Expected: history goes back beyond the mv.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor: git mv echuu-sdk-release/echuu to echuu-agent/echuu

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 1.2: Delete duplicate public/echuu/ and workflow shim

**Files:**
- Delete: `echuu-agent/public/echuu/`
- Delete: `echuu-agent/public/echuu_*.py` (mirror generators if present)
- Delete: `echuu-agent/workflow/backend/echuu_live_engine.py`
- Delete: `echuu-agent/echuu-sdk-release/` (now empty of echuu/, may still contain scripts/, pyproject, README — examine first)

- [ ] **Step 1: Examine remaining sdk-release contents**

Run: `ls echuu-agent/echuu-sdk-release/`
Decide for each file:
- `pyproject.toml`, `requirements.txt`, `README.md`, `LICENSE` → delete (will be re-generated by `scripts/release.py` in Task 1.5)
- `scripts/generate_examples.py` → move to `echuu-agent/scripts/generate_examples.py` if used; otherwise delete
- `output/` → keep ignored or delete

- [ ] **Step 2: Examine public/ contents**

Run: `ls echuu-agent/public/`
Decide:
- `public/echuu/` → delete (mirror)
- `public/examples/` → move usable demos to `echuu-agent/examples/`
- `public/pyproject.toml`, `README.md`, `QUICKSTART.md`, `LICENSE` → delete
- `public/generate_japanese_audio.py` → move to `echuu-agent/examples/` if useful, else delete

- [ ] **Step 3: Execute deletions and moves**

```bash
cd echuu-agent
git rm -r echuu-sdk-release/
git rm -r public/echuu/
# move any examples to keep
mkdir -p examples
[git mv public/examples examples/ if exists]
git rm -r public/
git rm workflow/backend/echuu_live_engine.py
```

- [ ] **Step 4: Verify echuu/ is only source**

Run: `find echuu-agent -type d -name "echuu" -not -path "*/.venv/*" -not -path "*/__pycache__/*"`
Expected: exactly one path: `echuu-agent/echuu`

- [ ] **Step 5: Commit**

```bash
git commit -m "refactor: delete duplicate public/echuu and workflow shim

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 1.3: Update `pyproject.toml` package root

**Files:**
- Modify: `echuu-agent/pyproject.toml`

- [ ] **Step 1: Read current pyproject**

Read `echuu-agent/pyproject.toml`. Note current `[tool.setuptools.packages.find]` or `[tool.poetry]` settings.

- [ ] **Step 2: Set package root to echuu**

Edit the `[tool.setuptools]` (or equivalent for poetry/hatchling) section so `echuu` is discovered from the repo root. For setuptools:

```toml
[tool.setuptools.packages.find]
where = ["."]
include = ["echuu*"]
exclude = ["echuu-web*", "workflow*", "tests*", "examples*", "scripts*", "docs*", ".venv*"]
```

For poetry/hatch, adapt equivalently. Verify the existing build backend before editing.

- [ ] **Step 3: Reinstall in dev mode**

```bash
cd echuu-agent
pip install -e .
```

Expected: no errors. Smoke test:

```bash
python -c "from echuu.live.engine import EchuuLiveEngine; print(EchuuLiveEngine)"
```

- [ ] **Step 4: Commit**

```bash
git add echuu-agent/pyproject.toml
git commit -m "build: point pyproject package root at echuu/

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 1.4: Wire echuu-web to use new install path

**Files:**
- Modify: `echuu-agent/echuu-web/backend/main.py` (smoke import check)
- Modify per audit findings: requirements file or `start.sh`

- [ ] **Step 1: Apply audit-driven changes**

Use `docs/echuu-import-audit.md` (PR 0) to identify each `echuu-web/backend` resolution mechanism that needs updating. Examples:
- If was `pip install -e ../echuu-sdk-release/`, change to `pip install -e ../../echuu-agent/`
- If was sys.path hack, remove or update path
- If was PYTHONPATH env in `start.sh`, update path

- [ ] **Step 2: Add fail-fast smoke import to backend entry**

Edit `echuu-agent/echuu-web/backend/main.py` (top of file, after stdlib imports):

```python
# Fail-fast import check — echuu/ must be importable, or we don't start.
try:
    from echuu import __version__ as _echuu_version
except ImportError as exc:
    raise SystemExit(f"FATAL: cannot import echuu package: {exc}. Run 'pip install -e ../../echuu-agent' from echuu-web/backend") from exc
```

- [ ] **Step 3: Verify backend starts**

```bash
cd echuu-agent/echuu-web/backend
# Whatever the normal start command is, e.g.:
python main.py --help
```

Expected: no FATAL import error. If startup is heavy, replace with a smoke script that imports `main` module.

- [ ] **Step 4: Commit**

```bash
git add echuu-agent/echuu-web/backend/main.py [other audit-driven files]
git commit -m "build: wire echuu-web to consolidated echuu/

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 1.5: Add scripts/release.py for SDK/public exports

**Files:**
- Create: `echuu-agent/scripts/release.py`

- [ ] **Step 1: Write release script**

Create `echuu-agent/scripts/release.py`:

```python
"""Export distributable copies of echuu/ as SDK and public release artifacts.

Run from echuu-agent/ root:
    python scripts/release.py --target sdk
    python scripts/release.py --target public

Outputs to:
    echuu-agent/dist/echuu-sdk/
    echuu-agent/dist/echuu-public/
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # echuu-agent/
SRC = ROOT / "echuu"
DIST = ROOT / "dist"

LICENSE_HEADERS = {
    "sdk": '"""Echuu SDK — internal release.\n\nCopyright (c) 2026 Anngel LLC. All rights reserved.\n"""\n',
    "public": '"""Echuu — AI VTuber Auto-Live System.\n\nPublic release for hackathon / demos.\n"""\n',
}

def copy_package(target: str) -> Path:
    out = DIST / f"echuu-{target}"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    shutil.copytree(SRC, out / "echuu")
    # Rewrite __init__.py header
    init = out / "echuu" / "__init__.py"
    existing = init.read_text(encoding="utf-8")
    # Drop existing docstring (first """...""" block)
    if existing.startswith('"""'):
        end = existing.find('"""', 3)
        existing = existing[end + 3 :].lstrip("\n")
    init.write_text(LICENSE_HEADERS[target] + existing, encoding="utf-8")
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", choices=["sdk", "public"], required=True)
    args = parser.parse_args()
    out = copy_package(args.target)
    print(f"Wrote release: {out}")


if __name__ == "__main__":
    main()
```

- [ ] **Step 2: Add dist/ to .gitignore**

Append to `echuu-agent/.gitignore`:

```
dist/
```

- [ ] **Step 3: Smoke test release script**

```bash
cd echuu-agent
python scripts/release.py --target sdk
python scripts/release.py --target public
ls dist/
```

Expected: `dist/echuu-sdk/echuu/` and `dist/echuu-public/echuu/` exist. Both have `__init__.py` with the new headers.

- [ ] **Step 4: Cleanup test artifacts**

```bash
rm -rf echuu-agent/dist/
```

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/scripts/release.py echuu-agent/.gitignore
git commit -m "build: add scripts/release.py for sdk/public exports

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 1.6: Verify existing tests still pass

- [ ] **Step 1: Run pytest**

```bash
cd echuu-agent
python -m pytest tests/ -v
```

Expected: `tests/test_performer_cue.py` passes. No regressions.

- [ ] **Step 2: Run demo.py smoke (no actual generation)**

```bash
cd echuu-agent
python -c "from demo import *" 2>&1 | head -20
```

Expected: import succeeds (may print TTS-not-configured warnings — that's fine).

- [ ] **Step 3: No commit needed (no changes)**

---

## PR 2 — Add PersonaModel

**目标：** 新增 `PersonaModel` dataclass + LLM 抽取 + 退化路径。不接入主 pipeline。

### Task 2.1: PersonaModel dataclass and bootstrap test

**Files:**
- Create: `echuu-agent/echuu/core/persona_model.py`
- Create: `echuu-agent/tests/test_persona_model.py`

- [ ] **Step 1: Write the first failing test**

Create `echuu-agent/tests/test_persona_model.py`:

```python
"""Tests for PersonaModel — three-axis extraction + degradation."""
from __future__ import annotations

import json
import pytest

from echuu.core.persona_model import PersonaModel


class FakeLLM:
    """Minimal stub matching the .generate(prompt: str) -> str shape."""
    def __init__(self, response: str):
        self.response = response
        self.calls: list[str] = []

    def generate(self, prompt: str) -> str:
        self.calls.append(prompt)
        return self.response


def test_from_persona_text_happy_path():
    llm = FakeLLM(json.dumps({
        "identity": "25 岁前 HR，现自由插画师",
        "belief": "做喜欢的事比薪水重要",
        "flaw": "决定辞职那天还是哭了一整夜",
        "visual_anchor": "腕上贴满便签的滑稽手账",
        "title_hook": "我跟你讲，从 HR 转行插画师那天我把所有便签都贴在手上了——",
    }))
    pm = PersonaModel.from_persona_text("我是 25 岁前 HR ...", llm)
    assert pm.identity == "25 岁前 HR，现自由插画师"
    assert pm.belief
    assert pm.flaw
    assert pm.visual_anchor
    assert pm.title_hook
    assert pm.flaw is not None  # I4
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd echuu-agent && python -m pytest tests/test_persona_model.py -v
```

Expected: FAIL with `ModuleNotFoundError: No module named 'echuu.core.persona_model'`.

- [ ] **Step 3: Write the module**

Create `echuu-agent/echuu/core/persona_model.py`:

```python
"""PersonaModel — identity / belief / flaw axes + visual anchor + title hook.

Locked after one LLM extraction; never mutated mid-show.
See docs/superpowers/specs/2026-05-30-echuu-rupture-engine-design.md §2.1.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any, Protocol


class _LLM(Protocol):
    def generate(self, prompt: str) -> str: ...


_PROMPT_TEMPLATE = """\
你在帮一个 5 分钟单人直播节目准备人设锚。
读完这段 persona 描述，输出严格 JSON（不要任何额外文字）：

{{
  "identity": "<观众秒认的身份，一句话>",
  "belief": "<中段会被外露的信念，一句话>",
  "flaw": "<末段会闪现的弱点/反常点，一句话；越具体越好>",
  "visual_anchor": "<贯穿性视觉锚，如配饰/小动作/背景物>",
  "title_hook": "<像新闻标题，能让中途刷到的人不划走，<= 30 字>"
}}

Persona 描述：
{persona}
"""


def _placeholder_from(persona: str) -> dict[str, str]:
    """Fallback values when LLM fails — flaw must NEVER be None (I4)."""
    head = (persona or "未提供 persona").strip().splitlines()[0][:40]
    return {
        "identity": head or "[待补充身份]",
        "belief": "[待补充信念]",
        "flaw": "[待补充弱点]",
        "visual_anchor": "[待补充视觉锚]",
        "title_hook": "[待补充开场钩]",
    }


def _parse_json(raw: str) -> dict[str, Any] | None:
    raw = raw.strip()
    # Strip ```json fences if present
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", raw, re.DOTALL)
    if fence:
        raw = fence.group(1)
    try:
        obj = json.loads(raw)
    except json.JSONDecodeError:
        return None
    if not isinstance(obj, dict):
        return None
    return obj


@dataclass(frozen=True)
class PersonaModel:
    identity: str
    belief: str
    flaw: str
    visual_anchor: str
    title_hook: str

    @classmethod
    def from_persona_text(cls, persona: str, llm: _LLM) -> "PersonaModel":
        prompt = _PROMPT_TEMPLATE.format(persona=persona)
        for attempt in range(2):  # one retry
            raw = llm.generate(prompt)
            obj = _parse_json(raw)
            if obj and all(k in obj and isinstance(obj[k], str) and obj[k].strip()
                           for k in ("identity", "belief", "flaw", "visual_anchor", "title_hook")):
                return cls(
                    identity=obj["identity"],
                    belief=obj["belief"],
                    flaw=obj["flaw"],
                    visual_anchor=obj["visual_anchor"],
                    title_hook=obj["title_hook"],
                )
        # Degraded path — flaw MUST be non-None (I4)
        ph = _placeholder_from(persona)
        return cls(
            identity=ph["identity"],
            belief=ph["belief"],
            flaw=ph["flaw"],
            visual_anchor=ph["visual_anchor"],
            title_hook=ph["title_hook"],
        )
```

- [ ] **Step 4: Run test to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_persona_model.py -v
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/core/persona_model.py echuu-agent/tests/test_persona_model.py
git commit -m "feat(core): add PersonaModel happy-path extraction

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 2.2: Degradation tests

**Files:**
- Modify: `echuu-agent/tests/test_persona_model.py`

- [ ] **Step 1: Add degradation tests**

Append to `echuu-agent/tests/test_persona_model.py`:

```python
def test_from_persona_text_invalid_json_falls_back():
    llm = FakeLLM("not valid json at all {{{")
    pm = PersonaModel.from_persona_text("一段 persona 文本", llm)
    # 重试一次后仍失败 → 退化路径
    assert pm.identity.startswith("一段 persona 文本") or "[" in pm.identity
    # flaw 必须非 None / 非空（I4）
    assert pm.flaw
    assert pm.flaw is not None
    assert pm.visual_anchor
    assert pm.title_hook


def test_from_persona_text_missing_flaw_falls_back():
    """LLM 返回合法 JSON 但缺 flaw 字段 → 整体退化路径，确保 flaw 有占位。"""
    llm = FakeLLM(json.dumps({
        "identity": "A",
        "belief": "B",
        # flaw 缺失
        "visual_anchor": "D",
        "title_hook": "E",
    }))
    pm = PersonaModel.from_persona_text("p", llm)
    assert pm.flaw
    # 因为缺字段被判为不合法，进入占位路径
    assert "[" in pm.flaw or pm.flaw != ""


def test_from_persona_text_strips_code_fences():
    """LLM 包了 ```json ... ``` 也能解析。"""
    payload = json.dumps({
        "identity": "X", "belief": "Y", "flaw": "Z",
        "visual_anchor": "V", "title_hook": "T",
    })
    llm = FakeLLM(f"```json\n{payload}\n```")
    pm = PersonaModel.from_persona_text("p", llm)
    assert pm.identity == "X"
    assert pm.flaw == "Z"


def test_persona_model_is_frozen():
    """PersonaModel 一次抽完锁定全程不变（spec §2.3）。"""
    pm = PersonaModel(identity="a", belief="b", flaw="c", visual_anchor="d", title_hook="e")
    with pytest.raises(Exception):
        pm.identity = "changed"  # type: ignore
```

- [ ] **Step 2: Run tests**

```bash
cd echuu-agent && python -m pytest tests/test_persona_model.py -v
```

Expected: ALL 4 new tests PASS (existing test still passes).

- [ ] **Step 3: Commit**

```bash
git add echuu-agent/tests/test_persona_model.py
git commit -m "test(core): cover PersonaModel degradation paths

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 3 — Unit/AcousticHint/Rupture/Show dataclasses + UnitPlanner

**目标：** 添加 V1 固定模板的 `UnitPlanner`（纯结构化）+ 完整 dataclass 栈。不接入主 pipeline。

### Task 3.1: dataclass scaffolding

**Files:**
- Create: `echuu-agent/echuu/core/unit.py`
- Create: `echuu-agent/tests/test_unit_planner.py`

- [ ] **Step 1: Write the failing dataclass smoke test**

Create `echuu-agent/tests/test_unit_planner.py`:

```python
"""Tests for UnitPlanner — V1 structural invariants I1/I2/I3/I5."""
from __future__ import annotations

import pytest

from echuu.core.persona_model import PersonaModel
from echuu.core.unit import AcousticHint, Rupture, ScriptLine, Show, Unit
from echuu.core.unit_planner import UnitPlanner


@pytest.fixture
def persona() -> PersonaModel:
    return PersonaModel(
        identity="25 岁前 HR，现自由插画师",
        belief="做喜欢的事比薪水重要",
        flaw="决定辞职那天哭了一整夜",
        visual_anchor="腕上便签",
        title_hook="我跟你讲，从 HR 转行插画师那天——",
    )


def test_acoustic_hint_defaults():
    h = AcousticHint()
    assert h.pitch_rate == 1.0
    assert h.speech_rate == 1.0
    assert h.volume == 50
```

- [ ] **Step 2: Run to verify fail**

```bash
cd echuu-agent && python -m pytest tests/test_unit_planner.py::test_acoustic_hint_defaults -v
```

Expected: FAIL — `ModuleNotFoundError: No module named 'echuu.core.unit'`.

- [ ] **Step 3: Create the dataclass module**

Create `echuu-agent/echuu/core/unit.py`:

```python
"""Unit / Show skeleton — Show → Unit × 4 → Rupture / Line.

See docs/superpowers/specs/2026-05-30-echuu-rupture-engine-design.md §2.1.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal


@dataclass
class AcousticHint:
    """Segment-level Qwen TTS knobs (passed to update_session)."""
    pitch_rate: float = 1.0   # 0.7-1.3
    speech_rate: float = 1.0  # 0.7-1.3
    volume: int = 50          # 0-100


@dataclass
class Rupture:
    """A scheduled break-point slot. The 'how' is filled by StructureBreaker."""
    kind: Literal["meme", "flaw"]
    nucleus_mode: str  # one of: slippery_slope / kindness_trap / anger_armor / choice_cost / tiny_shame / contradiction_reveal
    intensity: float   # 0-1; Unit[3] flaw must be highest


@dataclass
class ScriptLine:
    """A single line within a Unit."""
    id: str
    text: str
    stage: Literal["hook", "pad", "turn"]
    is_rupture: bool = False
    interruption_cost: float = 0.5
    cue: object | None = None  # echuu.core.performer_cue.PerformerCue — late import to avoid cycle


@dataclass
class Unit:
    """A 60-90s self-contained slice with axis / density / acoustic / ruptures."""
    index: int                              # 0..3
    time_window: tuple[float, float]        # seconds
    axis: Literal["identity", "belief", "flaw"]
    density: Literal["high", "medium", "low"]
    acoustic: AcousticHint
    rupture_slots: list[Rupture] = field(default_factory=list)
    lines: list[ScriptLine] = field(default_factory=list)


@dataclass
class Show:
    """A complete 5-min show. Unit count is always 4 (I1)."""
    persona: object                          # PersonaModel — avoid cycle
    topic: str
    units: list[Unit] = field(default_factory=list)
```

- [ ] **Step 4: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_unit_planner.py::test_acoustic_hint_defaults -v
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/core/unit.py echuu-agent/tests/test_unit_planner.py
git commit -m "feat(core): add Show/Unit/Rupture/ScriptLine/AcousticHint dataclasses

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 3.2: UnitPlanner with structural invariants

**Files:**
- Create: `echuu-agent/echuu/core/unit_planner.py`
- Modify: `echuu-agent/tests/test_unit_planner.py`

- [ ] **Step 1: Write the invariant tests**

Append to `echuu-agent/tests/test_unit_planner.py`:

```python
def test_planner_outputs_exactly_four_units(persona):
    """I1: 恰好 4 个 Unit."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="转行 6 个月的体感")
    assert len(units) == 4
    assert all(isinstance(u, Unit) for u in units)


def test_planner_axis_sequence_fixed(persona):
    """V1 axis 顺序固定 [identity, belief, belief, flaw]."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    assert [u.axis for u in units] == ["identity", "belief", "belief", "flaw"]


def test_planner_density_curve_fixed(persona):
    """V1 density 曲线 [high, high, medium, low]."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    assert [u.density for u in units] == ["high", "high", "medium", "low"]


def test_planner_unit3_has_flaw_rupture(persona):
    """I3: Unit[3].rupture_slots 必须含 kind='flaw'."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    flaw_kinds = [r.kind for r in units[3].rupture_slots]
    assert "flaw" in flaw_kinds
    # And Unit[3] flaw must have the highest intensity overall
    all_intensities = [(u.index, r.intensity) for u in units for r in u.rupture_slots]
    max_unit_idx, _ = max(all_intensities, key=lambda x: x[1])
    assert max_unit_idx == 3


def test_planner_each_unit_has_at_least_one_rupture(persona):
    """I2: every Unit has ≥1 rupture_slot."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    for u in units:
        assert len(u.rupture_slots) >= 1, f"Unit[{u.index}] has no rupture slots"


def test_planner_units_0_to_2_are_meme(persona):
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    for i in range(3):
        kinds = [r.kind for r in units[i].rupture_slots]
        assert kinds, f"Unit[{i}] empty rupture_slots"
        assert "meme" in kinds


def test_planner_acoustic_in_legal_range(persona):
    """I5: acoustic 在合法区间 (pitch/speech_rate 0.7-1.3, volume 0-100)."""
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    for u in units:
        assert 0.7 <= u.acoustic.pitch_rate <= 1.3
        assert 0.7 <= u.acoustic.speech_rate <= 1.3
        assert 0 <= u.acoustic.volume <= 100


def test_planner_time_windows_partition_300s(persona):
    planner = UnitPlanner()
    units = planner.plan(persona, topic="t")
    assert units[0].time_window == (0, 90)
    assert units[1].time_window == (90, 180)
    assert units[2].time_window == (180, 240)
    assert units[3].time_window == (240, 300)
```

- [ ] **Step 2: Run to verify fail**

```bash
cd echuu-agent && python -m pytest tests/test_unit_planner.py -v
```

Expected: FAIL — `ModuleNotFoundError: No module named 'echuu.core.unit_planner'`.

- [ ] **Step 3: Implement the planner**

Create `echuu-agent/echuu/core/unit_planner.py`:

```python
"""UnitPlanner — V1 hardcoded structural template. NO LLM (spec §2.3).

Outputs exactly 4 Units with fixed axis/density/acoustic/rupture-slot schedule.
"""
from __future__ import annotations

from typing import Literal

from echuu.core.unit import AcousticHint, Rupture, Unit


_AXIS: list[Literal["identity", "belief", "flaw"]] = ["identity", "belief", "belief", "flaw"]
_DENSITY: list[Literal["high", "medium", "low"]] = ["high", "high", "medium", "low"]
_TIME_WINDOWS: list[tuple[float, float]] = [(0, 90), (90, 180), (180, 240), (240, 300)]
_ACOUSTIC: list[AcousticHint] = [
    AcousticHint(pitch_rate=1.10, speech_rate=1.10, volume=60),   # U1 兴奋
    AcousticHint(pitch_rate=1.05, speech_rate=1.05, volume=55),   # U2 递进
    AcousticHint(pitch_rate=0.92, speech_rate=0.92, volume=45),   # U3 认真
    AcousticHint(pitch_rate=0.88, speech_rate=0.88, volume=50),   # U4 弱点闪现
]
# Default nucleus mode per unit — StructureBreaker may refine later
_NUCLEUS: list[str] = ["slippery_slope", "kindness_trap", "contradiction_reveal", "tiny_shame"]
_INTENSITY: list[float] = [0.55, 0.65, 0.7, 0.95]  # Unit[3] highest

_KINDS: list[str] = ["meme", "meme", "meme", "flaw"]


class UnitPlanner:
    """Pure structural planner. Deterministic. No LLM."""

    def plan(self, persona, topic: str) -> list[Unit]:
        units: list[Unit] = []
        for i in range(4):
            rupture = Rupture(
                kind=_KINDS[i],
                nucleus_mode=_NUCLEUS[i],
                intensity=_INTENSITY[i],
            )
            units.append(Unit(
                index=i,
                time_window=_TIME_WINDOWS[i],
                axis=_AXIS[i],
                density=_DENSITY[i],
                acoustic=_ACOUSTIC[i],
                rupture_slots=[rupture],
                lines=[],
            ))
        assert len(units) == 4, "I1 violated"  # I1 assertion (spec §5)
        return units
```

- [ ] **Step 4: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_unit_planner.py -v
```

Expected: ALL pass (9 tests).

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/core/unit_planner.py echuu-agent/tests/test_unit_planner.py
git commit -m "feat(core): add UnitPlanner with fixed V1 template

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 4 — StructureBreaker.inject_flaw_rupture

**目标：** 在 `Unit[3]` 最后一行（`stage='turn'`）注入弱点轴的显式裂开。沿用 6 种 nucleus_mode 之一。

### Task 4.1: inject_flaw_rupture method

**Files:**
- Modify: `echuu-agent/echuu/core/structure_breaker.py`
- Create: `echuu-agent/tests/test_structure_breaker.py`

- [ ] **Step 1: Write the failing test**

Create `echuu-agent/tests/test_structure_breaker.py`:

```python
"""Tests for StructureBreaker.inject_flaw_rupture — Unit[3] flaw injection."""
from __future__ import annotations

import pytest

from echuu.core.persona_model import PersonaModel
from echuu.core.structure_breaker import StructureBreaker
from echuu.core.unit import AcousticHint, Rupture, ScriptLine, Unit


VALID_MODES = {"slippery_slope", "kindness_trap", "anger_armor",
               "choice_cost", "tiny_shame", "contradiction_reveal"}


@pytest.fixture
def persona() -> PersonaModel:
    return PersonaModel(
        identity="i", belief="b",
        flaw="决定辞职那天哭了一整夜",
        visual_anchor="v", title_hook="t",
    )


def _make_unit_3() -> Unit:
    return Unit(
        index=3,
        time_window=(240, 300),
        axis="flaw",
        density="low",
        acoustic=AcousticHint(pitch_rate=0.88, speech_rate=0.88, volume=50),
        rupture_slots=[Rupture(kind="flaw", nucleus_mode="tiny_shame", intensity=0.95)],
        lines=[
            ScriptLine(id="l0", text="钩子开场", stage="hook"),
            ScriptLine(id="l1", text="铺垫", stage="pad"),
            ScriptLine(id="l2", text="结尾翻转", stage="turn"),
        ],
    )


def test_inject_flaw_rupture_marks_last_line(persona):
    sb = StructureBreaker()
    unit = sb.inject_flaw_rupture(_make_unit_3(), persona)
    assert unit.lines[-1].is_rupture is True
    assert unit.lines[-1].stage == "turn"


def test_inject_flaw_rupture_selects_valid_nucleus_mode(persona):
    sb = StructureBreaker()
    unit = sb.inject_flaw_rupture(_make_unit_3(), persona)
    modes = [r.nucleus_mode for r in unit.rupture_slots]
    assert any(m in VALID_MODES for m in modes)


def test_inject_flaw_rupture_falls_back_to_tiny_shame(persona):
    """spec §5: nucleus_mode 找不到时降级到 tiny_shame."""
    # persona.flaw 设成一段不容易匹配任何 nucleus pattern 的文本
    weird = PersonaModel(identity="i", belief="b", flaw="zzz",
                         visual_anchor="v", title_hook="t")
    sb = StructureBreaker()
    unit = sb.inject_flaw_rupture(_make_unit_3(), weird)
    modes = [r.nucleus_mode for r in unit.rupture_slots]
    assert "tiny_shame" in modes


def test_inject_flaw_rupture_works_with_placeholder_flaw(persona):
    """spec §5: PersonaModel.flaw 为占位时仍能注入 (don't crash)."""
    placeholder = PersonaModel(identity="i", belief="b", flaw="[待补充弱点]",
                               visual_anchor="v", title_hook="t")
    sb = StructureBreaker()
    unit = sb.inject_flaw_rupture(_make_unit_3(), placeholder)
    # Doesn't crash. Last line still marked rupture.
    assert unit.lines[-1].is_rupture is True


def test_delete_sublimation_keeps_rupture_lines(persona):
    """spec §6: delete_sublimation 不删 rupture line."""
    sb = StructureBreaker()
    unit = _make_unit_3()
    # Mark last line as rupture before scrubbing
    unit.lines[-1].is_rupture = True
    unit.lines[-1].text = "所以说这件事让我明白人生的意义"  # sublimation pattern
    # Use the new unit-aware scrub method (added in implementation)
    result = sb.delete_sublimation_in_unit(unit)
    # The rupture line must still be present
    assert any(l.is_rupture for l in result.lines)
```

- [ ] **Step 2: Run to verify fail**

```bash
cd echuu-agent && python -m pytest tests/test_structure_breaker.py -v
```

Expected: FAIL — `AttributeError: 'StructureBreaker' object has no attribute 'inject_flaw_rupture'` (or similar).

- [ ] **Step 3: Implement inject_flaw_rupture**

Edit `echuu-agent/echuu/core/structure_breaker.py`. Add at the top of the file (after existing imports):

```python
from echuu.core.unit import Rupture, ScriptLine, Unit
```

Then add these two methods inside `class StructureBreaker:` (place after existing methods, before the end of the class):

```python
    VALID_NUCLEUS_MODES: set[str] = {
        "slippery_slope", "kindness_trap", "anger_armor",
        "choice_cost", "tiny_shame", "contradiction_reveal",
    }

    # Heuristic mapping from persona.flaw keywords to nucleus modes.
    # Order matters: first match wins. tiny_shame is universal fallback.
    _FLAW_KEYWORDS: tuple[tuple[str, str], ...] = (
        ("辞", "choice_cost"),
        ("离职", "choice_cost"),
        ("分手", "choice_cost"),
        ("哭", "anger_armor"),
        ("怒", "anger_armor"),
        ("羞", "tiny_shame"),
        ("尴", "tiny_shame"),
        ("矛盾", "contradiction_reveal"),
        ("骗", "contradiction_reveal"),
        ("善良", "kindness_trap"),
        ("好心", "kindness_trap"),
        ("一点一点", "slippery_slope"),
        ("越来越", "slippery_slope"),
    )

    def _select_nucleus_for_flaw(self, flaw: str) -> str:
        for kw, mode in self._FLAW_KEYWORDS:
            if kw in (flaw or ""):
                return mode
        return "tiny_shame"  # universal fallback (spec §5)

    def inject_flaw_rupture(self, unit: Unit, persona) -> Unit:
        """Mark unit's last 'turn' line as is_rupture=True and refine the
        Unit[3] rupture slot's nucleus_mode using persona.flaw keywords.

        Idempotent: safe to call multiple times.
        """
        # Find the last turn line
        last_turn_idx = None
        for i in range(len(unit.lines) - 1, -1, -1):
            if unit.lines[i].stage == "turn":
                last_turn_idx = i
                break
        if last_turn_idx is None and unit.lines:
            # Force the last line to turn if no turn exists (degradation, spec §5)
            unit.lines[-1].stage = "turn"
            last_turn_idx = len(unit.lines) - 1
        if last_turn_idx is not None:
            unit.lines[last_turn_idx].is_rupture = True

        # Refine the flaw-kind rupture slot's nucleus_mode
        selected = self._select_nucleus_for_flaw(getattr(persona, "flaw", ""))
        if selected not in self.VALID_NUCLEUS_MODES:
            selected = "tiny_shame"
        for slot in unit.rupture_slots:
            if slot.kind == "flaw":
                slot.nucleus_mode = selected
        return unit

    def delete_sublimation_in_unit(self, unit: Unit) -> Unit:
        """Same logic as delete_sublimation but operating on Unit.lines,
        and NEVER removing a line where is_rupture=True (spec §6)."""
        kept: list[ScriptLine] = []
        for line in unit.lines:
            if line.is_rupture:
                kept.append(line)
                continue
            if self._is_sublimation(line.text):
                continue
            kept.append(line)
        unit.lines = kept
        return unit

    def _is_sublimation(self, text: str) -> bool:
        for pat in self.SUBLIMATION_PATTERNS_ZH + self.SUBLIMATION_PATTERNS_EN:
            if re.search(pat, text):
                return True
        return False
```

If `re` isn't already imported at the top of the file, add it (it should be — check existing imports).

- [ ] **Step 4: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_structure_breaker.py -v
```

Expected: ALL 5 tests PASS.

- [ ] **Step 5: Verify existing StructureBreaker code still works**

```bash
cd echuu-agent && python -c "from echuu.core.structure_breaker import StructureBreaker; sb = StructureBreaker(); print(sb.SUBLIMATION_PATTERNS_ZH[:1])"
```

Expected: prints a regex string. No import errors.

- [ ] **Step 6: Commit**

```bash
git add echuu-agent/echuu/core/structure_breaker.py echuu-agent/tests/test_structure_breaker.py
git commit -m "feat(core): add inject_flaw_rupture + Unit-aware sublimation scrub

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 5 — ScriptGeneratorV5 (unit-based, single LLM call)

**目标：** 新 `ScriptGeneratorV5` 接 `PersonaModel + [Unit×4]`，输出填好 `lines` 的 units。旧 `script_generator_v4.py` 保留（PR 6 删）。

### Task 5.1: Generator skeleton + happy path

**Files:**
- Create: `echuu-agent/echuu/generators/script_generator_v5.py`
- Create: `echuu-agent/tests/test_script_generator_v5.py`

- [ ] **Step 1: Write the failing happy-path test**

Create `echuu-agent/tests/test_script_generator_v5.py`:

```python
"""Tests for ScriptGeneratorV5 — unit-based, single LLM call."""
from __future__ import annotations

import json
import pytest

from echuu.core.persona_model import PersonaModel
from echuu.core.unit import AcousticHint, Rupture, Unit
from echuu.core.unit_planner import UnitPlanner
from echuu.generators.script_generator_v5 import ScriptGeneratorV5


class FakeLLM:
    def __init__(self, response: str):
        self.response = response
        self.calls: list[str] = []

    def generate(self, prompt: str) -> str:
        self.calls.append(prompt)
        return self.response


@pytest.fixture
def persona() -> PersonaModel:
    return PersonaModel(
        identity="25 岁前 HR，现自由插画师",
        belief="做喜欢的事比薪水重要",
        flaw="决定辞职那天哭了一整夜",
        visual_anchor="腕上便签",
        title_hook="我跟你讲——",
    )


@pytest.fixture
def planned_units(persona) -> list[Unit]:
    return UnitPlanner().plan(persona, topic="转行 6 个月的体感")


def _make_complete_llm_response() -> str:
    """Build a JSON response with 4 units × 3 lines each."""
    units = []
    for i in range(4):
        lines = []
        for j, stage in enumerate(("hook", "pad", "turn")):
            lines.append({
                "id": f"u{i}l{j}",
                "text": f"unit{i} line{j} 嗯…那个 ——",
                "stage": stage,
                "interruption_cost": 0.5,
            })
        units.append({"index": i, "lines": lines})
    return json.dumps({"units": units})


def test_generate_happy_path_returns_4_units_with_lines(persona, planned_units):
    llm = FakeLLM(_make_complete_llm_response())
    gen = ScriptGeneratorV5(llm=llm)
    units = gen.generate(persona, planned_units)
    assert len(units) == 4
    for u in units:
        assert len(u.lines) == 3
        assert {l.stage for l in u.lines} == {"hook", "pad", "turn"}


def test_generate_calls_llm_exactly_once(persona, planned_units):
    """spec §2.3: single LLM call to preserve unit-to-unit progression."""
    llm = FakeLLM(_make_complete_llm_response())
    gen = ScriptGeneratorV5(llm=llm)
    gen.generate(persona, planned_units)
    assert len(llm.calls) == 1


def test_generate_prompt_contains_persona_and_unit_metadata(persona, planned_units):
    llm = FakeLLM(_make_complete_llm_response())
    gen = ScriptGeneratorV5(llm=llm)
    gen.generate(persona, planned_units)
    prompt = llm.calls[0]
    # Persona axes present
    assert persona.identity in prompt
    assert persona.belief in prompt
    assert persona.flaw in prompt
    # Per-unit metadata present
    assert "identity" in prompt  # U0 axis
    assert "flaw" in prompt       # U3 axis
    # Acoustic hints visible to LLM
    assert "pitch_rate" in prompt or "1.10" in prompt
    # Density curve visible
    assert "high" in prompt


def test_generate_forces_last_line_to_turn(persona, planned_units):
    """spec §5 degradation: 强制每单元最后一行 stage='turn' + is_rupture=true."""
    # Response missing the 'turn' line in unit 0
    units_payload = []
    for i in range(4):
        lines = []
        stages = ("hook", "pad", "pad") if i == 0 else ("hook", "pad", "turn")  # u0 missing turn
        for j, st in enumerate(stages):
            lines.append({"id": f"u{i}l{j}", "text": "x", "stage": st, "interruption_cost": 0.5})
        units_payload.append({"index": i, "lines": lines})
    llm = FakeLLM(json.dumps({"units": units_payload}))
    gen = ScriptGeneratorV5(llm=llm)
    units = gen.generate(persona, planned_units)
    # u0's last line must now be turn + is_rupture
    assert units[0].lines[-1].stage == "turn"
    assert units[0].lines[-1].is_rupture is True
```

- [ ] **Step 2: Run to verify fail**

```bash
cd echuu-agent && python -m pytest tests/test_script_generator_v5.py -v
```

Expected: FAIL — `ModuleNotFoundError: No module named 'echuu.generators.script_generator_v5'`.

- [ ] **Step 3: Implement the generator**

Create `echuu-agent/echuu/generators/script_generator_v5.py`:

```python
"""ScriptGeneratorV5 — unit-based script generation in a single LLM call.

Replaces ScriptGeneratorV4. The single-call invariant preserves
unit-to-unit progression (U2 dialed up vs U1). See spec §2.2 / §2.3.
"""
from __future__ import annotations

import json
import re
from dataclasses import asdict
from typing import Any, Protocol

from echuu.core.persona_model import PersonaModel
from echuu.core.unit import ScriptLine, Unit


class _LLM(Protocol):
    def generate(self, prompt: str) -> str: ...


_PROMPT_TEMPLATE = """\
你为一个 5 分钟单人直播节目生成完整剧本。节目结构是固定的 4 个单元（钩-垫-翻）。
绝不写情绪标签或括号说明。 Filler（嗯/啊/那个）、停顿（——、…）必须写进 line.text。

人设锚（开拍前定，全程不变）：
- identity: {identity}
- belief:   {belief}
- flaw:     {flaw}
- visual_anchor: {visual_anchor}
- title_hook:    {title_hook}

话题：{topic}

4 个单元（这些字段你不能改，按结构填 lines）：
{units_json}

每单元产出 3-4 行，stage 取 hook/pad/turn 之一。每单元最后一行必须 stage='turn'。
单元间需要递进：U[1] 比 U[0] 更夸张；U[2] 信念外露；U[3] 弱点闪现（用占位文本也行）。

严格输出 JSON，结构：
{{
  "units": [
    {{
      "index": 0,
      "lines": [
        {{"id": "u0l0", "text": "...", "stage": "hook", "interruption_cost": 0.5}},
        {{"id": "u0l1", "text": "...", "stage": "pad",  "interruption_cost": 0.4}},
        {{"id": "u0l2", "text": "...", "stage": "turn", "interruption_cost": 0.8}}
      ]
    }},
    ...
  ]
}}
"""


def _strip_code_fence(raw: str) -> str:
    raw = raw.strip()
    m = re.match(r"^```(?:json)?\s*(.*?)\s*```$", raw, re.DOTALL)
    if m:
        return m.group(1)
    return raw


def _parse(raw: str) -> dict[str, Any] | None:
    try:
        obj = json.loads(_strip_code_fence(raw))
    except json.JSONDecodeError:
        return None
    if not isinstance(obj, dict) or not isinstance(obj.get("units"), list):
        return None
    return obj


class ScriptGeneratorV5:
    def __init__(self, llm: _LLM, example_sampler=None) -> None:
        self.llm = llm
        self.example_sampler = example_sampler  # PR 5.2 uses for fallback

    def _build_prompt(self, persona: PersonaModel, units: list[Unit], topic: str) -> str:
        # Serialize only the metadata LLM needs (axis/density/acoustic/rupture_slots)
        units_meta = [
            {
                "index": u.index,
                "time_window": list(u.time_window),
                "axis": u.axis,
                "density": u.density,
                "acoustic": asdict(u.acoustic),
                "rupture_slots": [
                    {"kind": r.kind, "nucleus_mode": r.nucleus_mode, "intensity": r.intensity}
                    for r in u.rupture_slots
                ],
            }
            for u in units
        ]
        return _PROMPT_TEMPLATE.format(
            identity=persona.identity,
            belief=persona.belief,
            flaw=persona.flaw,
            visual_anchor=persona.visual_anchor,
            title_hook=persona.title_hook,
            topic=topic,
            units_json=json.dumps(units_meta, ensure_ascii=False, indent=2),
        )

    def generate(self, persona: PersonaModel, units: list[Unit], topic: str = "") -> list[Unit]:
        prompt = self._build_prompt(persona, units, topic)
        raw = self.llm.generate(prompt)
        parsed = _parse(raw)

        if parsed is None or not self._is_complete(parsed, units):
            # Retry once
            raw = self.llm.generate(prompt)
            parsed = _parse(raw)

        if parsed is None or not self._is_complete(parsed, units):
            # Final degradation: fall back to placeholder content
            return self._fill_placeholder(units)

        # Apply LLM response into the planned units
        for u in units:
            u.lines = []
        index_to_unit = {u.index: u for u in units}
        for u_payload in parsed["units"]:
            idx = u_payload.get("index")
            if idx not in index_to_unit:
                continue
            target = index_to_unit[idx]
            for line in u_payload.get("lines", []):
                target.lines.append(ScriptLine(
                    id=str(line.get("id", f"u{idx}l{len(target.lines)}")),
                    text=str(line.get("text", "")),
                    stage=line.get("stage", "pad"),
                    is_rupture=False,
                    interruption_cost=float(line.get("interruption_cost", 0.5)),
                ))

        # Enforce: every unit's last line MUST be stage='turn' + is_rupture=True
        for u in units:
            if not u.lines:
                u.lines = self._placeholder_lines_for(u.index)
            last = u.lines[-1]
            last.stage = "turn"
            last.is_rupture = True

        return units

    def _is_complete(self, parsed: dict[str, Any], units: list[Unit]) -> bool:
        u_list = parsed.get("units", [])
        if len(u_list) != 4:
            return False
        for u in u_list:
            lines = u.get("lines", [])
            if len(lines) < 3:
                return False
        return True

    def _fill_placeholder(self, units: list[Unit]) -> list[Unit]:
        for u in units:
            u.lines = self._placeholder_lines_for(u.index)
            u.lines[-1].is_rupture = True
        return units

    def _placeholder_lines_for(self, idx: int) -> list[ScriptLine]:
        return [
            ScriptLine(id=f"u{idx}l0", text=f"[unit{idx} hook 占位]", stage="hook"),
            ScriptLine(id=f"u{idx}l1", text=f"[unit{idx} pad 占位]",  stage="pad"),
            ScriptLine(id=f"u{idx}l2", text=f"[unit{idx} turn 占位]", stage="turn"),
        ]
```

- [ ] **Step 4: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_script_generator_v5.py -v
```

Expected: ALL 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/generators/script_generator_v5.py echuu-agent/tests/test_script_generator_v5.py
git commit -m "feat(generators): add ScriptGeneratorV5 unit-based single-call

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 5.2: Degradation — LLM returns malformed/partial response

**Files:**
- Modify: `echuu-agent/tests/test_script_generator_v5.py`

- [ ] **Step 1: Add degradation tests**

Append to `echuu-agent/tests/test_script_generator_v5.py`:

```python
def test_generate_invalid_json_falls_back_to_placeholder(persona, planned_units):
    llm = FakeLLM("totally not json")
    gen = ScriptGeneratorV5(llm=llm)
    units = gen.generate(persona, planned_units)
    assert len(units) == 4
    for u in units:
        assert len(u.lines) == 3
        # Last line forced to turn + rupture even on full fallback
        assert u.lines[-1].stage == "turn"
        assert u.lines[-1].is_rupture is True


def test_generate_retries_once_then_falls_back(persona, planned_units):
    """LLM 第一次返回非法 JSON，第二次返回合法 → 用第二次结果。"""
    class FlakyLLM:
        def __init__(self):
            self.calls = 0
        def generate(self, prompt: str) -> str:
            self.calls += 1
            if self.calls == 1:
                return "broken"
            return _make_complete_llm_response()
    flaky = FlakyLLM()
    gen = ScriptGeneratorV5(llm=flaky)
    units = gen.generate(persona, planned_units)
    assert flaky.calls == 2
    assert len(units) == 4
    assert all(len(u.lines) == 3 for u in units)


def test_generate_short_units_triggers_retry(persona, planned_units):
    """LLM 第一次返回少于 4 unit → 重试 1 次 → 仍失败则占位。"""
    short = json.dumps({"units": [{"index": 0, "lines": [
        {"id": "x", "text": "y", "stage": "turn", "interruption_cost": 0.5}
    ]}]})
    class ShortLLM:
        def __init__(self):
            self.calls = 0
        def generate(self, prompt):
            self.calls += 1
            return short
    s = ShortLLM()
    gen = ScriptGeneratorV5(llm=s)
    units = gen.generate(persona, planned_units)
    assert s.calls == 2  # one retry
    # Fallback to placeholder for all 4
    for u in units:
        assert len(u.lines) == 3
        assert u.lines[-1].is_rupture is True
```

- [ ] **Step 2: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_script_generator_v5.py -v
```

Expected: ALL (4 existing + 3 new) pass.

- [ ] **Step 3: Commit**

```bash
git add echuu-agent/tests/test_script_generator_v5.py
git commit -m "test(generators): cover ScriptGeneratorV5 degradation paths

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 6 — Engine unit-by-unit rendering + acoustic switching

**目标：** `EchuuLiveEngine.setup()` 用 v5 + 段级 `tts.update_session(**unit.acoustic)`；`state.py` 用 `Show`；删除 `script_generator_v4.py`。

### Task 6.1: PerformanceState.show with Unit/Line refs

**Files:**
- Modify: `echuu-agent/echuu/live/state.py`

- [ ] **Step 1: Add Show field to PerformanceState**

Edit `echuu-agent/echuu/live/state.py`. Replace the `PerformanceState` dataclass body (~lines 305-321) with:

```python
@dataclass
class PerformanceState:
    """表演状态。"""

    name: str
    persona: str
    background: str
    topic: str

    # v2: structured Show (4 units)
    show: "Show | None" = None
    current_unit_idx: int = 0
    current_line_in_unit: int = 0
    current_step: int = 0

    memory: PerformerMemory = field(default_factory=PerformerMemory)
    danmaku_queue: List[Danmaku] = field(default_factory=list)
    catchphrases: List[str] = field(default_factory=list)
```

At the top of the file (after `from typing import ...`), add the import (forward-ref via TYPE_CHECKING to avoid cycle):

```python
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from echuu.core.unit import Show
```

- [ ] **Step 2: Smoke-test the dataclass**

```bash
cd echuu-agent && python -c "from echuu.live.state import PerformanceState; print(PerformanceState(name='a', persona='b', background='c', topic='d'))"
```

Expected: prints a PerformanceState repr. No import errors.

- [ ] **Step 3: Commit**

```bash
git add echuu-agent/echuu/live/state.py
git commit -m "refactor(live): PerformanceState carries Show + unit/line cursors

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 6.2: Engine setup() uses UnitPlanner + V5 + StructureBreaker

**Files:**
- Modify: `echuu-agent/echuu/live/engine.py`

- [ ] **Step 1: Read current setup()**

Read `echuu-agent/echuu/live/engine.py` lines 79-200 to understand the existing `setup()` shape.

- [ ] **Step 2: Replace generation pipeline**

In `EchuuLiveEngine.__init__`, replace:

```python
self.script_gen = ScriptGeneratorV4(self.llm, self.example_sampler)
```

with:

```python
from echuu.core.persona_model import PersonaModel
from echuu.core.unit_planner import UnitPlanner
from echuu.core.structure_breaker import StructureBreaker
from echuu.generators.script_generator_v5 import ScriptGeneratorV5

self.unit_planner = UnitPlanner()
self.structure_breaker = StructureBreaker()
self.script_gen = ScriptGeneratorV5(self.llm, self.example_sampler)
```

In `setup()`, replace the script-generation block (whatever currently calls `script_gen.generate(...)`) with:

```python
# Phase A: extract persona axes
persona_model = PersonaModel.from_persona_text(persona, self.llm)

# Phase B: plan 4 units (no LLM)
units = self.unit_planner.plan(persona_model, topic)

# Phase C: fill lines via single LLM call
units = self.script_gen.generate(persona_model, units, topic=topic)

# Phase D: structure-breaker — inject flaw rupture on Unit[3], scrub sublimation
units[3] = self.structure_breaker.inject_flaw_rupture(units[3], persona_model)
for u in units:
    self.structure_breaker.delete_sublimation_in_unit(u)

# Wrap into Show and seat in state
from echuu.core.unit import Show
show = Show(persona=persona_model, topic=topic, units=units)

self.state = PerformanceState(
    name=name, persona=persona, background=background, topic=topic,
    show=show,
)
```

- [ ] **Step 3: Remove old ScriptGeneratorV4 import**

In `echuu-agent/echuu/live/engine.py`, delete the line:

```python
from echuu.generators.script_generator_v4 import ScriptGeneratorV4
```

- [ ] **Step 4: Smoke-test engine still imports**

```bash
cd echuu-agent && python -c "from echuu.live.engine import EchuuLiveEngine; e = EchuuLiveEngine(); print('ok')"
```

Expected: prints `ok` (with possible TTS / LLM not-configured warnings).

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/live/engine.py
git commit -m "feat(live): engine uses UnitPlanner + ScriptGeneratorV5

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 6.3: run() iterates per-unit with tts.update_session

**Files:**
- Modify: `echuu-agent/echuu/live/engine.py`
- Modify: `echuu-agent/echuu/live/tts_client.py` (add update_session pass-through)

- [ ] **Step 1: Add update_session method to TTSClient wrapper**

Edit `echuu-agent/echuu/live/tts_client.py`. Add to `class TTSClient:` (anywhere after `__init__`):

```python
    def update_session(self, *, pitch_rate: float = 1.0, speech_rate: float = 1.0, volume: int = 50) -> None:
        """Pass segment-level acoustic settings to the underlying CosyVoiceTTS.

        Qwen3-TTS-Flash-Realtime only — silently no-op on non-realtime models.
        Clipping to legal ranges is the caller's responsibility, but we re-clip
        defensively here too (spec §5)."""
        if not self.enabled or not self.tts:
            return
        # Clip to legal ranges (spec §5)
        pitch_rate  = max(0.7, min(1.3, pitch_rate))
        speech_rate = max(0.7, min(1.3, speech_rate))
        volume      = max(0,   min(100, volume))
        try:
            # CosyVoiceTTS exposes env-driven defaults; we mutate them between calls.
            self.tts.pitch_rate = pitch_rate
            self.tts.speech_rate = speech_rate
            self.tts.volume = volume
        except Exception as exc:
            print(f"[TTS] update_session failed: {exc}")
```

- [ ] **Step 2: Write failing engine integration test**

Create `echuu-agent/tests/test_engine_unit_render.py`:

```python
"""Tests for engine unit-by-unit rendering and acoustic switching."""
from __future__ import annotations

import pytest

from echuu.core.persona_model import PersonaModel
from echuu.core.unit import AcousticHint, Rupture, ScriptLine, Show, Unit


class FakeTTS:
    def __init__(self):
        self.update_calls: list[dict] = []
        self.synth_calls: list[str] = []
        self.fail_on_text: str | None = None

    def update_session(self, *, pitch_rate, speech_rate, volume):
        self.update_calls.append({
            "pitch_rate": pitch_rate, "speech_rate": speech_rate, "volume": volume,
        })

    def synthesize(self, text: str, emotion_boost: float = 0.0):
        self.synth_calls.append(text)
        if self.fail_on_text and self.fail_on_text in text:
            return None
        return b"fake-audio"


def _make_show() -> Show:
    persona = PersonaModel(identity="i", belief="b", flaw="f", visual_anchor="v", title_hook="t")
    units = []
    for i in range(4):
        u = Unit(
            index=i,
            time_window=(i*75, (i+1)*75),
            axis="identity" if i == 0 else ("belief" if i < 3 else "flaw"),
            density="high" if i < 2 else ("medium" if i == 2 else "low"),
            acoustic=AcousticHint(pitch_rate=1.0 + 0.05 * (1 if i % 2 == 0 else -1),
                                  speech_rate=1.0, volume=50),
            rupture_slots=[Rupture(kind="flaw" if i == 3 else "meme",
                                   nucleus_mode="tiny_shame", intensity=0.5 + 0.1 * i)],
            lines=[
                ScriptLine(id=f"u{i}l0", text=f"u{i} hook", stage="hook"),
                ScriptLine(id=f"u{i}l1", text=f"u{i} pad",  stage="pad"),
                ScriptLine(id=f"u{i}l2", text=f"u{i} turn", stage="turn", is_rupture=(i == 3)),
            ],
        )
        units.append(u)
    return Show(persona=persona, topic="t", units=units)


def test_render_calls_update_session_once_per_unit(monkeypatch):
    from echuu.live.engine import EchuuLiveEngine
    engine = EchuuLiveEngine.__new__(EchuuLiveEngine)  # bypass __init__
    engine.tts = FakeTTS()
    engine.danmaku_handler = None
    engine.state = type("S", (), {"show": _make_show(), "memory": None})()

    events = list(engine._render_show())
    assert len(engine.tts.update_calls) == 4, "exactly one update_session per unit"


def test_render_update_kwargs_match_unit_acoustic(monkeypatch):
    from echuu.live.engine import EchuuLiveEngine
    engine = EchuuLiveEngine.__new__(EchuuLiveEngine)
    engine.tts = FakeTTS()
    engine.danmaku_handler = None
    show = _make_show()
    engine.state = type("S", (), {"show": show, "memory": None})()

    list(engine._render_show())
    for i, call in enumerate(engine.tts.update_calls):
        assert call["pitch_rate"]  == show.units[i].acoustic.pitch_rate
        assert call["speech_rate"] == show.units[i].acoustic.speech_rate
        assert call["volume"]      == show.units[i].acoustic.volume


def test_render_yields_step_event_per_line(monkeypatch):
    from echuu.live.engine import EchuuLiveEngine
    engine = EchuuLiveEngine.__new__(EchuuLiveEngine)
    engine.tts = FakeTTS()
    engine.danmaku_handler = None
    engine.state = type("S", (), {"show": _make_show(), "memory": None})()

    events = list(engine._render_show())
    assert len(events) == 4 * 3  # 4 units × 3 lines
    # All events have unit + line metadata (schema)
    for ev in events:
        assert "unit" in ev and "line" in ev
        assert ev["unit"]["index"] in (0, 1, 2, 3)
        assert ev["line"]["stage"] in ("hook", "pad", "turn")


def test_render_continues_when_tts_returns_none(monkeypatch):
    from echuu.live.engine import EchuuLiveEngine
    engine = EchuuLiveEngine.__new__(EchuuLiveEngine)
    engine.tts = FakeTTS()
    engine.tts.fail_on_text = "u1 pad"
    engine.danmaku_handler = None
    engine.state = type("S", (), {"show": _make_show(), "memory": None})()

    events = list(engine._render_show())
    # All 12 events still yielded; the failed one has audio=None
    assert len(events) == 12
    failed = [ev for ev in events if ev["line"]["text"] == "u1 pad"][0]
    assert failed["audio"] is None
```

- [ ] **Step 3: Run to verify fail**

```bash
cd echuu-agent && python -m pytest tests/test_engine_unit_render.py -v
```

Expected: FAIL — `AttributeError: 'EchuuLiveEngine' object has no attribute '_render_show'`.

- [ ] **Step 4: Implement _render_show**

Edit `echuu-agent/echuu/live/engine.py`. Add this method inside `class EchuuLiveEngine:` (place near `run()`):

```python
    def _render_show(self):
        """Iterate through Show.units, switching acoustic per unit.

        Yields one step-event dict per line. TTS failures yield audio=None
        but do NOT abort the loop (spec §5)."""
        from dataclasses import asdict as _asdict
        show = self.state.show
        for unit in show.units:
            # Segment-level acoustic switch
            self.tts.update_session(**_asdict(unit.acoustic))
            for line_in_unit, line in enumerate(unit.lines):
                try:
                    audio = self.tts.synthesize(line.text)
                except Exception:
                    audio = None
                yield self._build_step_event(unit, line_in_unit, line, audio)

    def _build_step_event(self, unit, line_in_unit: int, line, audio):
        """Construct WS-bound step event payload. v2 schema (spec §3.2)."""
        from dataclasses import asdict as _asdict
        return {
            "type": "step",
            "show": {
                "total_units": len(self.state.show.units),
                "total_lines": sum(len(u.lines) for u in self.state.show.units),
            },
            "unit": {
                "index": unit.index,
                "axis": unit.axis,
                "density": unit.density,
                "time_window": list(unit.time_window),
                "acoustic": _asdict(unit.acoustic),
                "rupture_kind": next((r.kind for r in unit.rupture_slots), None) if line.is_rupture else None,
            },
            "line": {
                "index_in_unit": line_in_unit,
                "stage": line.stage,
                "text": line.text,
                "is_rupture": line.is_rupture,
                "cue": _asdict(line.cue) if hasattr(line.cue, "__dataclass_fields__") and line.cue else None,
            },
            "speech": line.text,  # compat alias for audio-caption sync (spec §3.2)
            "audio": audio,
        }
```

- [ ] **Step 5: Run to verify pass**

```bash
cd echuu-agent && python -m pytest tests/test_engine_unit_render.py -v
```

Expected: ALL 4 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add echuu-agent/echuu/live/engine.py echuu-agent/echuu/live/tts_client.py echuu-agent/tests/test_engine_unit_render.py
git commit -m "feat(live): _render_show with per-unit tts.update_session

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 6.4: Replace public run() to delegate to _render_show

**Files:**
- Modify: `echuu-agent/echuu/live/engine.py`

- [ ] **Step 1: Identify existing run() loop**

Read `echuu-agent/echuu/live/engine.py` — locate `def run(` and the iteration loop that calls `performer.step()`.

- [ ] **Step 2: Rewire run() through _render_show**

Replace the `run()` body so that for each yielded step event, the existing `performer.step()` mechanism is invoked between lines (for danmaku interleaving). The simplest shape:

```python
    def run(self, danmaku_sim: list[dict] | None = None,
            save_audio: bool = False, play_audio: bool = False):
        """Phase 2: live performance, unit-by-unit."""
        # Pre-populate danmaku queue (sim mode)
        if danmaku_sim:
            for d in danmaku_sim:
                self.state.danmaku_queue.append(...)  # see existing logic

        for ev in self._render_show():
            # Update memory cursor
            self.state.current_unit_idx = ev["unit"]["index"]
            self.state.current_line_in_unit = ev["line"]["index_in_unit"]
            self.state.current_step += 1
            # Allow danmaku interleaving (handler may inject responses)
            if self.danmaku_handler and self.state.danmaku_queue:
                response = self.danmaku_handler.maybe_respond(self.state)  # existing API
                if response:
                    yield response
            yield ev
```

(Adapt to the actual existing method signatures — read the file first; don't blindly paste.)

- [ ] **Step 3: Smoke-test (no LLM, no TTS — use stub-fed engine)**

```bash
cd echuu-agent && python -c "
from echuu.live.engine import EchuuLiveEngine
e = EchuuLiveEngine()
print('engine ok')
"
```

Expected: prints `engine ok`.

- [ ] **Step 4: Run all tests**

```bash
cd echuu-agent && python -m pytest tests/ -v
```

Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu/live/engine.py
git commit -m "refactor(live): run() delegates to _render_show

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 6.5: Delete script_generator_v4.py

**Files:**
- Delete: `echuu-agent/echuu/generators/script_generator_v4.py`
- Modify: `echuu-agent/echuu/__init__.py` (drop V4 exports)

- [ ] **Step 1: Confirm no in-repo references to V4 remain**

Run: `grep -rn "ScriptGeneratorV4\|script_generator_v4" --include="*.py" echuu-agent/ src/ | grep -v ".venv" | grep -v "__pycache__"`
Expected: any remaining references — fix them (likely just `echuu-agent/echuu/__init__.py` and possibly demo/test files; update each to use V5).

- [ ] **Step 2: Delete the file**

```bash
git rm echuu-agent/echuu/generators/script_generator_v4.py
```

- [ ] **Step 3: Update __init__.py**

Edit `echuu-agent/echuu/__init__.py`. Remove:

```python
from .generators.script_generator_v4 import ScriptGeneratorV4, ScriptGeneratorV4_1, ScriptLineV4
```

Add:

```python
from .generators.script_generator_v5 import ScriptGeneratorV5
from .core.persona_model import PersonaModel
from .core.unit import Show, Unit, Rupture, ScriptLine, AcousticHint
from .core.unit_planner import UnitPlanner
```

In `__all__`, remove `"ScriptGeneratorV4"`, `"ScriptGeneratorV4_1"`, `"ScriptLineV4"`; add `"ScriptGeneratorV5"`, `"PersonaModel"`, `"Show"`, `"Unit"`, `"Rupture"`, `"ScriptLine"`, `"AcousticHint"`, `"UnitPlanner"`.

- [ ] **Step 4: Run all tests + smoke import**

```bash
cd echuu-agent && python -m pytest tests/ -v
cd echuu-agent && python -c "from echuu import EchuuLiveEngine, PersonaModel, UnitPlanner, Show; print('imports ok')"
```

Expected: tests green, import ok.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor(generators): remove ScriptGeneratorV4

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## PR 7 — WebSocket step event schema v2 (BREAKING, BE + FE)

**目标：** 前后端联合 PR。`step` 事件改 v2 嵌套 schema；前端 hook / diary / live 进度条同步改。`speech` 兼容别名保留。

### Task 7.1: Backend — broadcast v2 events

**Files:**
- Modify: `echuu-agent/echuu-web/backend/services/live_service.py` (lines 113, 285 — the two `bcast({"type": "step", **result})`)
- Modify: `echuu-agent/echuu-web/backend/routers/api.py` (any direct step broadcasters)

- [ ] **Step 1: Read both broadcast sites**

Read both files around the existing `bcast({"type": "step", **result})` lines.

- [ ] **Step 2: Update the broadcast format**

In `live_service.py`, both broadcast sites must take the v2-shaped dict yielded by `_build_step_event` (which engine now produces) and forward it directly. Confirm shape:

```python
# Engine now yields events ALREADY in v2 shape:
# {"type": "step", "show": {...}, "unit": {...}, "line": {...}, "speech": ..., "audio": bytes}
# So drop the audio (we serialize URL separately) and forward:
audio_bytes = result.pop("audio", None)
audio_url = await self._save_and_url(audio_bytes) if audio_bytes else None
result["audio_url"] = audio_url
await bcast(result)
```

Note: confirm where the existing code converted audio bytes → URL; reuse that logic if present. (Search `audio_url` in `live_service.py` for current pattern.)

- [ ] **Step 3: Write the WS schema test**

Create `echuu-agent/echuu-web/backend/tests/test_step_event_schema.py`:

```python
"""Smoke test: a step event built by the engine matches the v2 WS schema."""
from __future__ import annotations

from echuu.core.persona_model import PersonaModel
from echuu.core.unit import AcousticHint, Rupture, ScriptLine, Show, Unit
from echuu.live.engine import EchuuLiveEngine


def _show():
    persona = PersonaModel(identity="i", belief="b", flaw="f", visual_anchor="v", title_hook="t")
    units = [Unit(
        index=i, time_window=(i*75, (i+1)*75),
        axis="identity", density="high",
        acoustic=AcousticHint(),
        rupture_slots=[Rupture(kind="meme", nucleus_mode="tiny_shame", intensity=0.5)],
        lines=[ScriptLine(id="x", text="t", stage="turn", is_rupture=True)],
    ) for i in range(4)]
    return Show(persona=persona, topic="t", units=units)


def test_step_event_v2_shape():
    engine = EchuuLiveEngine.__new__(EchuuLiveEngine)
    engine.tts = None
    engine.state = type("S", (), {"show": _show()})()
    unit = engine.state.show.units[0]
    line = unit.lines[0]
    ev = engine._build_step_event(unit, 0, line, audio=None)

    assert ev["type"] == "step"
    assert ev["show"]["total_units"] == 4
    assert "total_lines" in ev["show"]
    assert ev["unit"]["index"] == 0
    assert ev["unit"]["axis"] in ("identity", "belief", "flaw")
    assert ev["unit"]["acoustic"]["pitch_rate"] == 1.0
    assert ev["line"]["stage"] in ("hook", "pad", "turn")
    assert ev["line"]["is_rupture"] is True
    assert ev["speech"] == "t"  # compat alias
```

- [ ] **Step 4: Run the test**

```bash
cd echuu-agent && python -m pytest echuu-web/backend/tests/test_step_event_schema.py -v
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add echuu-agent/echuu-web/backend/services/live_service.py echuu-agent/echuu-web/backend/routers/api.py echuu-agent/echuu-web/backend/tests/test_step_event_schema.py
git commit -m "feat(ws): backend broadcasts step events in v2 schema

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 7.2: Frontend — use-echuu-websocket reads v2

**Files:**
- Modify: `src/hooks/use-echuu-websocket.ts` (around line 305, `case 'step':`)

- [ ] **Step 1: Read existing case 'step' handler**

Read `src/hooks/use-echuu-websocket.ts` lines ~290-360 to understand the current store-update pattern. Note the existing v4 fields read (e.g., `event.speech`, `event.stage`, flat fields).

- [ ] **Step 2: Replace the handler**

Within the `case 'step':` block, replace v1 (flat) field reads with v2 (nested) reads. Sketch (adapt to actual store shape):

```typescript
case 'step': {
  // v2 schema: nested unit + line, with speech alias preserved
  const unit = event.unit;
  const line = event.line;
  const show = event.show;
  if (unit && line) {
    set((s) => ({
      ...s,
      currentUnitIndex: unit.index,
      currentLineInUnit: line.index_in_unit,
      currentStage: line.stage,
      currentAxis: unit.axis,
      currentRuptureKind: unit.rupture_kind ?? null,
      currentAcoustic: unit.acoustic,
      totalUnits: show?.total_units ?? 4,
      totalLines: show?.total_lines ?? 0,
      currentText: line.text,           // canonical
      echuuCaptionText: event.speech,   // compat alias preserved (see MEMORY.md audio-caption sync)
    }));
  } else if (event.speech) {
    // Old flat fallback during rollout — log loudly so we notice
    console.warn('[use-echuu-websocket] received v1 (flat) step event, expected v2');
  }
  break;
}
```

- [ ] **Step 3: Extend the store type**

In the same file (or wherever the Zustand store interface lives), add the new fields to the `EchuuWebSocketStore` (or equivalent) type:

```typescript
type EchuuWebSocketStore = {
  // ... existing fields ...
  currentUnitIndex: number;
  currentLineInUnit: number;
  currentAxis: 'identity' | 'belief' | 'flaw' | null;
  currentRuptureKind: 'meme' | 'flaw' | null;
  currentAcoustic: { pitch_rate: number; speech_rate: number; volume: number } | null;
  totalUnits: number;
  totalLines: number;
  currentText: string;
}
```

Initialize in the default store state (`create<EchuuWebSocketStore>(...)`).

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors related to the changed file.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/use-echuu-websocket.ts
git commit -m "feat(ws): frontend hook reads v2 step schema

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 7.3: Frontend — memory-diary groups by unit

**Files:**
- Modify: `src/lib/memory-diary.ts`

- [ ] **Step 1: Read current diary logic**

Read `src/lib/memory-diary.ts` to find where line-indexed entries are currently built.

- [ ] **Step 2: Update entry shape to include unit metadata**

Add to the diary entry type (whatever it's called, e.g., `DiaryEntry`):

```typescript
type DiaryEntry = {
  // ... existing fields ...
  unitIndex?: number;        // 0..3
  unitAxis?: 'identity' | 'belief' | 'flaw';
  isRupture?: boolean;
}
```

In whichever function consumes step events to build diary entries (likely fed from the WS hook), read `unit.index`, `unit.axis`, and `line.is_rupture` and attach them. Group display logic (in a renderer file — find it) should now visually segment the diary by unit (e.g., a header "Unit 1 / 身份" between groups).

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/memory-diary.ts [renderer files if changed]
git commit -m "feat(ws): diary entries carry unit metadata

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 7.4: Frontend — live page progress shows Unit N/4

**Files:**
- Modify: `src/app/v1/live/1/page.tsx`

- [ ] **Step 1: Read current progress UI**

Read `src/app/v1/live/1/page.tsx`. Find the existing "line X of Y" or progress bar component.

- [ ] **Step 2: Replace progress display**

Replace the flat progress with:

```tsx
const { currentUnitIndex, currentLineInUnit, totalUnits, currentAxis } = useEchuuWebSocketStore();

// Earlier in JSX, where progress was rendered:
<div className="text-sm text-vtuber-fg-muted">
  Unit {currentUnitIndex + 1} / {totalUnits || 4}
  {currentAxis && <span className="ml-2 opacity-70">· {currentAxis}</span>}
  <span className="ml-2">· line {currentLineInUnit + 1}</span>
</div>
```

(Match the existing styling — use Tailwind classes consistent with neighbors.)

- [ ] **Step 3: Visually confirm in dev**

Run the Next.js dev server (`npm run dev`), open `/v1/live/1`, fire a mock WS message (or start a real live), confirm "Unit 1/4 · identity · line 1" updates as the engine moves through units.

If you can't easily do this, at minimum verify TypeScript and basic render:

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/app/v1/live/1/page.tsx
git commit -m "feat(ws): live page shows unit progress

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 7.5: Integration smoke — backend yields, frontend renders

- [ ] **Step 1: Start backend**

```bash
cd echuu-agent/echuu-web/backend
# Use the project's normal start command (uvicorn main:app etc.)
```

- [ ] **Step 2: Start frontend**

```bash
cd <repo root>
npm run dev
```

- [ ] **Step 3: Trigger a live via /api/start-inline (per MEMORY.md)**

```bash
curl -X POST http://localhost:8000/api/room
# Use the returned room_id + owner_token
curl -X POST http://localhost:8000/api/start-inline \
  -H "Content-Type: application/json" \
  -d '{"room_id":"<id>","owner_token":"<tok>","character_name":"test","persona":"25 岁前 HR","topic":"转行","voice":"Cherry","background":"前 HR"}'
```

- [ ] **Step 4: Observe WS in browser DevTools**

Open `http://localhost:3000/zh/v1/live/1`, look at Network → WS frames. Verify `step` events have `unit`, `line`, `show` keys (NOT just flat `speech` / `stage`).

- [ ] **Step 5: Visual confirmation**

Confirm "Unit 1 / 4" progress updates and unit-axis label cycles `identity → belief → belief → flaw` as 5 min plays out.

- [ ] **Step 6: If all good, no commit (verification only)**

If issues found, fix and commit.

---

## PR 8 — E2E acceptance demo

**目标：** `demo.py` 跑出真实 5min show 输出 JSON + mp3 + 验收报告。Spec §6 / §9 验收项全部勾选。

### Task 8.1: Update demo.py to dump Show JSON

**Files:**
- Modify: `echuu-agent/demo.py`

- [ ] **Step 1: Read current demo**

Read `echuu-agent/demo.py`.

- [ ] **Step 2: Add Show JSON dump after engine.setup()**

After the `engine.setup(...)` call, add:

```python
import json
from dataclasses import asdict

show = engine.state.show
show_json = {
    "persona": asdict(show.persona),
    "topic": show.topic,
    "units": [
        {
            "index": u.index,
            "time_window": list(u.time_window),
            "axis": u.axis,
            "density": u.density,
            "acoustic": asdict(u.acoustic),
            "rupture_slots": [asdict(r) for r in u.rupture_slots],
            "lines": [{"id": l.id, "text": l.text, "stage": l.stage, "is_rupture": l.is_rupture}
                      for l in u.lines],
        }
        for u in show.units
    ],
}
out_path = "output/example_runs/demo_show.json"
import os
os.makedirs("output/example_runs", exist_ok=True)
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(show_json, f, ensure_ascii=False, indent=2)
print(f"Show JSON: {out_path}")

# Acceptance assertions (spec §6 / §9):
assert len(show.units) == 4, "I1: expected 4 units"
assert show.units[3].rupture_slots and \
       any(r.kind == "flaw" for r in show.units[3].rupture_slots), "I3: Unit[3] flaw rupture missing"
print("Acceptance JSON checks passed.")
```

- [ ] **Step 3: Add MP3 recording wrapper around engine.run()**

In `engine.run(...)` invocation block, save recorded audio:

```python
engine.tts.start_recording()
for step in engine.run(save_audio=False, play_audio=False):
    print(f"[Unit {step['unit']['index']+1}/4 · {step['line']['stage']}] {step['line']['text'][:40]}...")
engine.tts.save_recording("output/example_runs/demo_full.mp3", convert_to_mp3=True)
```

- [ ] **Step 4: Run the demo**

```bash
cd echuu-agent && python demo.py
```

Expected: prints unit/line progress; writes `output/example_runs/demo_show.json` and `output/example_runs/demo_full.mp3`. "Acceptance JSON checks passed." appears.

- [ ] **Step 5: Inspect JSON manually**

```bash
cd echuu-agent && python -c "
import json
s = json.load(open('output/example_runs/demo_show.json'))
assert len(s['units']) == 4
assert [u['axis'] for u in s['units']] == ['identity', 'belief', 'belief', 'flaw']
assert any(r['kind'] == 'flaw' for r in s['units'][3]['rupture_slots'])
print('Manual JSON acceptance OK')
"
```

Expected: prints `Manual JSON acceptance OK`.

- [ ] **Step 6: Listen to the MP3**

Open `echuu-agent/output/example_runs/demo_full.mp3` in any player. Confirm 4 segments have audibly different acoustic profiles (U1 excited, U3 serious, U4 vulnerable). This is a soft acceptance — if the difference is too subtle, file follow-up but don't block the PR.

- [ ] **Step 7: Commit**

```bash
git add echuu-agent/demo.py
git commit -m "chore: demo.py dumps Show JSON + mp3 with acceptance asserts

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 8.2: Write acceptance report

**Files:**
- Create: `echuu-agent/docs/acceptance-2026-05-30.md`

- [ ] **Step 1: Write the report**

Create the report with concrete observations:

```markdown
# echuu Rupture Engine — Acceptance Report (2026-05-30)

## Hard indicators (spec §9)

- [x] 8 PRs merged (PR0..PR8)
- [x] tests/ green: `python -m pytest echuu-agent/tests/ -v` — N tests passed
- [x] `python demo.py` runs without errors
- [x] Output JSON: `output/example_runs/demo_show.json` — 4 units, axes correct, U3 has flaw rupture
- [x] Frontend `live/1` shows "Unit N / 4" progress
- [x] `echuu-sdk-release/` and `public/echuu/` removed (verify: `find echuu-agent -name "echuu" -type d` returns one path)
- [x] All callers import from single `echuu/` source

## Soft indicators

- 5min MP3: <observations on segment-to-segment acoustic differences>
- U3 flaw line: <quote the final 'turn' line of Unit[3] for human feel check>
- Frontend progress bar: <screenshot or description>

## Known gaps / V2 follow-ups
- ...
```

- [ ] **Step 2: Commit**

```bash
git add echuu-agent/docs/acceptance-2026-05-30.md
git commit -m "docs: rupture engine V1 acceptance report

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

### Task 8.3: Final regression sweep

- [ ] **Step 1: Full test pass**

```bash
cd echuu-agent && python -m pytest tests/ echuu-web/backend/tests/ -v
```

Expected: all green.

- [ ] **Step 2: TypeScript pass**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: No leftover references to deleted modules**

```bash
grep -rn "ScriptGeneratorV4\|script_generator_v4\|echuu-sdk-release\|public/echuu" --include="*.py" --include="*.ts" --include="*.tsx" --include="*.json" --include="*.md" echuu-agent/ src/ docs/ 2>&1 | grep -v ".venv" | grep -v "__pycache__" | grep -v "docs/superpowers/specs/" | grep -v "docs/superpowers/plans/" | grep -v "acceptance"
```

Expected: empty (or only references that are themselves deletion notes).

- [ ] **Step 4: No commit (verification only)**

---

## Spec-coverage self-check

| Spec section | Covered by |
|---|---|
| §1 架构脊柱 (Show/Unit/Rupture/Line) | PR 3 Task 3.1, PR 6 Task 6.1 |
| §1 承重不变量 I1-I5 | PR 3 Task 3.2 (I1/I2/I3/I5), PR 2 Task 2.2 (I4) |
| §2.1 PersonaModel | PR 2 |
| §2.1 Unit/AcousticHint/Rupture/ScriptLine/Show | PR 3 Task 3.1 |
| §2.1 UnitPlanner | PR 3 Task 3.2 |
| §2.2 StructureBreaker.inject_flaw_rupture | PR 4 |
| §2.2 ScriptGeneratorV5 | PR 5 |
| §2.2 engine _render_unit + state.show | PR 6 Tasks 6.1, 6.2, 6.3 |
| §3.1 data flow | PR 6 Task 6.2 (setup pipeline) |
| §3.2 WS schema v2 (breaking) | PR 7 Tasks 7.1-7.4 |
| §3.3 unchanged WS events | PR 7 (no removal of other handlers) |
| §3.4 frontend follow-up | PR 7 Tasks 7.2-7.4 |
| §4.1 directory layout | PR 1 Tasks 1.1-1.5 |
| §4.2 migration 6 steps | PR 1 Task 1.1-1.4 |
| §4.3 PR 0 audit | PR 0 Task 0.1 |
| §4.4 cross-dir TTS dep preserved | PR 6 Task 6.3 (Step 1 retains importlib pattern in TTSClient wrapper) |
| §5 degradation table | PR 2 Task 2.2, PR 4 Task 4.1, PR 5 Task 5.2, PR 6 Task 6.3 |
| §6 6 test files | PR 2-7 all create their respective test files |
| §6 acceptance demo (4 items) | PR 8 Task 8.1 Step 4-6 |
| §7 PR sequence | This whole plan |
| §8 V2 boundaries | Not implemented (explicitly out of scope) |
| §9 acceptance | PR 8 Task 8.2 |

---

## Execution Handoff

**Plan complete and saved to `docs/superpowers/plans/2026-05-30-echuu-rupture-engine.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration. Good for this plan because the PRs are atomic — each can be reviewed in isolation.

**2. Inline Execution** — Execute tasks in this session using `superpowers:executing-plans`, batch execution with checkpoints. Good if you want to watch every step.

**Which approach?**
