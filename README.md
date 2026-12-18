# StickLab v0.1.0

[Open StickLab](https://sorluno.github.io/sticklab/) · [Download standalone HTML](https://github.com/sorluno/sticklab/releases/download/v0.1.0/StickLab.html)

StickLab is a local, read-only browser tool for inspecting FPV and RC radio outputs exposed as gamepad axes. One RadioMaster Pocket running EdgeTX was tested over USB on Windows. The browser reported eight axes. Detection, manual mapping, live monitoring, all four diagnostics, result export and physical USB reconnection were exercised. Other devices, operating systems and browser combinations remain unverified.

The app reads the Gamepad API, draws positions and traces on Canvas and calculates measurements locally. It has no backend, accounts, telemetry, external font requests or AI services. It never writes to the radio.

## Run locally

If you have a build, open `dist/StickLab.html` in a current desktop browser. This standalone file includes the scripts, styles, fonts and license notices. If your browser restricts Gamepad API access from a file URL, use the localhost option below.

To build from source, use Node.js 24.15 or later in the 24.x line and pnpm 11. Run these commands in the directory containing `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. Only dependency installation needs internet access. Vite serves local development files. The app itself needs no server to process data.

### Verify and build

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

Vitest uses synthetic fixtures for the calculations and jsdom for React integration tests with a simulated Gamepad API. No automated test requires a radio. The production build creates both the standalone HTML and a static site in `dist/`. Serve only `dist/` for a static deployment.

### GitHub Pages

`pnpm build` uses relative asset URLs for local hosting. `pnpm build:pages` sets the Vite base to `/sticklab/` and checks the generated asset paths when packaging the standalone file. Neither command publishes files.

The [GitHub Actions workflow](.github/workflows/pages.yml) runs type checking, tests and the Pages build for pull requests and pushes to `main`. Only successful runs on `main` can deploy `dist/` to GitHub Pages. You can also run the workflow manually on `main`.

## Connect a radio

1. Use a USB cable and port that support data. Select the USB Joystick option if EdgeTX prompts for a USB mode.
2. Keep the tab in focus and move a stick or press a radio button. A browser may wait for interaction before exposing a controller. Check that the operating system sees a joystick if nothing appears.
3. Without a visible gamepad, StickLab starts in **Demo mode** with a synthetic Pocket profile and a simulated history. It can automatically select the first available gamepad, preferring one with at least four axes. Use **Connect device** or **Input source** to choose another input. Make sure the device name is correct and the demo badge is gone.
4. In **Monitor**, move each control separately. Check the axis IDs, starting at A0. Open **Axis mapping**, select a different index for each channel and apply the mapping. The initial order is only a suggestion. Hardware tests require confirmation. Verify the throttle assignment carefully.
5. In Mode 2, the left stick shows Yaw on X and Throttle on Y. The right stick shows Roll on X and Pitch on Y. Move each stick right or up to check its direction. If its raw value decreases, enable **Reverse display** for that channel in **Axis mapping**. This changes the marker and its trail. Readings, signal history, diagnostics and exports keep the raw sign.

The Pocket used for this check had AETR order. Check your own model before applying these indices.

| Browser axis | AETR output | StickLab channel |
| --- | --- | --- |
| A0 | Aileron | Roll |
| A1 | Elevator | Pitch |
| A2 | Throttle | Throttle |
| A3 | Rudder | Yaw |

All reported axes appear in **Axis monitor**. One to three axes can be monitored individually. Guided tests require four unique axes. With zero axes, raw export and tests are unavailable. The graph shows the mapped channels. Toggle traces by name, select a 5, 10 or 30 second window and hover to read a nearby sample. Pause freezes the graph only. Expand it for detail and press Escape to return.

**Reconnecting.** On disconnect, the live buffer is cleared. StickLab looks for a single controller with the previous browser name. If the name changes or multiple matches are present, choose the correct device manually. A previous mapping may be suggested for the same name, index and axis count. Recheck and apply it before starting another test. A name and slot cannot uniquely identify physical hardware.

## Measurements

Values use the browser's normalized scale of −1 to +1. The tests have fixed durations. Use the same radio model, trims, mixes, mapping and technique when repeating them.

| Test | Procedure | Report |
| --- | --- | --- |
| Center offset · 5 s | Release the spring-centered sticks and let them settle before starting. Do not touch them during capture. | Signed mean relative to zero and largest absolute offset for Roll, Pitch and Yaw. Throttle is always excluded. The test measures settled position only. |
| Jitter & stability · 5 s | Hold all controls still, including throttle. | Population standard deviation around the sample mean and peak-to-peak span (maximum minus minimum) for each channel. Intentional movement and drift also increase these values. |
| Full range · 12 s | Sweep each axis to both ends without forcing the sticks. | Minimum, maximum and coverage as 100 × (maximum − minimum) / 2. A wide span alone does not establish a correct center. |
| Cross-axis movement · 8 s | Start from rest. Sweep only the chosen axis while keeping all others steady. | Driven span and the largest absolute change from the first sample on each other axis. A driven span below 0.1 prompts a repeat because very little motion was recorded. |

**Before and after calibration.** Run a test with **Before** selected. Keep the tab open while you calibrate separately. Reconnect if necessary, verify the assignment and repeat with **After** selected. Open **Compare** and choose the two recordings. Only later After runs matching the source, browser device name, mapping, test, driven axis and metric layout are offered. Confirm that the same physical radio was used. Differences are After minus Before, calculated before rounding. Coverage changes use percentage points. The demo uses the same simulated motion in both phases. No physical calibration was performed during the initial Pocket check.

## Export and privacy

- **Gamepad** and **Synthetic** have separate result lists, comparisons and exports. Switch sources to access the corresponding results. After a disconnect, completed Gamepad results remain available. A Gamepad export can contain measurements from multiple real controllers in the tab.
- Export completed results or the current input's last 30 seconds of raw history as JSON or CSV. Each result includes the source, browser device name, axis mapping, phase, UTC completion time, duration, frame count and metrics. CSV results use one row per metric. Raw CSV uses one row per frame with elapsed milliseconds and zero-based axis columns. Raw JSON includes the current mapping, which can still be provisional.
- The raw buffer rolls continuously. Export it promptly to keep individual samples. Changing inputs clears the buffer. Results and mappings live in memory until reload or tab close. There is no file import.
- Check device names and timestamps before sharing exports. The local `exports/` folder and default StickLab download names are ignored by Git. Keep private recordings outside `public/` and `dist/`.

## Interpretation and limitations

- The radio firmware, model configuration, trims, curves, mixes, operating system, driver and browser can all affect the output. A deviation is an observation at the browser boundary. It cannot prove a hardware fault or determine its cause.
- StickLab reads a snapshot on each browser animation frame. A reading can repeat, and short changes can be missed. Statistics weight each captured frame equally. Neither sample count nor chart timing measures physical latency or USB polling rate.
- A disconnect, changed axis count, invalid reading, hidden tab or gap longer than 500 ms cancels an active measurement. Readings outside the normalized interval and non-finite numbers are rejected. Repeat interrupted tests after checking the device. Recheck the mapping after changing the radio profile.
- A normalized change of 0.01 is 1% of the distance from center to an endpoint or 0.5% of the full span. A zero displayed at five decimal places can conceal smaller variations. A full span does not rule out clipping, asymmetric response or dead zones.
- The center test assumes Roll, Pitch and Yaw are spring-centered and measures neither return speed nor repeatability across releases. Cross-axis peaks can reflect hand motion, trims or mixes. They do not establish coupling or its cause. Repeat with controlled motion.
- Some browser or site policies block gamepad access. Try a current desktop browser with the app in its own tab on localhost or HTTPS. Demo mode is available without hardware.
- The demo generator is illustrative. No results from a physical Pocket are bundled.

## Source layout

- `src/input.ts` reads gamepads and generates clearly separated demo signals.
- `src/useMonitor.ts` coordinates capture, connection changes, history and test timing.
- `src/analysis.ts` contains pure statistics and comparison functions.
- `src/export.ts` formats exports and triggers local downloads.
- `src/Monitor.tsx`, `src/Diagnostics.tsx`, `src/Dialogs.tsx` and `src/main.tsx` implement the React interface.

## License

MIT. See [LICENSE](LICENSE) and [CHANGELOG.md](CHANGELOG.md). The build includes separate notices for React, Lucide, Inter, IBM Plex Mono and other bundled dependencies in `dist/LICENSES.txt`.
