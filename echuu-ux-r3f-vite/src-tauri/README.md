# Echuu Studio — Tauri Desktop Shell

Wraps the Vite app (`echuu-ux-r3f-vite`) as a native desktop application for
Windows and macOS via [Tauri 2.x](https://v2.tauri.app/).

## Prerequisites

| Platform | Toolchain                                                                          |
| -------- | ---------------------------------------------------------------------------------- |
| Windows  | MSVC build tools (`rustup target add x86_64-pc-windows-msvc`) + WebView2 (preinstalled on Win10+) |
| macOS    | Xcode command-line tools (`xcode-select --install`)                                |
| Both     | Node 20+, Rust 1.77+ (`rustup default stable`)                                     |

## Scripts (run from `echuu-ux-r3f-vite/`)

```bash
npm run tauri:dev     # launches Tauri with hot-reload from vite dev server
npm run tauri:build   # produces installers in src-tauri/target/release/bundle/
```

`tauri:dev` will run `npm run dev` automatically (per `beforeDevCommand`) and
attach the desktop window to `http://127.0.0.1:5174`. If Vite picks a
different port (e.g. when another dev server holds 5174), Tauri stays on the
configured devUrl — kill the other process or edit `tauri.conf.json`.

## Build artifacts

After `npm run tauri:build`:

- **Windows** — `src-tauri/target/release/bundle/msi/Echuu Studio_0.1.0_x64_en-US.msi`
  and `bundle/nsis/Echuu Studio_0.1.0_x64-setup.exe`.
- **macOS** — `src-tauri/target/release/bundle/dmg/Echuu Studio_0.1.0_aarch64.dmg`
  (or `x86_64` on Intel) plus a raw `.app` in `bundle/macos/`.

## Cross-compiling

Tauri builds for the host OS only. For both Windows and macOS deliverables,
build on each platform (or use GitHub Actions with both runners).

## Notes

- Icons in `icons/` are the scaffold defaults from `tauri init`. Swap them for
  the brand assets when ready; `tauri.conf.json` references both PNG and ICNS/ICO.
- `identifier`: `com.echuu.studio` — change before publishing if the org name changes.
- `csp: null` allows the existing R3F/postprocessing pipeline to run unchanged.
  Tighten before production.
