# VRM Dressing Room — Stage A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the 2015-line monolithic `VRMDressingRoom.tsx` into a modular DCC-style editor with drag-and-drop timeline, viewport gizmo, and shadcn-based design system, while keeping all existing functionality (dollycurve / Blender JSON / retarget / FX / record / etc.) behavior-equivalent.

**Architecture:** Introduce tailwind + selectively-copied shadcn primitives under `src/components/lab/ui/`. Break the monolith into ~40 files under `src/components/lab/{shell,library,timeline,viewport,inspector,topbar,store,domain}/`. Replace global `active*` state with timeline-as-source-of-truth + lightweight selection store. Implement HTML5 drag-and-drop from Library to Timeline tracks, with snap, trim, and right-click context menu.

**Tech Stack:** Vite 6 + React 18 + TypeScript strict / Zustand 4.4 / @react-three/fiber 8.18 + drei 9.122 / @pixiv/three-vrm 3.4 / dollycurve 0.1 / tailwind v3 / shadcn (copy) / vitest + happy-dom + @testing-library/react

**Reference spec:** `docs/superpowers/specs/2026-05-23-vrm-dressing-room-ux-redesign.md`

**Working directory for all commands:** `echuu-ux-r3f-vite/`

---

## Pre-flight: file structure

This plan creates / modifies files in this layout:

```
echuu-ux-r3f-vite/
├── vitest.config.ts                            NEW
├── tailwind.config.ts                          NEW
├── postcss.config.cjs                          NEW
├── tsconfig.json                               MODIFY (path alias)
├── vite.config.ts                              MODIFY (alias + vitest)
├── package.json                                MODIFY (deps + scripts)
└── src/
    ├── test/setup.ts                           NEW
    ├── styles/global.css                       MODIFY (tailwind directives)
    ├── components/
    │   ├── VRMDressingRoom.tsx                 GRADUAL (2015→50 lines by A.3)
    │   └── lab/                                NEW
    │       ├── VRMDressingRoom.tsx             NEW (main shell assembly)
    │       ├── tokens.css                      NEW
    │       ├── ui/                             NEW (shadcn primitives + 自建)
    │       ├── shell/                          NEW (LabShell + 4 panels)
    │       ├── library/                        NEW (tabs + tiles + dropzone)
    │       ├── timeline/                       NEW (ruler + track + clip + dnd)
    │       ├── viewport/                       NEW (canvas + actor + camera + lighting + fx + gizmo)
    │       ├── inspector/                      NEW (router + 3 panel stubs + shared controls)
    │       ├── topbar/                         NEW (transport + record + export)
    │       ├── store/                          NEW (4 zustand stores)
    │       └── domain/                         NEW (types + utils + transferJson + snap)
```

---

## A.1 — Test tooling + tailwind + shadcn baseline (5 tasks)

### Task 1: Install vitest + testing-library + happy-dom

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`

- [ ] **Step 1.1: Install dependencies**

```bash
npm install --save-dev vitest @vitest/ui happy-dom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

Expected: dependencies appear in `package.json` devDependencies.

- [ ] **Step 1.2: Create vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      reporter: ['text', 'html'],
      include: ['src/components/lab/**'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 1.3: Create test setup**

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
```

- [ ] **Step 1.4: Add test scripts to package.json**

In `package.json`, add to `"scripts"`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:ui": "vitest --ui"
  }
}
```

- [ ] **Step 1.5: Write smoke test**

Create `src/test/smoke.test.ts`:

```ts
import { describe, it, expect } from 'vitest';

describe('test runner smoke', () => {
  it('works', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 1.6: Run smoke test**

```bash
npm test
```

Expected: PASS — `1 passed (1)`.

- [ ] **Step 1.7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/test/
git commit -m "chore: add vitest + testing-library + happy-dom"
```

---

### Task 2: Install tailwind v3 (scoped to lab/)

**Files:**
- Create: `tailwind.config.ts`
- Create: `postcss.config.cjs`
- Modify: `src/styles/global.css`
- Modify: `package.json`

- [ ] **Step 2.1: Install tailwind dependencies**

```bash
npm install --save-dev tailwindcss@^3.4.0 postcss autoprefixer
```

- [ ] **Step 2.2: Create tailwind.config.ts**

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  // Scope tailwind to the lab/ subtree only — do NOT scan the rest of the app
  // to avoid conflicting with existing global.css for App/Onboarding/Live pages.
  content: [
    './src/components/lab/**/*.{ts,tsx}',
    './src/components/lab/**/*.css',
  ],
  prefix: '', // no prefix; we'll keep tailwind classes local to lab/
  theme: {
    extend: {
      colors: {
        'lab-bg': 'var(--lab-bg)',
        'lab-panel': 'var(--lab-panel)',
        'lab-panel-2': 'var(--lab-panel-2)',
        'lab-border': 'var(--lab-border)',
        'lab-border-strong': 'var(--lab-border-strong)',
        'lab-text': 'var(--lab-text)',
        'lab-text-mute': 'var(--lab-text-mute)',
        'lab-text-dim': 'var(--lab-text-dim)',
        'lab-cyan': 'var(--lab-cyan)',
        'lab-purple': 'var(--lab-purple)',
        'lab-amber': 'var(--lab-amber)',
        'lab-violet': 'var(--lab-violet)',
        'lab-red': 'var(--lab-red)',
      },
      borderRadius: {
        'clip': 'var(--clip-radius)',
      },
      transitionDuration: {
        'fast': '120ms',
      },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 2.3: Create postcss.config.cjs**

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 2.4: Add tailwind directives**

In `src/styles/global.css`, **prepend** (do NOT remove existing content):

```css
/* Tailwind: scoped to src/components/lab/ per tailwind.config.ts content path */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 2.5: Verify build**

```bash
npm run build
```

Expected: build succeeds; no postcss errors.

- [ ] **Step 2.6: Commit**

```bash
git add tailwind.config.ts postcss.config.cjs package.json package-lock.json src/styles/global.css
git commit -m "chore: install tailwind v3 scoped to lab/"
```

---

### Task 3: Add `@/` path alias

**Files:**
- Modify: `tsconfig.json`
- Modify: `vite.config.ts`

- [ ] **Step 3.1: Add alias to tsconfig**

In `tsconfig.json`, add `baseUrl` and `paths` inside `compilerOptions`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2020"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 3.2: Add alias to vite.config.ts**

Rewrite `vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 3.3: Verify type-check passes**

```bash
npx tsc -b
```

Expected: no type errors.

- [ ] **Step 3.4: Commit**

```bash
git add tsconfig.json vite.config.ts
git commit -m "chore: add @/ path alias to tsconfig + vite"
```

---

### Task 4: Add design tokens + cn() utility

**Files:**
- Create: `src/components/lab/tokens.css`
- Create: `src/components/lab/ui/utils.ts`
- Modify: `src/styles/global.css`
- Modify: `package.json` (install clsx + tailwind-merge)

- [ ] **Step 4.1: Install class merging utilities**

```bash
npm install clsx tailwind-merge class-variance-authority
```

- [ ] **Step 4.2: Create tokens.css**

Create `src/components/lab/tokens.css`:

```css
:root {
  /* surfaces */
  --lab-bg:            #0a0e14;
  --lab-panel:         #11171f;
  --lab-panel-2:       #161d27;
  --lab-border:        #1f2a36;
  --lab-border-strong: #2c3a4a;

  /* text */
  --lab-text:          #e7eef5;
  --lab-text-mute:     #7c8a9b;
  --lab-text-dim:      #4d5a6b;

  /* accents (sourced from existing VRM lab CSS) */
  --lab-cyan:          #8bffea;
  --lab-purple:        #3d0bc4;
  --lab-amber:         #f6c177;
  --lab-violet:        #b48ead;
  --lab-red:           #ff6b6b;

  /* track */
  --track-h-character: 44px;
  --track-h-camera:    32px;
  --track-h-audio:     32px;
  --clip-radius:       4px;

  /* timing */
  --motion-fast:       120ms;
  --motion-base:       200ms;
}
```

- [ ] **Step 4.3: Import tokens.css in global.css**

In `src/styles/global.css`, after the tailwind directives, add:

```css
@import '../components/lab/tokens.css';
```

- [ ] **Step 4.4: Create cn() utility**

Create `src/components/lab/ui/utils.ts`:

```ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 4.5: Write test for cn()**

Create `src/components/lab/ui/utils.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('joins simple class strings', () => {
    expect(cn('a', 'b')).toBe('a b');
  });
  it('deduplicates tailwind conflicts (last wins)', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
  it('handles conditional classes', () => {
    expect(cn('a', false && 'b', 'c')).toBe('a c');
  });
});
```

- [ ] **Step 4.6: Run tests**

```bash
npm test -- --run src/components/lab/ui/utils.test.ts
```

Expected: 3 tests pass.

- [ ] **Step 4.7: Commit**

```bash
git add src/components/lab/tokens.css src/components/lab/ui/utils.ts src/components/lab/ui/utils.test.ts src/styles/global.css package.json package-lock.json
git commit -m "feat(lab): add design tokens + cn() utility"
```

---

### Task 5: Copy shadcn primitives (batch)

**Files (NEW):**
- `src/components/lab/ui/button.tsx`
- `src/components/lab/ui/tabs.tsx`
- `src/components/lab/ui/slider.tsx`
- `src/components/lab/ui/dropdown-menu.tsx`
- `src/components/lab/ui/context-menu.tsx`
- `src/components/lab/ui/tooltip.tsx`
- `src/components/lab/ui/toggle.tsx`
- `src/components/lab/ui/toggle-group.tsx`
- `src/components/lab/ui/popover.tsx`
- `src/components/lab/ui/dialog.tsx`
- `src/components/lab/ui/scroll-area.tsx`
- `src/components/lab/ui/separator.tsx`
- `src/components/lab/ui/label.tsx`
- `src/components/lab/ui/input.tsx`
- `src/components/lab/ui/select.tsx`

- [ ] **Step 5.1: Install radix dependencies**

```bash
npm install @radix-ui/react-tabs @radix-ui/react-slider @radix-ui/react-dropdown-menu @radix-ui/react-context-menu @radix-ui/react-tooltip @radix-ui/react-toggle @radix-ui/react-toggle-group @radix-ui/react-popover @radix-ui/react-dialog @radix-ui/react-scroll-area @radix-ui/react-separator @radix-ui/react-label @radix-ui/react-select @radix-ui/react-slot
```

- [ ] **Step 5.2: Copy shadcn primitives**

For each file below, the engineer should copy the canonical shadcn implementation from https://ui.shadcn.com/docs/components/{name} adjusted for our `cn` path (`@/components/lab/ui/utils` instead of `@/lib/utils`).

**Implementation note:** all 15 primitives use the same boilerplate pattern. To save the engineer time, here is the canonical content for `button.tsx`; the others should be obtained by running `npx shadcn@latest add <name>` against a temporary shadcn-configured project, then moving the output into `src/components/lab/ui/` with the `@/lib/utils` import rewritten to `@/components/lab/ui/utils`.

`src/components/lab/ui/button.tsx`:

```tsx
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-[var(--lab-bg)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-[var(--lab-cyan)] text-[var(--lab-bg)] hover:opacity-90',
        secondary: 'bg-[var(--lab-panel-2)] text-[var(--lab-text)] hover:bg-[var(--lab-border)]',
        ghost: 'text-[var(--lab-text)] hover:bg-[var(--lab-panel-2)]',
        outline: 'border border-[var(--lab-border-strong)] bg-transparent text-[var(--lab-text)] hover:bg-[var(--lab-panel-2)]',
        destructive: 'bg-[var(--lab-red)] text-white hover:opacity-90',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-md px-6',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
  },
);
Button.displayName = 'Button';
export { buttonVariants };
```

For the remaining 14 primitives (`tabs`, `slider`, `dropdown-menu`, `context-menu`, `tooltip`, `toggle`, `toggle-group`, `popover`, `dialog`, `scroll-area`, `separator`, `label`, `input`, `select`):

- Get canonical content by running, in a *temporary scratch project*:
  ```bash
  npx shadcn@latest init --defaults
  npx shadcn@latest add tabs slider dropdown-menu context-menu tooltip toggle toggle-group popover dialog scroll-area separator label input select
  ```
- Move each generated file to `src/components/lab/ui/<name>.tsx`.
- Replace import paths: `@/lib/utils` → `./utils`.
- Replace hard-coded colors like `bg-background` / `text-foreground` with `bg-[var(--lab-bg)]` / `text-[var(--lab-text)]` to match our tokens. (Engineer: walk each file once and adapt.)

- [ ] **Step 5.3: Write smoke test for Button**

Create `src/components/lab/ui/button.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from './button';

describe('Button', () => {
  it('renders children', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
  });
  it('applies variant class', () => {
    render(<Button variant="destructive">Delete</Button>);
    const btn = screen.getByRole('button', { name: 'Delete' });
    expect(btn.className).toContain('bg-[var(--lab-red)]');
  });
});
```

- [ ] **Step 5.4: Run smoke test**

```bash
npm test -- --run src/components/lab/ui/button.test.tsx
```

Expected: 2 tests pass.

- [ ] **Step 5.5: Type-check**

```bash
npx tsc -b
```

Expected: no errors.

- [ ] **Step 5.6: Commit**

```bash
git add src/components/lab/ui/ package.json package-lock.json
git commit -m "feat(lab): copy shadcn primitives (button/tabs/slider/menu/tooltip/toggle/popover/dialog/scroll/separator/label/input/select)"
```

---

## A.2 — Domain extraction + Zustand stores (6 tasks)

### Task 6: Extract domain types

**Files:**
- Create: `src/components/lab/domain/types.ts`

- [ ] **Step 6.1: Create types.ts**

Copy all type definitions from `src/components/VRMDressingRoom.tsx` lines 40-150 (`AnimationItem`, `CharacterItem`, `TimelineTrack`, `TimelineClip`, `RenderSettings`, `AvatarEffectMode`, `CameraPreset`, `DrivenCameraPreset`, `InspectorTab`, `TimelineTab`, `RetargetReport`, `VrmBounds`, `VrmModelInfo`, `TransferJson`) into:

`src/components/lab/domain/types.ts`:

```ts
export type AnimationItem = {
  id: string;
  name: string;
  url: string;
};

export type CharacterItem = {
  id: string;
  name: string;
  url: string;
};

export type AvatarEffectMode = 'none' | 'outline' | 'poster' | 'bitmap' | 'ascii' | 'sprint';

export type CameraPreset = 'free' | 'orbit' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'dollycurve';
export type DrivenCameraPreset = Exclude<CameraPreset, 'free' | 'dollycurve'>;

export type TimelineTrackKind = 'avatar' | 'camera';

export type TimelineClip = {
  id: string;
  trackKind: TimelineTrackKind;
  trackId: string;                  // NEW: which specific track (e.g. avatar-cory) this clip belongs to
  label: string;
  startFrame: number;
  durationFrames: number;
  enabled: boolean;
  sourceCharacterId?: string;       // for avatar (kept for transition; eventually derived from track)
  sourceAnimationId?: string;       // for avatar motion
  cameraPreset?: CameraPreset;      // for camera
  cameraMode?: 'preset' | 'dollycurve';
  offsetFrame?: number;
  speed?: number;
  blendIn?: number;
  blendOut?: number;
};

export type TimelineTrack = {
  id: string;
  kind: TimelineTrackKind;
  label: string;
  characterId?: string;             // bound for kind === 'avatar'
  height?: number;
  muted?: boolean;
  locked?: boolean;
};

export type RenderSettings = {
  envIntensity: number;
  ambient: number;
  key: number;
  rim: number;
  exposure: number;
  modelX: number;
  modelScale: number;
  modelY: number;
  modelZ: number;
  modelRotX: number;
  modelRotY: number;
  modelRotZ: number;
  showGrid: boolean;
  showStats: boolean;
  transparentBackground: boolean;
  viewAnchorY: number;
  viewDistance: number;
  avatarEffectMode: AvatarEffectMode;
  avatarEffectStrength: number;
  avatarEffectGranularity: number;
  avatarEffectColor: string;
};

export type RetargetReport = {
  rawTracks: number;
  mappedTracks: number;
  duration: number;
  clipName: string;
  error?: string;
};

export type VrmBounds = {
  center: [number, number, number];
  size: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
};

export type VrmModelInfo = {
  version: string;
  normalizedFacing: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
};

export type TransferJson = {
  kind?: string;
  assets?: {
    activeCharacterId?: string;
    characters?: CharacterItem[];
    animations?: AnimationItem[];
  };
  renderSettings?: Partial<RenderSettings>;
  playback?: {
    activeAnimationId?: string;
    loop?: boolean;
    timeScale?: number;
  };
  camera?: {
    preset?: CameraPreset;
    dollyEnabled?: boolean;
    currentFrame?: number;
    dollycurve?: unknown;
  };
  timeline?: {
    durationFrames?: number;
    clips?: TimelineClip[];
  };
  model?: {
    transform?: Partial<Pick<RenderSettings, 'modelX' | 'modelY' | 'modelZ' | 'modelRotX' | 'modelRotY' | 'modelRotZ' | 'modelScale'>>;
  };
};

export type Selection =
  | { kind: 'none' }
  | { kind: 'actor'; trackId: string }
  | { kind: 'clip'; clipId: string }
  | { kind: 'track'; trackId: string };
```

**Key changes from original**:
- `TimelineTrack` is now a first-class entity (was just a string literal `'avatar' | 'camera'`)
- `TimelineClip.trackId` (string) replaces the old `track: 'avatar' | 'camera'` field (renamed `trackKind` for clarity)
- New `Selection` discriminated union for the selection store

- [ ] **Step 6.2: Type-check**

```bash
npx tsc -b
```

Expected: no errors.

- [ ] **Step 6.3: Commit**

```bash
git add src/components/lab/domain/types.ts
git commit -m "feat(lab): extract domain types into lab/domain/types.ts"
```

---

### Task 7: Extract frame math + snap pre-utils

**Files:**
- Create: `src/components/lab/domain/frame.ts`
- Create: `src/components/lab/domain/frame.test.ts`

- [ ] **Step 7.1: Write failing tests**

Create `src/components/lab/domain/frame.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { frameToSeconds, secondsToFrame, xToFrame, frameToX, clampFrame } from './frame';

describe('frame math', () => {
  it('frameToSeconds converts at fps', () => {
    expect(frameToSeconds(30, 30)).toBeCloseTo(1.0);
    expect(frameToSeconds(45, 30)).toBeCloseTo(1.5);
  });
  it('secondsToFrame inverts frameToSeconds', () => {
    expect(secondsToFrame(1.5, 30)).toBe(45);
  });
  it('xToFrame maps pixel x to frame given track width and total frames', () => {
    // 100 px wide track, 100 frames total → x=50 → frame 50
    expect(xToFrame(50, 100, 100)).toBe(50);
    expect(xToFrame(0, 100, 100)).toBe(0);
    expect(xToFrame(100, 100, 100)).toBe(100);
  });
  it('frameToX inverts xToFrame', () => {
    expect(frameToX(50, 100, 100)).toBe(50);
  });
  it('clampFrame respects [min, max] inclusive', () => {
    expect(clampFrame(-5, 0, 100)).toBe(0);
    expect(clampFrame(150, 0, 100)).toBe(100);
    expect(clampFrame(42, 0, 100)).toBe(42);
  });
});
```

- [ ] **Step 7.2: Run test (expect fail)**

```bash
npm test -- --run src/components/lab/domain/frame.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 7.3: Implement frame.ts**

Create `src/components/lab/domain/frame.ts`:

```ts
export function frameToSeconds(frame: number, fps: number): number {
  return frame / fps;
}

export function secondsToFrame(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

export function xToFrame(x: number, widthPx: number, totalFrames: number): number {
  if (widthPx <= 0) return 0;
  return Math.round((x / widthPx) * totalFrames);
}

export function frameToX(frame: number, widthPx: number, totalFrames: number): number {
  if (totalFrames <= 0) return 0;
  return (frame / totalFrames) * widthPx;
}

export function clampFrame(frame: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, frame));
}
```

- [ ] **Step 7.4: Run tests (expect pass)**

```bash
npm test -- --run src/components/lab/domain/frame.test.ts
```

Expected: 5 tests pass.

- [ ] **Step 7.5: Commit**

```bash
git add src/components/lab/domain/frame.ts src/components/lab/domain/frame.test.ts
git commit -m "feat(lab): add frame math utilities with tests"
```

---

### Task 8: Extract timeline utilities

**Files:**
- Create: `src/components/lab/domain/timelineUtils.ts`
- Create: `src/components/lab/domain/timelineUtils.test.ts`

- [ ] **Step 8.1: Write failing tests**

Create `src/components/lab/domain/timelineUtils.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  makeTimelineId,
  getTimelineDuration,
  findActiveClipForTrack,
  normalizeTimelineClip,
} from './timelineUtils';
import type { TimelineClip } from './types';

const baseClip = (over: Partial<TimelineClip>): TimelineClip => ({
  id: 'c1',
  trackKind: 'avatar',
  trackId: 't1',
  label: 'L',
  startFrame: 1,
  durationFrames: 30,
  enabled: true,
  ...over,
});

describe('makeTimelineId', () => {
  it('returns a string starting with the prefix', () => {
    expect(makeTimelineId('avatar')).toMatch(/^avatar-/);
  });
});

describe('getTimelineDuration', () => {
  it('returns fallback when no clips', () => {
    expect(getTimelineDuration([], 120)).toBe(120);
  });
  it('returns max end frame among clips', () => {
    const clips = [baseClip({ startFrame: 1, durationFrames: 50 }), baseClip({ id: 'c2', startFrame: 30, durationFrames: 60 })];
    // 30 + 60 = 90, fallback 120 wins
    expect(getTimelineDuration(clips, 120)).toBe(120);
    expect(getTimelineDuration(clips, 50)).toBe(90);
  });
});

describe('findActiveClipForTrack', () => {
  it('returns the last enabled clip that contains the frame on the given trackId', () => {
    const clips = [
      baseClip({ id: 'a', trackId: 't1', startFrame: 1, durationFrames: 50 }),
      baseClip({ id: 'b', trackId: 't1', startFrame: 20, durationFrames: 50 }),
      baseClip({ id: 'c', trackId: 't2', startFrame: 20, durationFrames: 50 }),
    ];
    expect(findActiveClipForTrack(clips, 't1', 30)?.id).toBe('b');
    expect(findActiveClipForTrack(clips, 't2', 30)?.id).toBe('c');
    expect(findActiveClipForTrack(clips, 't1', 200)).toBeNull();
  });
  it('skips disabled clips', () => {
    const clips = [
      baseClip({ id: 'a', trackId: 't1', startFrame: 1, durationFrames: 100 }),
      baseClip({ id: 'b', trackId: 't1', startFrame: 20, durationFrames: 50, enabled: false }),
    ];
    expect(findActiveClipForTrack(clips, 't1', 30)?.id).toBe('a');
  });
});

describe('normalizeTimelineClip', () => {
  it('clamps startFrame to >= 1 and durationFrames to >= 1', () => {
    const c = normalizeTimelineClip(baseClip({ startFrame: 0, durationFrames: 0 }));
    expect(c.startFrame).toBe(1);
    expect(c.durationFrames).toBe(1);
  });
  it('defaults offsetFrame to 0 and speed to 1', () => {
    const c = normalizeTimelineClip(baseClip({}));
    expect(c.offsetFrame).toBe(0);
    expect(c.speed).toBe(1);
  });
});
```

- [ ] **Step 8.2: Run tests (expect fail)**

```bash
npm test -- --run src/components/lab/domain/timelineUtils.test.ts
```

Expected: FAIL.

- [ ] **Step 8.3: Implement timelineUtils.ts**

Create `src/components/lab/domain/timelineUtils.ts`:

```ts
import type { TimelineClip } from './types';

export function makeTimelineId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTimelineDuration(clips: TimelineClip[], fallback = 120): number {
  return Math.max(fallback, ...clips.map((clip) => clip.startFrame + clip.durationFrames));
}

export function findActiveClipForTrack(
  clips: TimelineClip[],
  trackId: string,
  frame: number,
): TimelineClip | null {
  return (
    [...clips]
      .filter(
        (clip) =>
          clip.enabled &&
          clip.trackId === trackId &&
          frame >= clip.startFrame &&
          frame < clip.startFrame + clip.durationFrames,
      )
      .sort((a, b) => b.startFrame - a.startFrame)[0] ?? null
  );
}

export function normalizeTimelineClip(clip: TimelineClip): TimelineClip {
  return {
    ...clip,
    startFrame: Math.max(1, Math.round(clip.startFrame || 1)),
    durationFrames: Math.max(1, Math.round(clip.durationFrames || 1)),
    offsetFrame: Math.max(0, Math.round(clip.offsetFrame ?? 0)),
    speed: Math.max(0.05, Number(clip.speed ?? 1)),
    blendIn: Math.max(0, Math.round(clip.blendIn ?? 0)),
    blendOut: Math.max(0, Math.round(clip.blendOut ?? 0)),
    enabled: clip.enabled !== false,
  };
}
```

- [ ] **Step 8.4: Run tests (expect pass)**

```bash
npm test -- --run src/components/lab/domain/timelineUtils.test.ts
```

Expected: 7 tests pass.

- [ ] **Step 8.5: Commit**

```bash
git add src/components/lab/domain/timelineUtils.ts src/components/lab/domain/timelineUtils.test.ts
git commit -m "feat(lab): add timeline utilities with tests"
```

---

### Task 9: Create useLibraryStore + useTimelineStore

**Files:**
- Create: `src/components/lab/store/useLibraryStore.ts`
- Create: `src/components/lab/store/useTimelineStore.ts`
- Create: `src/components/lab/store/useLibraryStore.test.ts`
- Create: `src/components/lab/store/useTimelineStore.test.ts`

- [ ] **Step 9.1: Write failing tests for library store**

Create `src/components/lab/store/useLibraryStore.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useLibraryStore } from './useLibraryStore';

describe('useLibraryStore', () => {
  beforeEach(() => {
    useLibraryStore.getState().reset();
  });

  it('starts with defaults', () => {
    const { characters, animations } = useLibraryStore.getState();
    expect(characters.length).toBeGreaterThan(0);
    expect(animations.length).toBeGreaterThan(0);
  });

  it('addCharacter appends to characters', () => {
    const before = useLibraryStore.getState().characters.length;
    useLibraryStore.getState().addCharacter({ id: 'x', name: 'x.vrm', url: 'blob:x' });
    expect(useLibraryStore.getState().characters.length).toBe(before + 1);
  });

  it('addAnimation appends to animations', () => {
    const before = useLibraryStore.getState().animations.length;
    useLibraryStore.getState().addAnimation({ id: 'y', name: 'y.fbx', url: 'blob:y' });
    expect(useLibraryStore.getState().animations.length).toBe(before + 1);
  });

  it('removeCharacter / removeAnimation remove by id', () => {
    useLibraryStore.getState().addCharacter({ id: 'z', name: 'z.vrm', url: 'blob:z' });
    useLibraryStore.getState().removeCharacter('z');
    expect(useLibraryStore.getState().characters.find((c) => c.id === 'z')).toBeUndefined();
  });

  it('reorderAnimation moves item between positions', () => {
    const before = useLibraryStore.getState().animations.map((a) => a.id);
    if (before.length >= 2) {
      useLibraryStore.getState().reorderAnimation(0, 1);
      const after = useLibraryStore.getState().animations.map((a) => a.id);
      expect(after[0]).toBe(before[1]);
      expect(after[1]).toBe(before[0]);
    }
  });
});
```

- [ ] **Step 9.2: Implement library store**

Create `src/components/lab/store/useLibraryStore.ts`:

```ts
import { create } from 'zustand';
import type { CharacterItem, AnimationItem } from '../domain/types';
import { publicUrl } from '../../../lib/publicUrl';

const DEFAULT_VRM = publicUrl('assets/loading/corynorootbone.vrm');
const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');

const initialCharacters: CharacterItem[] = [
  { id: 'cory', name: 'corynorootbone.vrm', url: DEFAULT_VRM },
];

const initialAnimations: AnimationItem[] = [
  { id: 'running', name: 'Running.fbx', url: DEFAULT_FBX },
];

type State = {
  characters: CharacterItem[];
  animations: AnimationItem[];
  hdrUrl: string;
};

type Actions = {
  addCharacter: (item: CharacterItem) => void;
  removeCharacter: (id: string) => void;
  addAnimation: (item: AnimationItem) => void;
  removeAnimation: (id: string) => void;
  reorderAnimation: (fromIndex: number, toIndex: number) => void;
  setHdrUrl: (url: string) => void;
  reset: () => void;
};

export const useLibraryStore = create<State & Actions>((set) => ({
  characters: initialCharacters,
  animations: initialAnimations,
  hdrUrl: publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR'),

  addCharacter: (item) => set((s) => ({ characters: [...s.characters, item] })),
  removeCharacter: (id) => set((s) => ({ characters: s.characters.filter((c) => c.id !== id) })),
  addAnimation: (item) => set((s) => ({ animations: [...s.animations, item] })),
  removeAnimation: (id) => set((s) => ({ animations: s.animations.filter((a) => a.id !== id) })),
  reorderAnimation: (fromIndex, toIndex) =>
    set((s) => {
      const next = [...s.animations];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return {};
      next.splice(toIndex, 0, moved);
      return { animations: next };
    }),
  setHdrUrl: (url) => set({ hdrUrl: url }),
  reset: () =>
    set({
      characters: initialCharacters,
      animations: initialAnimations,
      hdrUrl: publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR'),
    }),
}));
```

- [ ] **Step 9.3: Write failing tests for timeline store**

Create `src/components/lab/store/useTimelineStore.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useTimelineStore } from './useTimelineStore';

describe('useTimelineStore', () => {
  beforeEach(() => useTimelineStore.getState().reset());

  it('starts with at least one avatar track and one camera track', () => {
    const { tracks } = useTimelineStore.getState();
    expect(tracks.some((t) => t.kind === 'avatar')).toBe(true);
    expect(tracks.some((t) => t.kind === 'camera')).toBe(true);
  });

  it('addAvatarTrack creates a track bound to a character', () => {
    const before = useTimelineStore.getState().tracks.length;
    useTimelineStore.getState().addAvatarTrack({ characterId: 'cory', label: 'cory track' });
    expect(useTimelineStore.getState().tracks.length).toBe(before + 1);
  });

  it('addClip appends; removeClip removes', () => {
    const trackId = useTimelineStore.getState().tracks.find((t) => t.kind === 'avatar')!.id;
    const before = useTimelineStore.getState().clips.length;
    const clipId = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId,
      label: 'L',
      startFrame: 1,
      durationFrames: 30,
      enabled: true,
      sourceAnimationId: 'running',
    });
    expect(useTimelineStore.getState().clips.length).toBe(before + 1);
    useTimelineStore.getState().removeClip(clipId);
    expect(useTimelineStore.getState().clips.length).toBe(before);
  });

  it('updateClip merges partial', () => {
    const trackId = useTimelineStore.getState().tracks.find((t) => t.kind === 'avatar')!.id;
    const id = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId,
      label: 'L',
      startFrame: 1,
      durationFrames: 30,
      enabled: true,
    });
    useTimelineStore.getState().updateClip(id, { label: 'L2' });
    expect(useTimelineStore.getState().clips.find((c) => c.id === id)?.label).toBe('L2');
  });

  it('setCurrentFrame clamps to >= 1', () => {
    useTimelineStore.getState().setCurrentFrame(-3);
    expect(useTimelineStore.getState().currentFrame).toBe(1);
  });
});
```

- [ ] **Step 9.4: Implement timeline store**

Create `src/components/lab/store/useTimelineStore.ts`:

```ts
import { create } from 'zustand';
import type { TimelineClip, TimelineTrack } from '../domain/types';
import { normalizeTimelineClip, makeTimelineId } from '../domain/timelineUtils';

const initialTracks: TimelineTrack[] = [
  { id: 'avatar-cory', kind: 'avatar', label: 'cory', characterId: 'cory' },
  { id: 'camera-main', kind: 'camera', label: 'camera' },
];

type State = {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  currentFrame: number;
  playing: boolean;
  loop: boolean;
  timeScale: number;
  fps: number;
};

type Actions = {
  addAvatarTrack: (input: { characterId: string; label?: string }) => string;
  addCameraTrack: (input?: { label?: string }) => string;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, patch: Partial<TimelineTrack>) => void;
  addClip: (input: Omit<TimelineClip, 'id'>) => string;
  updateClip: (id: string, patch: Partial<TimelineClip>) => void;
  removeClip: (id: string) => void;
  duplicateClip: (id: string) => string | null;
  setCurrentFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  setLoop: (loop: boolean) => void;
  setTimeScale: (scale: number) => void;
  reset: () => void;
};

export const useTimelineStore = create<State & Actions>((set, get) => ({
  tracks: initialTracks,
  clips: [],
  currentFrame: 1,
  playing: true,
  loop: true,
  timeScale: 1,
  fps: 30,

  addAvatarTrack: ({ characterId, label }) => {
    const id = makeTimelineId('avatar');
    set((s) => ({ tracks: [...s.tracks, { id, kind: 'avatar', label: label ?? characterId, characterId }] }));
    return id;
  },
  addCameraTrack: ({ label } = {}) => {
    const id = makeTimelineId('camera');
    set((s) => ({ tracks: [...s.tracks, { id, kind: 'camera', label: label ?? 'camera' }] }));
    return id;
  },
  removeTrack: (id) =>
    set((s) => ({
      tracks: s.tracks.filter((t) => t.id !== id),
      clips: s.clips.filter((c) => c.trackId !== id),
    })),
  updateTrack: (id, patch) =>
    set((s) => ({ tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  addClip: (input) => {
    const id = makeTimelineId(input.trackKind);
    set((s) => ({ clips: [...s.clips, normalizeTimelineClip({ id, ...input })] }));
    return id;
  },
  updateClip: (id, patch) =>
    set((s) => ({
      clips: s.clips.map((c) => (c.id === id ? normalizeTimelineClip({ ...c, ...patch }) : c)),
    })),
  removeClip: (id) => set((s) => ({ clips: s.clips.filter((c) => c.id !== id) })),
  duplicateClip: (id) => {
    const src = get().clips.find((c) => c.id === id);
    if (!src) return null;
    const newId = makeTimelineId(src.trackKind);
    const copy = normalizeTimelineClip({
      ...src,
      id: newId,
      startFrame: src.startFrame + src.durationFrames,
      label: `${src.label} copy`,
    });
    set((s) => ({ clips: [...s.clips, copy] }));
    return newId;
  },
  setCurrentFrame: (frame) => set({ currentFrame: Math.max(1, frame) }),
  setPlaying: (playing) => set({ playing }),
  setLoop: (loop) => set({ loop }),
  setTimeScale: (scale) => set({ timeScale: Math.max(0.05, scale) }),

  reset: () => set({ tracks: initialTracks, clips: [], currentFrame: 1, playing: true, loop: true, timeScale: 1, fps: 30 }),
}));
```

- [ ] **Step 9.5: Run all tests**

```bash
npm test -- --run src/components/lab/store/
```

Expected: all pass.

- [ ] **Step 9.6: Commit**

```bash
git add src/components/lab/store/useLibraryStore.ts src/components/lab/store/useLibraryStore.test.ts src/components/lab/store/useTimelineStore.ts src/components/lab/store/useTimelineStore.test.ts
git commit -m "feat(lab): add useLibraryStore + useTimelineStore with tests"
```

---

### Task 10: Create useSelectionStore + useRenderStore

**Files:**
- Create: `src/components/lab/store/useSelectionStore.ts`
- Create: `src/components/lab/store/useSelectionStore.test.ts`
- Create: `src/components/lab/store/useRenderStore.ts`
- Create: `src/components/lab/store/useRenderStore.test.ts`

- [ ] **Step 10.1: Write failing tests for selection**

Create `src/components/lab/store/useSelectionStore.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useSelectionStore } from './useSelectionStore';

describe('useSelectionStore', () => {
  beforeEach(() => useSelectionStore.getState().clear());

  it('starts as none', () => {
    expect(useSelectionStore.getState().selection.kind).toBe('none');
  });
  it('selectActor sets to actor', () => {
    useSelectionStore.getState().selectActor('avatar-cory');
    const sel = useSelectionStore.getState().selection;
    expect(sel.kind).toBe('actor');
    expect(sel.kind === 'actor' && sel.trackId).toBe('avatar-cory');
  });
  it('selectClip sets to clip', () => {
    useSelectionStore.getState().selectClip('clip-1');
    const sel = useSelectionStore.getState().selection;
    expect(sel.kind).toBe('clip');
    expect(sel.kind === 'clip' && sel.clipId).toBe('clip-1');
  });
  it('clear resets to none', () => {
    useSelectionStore.getState().selectClip('c');
    useSelectionStore.getState().clear();
    expect(useSelectionStore.getState().selection.kind).toBe('none');
  });
});
```

- [ ] **Step 10.2: Implement selection store**

Create `src/components/lab/store/useSelectionStore.ts`:

```ts
import { create } from 'zustand';
import type { Selection } from '../domain/types';

type State = { selection: Selection };
type Actions = {
  selectActor: (trackId: string) => void;
  selectClip: (clipId: string) => void;
  selectTrack: (trackId: string) => void;
  clear: () => void;
};

export const useSelectionStore = create<State & Actions>((set) => ({
  selection: { kind: 'none' },
  selectActor: (trackId) => set({ selection: { kind: 'actor', trackId } }),
  selectClip: (clipId) => set({ selection: { kind: 'clip', clipId } }),
  selectTrack: (trackId) => set({ selection: { kind: 'track', trackId } }),
  clear: () => set({ selection: { kind: 'none' } }),
}));
```

- [ ] **Step 10.3: Write failing tests for render store**

Create `src/components/lab/store/useRenderStore.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useRenderStore } from './useRenderStore';

describe('useRenderStore', () => {
  beforeEach(() => useRenderStore.getState().reset());

  it('has all expected default settings', () => {
    const s = useRenderStore.getState().settings;
    expect(s.exposure).toBeGreaterThan(0);
    expect(s.avatarEffectMode).toBe('none');
    expect(s.showGrid).toBe(true);
  });
  it('updateSetting merges single key', () => {
    useRenderStore.getState().updateSetting('exposure', 2);
    expect(useRenderStore.getState().settings.exposure).toBe(2);
  });
  it('updateSettings merges multiple keys', () => {
    useRenderStore.getState().updateSettings({ exposure: 1.5, ambient: 0.8 });
    expect(useRenderStore.getState().settings.exposure).toBe(1.5);
    expect(useRenderStore.getState().settings.ambient).toBe(0.8);
  });
});
```

- [ ] **Step 10.4: Implement render store**

Create `src/components/lab/store/useRenderStore.ts`:

```ts
import { create } from 'zustand';
import type { RenderSettings } from '../domain/types';

const defaultSettings: RenderSettings = {
  envIntensity: 1,
  ambient: 0.55,
  key: 1.7,
  rim: 1.15,
  exposure: 1,
  modelX: 0,
  modelScale: 1,
  modelY: 0.62,
  modelZ: 0,
  modelRotX: 0,
  modelRotY: 0,
  modelRotZ: 0,
  showGrid: true,
  showStats: false,
  transparentBackground: false,
  viewAnchorY: -0.32,
  viewDistance: 3.05,
  avatarEffectMode: 'none',
  avatarEffectStrength: 0.65,
  avatarEffectGranularity: 18,
  avatarEffectColor: '#3d0bc4',
};

type State = { settings: RenderSettings };
type Actions = {
  updateSetting: <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => void;
  updateSettings: (patch: Partial<RenderSettings>) => void;
  reset: () => void;
};

export const useRenderStore = create<State & Actions>((set) => ({
  settings: defaultSettings,
  updateSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  reset: () => set({ settings: defaultSettings }),
}));
```

- [ ] **Step 10.5: Run all store tests**

```bash
npm test -- --run src/components/lab/store/
```

Expected: all pass.

- [ ] **Step 10.6: Commit**

```bash
git add src/components/lab/store/useSelectionStore.ts src/components/lab/store/useSelectionStore.test.ts src/components/lab/store/useRenderStore.ts src/components/lab/store/useRenderStore.test.ts
git commit -m "feat(lab): add useSelectionStore + useRenderStore with tests"
```

---

### Task 11: Migrate VRMDressingRoom.tsx to use stores (UI unchanged)

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 11.1: Replace useState declarations with store reads**

In `src/components/VRMDressingRoom.tsx`, in the main `VRMDressingRoom` function component (line ~1031), replace the 18 `useState` and their initializers with store reads. Keep all other code untouched in this task.

Add imports near the top of the file:

```tsx
import { useLibraryStore } from './lab/store/useLibraryStore';
import { useTimelineStore } from './lab/store/useTimelineStore';
import { useSelectionStore } from './lab/store/useSelectionStore';
import { useRenderStore } from './lab/store/useRenderStore';
```

Inside the component, replace:

```tsx
const [characters, setCharacters] = useState<CharacterItem[]>(defaultCharacters);
const [activeCharacterId, setActiveCharacterId] = useState(defaultCharacters[0].id);
const [animations, setAnimations] = useState<AnimationItem[]>(defaultAnimations);
const [activeAnimationId, setActiveAnimationId] = useState(defaultAnimations[0].id);
const [playing, setPlaying] = useState(true);
const [loop, setLoop] = useState(true);
const [timeScale, setTimeScale] = useState(1);
const [settings, setSettings] = useState(defaultRenderSettings);
const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
const [dollyEnabled, setDollyEnabled] = useState(false);
const [currentFrame, setCurrentFrame] = useState(1);
const [animationRevision, setAnimationRevision] = useState(0);
const [report, setReport] = useState<RetargetReport | null>(null);
const [bounds, setBounds] = useState<VrmBounds | null>(null);
const [modelInfo, setModelInfo] = useState<VrmModelInfo | null>(null);
const [cameraAction, setCameraAction] = useState(() => createDefaultCameraAction());
const [timelineClips, setTimelineClips] = useState<TimelineClip[]>(defaultTimelineClips);
const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(defaultTimelineClips[0].id);
```

with:

```tsx
// Library: characters + animations
const characters = useLibraryStore((s) => s.characters);
const addCharacterToLibrary = useLibraryStore((s) => s.addCharacter);
const animations = useLibraryStore((s) => s.animations);
const addAnimationToLibrary = useLibraryStore((s) => s.addAnimation);
const reorderAnimation = useLibraryStore((s) => s.reorderAnimation);

// Selection (legacy bridge): keep activeCharacterId/activeAnimationId as local until A.9
const [activeCharacterId, setActiveCharacterId] = useState(characters[0]?.id ?? '');
const [activeAnimationId, setActiveAnimationId] = useState(animations[0]?.id ?? '');

// Timeline: playing/loop/timeScale/currentFrame come from store
const playing = useTimelineStore((s) => s.playing);
const setPlaying = useTimelineStore((s) => s.setPlaying);
const loop = useTimelineStore((s) => s.loop);
const setLoop = useTimelineStore((s) => s.setLoop);
const timeScale = useTimelineStore((s) => s.timeScale);
const setTimeScale = useTimelineStore((s) => s.setTimeScale);
const currentFrame = useTimelineStore((s) => s.currentFrame);
const setCurrentFrame = useTimelineStore((s) => s.setCurrentFrame);
const timelineClips = useTimelineStore((s) => s.clips);

// Render
const settings = useRenderStore((s) => s.settings);
const updateRenderSetting = useRenderStore((s) => s.updateSetting);

// Local UI state stays useState
const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
const [dollyEnabled, setDollyEnabled] = useState(false);
const [animationRevision, setAnimationRevision] = useState(0);
const [report, setReport] = useState<RetargetReport | null>(null);
const [bounds, setBounds] = useState<VrmBounds | null>(null);
const [modelInfo, setModelInfo] = useState<VrmModelInfo | null>(null);
const [cameraAction, setCameraAction] = useState(() => createDefaultCameraAction());
const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(null);
```

Then replace `updateSetting` with `updateRenderSetting`, `setSettings` calls with `useRenderStore.getState().updateSettings(patch)` or equivalent. The engineer should walk through each `setSettings(` call (search the file) and replace.

Replace `setTimelineClips(...)` calls with appropriate `useTimelineStore` actions (`addClip`, `updateClip`, `removeClip`, `duplicateClip`).

Replace `setCharacters(...)` calls with `addCharacterToLibrary(...)` (for adding) — for the legacy "loop replace" pattern in `onModelUpload`, switch to adding each new item then `setActiveCharacterId(next[0].id)`.

- [ ] **Step 11.2: Type-check**

```bash
npx tsc -b
```

Expected: no errors. (If errors, fix the mismatch — but do NOT add functionality; this is a pure migration.)

- [ ] **Step 11.3: Manual smoke (no automated UI test yet)**

```bash
npm run dev
```

Visit `http://127.0.0.1:5174/vrm-dressing-room`. Verify:
- VRM loads
- Animation plays
- Library import buttons work
- All 6 Inspector tabs render
- Timeline composer shows clip
- Stop with Ctrl+C

- [ ] **Step 11.4: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): migrate VRMDressingRoom state to zustand stores (UI unchanged)"
```

---

## A.3 — Shell containers (2 tasks)

### Task 12: Create 5 shell components (skeleton)

**Files (NEW):**
- `src/components/lab/shell/LabShell.tsx`
- `src/components/lab/shell/Topbar.tsx`
- `src/components/lab/shell/LibraryPanel.tsx`
- `src/components/lab/shell/InspectorPanel.tsx`
- `src/components/lab/shell/TimelineDock.tsx`
- `src/components/lab/VRMDressingRoom.tsx` (main assembly)

- [ ] **Step 12.1: Create LabShell.tsx (grid container)**

```tsx
import * as React from 'react';
import { cn } from '../ui/utils';

type Props = {
  topbar: React.ReactNode;
  library: React.ReactNode;
  viewport: React.ReactNode;
  inspector: React.ReactNode;
  timeline: React.ReactNode;
  className?: string;
};

export function LabShell({ topbar, library, viewport, inspector, timeline, className }: Props) {
  return (
    <main
      className={cn(
        'grid h-screen w-screen bg-[var(--lab-bg)] text-[var(--lab-text)]',
        'grid-rows-[auto_1fr_auto] grid-cols-[260px_1fr_320px]',
        '[grid-template-areas:"topbar_topbar_topbar""library_viewport_inspector""timeline_timeline_timeline"]',
        className,
      )}
    >
      <header className="[grid-area:topbar] border-b border-[var(--lab-border)] bg-[var(--lab-panel)]">{topbar}</header>
      <aside className="[grid-area:library] border-r border-[var(--lab-border)] bg-[var(--lab-panel)] overflow-hidden">{library}</aside>
      <section className="[grid-area:viewport] bg-[var(--lab-bg)] relative">{viewport}</section>
      <aside className="[grid-area:inspector] border-l border-[var(--lab-border)] bg-[var(--lab-panel)] overflow-hidden">{inspector}</aside>
      <section className="[grid-area:timeline] border-t border-[var(--lab-border)] bg-[var(--lab-panel-2)] min-h-[180px] max-h-[40vh]">{timeline}</section>
    </main>
  );
}
```

- [ ] **Step 12.2: Create Topbar.tsx (skeleton — content filled in next tasks)**

```tsx
import * as React from 'react';

type Props = { children?: React.ReactNode };

export function Topbar({ children }: Props) {
  return (
    <div className="flex items-center gap-3 px-4 h-12 text-sm">{children}</div>
  );
}
```

- [ ] **Step 12.3: Create LibraryPanel.tsx**

```tsx
import * as React from 'react';

type Props = { children?: React.ReactNode };

export function LibraryPanel({ children }: Props) {
  return <div className="h-full overflow-y-auto p-3">{children}</div>;
}
```

- [ ] **Step 12.4: Create InspectorPanel.tsx**

```tsx
import * as React from 'react';

type Props = { children?: React.ReactNode };

export function InspectorPanel({ children }: Props) {
  return <div className="h-full overflow-y-auto p-3">{children}</div>;
}
```

- [ ] **Step 12.5: Create TimelineDock.tsx**

```tsx
import * as React from 'react';

type Props = { children?: React.ReactNode };

export function TimelineDock({ children }: Props) {
  return <div className="h-full flex flex-col">{children}</div>;
}
```

- [ ] **Step 12.6: Create lab/VRMDressingRoom.tsx (re-exports current component for now)**

Create `src/components/lab/VRMDressingRoom.tsx`:

```tsx
// Transitional re-export: until A.3 fully wires up the new LabShell,
// this still renders the legacy VRMDressingRoom from the parent file.
// Subsequent A.3.x tasks gradually move sub-trees into the new shell components.
export { default } from '../VRMDressingRoom';
```

- [ ] **Step 12.7: Smoke render test**

Create `src/components/lab/shell/LabShell.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LabShell } from './LabShell';

describe('LabShell', () => {
  it('renders all 5 slots', () => {
    render(
      <LabShell
        topbar={<div>TOPBAR</div>}
        library={<div>LIB</div>}
        viewport={<div>VP</div>}
        inspector={<div>INSP</div>}
        timeline={<div>TL</div>}
      />,
    );
    expect(screen.getByText('TOPBAR')).toBeInTheDocument();
    expect(screen.getByText('LIB')).toBeInTheDocument();
    expect(screen.getByText('VP')).toBeInTheDocument();
    expect(screen.getByText('INSP')).toBeInTheDocument();
    expect(screen.getByText('TL')).toBeInTheDocument();
  });
});
```

- [ ] **Step 12.8: Run test**

```bash
npm test -- --run src/components/lab/shell/
```

Expected: 1 test passes.

- [ ] **Step 12.9: Commit**

```bash
git add src/components/lab/shell/ src/components/lab/VRMDressingRoom.tsx
git commit -m "feat(lab): scaffold 5 shell containers (LabShell + Topbar/Library/Inspector/Timeline panel)"
```

---

### Task 13: Wire legacy content into shell (gradual extraction)

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`
- Modify: `src/components/lab/VRMDressingRoom.tsx`
- Use existing CSS `src/components/VRMDressingRoom.css` for now

- [ ] **Step 13.1: Move main return JSX into LabShell**

In `src/components/VRMDressingRoom.tsx`, locate the final `return (<main className="vrm-room">...</main>)` and refactor it to use `LabShell`. The 5 slots map:

- `topbar` ← the old `<header className="vrm-topbar">...</header>`
- `library` ← the old `<aside className="vrm-asset-rail">...</aside>`
- `viewport` ← the old `<section className="vrm-stage-wrap">...</section>`
- `inspector` ← the old `<aside className="vrm-inspector">...</aside>`
- `timeline` ← the old `<section className="vrm-bottom-dock">...</section>`

The actual JSX (status strip / transport / asset list etc.) stays the same — only the wrapping changes:

```tsx
return (
  <LabShell
    topbar={<>{/* paste the entire old <header className="vrm-topbar"> body here */}</>}
    library={<>{/* paste the entire old <aside className="vrm-asset-rail"> body here */}</>}
    viewport={<>{/* paste the entire old <section className="vrm-stage-wrap"> body here */}</>}
    inspector={<>{/* paste the entire old <aside className="vrm-inspector"> body here */}</>}
    timeline={<>{/* paste the entire old <section className="vrm-bottom-dock"> body here */}</>}
  />
);
```

The existing `.vrm-room` CSS still applies (we keep `VRMDressingRoom.css` until later cleanup).

Add import at the top:

```tsx
import { LabShell } from './lab/shell/LabShell';
```

- [ ] **Step 13.2: Type-check + manual smoke**

```bash
npx tsc -b
npm run dev
```

Visit `http://127.0.0.1:5174/vrm-dressing-room`. Verify visual layout is intact (the old CSS classes still match because we just wrapped, didn't replace).

- [ ] **Step 13.3: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): wrap legacy VRMDressingRoom JSX into LabShell slots"
```

---

## A.4 — Viewport split + Transform gizmo (5 tasks)

### Task 14: Extract VrmActor + DollyCameraRig

**Files (NEW):**
- `src/components/lab/viewport/VrmActor.tsx`
- `src/components/lab/viewport/DollyCameraRig.tsx`

- [ ] **Step 14.1: Move VrmModel → VrmActor**

Copy the `VrmModel` function from `src/components/VRMDressingRoom.tsx` (lines ~390-516) into `src/components/lab/viewport/VrmActor.tsx`. Rename `VrmModel` → `VrmActor`. Keep all logic identical. Update imports paths (relative to new location).

The function signature stays the same; the export adds:

```tsx
// at top of file
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useLoader, useFrame } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { remapAnimationToVrm } from '../../../lib/vrmRetarget';
import type { AnimationItem, RenderSettings, RetargetReport, VrmBounds, VrmModelInfo } from '../domain/types';

// ...existing helpers (initVrm / readVrmVersion / computeMeshBounds / shouldUseFlatAvatarMaterial /
//  getAvatarEffectColor / createFlatAvatarMaterial / restoreAvatarMaterials) moved here too,
//  since they only support VrmModel.

export function VrmActor(props: { /* same props as VrmModel */ }) {
  // body identical to current VrmModel
}
```

- [ ] **Step 14.2: Move DollyCamera → DollyCameraRig**

Copy the `DollyCamera` function (lines ~518-587) into `src/components/lab/viewport/DollyCameraRig.tsx`. Rename `DollyCamera` → `DollyCameraRig`. Keep all logic identical. Move the helpers `getTransformedModelCenter` and `getScaledBoundsSize` along with it.

- [ ] **Step 14.3: Replace usage in VRMDressingRoom.tsx**

In `src/components/VRMDressingRoom.tsx`:
- Remove the now-relocated function definitions.
- Add imports:

```tsx
import { VrmActor } from './lab/viewport/VrmActor';
import { DollyCameraRig } from './lab/viewport/DollyCameraRig';
```

- Replace `<VrmModel ... />` with `<VrmActor ... />` (keep all props).
- Replace `<DollyCamera ... />` with `<DollyCameraRig ... />` (keep all props).

- [ ] **Step 14.4: Type-check + manual smoke**

```bash
npx tsc -b
npm run dev
```

Verify the avatar still loads and animates.

- [ ] **Step 14.5: Commit**

```bash
git add src/components/lab/viewport/VrmActor.tsx src/components/lab/viewport/DollyCameraRig.tsx src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): extract VrmActor + DollyCameraRig into lab/viewport/"
```

---

### Task 15: Extract SceneLighting + SceneEffects + ViewportGrid

**Files (NEW):**
- `src/components/lab/viewport/SceneLighting.tsx`
- `src/components/lab/viewport/SceneEffects.tsx`
- `src/components/lab/viewport/ViewportGrid.tsx`

- [ ] **Step 15.1: Create SceneLighting.tsx**

```tsx
import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import type { RenderSettings } from '../domain/types';

export function SceneLighting({
  hdrUrl,
  settings,
}: {
  hdrUrl: string;
  settings: RenderSettings;
}) {
  return (
    <>
      {!settings.transparentBackground ? <color attach="background" args={['#071016']} /> : null}
      <Environment
        files={hdrUrl}
        background={!settings.transparentBackground}
        backgroundRotation={[0, Math.PI / 2, 0]}
        environmentIntensity={settings.envIntensity}
      />
      <ambientLight intensity={settings.ambient} />
      <directionalLight position={[2.4, 3.4, 3.2]} intensity={settings.key} />
      <directionalLight position={[-3.4, 2.2, -2.4]} intensity={settings.rim} color="#8bffea" />
    </>
  );
}
```

- [ ] **Step 15.2: Create SceneEffects.tsx**

Move the `AvatarPostEffects` function (lines ~589-663) from `VRMDressingRoom.tsx` into `src/components/lab/viewport/SceneEffects.tsx`. Rename to `SceneEffects`. Keep logic identical:

```tsx
import * as THREE from 'three';
import { BlendFunction, KernelSize } from 'postprocessing';
import {
  ASCII, BrightnessContrast, ColorDepth, DotScreen, EffectComposer,
  HueSaturation, Noise, Outline, Pixelation,
} from '@react-three/postprocessing';
import type { RenderSettings } from '../domain/types';

function getAvatarEffectColor(settings: RenderSettings) {
  if (settings.avatarEffectMode === 'bitmap') return '#1599f5';
  return settings.avatarEffectColor || '#3d0bc4';
}

export function SceneEffects({ settings }: { settings: RenderSettings }) {
  // body identical to AvatarPostEffects
}
```

- [ ] **Step 15.3: Create ViewportGrid.tsx**

```tsx
import { Grid } from '@react-three/drei';

export function ViewportGrid({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <Grid args={[8, 8]} cellColor="#345a62" sectionColor="#8bffea" fadeDistance={8} position={[0, 0, 0]} />
  );
}
```

- [ ] **Step 15.4: Update VRMDressingRoom.tsx to use them**

Add imports and replace inline JSX:

```tsx
import { SceneLighting } from './lab/viewport/SceneLighting';
import { SceneEffects } from './lab/viewport/SceneEffects';
import { ViewportGrid } from './lab/viewport/ViewportGrid';
```

Inside `DressingScene`, replace the inline `<Environment .../>` + lights with `<SceneLighting ... />`, the inline `<Grid ... />` with `<ViewportGrid visible={settings.showGrid} />`, and the inline `<AvatarPostEffects ... />` with `<SceneEffects ... />`.

- [ ] **Step 15.5: Type-check + smoke**

```bash
npx tsc -b
npm run dev
```

Verify scene still renders identically.

- [ ] **Step 15.6: Commit**

```bash
git add src/components/lab/viewport/ src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): extract SceneLighting + SceneEffects + ViewportGrid"
```

---

### Task 16: Extract ViewportCanvas (Canvas + DressingScene assembly)

**Files (NEW):**
- `src/components/lab/viewport/ViewportCanvas.tsx`
- `src/components/lab/viewport/ViewportHud.tsx` (skeleton; populated in B)

- [ ] **Step 16.1: Move DressingScene + Canvas wrapper into ViewportCanvas.tsx**

In `src/components/lab/viewport/ViewportCanvas.tsx`:

```tsx
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Stats } from '@react-three/drei';
import { Suspense, useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { Select, Selection } from '@react-three/postprocessing';
import type { CameraAction } from 'dollycurve';
import type {
  AnimationItem, CameraPreset, RenderSettings, RetargetReport, VrmBounds, VrmModelInfo,
} from '../domain/types';
import { VrmActor } from './VrmActor';
import { DollyCameraRig } from './DollyCameraRig';
import { SceneLighting } from './SceneLighting';
import { SceneEffects } from './SceneEffects';
import { ViewportGrid } from './ViewportGrid';

export type ViewportCanvasProps = {
  modelUrl: string;
  hdrUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  cameraAction: CameraAction;
  cameraPreset: CameraPreset;
  dollyEnabled: boolean;
  dollyTime: number;
  restartSignal: number;
  bounds: VrmBounds | null;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  onBounds: (b: VrmBounds | null) => void;
  onModelInfo: (i: VrmModelInfo | null) => void;
  onReport: (r: RetargetReport) => void;
};

// Helper colocated for now; moved to a util in A.4.x if reused
function getTransformedModelCenter(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  if (!bounds) return [settings.modelX, settings.modelY + 1.25, settings.modelZ];
  return [
    bounds.center[0] * settings.modelScale + settings.modelX,
    bounds.center[1] * settings.modelScale + settings.modelY,
    bounds.center[2] * settings.modelScale + settings.modelZ,
  ];
}

function Scene(props: ViewportCanvasProps) {
  const { gl } = useThree();
  const orbitTarget = getTransformedModelCenter(props.bounds, props.settings);
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = props.settings.exposure;
    gl.setClearAlpha(props.settings.transparentBackground ? 0 : 1);
  }, [gl, props.settings.exposure, props.settings.transparentBackground]);

  return (
    <>
      <SceneLighting hdrUrl={props.hdrUrl} settings={props.settings} />
      <ViewportGrid visible={props.settings.showGrid} />
      <DollyCameraRig
        action={props.cameraAction}
        enabled={props.dollyEnabled}
        preset={props.cameraPreset}
        timeSeconds={props.dollyTime}
        bounds={props.bounds}
        settings={props.settings}
      />
      <Selection enabled={props.settings.avatarEffectMode === 'outline'}>
        <Suspense fallback={null}>
          <Select enabled={props.settings.avatarEffectMode === 'outline'}>
            <VrmActor
              key={props.modelUrl}
              modelUrl={props.modelUrl}
              animation={props.animation}
              playing={props.playing}
              timeScale={props.timeScale}
              loop={props.loop}
              animationTimeSeconds={props.animationTimeSeconds}
              settings={props.settings}
              restartSignal={props.restartSignal}
              onVrmLoaded={() => undefined}
              onModelInfo={props.onModelInfo}
              onBounds={props.onBounds}
              onReport={props.onReport}
            />
          </Select>
        </Suspense>
        <SceneEffects settings={props.settings} />
      </Selection>
      {!props.dollyEnabled ? <OrbitControls target={orbitTarget} enableDamping dampingFactor={0.08} /> : null}
      {props.settings.showStats ? <Stats /> : null}
    </>
  );
}

export function ViewportCanvas(props: ViewportCanvasProps) {
  return (
    <Canvas
      className="vrm-room-canvas"
      camera={{ position: [0, 1.5, 3.2], fov: 28, near: 0.01, far: 100 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        props.canvasRef.current = gl.domElement;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = props.settings.exposure;
        gl.setClearAlpha(props.settings.transparentBackground ? 0 : 1);
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
```

- [ ] **Step 16.2: Create ViewportHud.tsx (skeleton)**

```tsx
import type * as React from 'react';

type Props = { children?: React.ReactNode };

export function ViewportHud({ children }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2 text-xs text-[var(--lab-text-mute)]">
      {children}
    </div>
  );
}
```

- [ ] **Step 16.3: Replace inline `<Canvas>` in VRMDressingRoom.tsx**

In `src/components/VRMDressingRoom.tsx`, replace the `<Canvas>...</Canvas>` block inside the viewport slot with `<ViewportCanvas {...props} />` passing the relevant props from the component scope.

Remove the now-unused `DressingScene` function from the file.

- [ ] **Step 16.4: Type-check + smoke**

```bash
npx tsc -b
npm run dev
```

- [ ] **Step 16.5: Commit**

```bash
git add src/components/lab/viewport/ViewportCanvas.tsx src/components/lab/viewport/ViewportHud.tsx src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): extract ViewportCanvas; add ViewportHud skeleton"
```

---

### Task 17: Add ViewportSelection + TransformControls gizmo

**Files (NEW):**
- `src/components/lab/viewport/ViewportSelection.tsx`

- [ ] **Step 17.1: Create ViewportSelection.tsx**

```tsx
import { TransformControls } from '@react-three/drei';
import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useSelectionStore } from '../store/useSelectionStore';
import { useRenderStore } from '../store/useRenderStore';

type GizmoMode = 'translate' | 'rotate' | 'scale';

export function ViewportSelection({
  trackId,
  vrmSceneRef,
}: {
  trackId: string;
  vrmSceneRef: React.RefObject<THREE.Object3D>;
}) {
  const selection = useSelectionStore((s) => s.selection);
  const isSelected = selection.kind === 'actor' && selection.trackId === trackId;
  const updateSetting = useRenderStore((s) => s.updateSetting);
  const modeRef = useRef<GizmoMode>('translate');

  useEffect(() => {
    if (!isSelected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target && (e.target as HTMLElement).tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'w') modeRef.current = 'translate';
      if (k === 'e') modeRef.current = 'rotate';
      if (k === 'r') modeRef.current = 'scale';
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSelected]);

  if (!isSelected || !vrmSceneRef.current) return null;

  return (
    <TransformControls
      object={vrmSceneRef.current}
      mode={modeRef.current}
      onObjectChange={() => {
        const obj = vrmSceneRef.current!;
        updateSetting('modelX', obj.position.x);
        updateSetting('modelY', obj.position.y);
        updateSetting('modelZ', obj.position.z);
        updateSetting('modelRotX', obj.rotation.x);
        updateSetting('modelRotY', obj.rotation.y);
        updateSetting('modelRotZ', obj.rotation.z);
        updateSetting('modelScale', obj.scale.x);
      }}
    />
  );
}
```

- [ ] **Step 17.2: Expose VRM scene ref from VrmActor**

In `src/components/lab/viewport/VrmActor.tsx`, add an `onSceneRef` callback prop and call it after the scene loads:

```tsx
// Add to props:
onSceneRef?: (obj: THREE.Object3D | null) => void;

// In the existing useEffect that initVrm:
useEffect(() => {
  initVrm(vrm);
  onVrmLoaded(vrm);
  onBounds(computeMeshBounds(vrm.scene));
  onModelInfo({ /* unchanged */ });
  onSceneRef?.(vrm.scene);
  return () => {
    onVrmLoaded(null);
    onModelInfo(null);
    onBounds(null);
    onSceneRef?.(null);
  };
}, [...]);
```

- [ ] **Step 17.3: Wire ViewportSelection in ViewportCanvas**

In `ViewportCanvas.tsx`, add a `useRef<THREE.Object3D>` for the vrm scene, pass `onSceneRef={(o) => (sceneRef.current = o)}` to `VrmActor`, and render `<ViewportSelection trackId="avatar-cory" vrmSceneRef={sceneRef} />` inside the `<Scene>` JSX after `<VrmActor>`.

(`trackId` is temporary hard-coded to the legacy single avatar track id `avatar-cory` until A.9 — multi-track wiring happens there.)

- [ ] **Step 17.4: Add click-to-select on the avatar**

In `VrmActor.tsx`, wrap the `<primitive object={vrm.scene} />` JSX with an `onClick` handler that calls `useSelectionStore.getState().selectActor(trackId)`. Pass `trackId` as a prop too.

```tsx
return (
  <primitive
    object={vrm.scene}
    onClick={(event: any) => {
      event.stopPropagation();
      useSelectionStore.getState().selectActor(trackId);
    }}
  />
);
```

Also add `onPointerMissed={() => useSelectionStore.getState().clear()}` on the `<Canvas>` in `ViewportCanvas.tsx`.

- [ ] **Step 17.5: Type-check + manual gizmo test**

```bash
npx tsc -b
npm run dev
```

Visit the room. Click the avatar — gizmo should appear. Press W/E/R — gizmo mode changes. Drag the gizmo — VRM moves and Inspector Model fields update.

- [ ] **Step 17.6: Commit**

```bash
git add src/components/lab/viewport/ViewportSelection.tsx src/components/lab/viewport/VrmActor.tsx src/components/lab/viewport/ViewportCanvas.tsx
git commit -m "feat(lab): add viewport TransformControls gizmo with W/E/R mode switching"
```

---

## A.5 — Inspector router scaffold (2 tasks)

### Task 18: Create InspectorRouter + 3 empty panels + shared controls

**Files (NEW):**
- `src/components/lab/inspector/InspectorRouter.tsx`
- `src/components/lab/inspector/ScenePanel.tsx`
- `src/components/lab/inspector/ActorPanel.tsx`
- `src/components/lab/inspector/ClipPanel.tsx`
- `src/components/lab/inspector/shared/ControlSlider.tsx`
- `src/components/lab/inspector/shared/NumberField.tsx`

- [ ] **Step 18.1: Create shared/ControlSlider.tsx**

```tsx
import * as React from 'react';
import { Slider } from '../../ui/slider';
import { Label } from '../../ui/label';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

export function ControlSlider({ label, value, min, max, step = 0.01, onChange }: Props) {
  return (
    <div className="flex items-center gap-2 py-1">
      <Label className="w-20 text-xs text-[var(--lab-text-mute)]">{label}</Label>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => onChange(v ?? value)}
        className="flex-1"
      />
      <span className="w-12 text-right text-xs tabular-nums">{value.toFixed(step >= 1 ? 0 : 2)}</span>
    </div>
  );
}
```

- [ ] **Step 18.2: Create shared/NumberField.tsx**

```tsx
import * as React from 'react';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';

type Props = {
  label: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
};

export function NumberField({ label, value, step = 0.01, onChange }: Props) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-[var(--lab-text-mute)]">{label}</span>
      <Input
        type="number"
        step={step}
        value={Number(value.toFixed(3))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
```

- [ ] **Step 18.3: Create stub panels**

`src/components/lab/inspector/ScenePanel.tsx`:

```tsx
export function ScenePanel() {
  return (
    <div className="p-3 text-xs text-[var(--lab-text-mute)]">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">Scene</h2>
      <p>Stage / Lighting / FX (filled in B.2)</p>
    </div>
  );
}
```

`src/components/lab/inspector/ActorPanel.tsx`:

```tsx
import { useSelectionStore } from '../store/useSelectionStore';

export function ActorPanel() {
  const sel = useSelectionStore((s) => s.selection);
  if (sel.kind !== 'actor') return null;
  return (
    <div className="p-3 text-xs text-[var(--lab-text-mute)]">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">Actor</h2>
      <p>Track: {sel.trackId} (Model transform / overrides — filled in B.2)</p>
    </div>
  );
}
```

`src/components/lab/inspector/ClipPanel.tsx`:

```tsx
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

export function ClipPanel() {
  const sel = useSelectionStore((s) => s.selection);
  const clips = useTimelineStore((s) => s.clips);
  if (sel.kind !== 'clip') return null;
  const clip = clips.find((c) => c.id === sel.clipId);
  if (!clip) return null;
  return (
    <div className="p-3 text-xs">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">{clip.label}</h2>
      <p className="text-[var(--lab-text-mute)]">
        Frame {clip.startFrame} – {clip.startFrame + clip.durationFrames} (B.2 will populate full editor)
      </p>
    </div>
  );
}
```

- [ ] **Step 18.4: Create InspectorRouter.tsx**

```tsx
import { useSelectionStore } from '../store/useSelectionStore';
import { ScenePanel } from './ScenePanel';
import { ActorPanel } from './ActorPanel';
import { ClipPanel } from './ClipPanel';

export function InspectorRouter() {
  const kind = useSelectionStore((s) => s.selection.kind);
  if (kind === 'actor') return <ActorPanel />;
  if (kind === 'clip') return <ClipPanel />;
  return <ScenePanel />;
}
```

- [ ] **Step 18.5: Commit**

```bash
git add src/components/lab/inspector/
git commit -m "feat(lab): scaffold InspectorRouter + 3 panel stubs + shared controls"
```

---

### Task 19: Keep legacy 6-tab Inspector but mount router alongside (transition state)

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 19.1: Mount InspectorRouter inside legacy aside**

For the A phase transition, keep the legacy 6-tab Inspector working but also render `<InspectorRouter />` at the top when a selection exists. This means: if user clicks the avatar (selects actor) the new ActorPanel appears; otherwise the old tabs are visible.

In `src/components/VRMDressingRoom.tsx`, at the top of the inspector slot's JSX, add:

```tsx
import { InspectorRouter } from './lab/inspector/InspectorRouter';
// ...
import { useSelectionStore } from './lab/store/useSelectionStore';
// ...

// inside the component:
const selectionKind = useSelectionStore((s) => s.selection.kind);

// in the inspector slot prop:
inspector={
  <>
    {selectionKind !== 'none' ? <InspectorRouter /> : null}
    <aside className="vrm-inspector">
      {/* existing 6-tab content */}
    </aside>
  </>
}
```

This gives a transition window where both UIs co-exist, then B.1/B.2 fully migrates and deletes the old tabs.

- [ ] **Step 19.2: Smoke**

```bash
npm run dev
```

Click avatar — ActorPanel header appears on top, old tabs still below. Click empty space — only old tabs.

- [ ] **Step 19.3: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "feat(lab): mount InspectorRouter alongside legacy tabs (transition)"
```

---

## A.6 — Library refactor + asset tiles + reorder (3 tasks)

### Task 20: Create LibraryTabs + AssetTile

**Files (NEW):**
- `src/components/lab/library/LibraryTabs.tsx`
- `src/components/lab/library/AssetTile.tsx`

- [ ] **Step 20.1: Create AssetTile.tsx (generic draggable tile)**

```tsx
import * as React from 'react';
import { cn } from '../ui/utils';

export type AssetTileProps = {
  id: string;
  name: string;
  kind: 'character' | 'motion' | 'camera-preset' | 'hdr';
  thumbnail?: string;             // placeholder until C1.4
  selected?: boolean;
  draggable?: boolean;
  onSelect?: () => void;
  onRemove?: () => void;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
};

export function AssetTile({
  id, name, kind, thumbnail, selected, draggable = true,
  onSelect, onRemove, onDragStart, onDragEnd,
}: AssetTileProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      data-asset-id={id}
      data-asset-kind={kind}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter') onSelect?.(); }}
      className={cn(
        'group relative flex flex-col gap-1 p-2 rounded-md cursor-grab',
        'bg-[var(--lab-panel-2)] border border-[var(--lab-border)]',
        'hover:border-[var(--lab-cyan)] transition-colors',
        selected && 'border-[var(--lab-cyan)] ring-1 ring-[var(--lab-cyan)]',
      )}
    >
      <div
        className="aspect-square w-full bg-[var(--lab-bg)] rounded-sm overflow-hidden flex items-center justify-center text-2xl"
        aria-hidden
      >
        {thumbnail ? <img src={thumbnail} alt="" className="w-full h-full object-cover" /> :
          kind === 'character' ? '🧍' :
          kind === 'motion' ? '🎬' :
          kind === 'camera-preset' ? '📷' :
          '🌅'}
      </div>
      <span className="text-xs text-[var(--lab-text)] truncate">{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-[var(--lab-text-mute)] hover:text-[var(--lab-red)]"
          aria-label="Remove asset"
        >
          ×
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 20.2: Create LibraryTabs.tsx**

```tsx
import * as React from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs';

export function LibraryTabs({
  character, motion, camera, hdr,
}: {
  character: React.ReactNode;
  motion: React.ReactNode;
  camera: React.ReactNode;
  hdr: React.ReactNode;
}) {
  return (
    <Tabs defaultValue="character" className="h-full flex flex-col">
      <TabsList className="grid grid-cols-4 m-2">
        <TabsTrigger value="character">Char</TabsTrigger>
        <TabsTrigger value="motion">Motion</TabsTrigger>
        <TabsTrigger value="camera">Camera</TabsTrigger>
        <TabsTrigger value="hdr">HDR</TabsTrigger>
      </TabsList>
      <TabsContent value="character" className="flex-1 overflow-y-auto px-2 pb-2">{character}</TabsContent>
      <TabsContent value="motion" className="flex-1 overflow-y-auto px-2 pb-2">{motion}</TabsContent>
      <TabsContent value="camera" className="flex-1 overflow-y-auto px-2 pb-2">{camera}</TabsContent>
      <TabsContent value="hdr" className="flex-1 overflow-y-auto px-2 pb-2">{hdr}</TabsContent>
    </Tabs>
  );
}
```

- [ ] **Step 20.3: Smoke test**

Create `src/components/lab/library/AssetTile.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AssetTile } from './AssetTile';

describe('AssetTile', () => {
  it('renders name', () => {
    render(<AssetTile id="x" name="cory.vrm" kind="character" />);
    expect(screen.getByText('cory.vrm')).toBeInTheDocument();
  });
  it('calls onSelect on click', () => {
    const onSelect = vi.fn();
    render(<AssetTile id="x" name="cory.vrm" kind="character" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onSelect).toHaveBeenCalled();
  });
});
```

- [ ] **Step 20.4: Run tests**

```bash
npm test -- --run src/components/lab/library/
```

Expected: 2 tests pass.

- [ ] **Step 20.5: Commit**

```bash
git add src/components/lab/library/
git commit -m "feat(lab): add LibraryTabs + AssetTile (draggable)"
```

---

### Task 21: Implement Character/Motion/Camera/HDR libraries

**Files (NEW):**
- `src/components/lab/library/CharacterLibrary.tsx`
- `src/components/lab/library/MotionLibrary.tsx`
- `src/components/lab/library/CameraLibrary.tsx`
- `src/components/lab/library/HdrLibrary.tsx`
- `src/components/lab/library/DropZone.tsx`

- [ ] **Step 21.1: Create DropZone.tsx (file-upload landing area)**

```tsx
import * as React from 'react';
import { cn } from '../ui/utils';

type Props = {
  accept: string;
  onFiles: (files: File[]) => void;
  children?: React.ReactNode;
};

export function DropZone({ accept, onFiles, children }: Props) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(files);
      }}
      className={cn(
        'rounded-md border border-dashed p-2 text-center text-xs cursor-pointer',
        over ? 'border-[var(--lab-cyan)] bg-[var(--lab-panel-2)]' : 'border-[var(--lab-border)]',
      )}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.currentTarget.value = '';
        }}
      />
      {children ?? 'Drop files or click to upload'}
    </div>
  );
}
```

- [ ] **Step 21.2: Create CharacterLibrary.tsx**

```tsx
import { useRef } from 'react';
import { useLibraryStore } from '../store/useLibraryStore';
import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';

export function CharacterLibrary() {
  const characters = useLibraryStore((s) => s.characters);
  const addCharacter = useLibraryStore((s) => s.addCharacter);
  const removeCharacter = useLibraryStore((s) => s.removeCharacter);
  const revokeBag = useRef<string[]>([]);

  const handleFiles = (files: File[]) => {
    for (const file of files) {
      const url = URL.createObjectURL(file);
      revokeBag.current.push(url);
      addCharacter({ id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`, name: file.name, url });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <DropZone accept=".vrm,.glb,.gltf" onFiles={handleFiles}>Import VRM / GLB</DropZone>
      <div className="grid grid-cols-2 gap-2">
        {characters.map((c) => (
          <AssetTile
            key={c.id}
            id={c.id}
            name={c.name}
            kind="character"
            onRemove={() => removeCharacter(c.id)}
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-lab-asset', JSON.stringify({ kind: 'character', id: c.id }));
              e.dataTransfer.effectAllowed = 'copy';
            }}
          />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 21.3: Create MotionLibrary.tsx (similar pattern)**

```tsx
import { useRef } from 'react';
import { useLibraryStore } from '../store/useLibraryStore';
import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';

export function MotionLibrary() {
  const animations = useLibraryStore((s) => s.animations);
  const addAnimation = useLibraryStore((s) => s.addAnimation);
  const removeAnimation = useLibraryStore((s) => s.removeAnimation);
  const reorderAnimation = useLibraryStore((s) => s.reorderAnimation);
  const revokeBag = useRef<string[]>([]);

  const handleFiles = (files: File[]) => {
    for (const file of files) {
      const url = URL.createObjectURL(file);
      revokeBag.current.push(url);
      addAnimation({ id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`, name: file.name, url });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <DropZone accept=".fbx" onFiles={handleFiles}>Import FBX motion</DropZone>
      <div
        className="grid grid-cols-2 gap-2"
        onDragOver={(e) => {
          // Allow internal reorder when source is a motion tile
          if (e.dataTransfer.types.includes('application/x-lab-reorder')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          }
        }}
      >
        {animations.map((a, idx) => (
          <div
            key={a.id}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('application/x-lab-reorder')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              }
            }}
            onDrop={(e) => {
              const payload = e.dataTransfer.getData('application/x-lab-reorder');
              if (!payload) return;
              const { fromIndex } = JSON.parse(payload) as { fromIndex: number };
              reorderAnimation(fromIndex, idx);
              e.preventDefault();
            }}
          >
            <AssetTile
              id={a.id}
              name={a.name}
              kind="motion"
              onRemove={() => removeAnimation(a.id)}
              onDragStart={(e) => {
                // Carry BOTH payloads: drop on track → create clip; drop on library → reorder
                e.dataTransfer.setData('application/x-lab-asset', JSON.stringify({ kind: 'motion', id: a.id }));
                e.dataTransfer.setData('application/x-lab-reorder', JSON.stringify({ fromIndex: idx }));
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 21.4: Create CameraLibrary.tsx**

```tsx
import { AssetTile } from './AssetTile';

const CAMERA_PRESETS = [
  { id: 'preset-front', name: 'Front', preset: 'front' },
  { id: 'preset-back', name: 'Back', preset: 'back' },
  { id: 'preset-left', name: 'Left', preset: 'left' },
  { id: 'preset-right', name: 'Right', preset: 'right' },
  { id: 'preset-top', name: 'Top', preset: 'top' },
  { id: 'preset-bottom', name: 'Bottom', preset: 'bottom' },
  { id: 'preset-orbit', name: 'Orbit', preset: 'orbit' },
  { id: 'preset-dollycurve', name: 'Dollycurve', preset: 'dollycurve' },
] as const;

export function CameraLibrary() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {CAMERA_PRESETS.map((p) => (
        <AssetTile
          key={p.id}
          id={p.id}
          name={p.name}
          kind="camera-preset"
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-lab-asset', JSON.stringify({ kind: 'camera-preset', preset: p.preset }));
            e.dataTransfer.effectAllowed = 'copy';
          }}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 21.5: Create HdrLibrary.tsx (placeholder for now)**

```tsx
import { useLibraryStore } from '../store/useLibraryStore';
import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';

export function HdrLibrary() {
  const hdrUrl = useLibraryStore((s) => s.hdrUrl);
  const setHdrUrl = useLibraryStore((s) => s.setHdrUrl);

  return (
    <div className="flex flex-col gap-2">
      <DropZone
        accept=".hdr,.exr,.HDR,.EXR"
        onFiles={(files) => { setHdrUrl(URL.createObjectURL(files[0])); }}
      >
        Import HDR
      </DropZone>
      <AssetTile id="hdr-current" name={hdrUrl.split('/').pop() ?? 'HDR'} kind="hdr" draggable={false} />
    </div>
  );
}
```

- [ ] **Step 21.6: Smoke**

```bash
npx tsc -b
```

- [ ] **Step 21.7: Commit**

```bash
git add src/components/lab/library/
git commit -m "feat(lab): add Character/Motion/Camera/HDR libraries with DropZone + drag start"
```

---

### Task 22: Replace legacy library aside with LibraryTabs

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 22.1: Swap library slot content**

In `src/components/VRMDressingRoom.tsx`, replace the entire `<aside className="vrm-asset-rail">...</aside>` content (passed as `library` to LabShell) with:

```tsx
import { LibraryTabs } from './lab/library/LibraryTabs';
import { CharacterLibrary } from './lab/library/CharacterLibrary';
import { MotionLibrary } from './lab/library/MotionLibrary';
import { CameraLibrary } from './lab/library/CameraLibrary';
import { HdrLibrary } from './lab/library/HdrLibrary';

// ...
library={
  <LibraryTabs
    character={<CharacterLibrary />}
    motion={<MotionLibrary />}
    camera={<CameraLibrary />}
    hdr={<HdrLibrary />}
  />
}
```

Delete the now-unused legacy library JSX, `onModelUpload`, `onAnimationUpload`, `stepCharacter`, `stepAnimation`, `moveAnimation`, etc. (Removal of all legacy library handlers.)

- [ ] **Step 22.2: Smoke**

```bash
npm run dev
```

Verify:
- Library shows 4 tabs (Character / Motion / Camera / HDR)
- Each tab shows DropZone + tile grid
- Tile drag start fires (visual cue from browser)
- Motion tile drag to another motion tile reorders the list

- [ ] **Step 22.3: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): replace legacy library aside with LibraryTabs (4 tabs)"
```

---

## A.7 — Timeline DnD core (Library → Track) (5 tasks)

### Task 23: Create timeline DnD helpers + tests

**Files (NEW):**
- `src/components/lab/timeline/dnd/frameMath.ts`
- `src/components/lab/timeline/dnd/frameMath.test.ts`

- [ ] **Step 23.1: Write failing tests**

`src/components/lab/timeline/dnd/frameMath.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { dropEventToFrame } from './frameMath';

describe('dropEventToFrame', () => {
  it('maps clientX within track rect to frame number', () => {
    // Simulated DOMRect: track starts at x=100, width=200 px, totalFrames=100
    const rect = { left: 100, top: 0, width: 200, right: 300, bottom: 32, height: 32, x: 100, y: 0 } as DOMRect;
    expect(dropEventToFrame(100, rect, 100)).toBe(0);
    expect(dropEventToFrame(200, rect, 100)).toBe(50);
    expect(dropEventToFrame(300, rect, 100)).toBe(100);
  });
  it('clamps to [0, totalFrames]', () => {
    const rect = { left: 100, top: 0, width: 200, right: 300, bottom: 32, height: 32, x: 100, y: 0 } as DOMRect;
    expect(dropEventToFrame(50, rect, 100)).toBe(0);
    expect(dropEventToFrame(500, rect, 100)).toBe(100);
  });
});
```

- [ ] **Step 23.2: Implement frameMath.ts**

```ts
import { clampFrame, xToFrame } from '../../domain/frame';

export function dropEventToFrame(clientX: number, rect: DOMRect, totalFrames: number): number {
  const offsetX = clientX - rect.left;
  const frame = xToFrame(offsetX, rect.width, totalFrames);
  return clampFrame(frame, 0, totalFrames);
}
```

- [ ] **Step 23.3: Run tests**

```bash
npm test -- --run src/components/lab/timeline/dnd/
```

Expected: 2 tests pass.

- [ ] **Step 23.4: Commit**

```bash
git add src/components/lab/timeline/dnd/
git commit -m "feat(lab): add timeline DnD frame math helper with tests"
```

---

### Task 24: Replace legacy TimelineComposer with new Timeline + Ruler + Track + Clip

**Files (NEW):**
- `src/components/lab/timeline/Playhead.tsx`
- `src/components/lab/timeline/TimelineRuler.tsx`
- `src/components/lab/timeline/TrackHeader.tsx`
- `src/components/lab/timeline/TimelineTrack.tsx`
- `src/components/lab/timeline/TimelineClip.tsx`
- `src/components/lab/timeline/Timeline.tsx`

- [ ] **Step 24.1: Create Playhead.tsx**

```tsx
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';

export function Playhead() {
  const currentFrame = useTimelineStore((s) => s.currentFrame);
  const clips = useTimelineStore((s) => s.clips);
  const total = getTimelineDuration(clips, 120);
  const left = `${(currentFrame / total) * 100}%`;
  return (
    <div
      className="absolute top-0 bottom-0 w-px bg-[var(--lab-cyan)] pointer-events-none z-10"
      style={{ left }}
    />
  );
}
```

- [ ] **Step 24.2: Create TimelineRuler.tsx**

```tsx
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';

export function TimelineRuler() {
  const clips = useTimelineStore((s) => s.clips);
  const setFrame = useTimelineStore((s) => s.setCurrentFrame);
  const total = getTimelineDuration(clips, 120);
  return (
    <div
      className="h-6 border-b border-[var(--lab-border)] bg-[var(--lab-panel)] relative cursor-col-resize text-[10px] text-[var(--lab-text-mute)]"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const frame = Math.round(((e.clientX - rect.left) / rect.width) * total);
        setFrame(Math.max(1, frame));
      }}
    >
      {Array.from({ length: Math.floor(total / 30) + 1 }).map((_, i) => (
        <span key={i} className="absolute top-1" style={{ left: `${((i * 30) / total) * 100}%` }}>
          {i * 30}
        </span>
      ))}
    </div>
  );
}
```

- [ ] **Step 24.3: Create TrackHeader.tsx**

```tsx
import * as React from 'react';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { cn } from '../ui/utils';

export function TrackHeader({
  trackId,
  label,
  kind,
  onDropCharacter,
}: {
  trackId: string;
  label: string;
  kind: 'avatar' | 'camera';
  onDropCharacter?: (characterId: string) => void;
}) {
  const removeTrack = useTimelineStore((s) => s.removeTrack);
  const select = useSelectionStore((s) => s.selectActor);

  return (
    <div
      onClick={() => select(trackId)}
      onDragOver={(e) => {
        if (kind !== 'avatar') return;
        if (e.dataTransfer.types.includes('application/x-lab-asset')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        if (kind !== 'avatar') return;
        const payload = e.dataTransfer.getData('application/x-lab-asset');
        if (!payload) return;
        try {
          const asset = JSON.parse(payload);
          if (asset.kind === 'character' && onDropCharacter) {
            e.preventDefault();
            onDropCharacter(asset.id);
          }
        } catch { /* ignore */ }
      }}
      className={cn(
        'w-32 px-2 flex items-center justify-between text-xs border-r border-[var(--lab-border)] cursor-pointer',
        'hover:bg-[var(--lab-panel-2)]',
      )}
    >
      <span className="truncate">{kind === 'avatar' ? '🎬' : '📷'} {label}</span>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); removeTrack(trackId); }}
        className="text-[var(--lab-text-mute)] hover:text-[var(--lab-red)]"
        aria-label="Remove track"
      >×</button>
    </div>
  );
}
```

- [ ] **Step 24.4: Create TimelineClip.tsx (read-only for now; drag handles in A.8)**

```tsx
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';
import { cn } from '../ui/utils';
import type { TimelineClip as TimelineClipType } from '../domain/types';

export function TimelineClip({ clip }: { clip: TimelineClipType }) {
  const clips = useTimelineStore((s) => s.clips);
  const total = getTimelineDuration(clips, 120);
  const selection = useSelectionStore((s) => s.selection);
  const select = useSelectionStore((s) => s.selectClip);
  const isSelected = selection.kind === 'clip' && selection.clipId === clip.id;
  const left = `${((clip.startFrame - 1) / total) * 100}%`;
  const width = `${(clip.durationFrames / total) * 100}%`;
  const color = clip.trackKind === 'avatar' ? 'var(--lab-cyan)' : 'var(--lab-purple)';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); select(clip.id); }}
      style={{ left, width, borderColor: color, color }}
      className={cn(
        'absolute top-1 bottom-1 rounded-clip border bg-[var(--lab-panel)]/80 px-2 text-xs',
        'flex flex-col justify-center overflow-hidden cursor-pointer',
        !clip.enabled && 'opacity-50',
        isSelected && 'ring-2 ring-[var(--lab-cyan)]',
      )}
    >
      <span className="truncate font-medium">{clip.label}</span>
      <span className="truncate text-[10px] text-[var(--lab-text-mute)]">
        F{clip.startFrame}–{clip.startFrame + clip.durationFrames}
      </span>
    </div>
  );
}
```

- [ ] **Step 24.5: Create TimelineTrack.tsx**

```tsx
import * as React from 'react';
import { TrackHeader } from './TrackHeader';
import { TimelineClip } from './TimelineClip';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';
import { dropEventToFrame } from './dnd/frameMath';
import { useLibraryStore } from '../store/useLibraryStore';
import type { TimelineTrack as TimelineTrackType } from '../domain/types';

export function TimelineTrack({ track }: { track: TimelineTrackType }) {
  const clips = useTimelineStore((s) => s.clips.filter((c) => c.trackId === track.id));
  const addClip = useTimelineStore((s) => s.addClip);
  const updateTrack = useTimelineStore((s) => s.updateTrack);
  const allClips = useTimelineStore((s) => s.clips);
  const total = getTimelineDuration(allClips, 120);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const payload = e.dataTransfer.getData('application/x-lab-asset');
    if (!payload) return;
    let asset: { kind: string; id?: string; preset?: string };
    try { asset = JSON.parse(payload); } catch { return; }
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const frame = Math.max(1, dropEventToFrame(e.clientX, rect, total));

    if (track.kind === 'avatar' && asset.kind === 'motion' && asset.id) {
      const motion = useLibraryStore.getState().animations.find((a) => a.id === asset.id);
      addClip({
        trackKind: 'avatar',
        trackId: track.id,
        label: motion?.name.replace(/\.[^.]+$/, '') ?? 'Motion',
        startFrame: frame,
        durationFrames: 72,
        enabled: true,
        sourceAnimationId: asset.id,
        sourceCharacterId: track.characterId,
        speed: 1,
        blendIn: 6,
        blendOut: 6,
      });
    } else if (track.kind === 'camera' && asset.kind === 'camera-preset' && asset.preset) {
      addClip({
        trackKind: 'camera',
        trackId: track.id,
        label: asset.preset,
        startFrame: frame,
        durationFrames: 60,
        enabled: true,
        cameraMode: asset.preset === 'dollycurve' ? 'dollycurve' : 'preset',
        cameraPreset: asset.preset as any,
        blendIn: 8,
        blendOut: 8,
      });
    }
  };

  return (
    <div className="flex items-stretch border-b border-[var(--lab-border)]" style={{ minHeight: track.kind === 'avatar' ? 44 : 32 }}>
      <TrackHeader
        trackId={track.id}
        label={track.label}
        kind={track.kind}
        onDropCharacter={(charId) => updateTrack(track.id, { characterId: charId })}
      />
      <div
        className="flex-1 relative bg-[var(--lab-bg)]"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-lab-asset')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={handleDrop}
      >
        {clips.map((c) => <TimelineClip key={c.id} clip={c} />)}
      </div>
    </div>
  );
}
```

- [ ] **Step 24.6: Create Timeline.tsx (assembly + Add Track drop zone)**

```tsx
import { useTimelineStore } from '../store/useTimelineStore';
import { useLibraryStore } from '../store/useLibraryStore';
import { TimelineRuler } from './TimelineRuler';
import { TimelineTrack } from './TimelineTrack';
import { Playhead } from './Playhead';

export function Timeline() {
  const tracks = useTimelineStore((s) => s.tracks);
  const addAvatarTrack = useTimelineStore((s) => s.addAvatarTrack);
  const addCameraTrack = useTimelineStore((s) => s.addCameraTrack);

  const handleAddTrackDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const payload = e.dataTransfer.getData('application/x-lab-asset');
    if (!payload) return;
    let asset: { kind: string; id?: string };
    try { asset = JSON.parse(payload); } catch { return; }
    e.preventDefault();
    if (asset.kind === 'character' && asset.id) {
      const char = useLibraryStore.getState().characters.find((c) => c.id === asset.id);
      addAvatarTrack({ characterId: asset.id, label: char?.name ?? asset.id });
    }
  };

  return (
    <div className="flex flex-col h-full">
      <TimelineRuler />
      <div className="flex-1 overflow-y-auto relative">
        <Playhead />
        {tracks.map((t) => <TimelineTrack key={t.id} track={t} />)}
        <div
          className="h-10 m-2 border border-dashed border-[var(--lab-border)] rounded-md flex items-center justify-center text-xs text-[var(--lab-text-mute)] gap-3"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-lab-asset')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={handleAddTrackDrop}
        >
          <span>Drop VRM to add track</span>
          <button type="button" onClick={() => addCameraTrack({})} className="underline">+ Camera Track</button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 24.7: Replace legacy timeline in VRMDressingRoom.tsx**

In `src/components/VRMDressingRoom.tsx`:
- Remove the `TimelineComposer` function and its DollyCurveEditors usage.
- Replace the `timeline` prop of `LabShell` with `<Timeline />`.
- Add import: `import { Timeline } from './lab/timeline/Timeline';`

Delete `findActiveTimelineClip` usage that targeted the legacy `track: 'avatar' | 'camera'` field — replace with `findActiveClipForTrack(clips, trackId, frame)`. For the still-single-character avatar track, hard-code `'avatar-cory'` until A.9.

- [ ] **Step 24.8: Smoke**

```bash
npm run dev
```

Visit lab. Should see:
- 1 default avatar track (cory) and 1 camera track
- Drag a motion tile from Library → drop on cory's track → new clip appears at drop location
- Drag a camera preset tile from Library → drop on camera track → new clip
- Drag a character tile from Library → drop on "+ Add Track" area → new avatar track appears

- [ ] **Step 24.9: Commit**

```bash
git add src/components/lab/timeline/ src/components/VRMDressingRoom.tsx
git commit -m "feat(lab): replace legacy timeline with multi-track Timeline + DnD-to-create-clip"
```

---

### Task 25: Wire ViewportCanvas to render every avatar track's active clip

**Files:**
- Modify: `src/components/lab/viewport/ViewportCanvas.tsx`
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 25.1: Refactor ViewportCanvas to iterate avatar tracks**

In `src/components/lab/viewport/ViewportCanvas.tsx`, change the rendering of a single VrmActor to iterate over all avatar tracks and render one `VrmActor` per track. Compute each actor's active clip and bounded character from the store:

```tsx
import { useTimelineStore } from '../store/useTimelineStore';
import { useLibraryStore } from '../store/useLibraryStore';
import { findActiveClipForTrack } from '../domain/timelineUtils';

// Inside Scene component, instead of a single VrmActor:
const tracks = useTimelineStore((s) => s.tracks);
const clips = useTimelineStore((s) => s.clips);
const currentFrame = useTimelineStore((s) => s.currentFrame);
const fps = useTimelineStore((s) => s.fps);
const characters = useLibraryStore((s) => s.characters);
const animations = useLibraryStore((s) => s.animations);

return (
  <>
    <SceneLighting hdrUrl={props.hdrUrl} settings={props.settings} />
    <ViewportGrid visible={props.settings.showGrid} />
    {/* ... DollyCameraRig ... */}
    <Selection enabled={props.settings.avatarEffectMode === 'outline'}>
      <Suspense fallback={null}>
        <Select enabled={props.settings.avatarEffectMode === 'outline'}>
          {tracks.filter((t) => t.kind === 'avatar').map((track) => {
            const character = characters.find((c) => c.id === track.characterId);
            if (!character) return null;
            const activeClip = findActiveClipForTrack(clips, track.id, currentFrame);
            const animation = activeClip
              ? animations.find((a) => a.id === activeClip.sourceAnimationId) ?? null
              : null;
            const animationTimeSeconds = activeClip
              ? (((currentFrame - activeClip.startFrame) + (activeClip.offsetFrame ?? 0)) / fps) * (activeClip.speed ?? 1)
              : null;
            return (
              <VrmActor
                key={track.id}
                trackId={track.id}
                modelUrl={character.url}
                animation={animation}
                playing={props.playing}
                timeScale={props.timeScale}
                loop={props.loop}
                animationTimeSeconds={animationTimeSeconds}
                settings={props.settings}
                restartSignal={props.restartSignal}
                onVrmLoaded={() => undefined}
                onModelInfo={props.onModelInfo}
                onBounds={props.onBounds}
                onReport={props.onReport}
              />
            );
          })}
        </Select>
      </Suspense>
      <SceneEffects settings={props.settings} />
    </Selection>
    {/* ... rest ... */}
  </>
);
```

Add `trackId` to `VrmActor`'s props (string). Use it for `onClick` selection.

- [ ] **Step 25.2: Update Active camera clip lookup**

For the camera, find the camera track id (just one for now) and read its active clip:

```tsx
const cameraTrack = tracks.find((t) => t.kind === 'camera');
const activeCameraClip = cameraTrack ? findActiveClipForTrack(clips, cameraTrack.id, currentFrame) : null;
const effectiveCameraPreset = activeCameraClip?.cameraMode === 'preset' && activeCameraClip.cameraPreset
  ? activeCameraClip.cameraPreset
  : props.cameraPreset;
const effectiveDollyEnabled = activeCameraClip
  ? activeCameraClip.cameraMode === 'dollycurve'
  : props.dollyEnabled;
```

Pass these to `DollyCameraRig` instead of the raw `props.cameraPreset` / `props.dollyEnabled`.

- [ ] **Step 25.3: Smoke**

```bash
npm run dev
```

- Drop a character to "+ Add Track" → new track appears, new avatar enters the scene at modelXYZ (they may overlap; B.2 will let user adjust per-actor transform — for now overlap is fine)
- Drop a motion onto that new track → that avatar plays the motion at the drop frame
- Drop a camera preset → camera switches

- [ ] **Step 25.4: Commit**

```bash
git add src/components/lab/viewport/ViewportCanvas.tsx src/components/lab/viewport/VrmActor.tsx src/components/VRMDressingRoom.tsx
git commit -m "feat(lab): render one VrmActor per avatar track from timeline state"
```

---

### Task 26: Add "Add at playhead" right-click on Library tiles

**Files:**
- Modify: `src/components/lab/library/AssetTile.tsx`
- Modify: `src/components/lab/library/MotionLibrary.tsx`
- Modify: `src/components/lab/library/CameraLibrary.tsx`

- [ ] **Step 26.1: Add context-menu support to AssetTile**

Wrap each tile rendering in `MotionLibrary` and `CameraLibrary` with `<ContextMenu>` from `lab/ui/context-menu.tsx`, with "Add at playhead" item:

```tsx
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../ui/context-menu';
import { useTimelineStore } from '../store/useTimelineStore';

// In MotionLibrary:
<ContextMenu>
  <ContextMenuTrigger asChild>
    <AssetTile ... />
  </ContextMenuTrigger>
  <ContextMenuContent>
    <ContextMenuItem onSelect={() => {
      const ts = useTimelineStore.getState();
      const avatarTrack = ts.tracks.find((t) => t.kind === 'avatar');
      if (!avatarTrack) return;
      ts.addClip({
        trackKind: 'avatar',
        trackId: avatarTrack.id,
        label: a.name.replace(/\.[^.]+$/, ''),
        startFrame: ts.currentFrame,
        durationFrames: 72,
        enabled: true,
        sourceAnimationId: a.id,
        sourceCharacterId: avatarTrack.characterId,
        speed: 1, blendIn: 6, blendOut: 6,
      });
    }}>Add at playhead</ContextMenuItem>
  </ContextMenuContent>
</ContextMenu>
```

Apply the same pattern in `CameraLibrary` for camera presets (target the first camera track).

- [ ] **Step 26.2: Smoke**

```bash
npm run dev
```

Right-click a motion tile → "Add at playhead" → clip created at currentFrame on first avatar track.

- [ ] **Step 26.3: Commit**

```bash
git add src/components/lab/library/
git commit -m "feat(lab): add 'Add at playhead' context menu on Library tiles"
```

---

### Task 27: Click-to-deselect timeline + viewport empty area

**Files:**
- Modify: `src/components/lab/timeline/Timeline.tsx`
- Modify: `src/components/lab/viewport/ViewportCanvas.tsx`

- [ ] **Step 27.1: Add click handler on Timeline empty rows**

Wrap the Timeline outer `div` with `onClick={() => useSelectionStore.getState().clear()}` so clicking empty space deselects. Each `TimelineClip` already does `e.stopPropagation()` in onClick to prevent bubbling.

- [ ] **Step 27.2: Add onPointerMissed to Canvas**

In `ViewportCanvas.tsx`, on the `<Canvas>` add `onPointerMissed={() => useSelectionStore.getState().clear()}` if not already present.

- [ ] **Step 27.3: Smoke + commit**

```bash
npm run dev
# Click avatar → select. Click empty viewport → clear. Click empty timeline → clear.
```

```bash
git add src/components/lab/timeline/Timeline.tsx src/components/lab/viewport/ViewportCanvas.tsx
git commit -m "feat(lab): clear selection on click in empty viewport/timeline"
```

---

## A.8 — Clip body/edge gestures + snap + context menu (5 tasks)

### Task 28: Make TimelineClip body draggable to move

**Files:**
- Modify: `src/components/lab/timeline/TimelineClip.tsx`

- [ ] **Step 28.1: Add pointer-based drag to TimelineClip**

Update `TimelineClip.tsx` to use pointer events for moving:

```tsx
import { useRef, useState } from 'react';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';
import { cn } from '../ui/utils';
import type { TimelineClip as TimelineClipType } from '../domain/types';

type DragState = { startX: number; startFrame: number; pxPerFrame: number };

export function TimelineClip({ clip }: { clip: TimelineClipType }) {
  const clips = useTimelineStore((s) => s.clips);
  const total = getTimelineDuration(clips, 120);
  const updateClip = useTimelineStore((s) => s.updateClip);
  const selection = useSelectionStore((s) => s.selection);
  const select = useSelectionStore((s) => s.selectClip);
  const isSelected = selection.kind === 'clip' && selection.clipId === clip.id;
  const dragRef = useRef<DragState | null>(null);

  const left = `${((clip.startFrame - 1) / total) * 100}%`;
  const width = `${(clip.durationFrames / total) * 100}%`;
  const color = clip.trackKind === 'avatar' ? 'var(--lab-cyan)' : 'var(--lab-purple)';

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    select(clip.id);
    const parent = e.currentTarget.parentElement as HTMLDivElement | null;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const pxPerFrame = rect.width / total;
    dragRef.current = { startX: e.clientX, startFrame: clip.startFrame, pxPerFrame };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaFrames = Math.round((e.clientX - drag.startX) / drag.pxPerFrame);
    updateClip(clip.id, { startFrame: Math.max(1, drag.startFrame + deltaFrames) });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      style={{ left, width, borderColor: color, color }}
      className={cn(
        'absolute top-1 bottom-1 rounded-clip border bg-[var(--lab-panel)]/80 px-2 text-xs',
        'flex flex-col justify-center overflow-hidden cursor-grab touch-none',
        !clip.enabled && 'opacity-50',
        isSelected && 'ring-2 ring-[var(--lab-cyan)]',
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <span className="truncate font-medium">{clip.label}</span>
      <span className="truncate text-[10px] text-[var(--lab-text-mute)]">
        F{clip.startFrame}–{clip.startFrame + clip.durationFrames}
      </span>
    </div>
  );
}
```

- [ ] **Step 28.2: Smoke**

```bash
npm run dev
```

Click & drag a clip body — it moves horizontally.

- [ ] **Step 28.3: Commit**

```bash
git add src/components/lab/timeline/TimelineClip.tsx
git commit -m "feat(lab): drag clip body to move along timeline"
```

---

### Task 29: Add edge trim handles to TimelineClip

**Files:**
- Modify: `src/components/lab/timeline/TimelineClip.tsx`

- [ ] **Step 29.1: Add left/right edge handles**

Inside the clip's main `<div>` body, before the label, append two absolutely-positioned handles that capture pointer events independently:

```tsx
{/* left edge */}
<div
  className="absolute left-0 top-0 bottom-0 w-1 cursor-w-resize hover:bg-[var(--lab-cyan)]"
  onPointerDown={(e) => {
    e.stopPropagation();
    e.preventDefault();
    select(clip.id);
    const parent = e.currentTarget.parentElement!.parentElement as HTMLDivElement;
    const rect = parent.getBoundingClientRect();
    const pxPerFrame = rect.width / total;
    const startX = e.clientX;
    const startFrame = clip.startFrame;
    const startDuration = clip.durationFrames;
    const altKey = e.altKey;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dFrames = Math.round((ev.clientX - startX) / pxPerFrame);
      if (altKey) {
        // change offsetFrame, not startFrame/duration
        updateClip(clip.id, { offsetFrame: Math.max(0, (clip.offsetFrame ?? 0) + dFrames) });
      } else {
        const nextStart = Math.max(1, startFrame + dFrames);
        const nextDuration = Math.max(1, startDuration - dFrames);
        updateClip(clip.id, { startFrame: nextStart, durationFrames: nextDuration });
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }}
/>
{/* right edge */}
<div
  className="absolute right-0 top-0 bottom-0 w-1 cursor-e-resize hover:bg-[var(--lab-cyan)]"
  onPointerDown={(e) => {
    e.stopPropagation();
    e.preventDefault();
    select(clip.id);
    const parent = e.currentTarget.parentElement!.parentElement as HTMLDivElement;
    const rect = parent.getBoundingClientRect();
    const pxPerFrame = rect.width / total;
    const startX = e.clientX;
    const startDuration = clip.durationFrames;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dFrames = Math.round((ev.clientX - startX) / pxPerFrame);
      updateClip(clip.id, { durationFrames: Math.max(1, startDuration + dFrames) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }}
/>
```

Insert these as siblings inside the main clip `<div>` (before the `<span>` label).

- [ ] **Step 29.2: Smoke**

Drag left edge → start frame moves, duration shrinks. Drag right edge → duration grows/shrinks. Hold Alt + drag left edge → offsetFrame changes (clip body shifts visually equivalent to scrubbing motion start).

- [ ] **Step 29.3: Commit**

```bash
git add src/components/lab/timeline/TimelineClip.tsx
git commit -m "feat(lab): add left/right edge trim handles (Alt = offsetFrame)"
```

---

### Task 30: Add snap engine + integrate into clip drag

**Files (NEW):**
- `src/components/lab/timeline/dnd/snapEngine.ts`
- `src/components/lab/timeline/dnd/snapEngine.test.ts`
- Modify: `src/components/lab/timeline/TimelineClip.tsx`

- [ ] **Step 30.1: Write failing tests**

`src/components/lab/timeline/dnd/snapEngine.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { snapFrame } from './snapEngine';

describe('snapFrame', () => {
  it('snaps to playhead within tolerance', () => {
    expect(snapFrame(98, { playhead: 100, edges: [], tolerance: 3 })).toBe(100);
    expect(snapFrame(94, { playhead: 100, edges: [], tolerance: 3 })).toBe(94); // outside tolerance
  });
  it('snaps to nearest edge within tolerance', () => {
    expect(snapFrame(50, { playhead: 999, edges: [49, 200], tolerance: 3 })).toBe(49);
    expect(snapFrame(202, { playhead: 999, edges: [49, 200], tolerance: 3 })).toBe(200);
  });
  it('returns frame unchanged if no snap target in range', () => {
    expect(snapFrame(50, { playhead: 999, edges: [10, 200], tolerance: 3 })).toBe(50);
  });
  it('prefers playhead over edges on tie', () => {
    expect(snapFrame(99, { playhead: 100, edges: [98], tolerance: 3 })).toBe(100);
  });
});
```

- [ ] **Step 30.2: Implement snapEngine**

```ts
type SnapContext = {
  playhead: number;
  edges: number[];      // other clips' start/end frames
  tolerance: number;    // in frames
};

export function snapFrame(frame: number, ctx: SnapContext): number {
  const candidates: { value: number; priority: number }[] = [];
  if (Math.abs(frame - ctx.playhead) <= ctx.tolerance) {
    candidates.push({ value: ctx.playhead, priority: 0 }); // playhead wins ties
  }
  for (const edge of ctx.edges) {
    if (Math.abs(frame - edge) <= ctx.tolerance) candidates.push({ value: edge, priority: 1 });
  }
  if (!candidates.length) return frame;
  candidates.sort((a, b) => a.priority - b.priority || Math.abs(a.value - frame) - Math.abs(b.value - frame));
  return candidates[0].value;
}
```

- [ ] **Step 30.3: Run tests**

```bash
npm test -- --run src/components/lab/timeline/dnd/snapEngine
```

Expected: 4 tests pass.

- [ ] **Step 30.4: Integrate snap into clip move**

In `TimelineClip.tsx`, in the `onPointerMove` body's `updateClip` call, run the candidate `startFrame` through `snapFrame`:

```tsx
import { snapFrame } from './dnd/snapEngine';

// inside onPointerMove:
const currentFrame = useTimelineStore.getState().currentFrame;
const otherEdges = clips
  .filter((c) => c.id !== clip.id)
  .flatMap((c) => [c.startFrame, c.startFrame + c.durationFrames]);
const candidateStart = Math.max(1, drag.startFrame + deltaFrames);
const snapped = e.ctrlKey || e.metaKey
  ? candidateStart
  : snapFrame(candidateStart, { playhead: currentFrame, edges: otherEdges, tolerance: 3 });
updateClip(clip.id, { startFrame: snapped });
```

Same idea for left edge handle (snap startFrame) and right edge handle (snap endFrame = startFrame + duration, then derive new duration).

- [ ] **Step 30.5: Smoke**

Drag a clip near the playhead — it should snap to playhead. Hold Cmd/Ctrl while dragging — no snap.

- [ ] **Step 30.6: Commit**

```bash
git add src/components/lab/timeline/dnd/snapEngine.ts src/components/lab/timeline/dnd/snapEngine.test.ts src/components/lab/timeline/TimelineClip.tsx
git commit -m "feat(lab): add snap engine (playhead + clip edges, Cmd/Ctrl to bypass)"
```

---

### Task 31: Add clip right-click context menu (Duplicate / Split / Mute / Delete)

**Files:**
- Modify: `src/components/lab/timeline/TimelineClip.tsx`

- [ ] **Step 31.1: Wrap clip with ContextMenu**

In `TimelineClip.tsx`, wrap the returned div with `ContextMenu`:

```tsx
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '../ui/context-menu';

// ...
const duplicateClip = useTimelineStore((s) => s.duplicateClip);
const removeClip = useTimelineStore((s) => s.removeClip);
const currentFrame = useTimelineStore((s) => s.currentFrame);
const addClip = useTimelineStore((s) => s.addClip);

// in JSX, wrap the existing div:
return (
  <ContextMenu>
    <ContextMenuTrigger asChild>
      <div /* existing props */>
        {/* edges + label */}
      </div>
    </ContextMenuTrigger>
    <ContextMenuContent>
      <ContextMenuItem onSelect={() => duplicateClip(clip.id)}>Duplicate</ContextMenuItem>
      <ContextMenuItem
        onSelect={() => {
          // split at playhead if inside the clip
          if (currentFrame > clip.startFrame && currentFrame < clip.startFrame + clip.durationFrames) {
            const leftDuration = currentFrame - clip.startFrame;
            const rightStart = currentFrame;
            const rightDuration = clip.durationFrames - leftDuration;
            // shrink original
            useTimelineStore.getState().updateClip(clip.id, { durationFrames: leftDuration });
            // create right
            addClip({
              ...clip,
              startFrame: rightStart,
              durationFrames: rightDuration,
              offsetFrame: (clip.offsetFrame ?? 0) + leftDuration,
            });
          }
        }}
      >Split at playhead</ContextMenuItem>
      <ContextMenuItem
        onSelect={() => useTimelineStore.getState().updateClip(clip.id, { enabled: !clip.enabled })}
      >{clip.enabled ? 'Mute' : 'Unmute'}</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => removeClip(clip.id)}>Delete</ContextMenuItem>
    </ContextMenuContent>
  </ContextMenu>
);
```

- [ ] **Step 31.2: Smoke**

Right-click a clip → menu appears with 4 items. Test each.

- [ ] **Step 31.3: Commit**

```bash
git add src/components/lab/timeline/TimelineClip.tsx
git commit -m "feat(lab): add clip context menu (duplicate/split/mute/delete)"
```

---

### Task 32: Add keyboard shortcuts for selected clip

**Files (NEW):**
- `src/components/lab/timeline/useTimelineKeyboard.ts`
- Modify: `src/components/lab/timeline/Timeline.tsx`

- [ ] **Step 32.1: Create the hook**

```ts
import { useEffect } from 'react';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

export function useTimelineKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const sel = useSelectionStore.getState().selection;
      if (sel.kind === 'clip') {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          useTimelineStore.getState().removeClip(sel.clipId);
          useSelectionStore.getState().clear();
          e.preventDefault();
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
          const newId = useTimelineStore.getState().duplicateClip(sel.clipId);
          if (newId) useSelectionStore.getState().selectClip(newId);
          e.preventDefault();
        }
      }
      if (e.key === ' ') {
        useTimelineStore.getState().setPlaying(!useTimelineStore.getState().playing);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
```

- [ ] **Step 32.2: Use it in Timeline.tsx**

Add `import { useTimelineKeyboard } from './useTimelineKeyboard';` and call `useTimelineKeyboard()` at the top of the `Timeline` component body.

- [ ] **Step 32.3: Smoke**

Select a clip → press Delete → it's gone. Cmd+D → duplicated. Space → play/pause toggles.

- [ ] **Step 32.4: Commit**

```bash
git add src/components/lab/timeline/useTimelineKeyboard.ts src/components/lab/timeline/Timeline.tsx
git commit -m "feat(lab): add keyboard shortcuts (Delete / Cmd+D / Space)"
```

---

## A.9 — Remove active* global state + legacy buttons (3 tasks)

### Task 33: Audit `activeCharacterId` / `activeAnimationId` usages

**Files:**
- Read-only audit; produces a checklist comment in `VRMDressingRoom.tsx`

- [ ] **Step 33.1: grep usages**

```bash
grep -n "activeCharacterId\|activeAnimationId\|setActiveCharacter\|setActiveAnimation" src/components/VRMDressingRoom.tsx
```

Expected: a list of all remaining usages.

- [ ] **Step 33.2: Cross-check with replacement rule**

For each occurrence, decide replacement:
- "Add new asset → set active" → Just add to library; no active state
- "ViewportCanvas reads activeCharacter/Animation" → already replaced in Task 25 (reads from track + active clip)
- "Inspector reads activeCharacter to show name" → use Selection store + tracks/clips
- "Export functions read activeCharacterId" → walk through `buildTimelinePayload` / `buildMigrationPayload` / `buildBlenderPayload`. Replace `activeCharacterId` with the first avatar track's characterId (or omit if downstream doesn't need it)

Write the audit as a temporary comment block at the top of `VRMDressingRoom.tsx`:

```tsx
// A.9 audit:
// - line X: setActiveCharacterId in onModelUpload  → DELETE (library has no active concept)
// - line Y: setActiveAnimationId in addClip default → DELETE; default to first motion in library if none specified
// - line Z: activeCharacter in build*Payload       → REPLACE with tracks[0].characterId
// - ... (engineer fills in actual line numbers from grep output)
```

- [ ] **Step 33.3: Commit audit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "chore(lab): audit active* usages (A.9 preparation, comment-only)"
```

---

### Task 34: Remove activeCharacterId / activeAnimationId

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 34.1: Delete the two useState lines and all setters**

Remove:

```tsx
const [activeCharacterId, setActiveCharacterId] = useState(characters[0]?.id ?? '');
const [activeAnimationId, setActiveAnimationId] = useState(animations[0]?.id ?? '');
```

For each setter call site (`setActiveCharacterId(...)` / `setActiveAnimationId(...)`), delete the call. If the surrounding logic needs an "active" reference, derive it from:

- For Inspector status text: use the first avatar track and its current active clip
- For Export functions: use the first avatar track's characterId

Replace each `activeCharacterId` read with:

```tsx
const firstAvatarTrack = useTimelineStore.getState().tracks.find((t) => t.kind === 'avatar');
const characterId = firstAvatarTrack?.characterId ?? null;
```

Replace each `activeAnimationId` read similarly with the active clip on that track, or `null`.

- [ ] **Step 34.2: Type-check**

```bash
npx tsc -b
```

Expected: no errors.

- [ ] **Step 34.3: Smoke**

```bash
npm run dev
```

Verify: scene still plays default avatar; can add new tracks; export buttons don't crash.

- [ ] **Step 34.4: Remove the audit comment from Task 33**

Delete the `// A.9 audit:` comment block.

- [ ] **Step 34.5: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): remove activeCharacterId / activeAnimationId global state"
```

---

### Task 35: Remove legacy buttons + Inspector "+ Motion/Camera Clip" + Prev/Next/Move Up

**Files:**
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 35.1: Identify legacy buttons remaining in the topbar/inspector**

The original `<header className="vrm-topbar">` and `<aside className="vrm-inspector">` still contain "Prev", "Next", "Move Up", "+ Motion Clip", "+ Camera Clip" buttons (they were inside the legacy tab content embedded inline in Task 13). Find them and delete them. The Library handles asset add now; the Timeline DnD handles clip creation; Library tile reorder is drag-based.

- [ ] **Step 35.2: Remove handler functions**

Delete `stepCharacter`, `stepAnimation`, `moveAnimation`, `addAvatarClip`, `addCameraClip` if they are no longer referenced.

- [ ] **Step 35.3: Verify build**

```bash
npx tsc -b && npm run build
```

Expected: build succeeds.

- [ ] **Step 35.4: Commit**

```bash
git add src/components/VRMDressingRoom.tsx
git commit -m "refactor(lab): delete legacy library Prev/Next/Move Up + '+ Clip' buttons"
```

---

## A.10 — Polish (5 tasks)

### Task 36: Add Topbar transport + record controls

**Files (NEW):**
- `src/components/lab/topbar/TransportControls.tsx`
- `src/components/lab/topbar/RecordControls.tsx`
- `src/components/lab/topbar/ExportMenu.tsx`
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 36.1: TransportControls.tsx**

```tsx
import { Play, Pause, RotateCcw, Repeat } from 'lucide-react';
import { Button } from '../ui/button';
import { Slider } from '../ui/slider';
import { useTimelineStore } from '../store/useTimelineStore';

export function TransportControls({ onRestart }: { onRestart: () => void }) {
  const playing = useTimelineStore((s) => s.playing);
  const setPlaying = useTimelineStore((s) => s.setPlaying);
  const loop = useTimelineStore((s) => s.loop);
  const setLoop = useTimelineStore((s) => s.setLoop);
  const timeScale = useTimelineStore((s) => s.timeScale);
  const setTimeScale = useTimelineStore((s) => s.setTimeScale);

  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </Button>
      <Button variant="ghost" size="icon" onClick={onRestart} aria-label="Restart"><RotateCcw size={16} /></Button>
      <Button variant={loop ? 'default' : 'ghost'} size="icon" onClick={() => setLoop(!loop)} aria-label="Loop"><Repeat size={16} /></Button>
      <div className="flex items-center gap-1 w-32">
        <Slider min={0.05} max={2.5} step={0.05} value={[timeScale]} onValueChange={([v]) => setTimeScale(v ?? 1)} />
        <span className="text-xs tabular-nums w-8 text-right">{timeScale.toFixed(2)}</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 36.2: RecordControls.tsx**

```tsx
import { Circle, Square } from 'lucide-react';
import { Button } from '../ui/button';

export function RecordControls({
  recording, status, onToggle, onTimeline,
}: {
  recording: boolean;
  status: string;
  onToggle: () => void;
  onTimeline: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant={recording ? 'destructive' : 'secondary'} size="sm" onClick={onToggle}>
        {recording ? <Square size={12} fill="currentColor" /> : <Circle size={12} className="text-[var(--lab-red)]" />}
        <span className="ml-1">{recording ? 'Stop' : 'Record'}</span>
      </Button>
      <Button variant="secondary" size="sm" onClick={onTimeline} disabled={recording}>Timeline</Button>
      <span className="text-xs text-[var(--lab-text-mute)]">{status}</span>
    </div>
  );
}
```

- [ ] **Step 36.3: ExportMenu.tsx**

```tsx
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '../ui/dropdown-menu';
import { Button } from '../ui/button';
import { Download, Upload } from 'lucide-react';

export function ExportMenu({
  onExportBlender, onExportTimeline, onExportCamera, onExportMigration,
  onImportTransfer, onImportTimeline, onImportCamera,
}: {
  onExportBlender: () => void;
  onExportTimeline: () => void;
  onExportCamera: () => void;
  onExportMigration: () => void;
  onImportTransfer: () => void;
  onImportTimeline: () => void;
  onImportCamera: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm"><Download size={14} className="mr-1" /> Export</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onExportTimeline}>Timeline JSON</DropdownMenuItem>
        <DropdownMenuItem onSelect={onExportCamera}>Camera JSON</DropdownMenuItem>
        <DropdownMenuItem onSelect={onExportBlender}>Blender JSON</DropdownMenuItem>
        <DropdownMenuItem onSelect={onExportMigration}>Migration JSON</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onImportTransfer}><Upload size={14} className="mr-2" /> Import Transfer JSON</DropdownMenuItem>
        <DropdownMenuItem onSelect={onImportTimeline}>Import Timeline JSON</DropdownMenuItem>
        <DropdownMenuItem onSelect={onImportCamera}>Import Camera JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

For the file-input "Open" actions, expose hidden input refs inside `VRMDressingRoom.tsx` and call `.click()` from the menu handlers.

- [ ] **Step 36.4: Wire into VRMDressingRoom topbar slot**

Replace the legacy topbar contents with:

```tsx
topbar={
  <div className="flex items-center gap-4 w-full px-4">
    <div className="flex flex-col">
      <span className="text-[10px] text-[var(--lab-text-dim)]">ECHUU LAB</span>
      <h1 className="text-sm font-medium">VRM Dressing Room</h1>
    </div>
    <div className="flex-1 flex items-center gap-2 text-xs text-[var(--lab-text-mute)] truncate">
      <span>F{currentFrame.toFixed(0)} / {timelineDuration}</span>
      <span>·</span>
      <span>{recording ? `Recording ${recordingMode}` : recordingStatus}</span>
    </div>
    <TransportControls onRestart={() => setAnimationRevision((v) => v + 1)} />
    <RecordControls
      recording={recording}
      status={recordingStatus}
      onToggle={toggleManualRecording}
      onTimeline={recordTimeline}
    />
    <ExportMenu
      onExportBlender={exportBlenderJson}
      onExportTimeline={exportTimelineJson}
      onExportCamera={exportCameraJson}
      onExportMigration={exportMigrationJson}
      onImportTransfer={() => transferInputRef.current?.click()}
      onImportTimeline={() => timelineInputRef.current?.click()}
      onImportCamera={() => cameraInputRef.current?.click()}
    />
    {/* hidden file inputs for import flows */}
    <input ref={transferInputRef} type="file" accept=".json" hidden onChange={importTransferJson} />
    <input ref={timelineInputRef} type="file" accept=".json" hidden onChange={importTimelineJson} />
    <input ref={cameraInputRef} type="file" accept=".json" hidden onChange={importCameraJson} />
  </div>
}
```

- [ ] **Step 36.5: Smoke + commit**

```bash
npm run dev
# Verify topbar shows transport + record + export and that all menu items still trigger their handlers
```

```bash
git add src/components/lab/topbar/ src/components/VRMDressingRoom.tsx
git commit -m "feat(lab): rebuild topbar with shadcn TransportControls/RecordControls/ExportMenu"
```

---

### Task 37: Empty state + loading skeletons

**Files (NEW):**
- `src/components/lab/ui/empty-state.tsx`
- `src/components/lab/ui/loading-skeleton.tsx`
- Modify: `src/components/lab/library/CharacterLibrary.tsx`
- Modify: `src/components/lab/library/MotionLibrary.tsx`
- Modify: `src/components/lab/viewport/VrmActor.tsx`

- [ ] **Step 37.1: Create EmptyState**

```tsx
import * as React from 'react';
import { cn } from './utils';

type Props = {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  className?: string;
};

export function EmptyState({ icon, title, hint, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--lab-text-mute)]', className)}>
      {icon ? <div className="text-2xl opacity-60">{icon}</div> : null}
      <strong className="text-[var(--lab-text)] text-sm">{title}</strong>
      {hint ? <span>{hint}</span> : null}
    </div>
  );
}
```

- [ ] **Step 37.2: Create LoadingSkeleton**

```tsx
import { cn } from './utils';

export function LoadingSkeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse bg-[var(--lab-panel-2)] rounded-md', className)} />;
}
```

- [ ] **Step 37.3: Use EmptyState in Library tabs**

In `CharacterLibrary.tsx`, when `characters.length === 0`:

```tsx
{characters.length === 0 ? (
  <EmptyState
    icon="🧍"
    title="No characters"
    hint="Drop a .vrm file to add"
  />
) : (
  <div className="grid grid-cols-2 gap-2">{/* tiles */}</div>
)}
```

Apply same pattern in `MotionLibrary.tsx` and `HdrLibrary.tsx`.

- [ ] **Step 37.4: Use Suspense fallback for VrmActor**

In `ViewportCanvas.tsx`, replace `fallback={null}` with `fallback={<LoadingSkeleton ... />}` — but Suspense fallback inside R3F must be a 3D-compatible component. Keep `fallback={null}` inside `<Suspense>` (R3F constraint) and instead show a separate HTML overlay in the viewport HUD when any track has no loaded actor yet.

In `ViewportHud.tsx` or directly in the viewport slot, add an "Loading…" overlay tied to a `loadingActors: number` ref in `useTimelineStore` or local state. Minimal approach:

```tsx
// In ViewportCanvas.tsx, wrap with a parent div that watches a "loading" ref:
const [loading, setLoading] = useState(false);
// Pass setLoading down to VrmActor; in VrmActor's useLoader (handled via useEffect on suspense resolution),
// emit a "loaded" callback.
```

Simpler: Use drei's `<Bvh>`/`Html` to show a small "Loading…" sphere — out of scope for A.10. Just show "Loading…" once at first mount of `ViewportCanvas` and hide after `onModelInfo` fires (already a prop). Track in local state:

```tsx
const [firstReady, setFirstReady] = useState(false);
// pass onModelInfo wrapper that sets setFirstReady(true) on first call
```

Render absolute-positioned "Loading…" label inside the viewport slot until `firstReady`.

- [ ] **Step 37.5: Commit**

```bash
git add src/components/lab/ui/empty-state.tsx src/components/lab/ui/loading-skeleton.tsx src/components/lab/library/ src/components/lab/viewport/ src/components/VRMDressingRoom.tsx
git commit -m "feat(lab): add EmptyState + loading indicator for first model load"
```

---

### Task 38: Final tsc + build + smoke pass

**Files:** none (verification only)

- [ ] **Step 38.1: tsc**

```bash
npx tsc -b
```

Expected: no errors.

- [ ] **Step 38.2: build**

```bash
npm run build
```

Expected: succeeds; no postcss/tailwind warnings; bundle size reported.

- [ ] **Step 38.3: Run all tests**

```bash
npm test
```

Expected: all pass.

- [ ] **Step 38.4: Manual smoke**

```bash
npm run dev
```

Visit `http://127.0.0.1:5174/vrm-dressing-room`. Verify:
- Topbar shows play/pause/loop/speed/record/export
- Library shows 4 tabs with default cory + Running
- Timeline shows 1 avatar track (cory) + 1 camera track
- Drag motion onto track → clip appears at drop frame
- Drag character to "+ Add Track" → new track + new avatar
- Click avatar → gizmo appears
- W/E/R changes gizmo mode
- Drag gizmo → VRM moves
- Right-click clip → menu
- Press Delete on selected clip → deleted
- Press Space → play/pause
- Export menu still triggers JSON downloads

- [ ] **Step 38.5: Final commit (if any small fixes)**

```bash
git status
# If clean, no commit needed.
# If any small smoke-fix changes, commit:
git add ...
git commit -m "chore(lab): final smoke fixes for stage A"
```

---

### Task 39: Reference cleanup pass — remove unused old CSS / dead code

**Files:**
- Modify: `src/components/VRMDressingRoom.css`
- Modify: `src/components/VRMDressingRoom.tsx`

- [ ] **Step 39.1: Identify CSS classes no longer used**

After all A.1-A.10 swaps, many `vrm-asset-rail`, `vrm-inspector .vrm-tabs`, `vrm-bottom-dock`, `vrm-composer-*`, `vrm-camera-grid`, `vrm-button-row` classes are no longer referenced. Grep:

```bash
grep -r "vrm-asset-rail\|vrm-composer\|vrm-camera-grid\|vrm-edit-clip" src/components/ src/styles/ | sort
```

For each class only referenced in `VRMDressingRoom.css`, remove it from the CSS file.

Keep classes still used by the legacy aside JSX kept around (if any from Task 19's transition).

- [ ] **Step 39.2: Remove unused imports / variables**

```bash
npx tsc -b
```

Address any "declared but never used" warnings — delete those variables.

- [ ] **Step 39.3: Commit**

```bash
git add src/components/VRMDressingRoom.css src/components/VRMDressingRoom.tsx
git commit -m "chore(lab): remove dead CSS + unused variables after A refactor"
```

---

### Task 40: Update CLAUDE.md / README notes for new layout

**Files:**
- Modify: `CLAUDE.md` (top-level repo)

- [ ] **Step 40.1: Add a note to project CLAUDE.md**

Append to `CLAUDE.md` under "Component Organization" or a new "Lab" section:

```markdown
### echuu-ux-r3f-vite/src/components/lab/

The VRM Dressing Room editor (independent of the Next.js main app). Modular DCC-style structure:
- `shell/` — LabShell grid + Topbar/LibraryPanel/InspectorPanel/TimelineDock containers
- `library/` — tabbed asset library (Character / Motion / Camera / HDR) with drag-as-source
- `timeline/` — multi-track timeline with drag-to-create-clip, edge trim, snap, context menu
- `viewport/` — R3F Canvas with VrmActor per avatar track + TransformControls gizmo
- `inspector/` — context-sensitive panels (Scene / Actor / Clip) — populated in stage B
- `topbar/` — transport / record / export controls
- `store/` — 4 Zustand stores (library, timeline, selection, render)
- `domain/` — pure TS types + utils + transferJson
- `ui/` — shadcn primitives (copy) + 自建 components

Reference: `docs/superpowers/specs/2026-05-23-vrm-dressing-room-ux-redesign.md` for the full design and stages B/C.
```

- [ ] **Step 40.2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add lab/ subtree to project CLAUDE.md"
```

---

## Self-review checklist

After completing all tasks above, verify against the spec's success criteria:

- [ ] All existing functionality (取舍清单 18 项 ✅) behaviorally equivalent — Tasks 14-16, 22, 24, 36 cover ports
- [ ] Main file < 100 lines — Task 13+22+24+36 progressively shrinks it; Tasks 35+39 finish trim
- [ ] Any file < 200 lines — enforced by per-component split (Tasks 12, 14-18, 20-24, 28-32, 36-37)
- [ ] 18 useState → 4 stores — Tasks 9-11 migrate; Task 34 removes the active* stragglers
- [ ] Library → Timeline drag matrix (10 rows) — Task 24 implements the core 6 rows; Tasks 25+26 fill the rest
- [ ] Drag body / trim edge / snap — Tasks 28-30
- [ ] W/E/R + gizmo — Task 17
- [ ] No `activeCharacterId` / `activeAnimationId` — Tasks 33-34

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-23-vrm-dressing-room-stage-a.md`. The plan contains 40 tasks across 10 sub-phases (A.1–A.10), each task being one commit.

Per user instruction ("plan 写完直接执行" + "全部权限"), proceeding with **Subagent-Driven execution** using `superpowers:subagent-driven-development`.


