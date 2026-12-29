# Bike Display: bridge log

## 29 Dec 2026: redesign to the "Performance Pro" mockup
**Decisions**
- Dark theme only (the old light mode is gone), to match the mockup.
- Every earlier feature stays: metcons, FTP test, targets, heart rate, calibration, big screen, saved workouts.
- Results show watts, RPM and calories as three separate graphs. On one shared axis RPM would be nearly flat.
- Demo sessions are saved but never count as records.
- Existing browser data (`bd-s`, `bd-w`, `bd-l`, `bd-h`, `bd-mc`) still loads. New key: `bd-live`, the ride or workout in progress.

**Changes**
- `index.html` holds layout and styles; the code moved to `app.js`.
- New: Monitor gauge and live graph, results screen, records, Settings tab, 30/90, time trial and calorie templates, resume after a refresh, sensor auto-reconnect, countdown beeps.
- Timers use real elapsed time instead of counting ticks, so they don't run slow when the browser throttles the page.
- Added `manifest.json` and both icons. They were referenced but missing, which stopped installing and offline use.
- `sw.js` cache is now `bike-v4`. Bump it when the file list changes.
- Barlow Semi Condensed font files added (SIL Open Font Licence, see `barlow-LICENSE.txt`).

**Tested** in Chromium with a simulated sensor at 320 to 1280 px wide. Not yet tested with the real bike sensor or heart rate strap.

**Old vs new check:** ran the original (`ab0f8ac`) and the redesign through the same steps with the same simulated pedalling and saved data. Two losses were found and restored: the minimum RPM shown during an interval, and the chosen main reading on the metcon screen. FTP and metcon scores are back in the history list.

**Next steps**
- [ ] Publish to GitHub Pages (this session had no push access)
- [ ] Try it on the real bike: connect, walk out of range and back, run a 30/90
- [ ] Decide whether to delete `bike_display.html`, an older copy of the app (left untouched)
- [ ] Optional: sync between devices (Phase 4 in the mockup, not built)
