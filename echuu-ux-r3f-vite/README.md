# Echuu Studio

Echuu Studio is a developing commercial VTuber creation tool by Anngel LLC & Echuu.

The current product focus is the VRM Dressing Room: a desktop-ready workspace for loading VRM characters, assigning motion clips, editing camera movement, tuning blendshapes and lipsync, grading the final image, and exporting portable `.echuu` project files.

Copyrights belongs to Anngel LLC & Echuu.

## What Users Can Do Today

- Load VRM characters and FBX motions into a visual workspace.
- Arrange motion, camera, audio, and blendshape clips on a timeline.
- Generate simple text/audio-driven lipsync and manually keyframe expressions.
- Adjust preview color, RGBA curves, LUTs, and R3F post-processing effects.
- Export `.echuu` project files that preserve scene, timeline, render, camera, and AI reconstruction metadata.
- Run the VRM Dressing Room inside the browser preview or Tauri desktop shell.

## Commercial Status

Echuu Studio is under active development. Some features are experimental, but the product direction is commercial:

- `.echuu` is intended as Echuu's ecosystem project format.
- Paid tiers and a lifetime buyout entry are being prepared.
- Desktop builds will be distributed for Windows and macOS when release packaging is stable.
- Cloud sync, asset storage, account licensing, and update delivery may be added later.

Do not treat preview builds as final production software. Always check character, motion, audio, LUT, and font licensing before using exported work commercially.

## Donation And Paid Access

The app contains a Donate entry with three support tiers and one lifetime buyout tier:

- Spark Supporter: `$5`
- Creator Supporter: `$15`
- Studio Supporter: `$49`
- Lifetime License: `$129` buyout

Payment links are configured through Vite environment variables:

```bash
VITE_ECHUU_DONATE_SPARK_URL=
VITE_ECHUU_DONATE_CREATOR_URL=
VITE_ECHUU_DONATE_STUDIO_URL=
VITE_ECHUU_DONATE_LIFETIME_URL=
```

If these values are empty, the app will show the Donate UI but will not invent payment links.

## Privacy And User Agreement

The app includes readable Privacy Policy and User Agreement dialogs from the main menu.

Short version:

- Local VRM, FBX, audio, LUT, and `.echuu` files normally stay on the user's device.
- If cloud, payment, feedback, crash reporting, or update services are enabled, only the information needed for that service should be processed.
- Users are responsible for having the rights to the assets they import, stream, export, or sell.
- Echuu Studio, the interface, `.echuu` format, brand assets, and software implementation belong to Anngel LLC & Echuu.

For production release, legal text should be reviewed by counsel before public distribution.

## Update Reminder

The app checks `/echuu-version.json` at startup. If `latestVersion` is newer than the local version, users see an update reminder similar to a game launcher.

Example:

```json
{
  "latestVersion": "0.1.0",
  "minimumVersion": "0.1.0",
  "downloadUrl": "https://echuu.app/download",
  "releaseNotes": [
    "Initial Echuu Studio desktop preview."
  ]
}
```

To announce a new release, update this file on the deployed host. If `minimumVersion` is higher than the user's local version, the reminder is treated as required.

## Development

Install dependencies:

```bash
npm install
```

Run browser preview:

```bash
npm run dev
```

Open the VRM Dressing Room:

```text
http://127.0.0.1:5177/vrm-dressing-room
```

Build web assets:

```bash
npm run build
```

Run desktop shell:

```bash
npm run tauri:dev
```

Build desktop app:

```bash
npm run tauri:build
```

Windows builds should be produced on Windows. macOS `.app`/`.dmg` builds should be produced on macOS or a macOS CI runner.

## Notes For Contributors

- Keep the VRM Dressing Room focused on the main lab workflow.
- Preserve `.echuu` backward compatibility whenever possible.
- Do not hardcode payment secrets or analytics keys.
- Prefer product-readable language over internal jargon.
- Any release that changes legal, payment, or update behavior should update this README.
