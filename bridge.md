# Bike Display: bridge log

## 29 Dec 2026: redesign to the "Performance Pro" mockup
**Decisions**
- Dark theme only (the old light mode is gone), to match the mockup.
- Every earlier feature stays: metcons, FTP test, targets, heart rate, calibration, big screen, saved workouts.
- Results show watts, RPM and calories as three separate graphs. On one shared axis RPM would be nearly flat.
- Demo sessions are saved but never count as records.
- Existing browser data (`bd-s`, `bd-w`, `bd-l`, `bd-h`, `bd-mc`) still loads. New key: `bd-live`, the ride or workout in progress.

**Changes**
- `index.html` holds everything (layout, styles, code), as before. A separate `app.js` was tried and dropped: opening `index.html` on its own left every button dead.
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

## 29 Dec 2026 (later): EMOM and My workouts
**Decisions**
- EMOM is a third metcon format. Round length is adjustable (0:15 to 10:00), and each round is either the next movement in turn or the whole list.
- In "one movement" mode nobody has to tap Done on rep movements; the next round starts by itself. The score only judges bike targets, because reps can't be measured.
- All saved workouts sit in one "My workouts" tab. Saved intervals moved there from the Intervals tab.
**Changes**
- Metcons can be named and saved (new key `bd-ml`, same browser storage as saved intervals in `bd-l`). Saving under the same name replaces it; deleting has Undo.
- Resuming an interrupted metcon uses the workout as it was started, even if the set-up was edited since.
**State of the live site:** only `index.html` had been uploaded (7d2781f). Still to upload: `sw.js`, `manifest.json`, both icons and the three `.woff2` fonts.
**Next steps:** upload all files; try an EMOM on the real bike. Saved workouts live only in that browser, so a backup/export could be worth adding.

## 29 Dec 2026, 14:15: mobile not updating
Cause: the latest version was uploaded as `index_1.html` (48dfd25), a browser-added download name. The live `index.html` is still the version before EMOM. Fix: upload it named exactly `index.html`, delete `index_1.html`, and upload the still-missing `sw.js`, `manifest.json`, icons and fonts.

## 29 Dec 2026, version 6: clock only, heart rate zones
**Live site had gone backwards:** the 14:47 upload (8f08f79) came from an old extracted folder (4175a6d), so EMOM and My workouts were lost from the live site. Version 6 restores them. `app.js` in the repo is a leftover and can be deleted.
**Decisions**
- Metcon has "Movements: Use my list / Clock only", for AMRAP, EMOM and For time. The list is kept when switching.
- Zones are percentages of maximum heart rate (50/60/70/80/90). The maximum is typed in or estimated as 208 - 0.7 x age; only the maximum is stored, not the age.
- Pace advice is given as RPM, so it doesn't depend on the watts calibration. The suggested RPM holds for 20 seconds between changes because heart rate lags effort.
- Each version now has a number (`VER` in `index.html`, shown in Settings) and the zip holds a matching folder. Bump `VER` every release.
**Storage:** new keys `bd-z` (zone set-up) and `bd-zl` (saved zone workouts); `mx` in `bd-s`.
**Tested** with a simulated rider following the advice, three fitness levels: all settled in zone 2. Not tested with a real strap.
**Next steps:** upload version 6; calibrate when possible; try zones with the real strap.
