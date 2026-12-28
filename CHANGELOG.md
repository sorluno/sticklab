# Changelog

## 0.3.0 (pending publication)

- Added English and Russian to the landing page, tool and offline HTML. Language switches preserve the current session. Only the language preference persists across visits.
- Highlighted Before/After and radio connection requirements on the first screen. Kept one interactive synthetic monitor and replaced the illustrative improvement with two equivalent synthetic runs.
- Added keyboard controls for the landing sticks and signal history. Improved narrow-screen comparisons and distinguished demo instructions from manual calibration in EdgeTX.
- Preserved the measurement algorithms, axis identifiers, entry URLs and JSON/CSV formats.

### Hardware validation

- Verified Mode 2, AETR, cancellation, physical USB reconnection and mapping confirmation on one RadioMaster Pocket. All 30 Before/After metrics matched across reconnection without recalibration.
- Checked 19 recordings against 126 CSV metric rows. The manual Yaw series found no difference in settled mean offset between five releases from each side.
- Verified physical history exports, chart pause and resume, switching languages during capture and offline recording. The maintainer tested the preview in Safari and X on iPhone without reproducing the reported demo issue.

### Engineering audit

- Stop queued animation frames from writing to a new source's history, saving a canceled recording or saving the same result twice.
- Ignore delayed disconnects from a different device in a reused slot. Handle missing axes on disconnect and filter invalid controller names and indices.
- Reset stale history after a pause without canceling a new test before its first sample. A gap over 500 ms during recording still cancels the test.
- Keep the tab title, API errors, reconnection notices and cancellation status consistent with the current input in both languages.
- Avoid rebuilding the comparison view for every live frame. Added independent measurement fixtures, export safety checks and optional browser and load tests.

## 0.2.0 - 2026-12-26

- Added an English landing page with interactive stick previews, seven feature examples and direct app and demo links. Standalone HTML still opens the monitor.

- Added Calibration Assistant with manual EdgeTX steps, matching Before selection and metric interpretation.
- Suggest AETR for RadioMaster Pocket while keeping manual assignments and reconnect confirmation.
- Stabilized mobile readings and progress controls. Identify previous results during repeat tests and clarify synthetic input.
### Verification and limits

- Verified physical Pocket reconnect and repeat measurements without recalibration. Checked all ten records in JSON and CSV.
- The operator checked the landing page, demo and comparison on iPhone. Separate Safari and X in-app browser coverage remains undocumented.
- Measurements describe browser output. StickLab cannot diagnose the cause of a fault, measure USB polling rate or calibrate the radio.

## 0.1.0 - 2026-12-18

First public release. This version runs locally and reads browser gamepad axes without writing to the controller.

### Added

- Live axis monitor, manual Roll, Pitch, Yaw and Throttle assignments, stick modes 1–4 and interactive Canvas history.
- Guided checks for settled center offset, jitter, full range and cross-axis movement. The center test excludes Throttle.
- Before and After measurements with signed differences and coverage changes in percentage points.
- Local JSON and CSV downloads for test summaries and rolling input history.
- Clearly labeled synthetic demo data and separate gamepad and demo sessions.
- Static site and standalone HTML builds with bundled fonts and license notices.
- GitHub Actions checks for pull requests and automatic GitHub Pages deployment from main.

### Fixed during release testing

- Labeled the Mode 2 axes explicitly and added per-channel display reversal for the stick markers. Verified all four directions on a RadioMaster Pocket with AETR mapping.
- Cleared stale readings on disconnect and canceled interrupted captures. Reconnected devices require mapping confirmation.
- Rejected malformed input, missing axes, invalid timing and out-of-range values before they could produce misleading measurements.
- Prevented mixed-source exports and comparisons with mismatched metrics or an earlier After run.
- Excluded local recordings from the source distribution and restricted access through the development server.

### Verification and limits

- Checked one RadioMaster Pocket running EdgeTX in USB Joystick mode, including manual AETR mapping and physical USB reconnection.
- Browser samples cannot establish a hardware fault, its cause, physical latency or USB polling rate. See [measurement limitations](README.md#interpretation-and-limitations).
- Completed measurements remain in the current tab until it is reloaded or closed. Export them before leaving.
