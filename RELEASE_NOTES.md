# StickLab v0.3.0

Switch between English and Russian while testing your FPV or RC radio. StickLab keeps your current recording, axis mapping and results in the open tab. Your language choice is saved locally when browser storage is available.

## What changed

- The landing page explains Before/After comparisons and USB requirements before you connect. Try Demo uses clearly marked synthetic data.
- Keyboard controls make the landing sticks and paused signal history easier to explore. Comparison tables fit narrower screens.
- Canceling a test or changing sources stops pending frames from saving stale or duplicate results. After a USB interruption, check and confirm the mapping before recording again.
- The standalone HTML works offline. Existing launch links, diagnostic formulas, axis identifiers and JSON/CSV formats are unchanged.

## Validation and limits

One RadioMaster Pocket running EdgeTX was tested on Windows. The eight paired diagnostic recordings matched across USB reconnection without recalibration. Five manual Yaw releases from each side showed the same settled mean on this radio. These checks do not establish calibration effectiveness, mechanical return speed or USB polling rate.

The maintainer tested the preview in Safari and the X browser on iPhone. The reported demo issue did not recur. Its original cause remains unknown.

StickLab reads browser inputs and never changes radio settings. Export results before closing or reloading the tab. For hardware testing, use a browser that exposes the radio through the Gamepad API.
