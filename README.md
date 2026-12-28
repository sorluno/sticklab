# StickLab

[Website](https://sorluno.github.io/sticklab/) · [Launch StickLab](https://sorluno.github.io/sticklab/?app) · [Try Demo](https://sorluno.github.io/sticklab/?demo) · [Latest published standalone HTML](https://github.com/sorluno/sticklab/releases/latest/download/StickLab.html)

**Source version v0.3.0.** The links above point to the published builds, which can differ from this checkout. See the [release notes](RELEASE_NOTES.md), [changelog](CHANGELOG.md) and [development plan](PLAN.md).

### Language and controls

- Choose **EN** or **RU** on the landing page or in the tool. English is the default. Changing the language keeps your current recording, mapping, results and comparison open.
- Only the language preference is written to local storage (`sticklab.language`). The website and standalone file may have separate preferences. When storage is blocked, the switch still works until navigation or reload. Export your measurements before leaving the tab.
- Axis names, device identifiers, decimal points and the JSON and CSV formats stay consistent across languages. For example, «До» and «После» are exported as `Before` and `After`.
- Use the arrow keys on a landing page stick and Escape to reset. Pause the signal history, focus the chart and use the arrows to move in 0.1 s steps. Home and End go to the ends of the available window. Escape exits the expanded chart.

StickLab is a local, read-only browser tool for inspecting FPV and RC radio outputs exposed as gamepad axes. The local v0.3.0-dev build passed the [physical checks](#validation-scope) on one RadioMaster Pocket running EdgeTX over USB on Windows.

The app reads the Gamepad API, draws positions and traces on Canvas and calculates measurements locally. It has no backend, accounts, telemetry, external font requests or AI services. It never writes to the radio.

## Run locally

If you have a build, open `dist/StickLab.html` in a current desktop browser. This standalone file includes the scripts, styles, fonts and license notices. If your browser restricts Gamepad API access from a file URL, use the localhost option below.

To build from source, use Node.js 24.15 or later in the 24.x line and pnpm 11. Run these commands in the directory containing `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. Only dependency installation needs internet access. Vite serves local development files. The app itself needs no server to process data.

The site root opens the landing page. Append `?app` for direct access to the monitor or `?demo` to start with synthetic data even when a controller is connected. These links also work under `/sticklab/` on Pages. The standalone HTML opens the monitor directly. The landing page uses simulated traces and never polls the controller.

### Verify and build

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

Vitest uses synthetic fixtures for the calculations and jsdom for React integration tests with a simulated Gamepad API. No automated test requires a radio. The production build creates both the standalone HTML and a static site in `dist/`. Serve only `dist/` for a static deployment.

### Optional browser checks

These scripts use a separate Playwright installation available to Node and Microsoft Edge (or set `CHANNEL` to an installed Playwright Chromium channel). Both inject a simulated Gamepad API before the app loads. No measurements from these runs should be used as evidence about hardware.

```sh
pnpm build
node scripts/e2e.cjs
node scripts/soak.cjs dist/StickLab.html 1800
pnpm build:pages
node scripts/e2e.cjs --pages
```

The end-to-end checks serve the current build on loopback and also open the offline file. The soak test runs in real time, logs every 30 seconds, measures JS heap after forced garbage collection every minute and simulates reconnects every five minutes. Pass a new file path after the duration to save the JSON lines outside `dist/`. The reported rates count calls to the simulated API and chart draws. They do not measure USB polling or physical display refresh.

### GitHub Pages

`pnpm build` uses relative asset URLs for local hosting. `pnpm build:pages` sets the Vite base to `/sticklab/` and checks the generated asset paths when packaging the standalone file. Neither command publishes files.

The optional Pocket video is off by default. To include a verified recording, place the approved clip at `social/pocket.mp4` and set `VITE_POCKET_VIDEO=true` when building. Review the clip for identifying details and update its EN/RU caption in `src/locales/landing.ts` to describe the actual steps shown. Everything under `social/` is copied into the web build even when the player is disabled. Keep unapproved footage elsewhere.

The [GitHub Actions workflow](.github/workflows/pages.yml) runs type checking, tests and the Pages build for pull requests and pushes to `main`. Only successful runs on `main` can deploy `dist/` to GitHub Pages. You can also run the workflow manually on `main`.

## Connect a radio

1. Use a USB cable and port that support data. Select the USB Joystick option if EdgeTX prompts for a USB mode.
2. Keep the tab in focus and move a stick or press a radio button. A browser may wait for interaction before exposing a controller. Check that the operating system sees a joystick if nothing appears.
3. Without a visible gamepad, StickLab starts in **Demo mode** with a synthetic Pocket profile and a simulated history. It can automatically select the first available gamepad, preferring one with at least four axes. Use **Connect device** or **Input source** to choose another input. Make sure the device name is correct and the demo badge is gone.
4. In **Monitor**, move each control separately. Check the axis IDs, starting at A0. Open **Axis mapping**, select a different index for each channel and apply the mapping. The initial order is only a suggestion. Hardware tests require confirmation. Verify the throttle assignment carefully.
5. In Mode 2, the left stick shows Yaw on X and Throttle on Y. The right stick shows Roll on X and Pitch on Y. Move each stick right or up to check its direction. If its raw value decreases, enable **Reverse display** for that channel in **Axis mapping**. This changes the marker and its trail. Readings, signal history, diagnostics and exports keep the raw sign.

StickLab suggests AETR for gamepads named RadioMaster Pocket with at least four axes. Check your own model before applying these indices.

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

### Calibration Assistant

1. In **Diagnostics**, expand **Calibration Assistant**. Run the desired tests with **Before** selected. Export a backup and keep this tab open. An export cannot be reimported.
2. With the aircraft powered off, follow the prompts on the radio. On a Pocket see **SYS → Hardware → Calibration**. Center Throttle manually when prompted for the midpoint. Sweep each axis separately with normal endpoint pressure. Include the other analog controls requested by the radio. See the [EdgeTX monochrome radio guide](https://manual.edgetx.org/bw-radios/radio-settings/hardware). Menu labels can vary by version.
3. Lower Throttle and reconnect in USB Joystick mode if needed. Verify the same physical radio, model, trims, mixes and mapping. Apply the mapping again after reconnecting.
4. Repeat with **After** selected. The result panel's **Compare** button selects the latest matching Before. Verify both times. Only later After runs matching source, browser device name, mapping, test, driven axis and metric layout are offered.
5. Differences are After minus Before, calculated before rounding. Compare center bias by magnitude. For example, −0.03 to −0.01 gives a positive delta but is closer to center. Lower jitter indicates less variation. Check both endpoints alongside coverage (delta in percentage points). Compare cross-axis peaks at similar driven spans.

**Demo on phones.** Skip the radio steps. All motion is generated locally without phone sensors. Timing can cause small differences between simulated runs. Keep the page visible until the countdown ends. During a repeat, **Previous result** remains unchanged until a new measurement finishes. Cancel discards the partial run. If an embedded browser interrupts recording, retry in Safari. Opening another browser starts a separate session.

### Validation scope

**v0.3.0-dev physical checks (40ab3ae).** The browser detected eight axes. Mode 2 matched Roll A0, Pitch A1, Throttle A2 and Yaw A3 on this profile. All four channels reached both endpoints. Manual cancellation and unplugging during capture discarded the incomplete runs. Four completed results survived reconnection. Recording required confirmation of the mapping again.

All four diagnostics were repeated after USB reconnection without recalibration. All 30 paired metrics matched at exported precision. A separate manual series used one resting baseline and five unassisted Yaw releases from each side at minimum throttle. The five-second mean offset was approximately +0.00049 in all 11 runs. Across both sessions, JSON and CSV agreed on all 126 metric rows from 19 recordings. These observations describe settled browser output on one radio. They do not establish return speed, calibration effectiveness or a tolerance for other radios.

Follow-up checks covered live chart pause and resume, 5/10/30-second windows and physical axis history exports. All 4,187 overlapping trace samples matched across eight axes. A switch from Russian to English during capture preserved all 11 prior results and added one recording. The standalone file also recorded and exported a physical measurement with browser networking disabled. The maintainer verified the preview on iPhone in Safari and the X in-app browser. The previously reported demo issue did not recur.

**v0.3.0 engineering audit.** The automated suite covers queued frames during source changes, cancellation and completion, delayed disconnect events, reconnects, English and Russian status messages, and CSV and JSON handling. Independent reference cases check all four diagnostics and signed differences using unrounded values. The formulas and file formats are unchanged. The [development plan](PLAN.md) tracks synthetic load testing and physical acceptance separately.

**v0.2.0 hardware baseline.** On one physical Pocket, all four mapped channels reached both endpoints. Eight Before recordings survived USB reconnection. The operator repeated center and jitter checks without changing calibration. All 14 comparable metrics matched at full exported precision. JSON and CSV agreed across all 60 metric rows in the ten recordings. This checks repeatability. Real calibration effectiveness, long-term drift and nonzero physical changes remain unverified. Demo and comparison were also exercised on an iPhone.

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

- `src/Landing.tsx` and `src/StickPreview.tsx` render the interactive landing page.
- `src/input.ts` reads gamepads and generates clearly separated demo signals.
- `src/useMonitor.ts` coordinates capture, connection changes, history and test timing.
- `src/analysis.ts` contains pure statistics and comparison functions.
- `src/export.ts` formats exports and triggers local downloads.
- `src/i18n.tsx` manages language selection and document metadata. `src/locales/` holds typed dictionaries per UI area. Add a language to each dictionary and register it in the provider, including error messages. Keep raw measurement identifiers independent of display labels.
- `src/Monitor.tsx`, `src/Diagnostics.tsx`, `src/Dialogs.tsx` and `src/main.tsx` implement the React interface.

## License

MIT. See [LICENSE](LICENSE) and [CHANGELOG.md](CHANGELOG.md). The build includes separate notices for React, Lucide, Inter, IBM Plex Mono and other bundled dependencies in `dist/LICENSES.txt`.
