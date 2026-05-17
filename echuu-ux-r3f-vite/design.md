# ECHUU V1 UX Design Notes

Source Figma: `ECHUU V1 UX`

- File key: `SbqimktgOKSM7cnvWGs8hk`
- Root canvas: `1127:2508` / `UX-PRD`
- Current implementation folder: `echuu-ux-r3f-vite`
- Framework target: Vite + React + React Three Fiber + CSS

## Current Goal

Move from screenshot-backed lo-fi preview to progressively reconstructed UI:

1. Keep the current one-take UX flow working.
2. Replace full-frame screenshots with local Figma assets and real React controls.
3. Preserve Figma visual language: sky HDR background, mint/white orbital controls, oval live cards, full-screen canvas feeling.
4. Keep real interaction points editable even when fake data is used.

## Feature Flow

### Feature 01 Loading

Figma frames:

- `1131:2728` `State/01_Loading_Start`
- `1131:2742` `02-Opening-loading-over`
- `1131:2756` `03-Opening-loading-transition`
- `1131:2769` `04-Opening-loading-transition-finish`

Behavior:

- Load Three.js / 3D bundle / VRM resources.
- Black window mask opens horizontally, then vertically.
- Voice line: `「……聞こえる？今、あなたを見つけた。」`
- Auto transition to landing.

Downloaded loading assets:

Stored under `public/figma/loading/`.

- `loading-sky-hdr.png`
- `loading-sky-blur.png`
- `loading-avatar.png`
- `loading-avatar-reflection.png`
- `loading-halo-ring.png`
- `loading-transition-avatar.png`
- `loading-transition-reflection.png`
- `assets/loading/corynorootbone.vrm`
- `assets/loading/Running.fbx`
- `assets/loading/HDR_IntoTheClouds__38_.HDR`

Implementation direction:

- R3F renders the cloud HDR environment plus the white `TorusKnotGeometry` signal.
- The real Cory VRM is loaded in the opening scene; `Running.fbx` is remapped to VRM humanoid tracks with the reused Mixamo/VRM rest-pose retarget logic and played by `AnimationMixer`.
- DOM image layers now only provide the Figma halo / text / progress composition around the 3D character.
- CSS mask opens side-to-side first, then top/bottom, and remains full viewport on desktop and mobile.

### Feature 02 Landing / Auth

Figma frames:

- `1146:251` `05-HeroLandingPage`
- `1146:277` `05-HeroLandingPage-SignUp`
- `1146:320` `05-HeroLandingPage-LogIn`

Main actions:

- `About`
- `Create Streamer`
- `Playground`

Rules:

- `Playground` can be browsed without login.
- `Create Streamer` requires auth. Fake login/signup is acceptable in this prototype.
- After fake login, user profile button stays in the top-right globally.
- Landing `Create Streamer -> Login/Sign up -> Onboarding 3 steps -> Live host page`.

Downloaded landing assets:

Stored under `public/figma/raw-assets/`.

- `landing-sky-base.png`
- `landing-sky-blur.png`
- `landing-vrm-silhouette.png`
- `landing-orbit-left.png`
- `landing-orbit-center.png`
- `landing-orbit-right.png`
- `landing-about-orbit.png`
- `landing-play-icon.png`
- `echuu-wing-mark.png`

Implementation direction:

- Rebuild landing as layered DOM/R3F instead of full screenshot.
- Use sky image as background.
- Use orbit PNGs as actual image layers.
- Center `Create Streamer` hit target remains real button.
- Auth fields are real `input` elements.

### Feature 03 Playground / Channel

Figma frame:

- `1147:386` `04-Opening-loading-transition-finish`

Current local full-frame asset:

- `public/figma/playground-infinite-canvas.png`

Behavior:

- Infinite canvas-like browsing surface.
- Bottom center dock is persistent:
  - `About`
  - `Create Stream`
  - `Contact`
- Top-right profile button opens account menu after login.
- Click a live window:
  - not logged in: route to auth
  - logged in: enter audience live view
- Center top ECHUU logo in dashboard returns to playground.

Next reconstruction direction:

- Extract oval stream cards, avatar images, and play icons from Figma.
- Replace screenshot background with virtualized card layout.
- Keep real hit targets for each card.
- Use transform-based pan/zoom for the canvas.

### Feature 04 Onboarding

Figma frames:

- `1147:878` / local `06-Character-Selection-Page`
- `1147:1136` / local `07-Character-PersonaSetting-Page`
- `1147:1599` / local `08-StreamTopic-Setting-Page`

Behavior:

1. Character selection / upload
2. Persona and background editing
3. Streaming topic and voice selection

Rules:

- Step 3 send/arrow button enters the host live page.
- Topic is editable and capped at 20 chars.
- Persona and background use real `textarea`.
- Voice is a real `select`.
- Character thumbnails should eventually come from an automatic dressing-room capture.

### Feature 05 Live

Audience Figma frame:

- `1147:2700` `Streaming-room-audience-view`

Host frames:

- `1147:1882` host room base
- `1147:1991` character setting monitor
- `1147:2096` live setting monitor
- `1147:2194` sound setting monitor
- `1147:2292` scene setting monitor
- `1147:2390` calendar/memory monitor

Host behavior:

- Left tool list opens panels before stream starts.
- User can edit stream topic from lower live bar.
- Pre-live plot/script is visible for review.
- Next two lines are previewed.
- Persona and Background support AI continuation and template selection.

Dashboard Channel behavior:

- Middle component should become a real React video/live component.
- `直播剧本` will later connect to AI-generated VTuber live content.
- `Stream Info`: edit cover and stream description.
- `Clip That`: create clips/slices from a timestamp.
- `Manage Goals`: define and monitor stream goals.
- `历史回放`: monitor chat contents and chat history.

### Feature 06 Stream Ending

Behavior:

- Use Figma node `1147:2485` / `10 - StreamRoom-StreamEnd-MVP`.
- Full-screen stream ending visual, not a generic summary card.
- Left side: finished VTuber scene / character hero image.
- Right side: result sticker:
  - `That Hiiiiit!`
  - topic: `virtual cat-parenting`
  - session time: `23:14 - 23:47`
  - `You stayed · 28 min`
  - `Interactions · 4`
- Actions:
  - `[ Resume later ]`
  - `[ Leave ]`

Current local ending asset:

- `public/figma/ending/stream-end-mvp.png`

## Creator Dashboard

Local dashboard screenshots:

- `public/figma/dashboard/PROFILE.png`
- `public/figma/dashboard/CHANNEL.png`
- `public/figma/dashboard/CHARACTER.png`
- `public/figma/dashboard/STREAMING-HISTORY.png`

### Profile

Needs real controls:

- Avatar switching/upload.
- Editable bio.
- Editable username.
- Editable display name.
- Editable email.
- Editable phone.

### Channel

Needs real controls:

- React video preview/player component.
- Stream info editor:
  - cover/title
  - description
- Clip tool:
  - current timestamp
  - generate clip button
- Goal manager:
  - editable goal text
  - progress meter
- Chat history:
  - live/replay comments
  - message input
- Script panel:
  - editable draft
  - future AI generation entry.

### Character Setting

Needs real controls:

- User can manage max 3 characters.
- Each character has:
  - persona
  - background
  - voice
  - model preview
- Middle thumbnails switch selected character.
- Upload model adds a new character until 3/3 limit.
- Right side shows model preview and choose/upload actions.

### Streaming History

Needs real controls:

- Recently completed live replay card.
- Historical replay cards.
- Clicking a replay opens Channel mode with completed/replay content.
- Channel replay mode should show:
  - replay video
  - replay title/date/duration
  - synced chat replay
  - recap/script notes.

### Help

Needs real content:

- Explain dashboard functions.
- Feedback/contact email: `cory@anngel.live`.

## Current Local Asset Inventory

Frame screenshots:

- `public/figma/ECHUU-V1-UX--11-/*`
- `public/figma/ECHUU-V1-UX--12-/*`
- `public/figma/ECHUU-V1-UX--13-/*`
- `public/figma/ECHUU-V1-UX--14-/*`
- `public/figma/ECHUU-V1-UX--15-/*`
- `public/figma/playground-infinite-canvas.png`
- `public/figma/Streaming-room-audience-view.png`
- `public/figma/dashboard/*.png`

Layer assets downloaded from Figma MCP:

- `public/figma/raw-assets/landing-sky-base.png`
- `public/figma/raw-assets/landing-sky-blur.png`
- `public/figma/raw-assets/landing-vrm-silhouette.png`
- `public/figma/raw-assets/landing-orbit-left.png`
- `public/figma/raw-assets/landing-orbit-center.png`
- `public/figma/raw-assets/landing-orbit-right.png`
- `public/figma/raw-assets/landing-about-orbit.png`
- `public/figma/raw-assets/landing-play-icon.png`
- `public/figma/raw-assets/echuu-wing-mark.png`

## Implementation Plan

1. Landing reconstruction
   - Replace screenshot-driven landing with local layered assets.
   - Keep real auth fields and buttons.

2. Playground reconstruction
   - Extract or recreate oval stream cards.
   - Build a virtualized pan/zoom canvas.
   - Keep bottom dock and profile menu fixed.

3. Onboarding reconstruction
   - Replace step screenshots with real layout panels.
   - Use current form state for model/persona/topic.
   - Connect send arrow to host live page.

4. Dashboard reconstruction
   - Replace screenshot-backed dashboard screens one by one.
   - Keep Profile, Channel, Character, History controls already prototyped.

5. Live room reconstruction
   - Replace full-frame host screenshots with R3F/DOM composition.
   - Use existing VTuber/VRM tooling later for actual preview.

## Notes For Future Work

- Keep screenshots only as temporary visual reference.
- Any input-looking element should be a real input, textarea, select, or button.
- UI should stay full-screen, never boxed into a small frame.
- Keep the flow smooth and one-take. Avoid dead ends.
- Fake data is acceptable; fake interactions are not.

## Git 与大体积 HDR

`HDR_IntoTheClouds__38_.HDR`（约 128MB）超过 GitHub 单文件限制，**不纳入版本库**，已在本目录 `.gitignore` 中排除。

- 在 monorepo 根目录已存在时：于 `echuu-ux-r3f-vite` 执行 `npm install`，`postinstall` 会从 `../public/r3f_export/textures/` 复制到 `public/assets/loading/`。
- 若仅克隆子目录或无该文件：请手动复制同名 HDR 到 `echuu-ux-r3f-vite/public/assets/loading/`，否则 `PlaygroundSky` 的 `Environment` 会 404。
