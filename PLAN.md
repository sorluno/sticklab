# StickLab development plan

Scope for the local development build. Public baseline v0.1.0.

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
- [ ] Review any failures, rerun typecheck, tests and both builds on the final revision. Publish only with explicit approval.

The short user recording ends during capture. Layout shifts were reproduced and fixed. A failure to finish remains unconfirmed.

## Landing page

- [x] Local responsive preview, direct app and demo entry, reduced motion and synthetic interactive stick traces.
- [x] Check navigation and layout at 1440, 1280, 390 and 375 CSS pixels in Edge.
- [ ] Obtain design approval before publishing. Retest the final site on physical mobile hardware.
