# StickLab development plan

## v0.3.0 · local candidate

- [x] Establish a clean v0.2.0 baseline (53 tests and production build). Review product feedback.
- [x] Add shared EN/RU resources, a persistent local preference and accessible switches on both entry points. Keep data keys, URLs and export formats stable.
- [x] Localize the monitor, dialogs, measurement guidance, comparison, statuses and errors without restarting a session.
- [x] Emphasize Before/After in the hero, place connection requirements by Launch, keep one synthetic monitor and allow an optional verified Pocket clip.
- [x] Verify the local Pages build in Edge at 20 widths (320–1440 CSS pixels). Exercise both languages, keyboard, demo comparison, JSON/CSV results and trace downloads, offline HTML and simulated input loss/recovery.

### Engineering audit

- [x] Reproduce and cover frame ordering at source change, manual cancellation and completion. Check reconnects across slots, ambiguous names, delayed events and missing axes.
- [x] Check statistics and deltas against independent reference data. Preserve measurement formulas and the export schema.
- [x] Verify translated status changes, device names, CSV escaping and JSON round trips. Check dependency advisories and static assets.
- [x] Avoid rendering unchanged comparisons on each live frame. For 100 stored runs, a controlled 20-frame check reduced time-formatting calls from 6,040 to 40.
- [x] Complete a 30-minute synthetic Edge run with five reconnects on the audit build. One interval exceeded 500 ms. The cause was undetermined. Keep the active measurement gap safeguard.
- [x] Repeat the 30-minute run on the final standalone build. All five simulated reconnects succeeded. Edge recorded 258,573 Gamepad API calls, 51,775 chart draws and no page or console errors. The longest observed gap was 121 ms. The final 30-second trace contained 4,320 ordered samples with eight finite axis values each.

### Physical acceptance pending

- [ ] Check both languages on iPhone Safari and in the X browser, including touch interaction, reload and downloads.
- [ ] Confirm physical Pocket AETR and endpoints, validate all four test types, reconnect during a run and confirm the mapping again. Verify export and comparison against the same session.
- [ ] Before any recalibration, record resting Yaw and ten unassisted releases from each side manually. Compare the spread. No automatic calibration or new return test in this version.

## v0.2.0 history

## Already in v0.1.0

- [x] Read-only monitoring, manual mapping, four diagnostics, Before and After capture, compatible comparison and export.
- [x] Separate synthetic and gamepad histories. Reconfirm mapping after reconnect.

## December 23 · local implementation

- [x] Reproduce mobile report movement, reserve progress space and stabilize readings and controls.
- [x] Explain simulated data, recording, previous results, cancellation and retry.
- [x] Guide manual EdgeTX calibration in Diagnostics, track the selected test and open its matching baseline. Explain delta signs and metric limits.
- [x] Add regression coverage for all synthetic tests without gamepad access, interruption, repeat, reconnect and comparison.

## Acceptance review · December 26, 2026

- [ ] iPhone Safari and X in-app browser, separately. Record iOS version, browser and viewport. Run Center twice, cancel midway, retry, hide the page during a run, then repeat After and compare. Check for stable layout, new completion time, no partial result and no motion permission prompt. Record through completion if a problem recurs.
- [x] iPhone demo and Before/After comparison reported successful. Separate Safari and X coverage remains undocumented.
- [x] Physical Pocket with AETR. Checked both endpoints and directions, all four diagnostic types, USB reconnect and retention of eight Before records. The operator attributed the isolated throttle discrepancy to hand movement.
- [x] Repeated center and jitter after reconnect. All 14 deltas were zero. Verified all 60 rows of the ten-record export in JSON and CSV.
- [ ] Optional follow-up with an operator already planning calibration. Check nonzero physical differences, range and cross-axis After pairs. The repeatability session involved no calibration.
- [x] Release approved for v0.2.0 with type checking, tests and both builds required before push.

The short user recording ends during capture. Layout shifts were reproduced and fixed. A failure to finish remains unconfirmed.

## Landing page

- [x] Local responsive preview, direct app and demo entry, reduced motion and synthetic interactive stick traces.
- [x] Check navigation and layout at 1440, 1280, 390 and 375 CSS pixels in Edge.
- [x] The operator tested the preview on an iPhone and approved the design for production.
