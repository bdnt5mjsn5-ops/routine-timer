# Routine Timer architecture

## Stack and deployment

The app uses HTML, CSS, native browser ES modules and a service worker. This keeps the runtime dependency-free, with no framework, CDN, analytics, backend or accounts. Node.js 22+ versions the root service worker and stages a matching static copy for automated browser testing. Node’s built-in test runner covers the timer and storage. Playwright is a development-only dependency for production browser checks.

GitHub Pages serves the checked-in root assets from `main` in branch deployment mode. The root `.nojekyll` marker serves those assets as static files. The build injects a content hash and a list of required assets into the generated root `sw.js` and stages matching production files in `dist/` for testing. All URLs are relative to the app. The manifest, app shell, icons, styles and JavaScript are cached as one release. The service worker must cache that release successfully before activating. Updates wait for old clients to close. The worker then removes only old caches belonging to this app scope and leaves local data alone. After Pages is enabled, pushes to `main` trigger GitHub’s branch deployment.

## Modules

| Module | Responsibility |
| --- | --- |
| `model.js` | Defaults, limits, validation, duration formatting, and editable models |
| `engine.js` | Deterministic countdown phases, monotonic elapsed time, commands, and events |
| `storage.js` | Versioned local data, normalized saved models, checkpoint validation and paused recovery |
| `feedback.js` | Built-in Web Audio tones, browser speech, vibration, and wake lock |
| `views.js`, `components.js`, `sheets.js` | Interface rendering, accessible controls, reusable fields and dialogs |
| `interactions.js` | Duration wheels, pointer and keyboard reordering, and form reading |
| `main.js` | Screen and sheet orchestration, active-session guard, persistence, and lifecycle events |
| `styles.css` | Light theme, safe areas, responsive layout, motion and routine color |

## Local data

One versioned `routine-timer:data` document in `localStorage` contains ordered routines, timer settings and favorite durations, the interface haptics preference, and one optional active checkpoint. A routine has its own settings and a flat list of activities with an ID, name, duration and notes. The entire plan uses the routine’s settings and color. A favorite duration stores seconds only.

A checkpoint includes the working activity plan, current activity and phase, remaining time, elapsed active time, completed activity indices, and the original routine identity. The checkpoint stores the flat plan and preserves session-only activity edits. It is written at start, approximately once per second while running, on phase/control changes, and when the page becomes hidden or exits. A sudden termination can lose up to the latest checkpoint interval if the browser has not delivered the lifecycle event. Restoration validates the data, forces it to paused, and acquires the browser’s named Web Lock where available. The lock prevents a second same-origin tab from running a concurrent session. Storage events coordinate tabs on browsers without Web Locks, where simultaneous cross-tab starts can race.

Completion and early ending clear the checkpoint. The routine completion summary stays in memory until Done or Repeat. Storage is bounded by browser quota and may be cleared or evicted. The app reports write failures and can continue in the current page with volatile data. An unreadable or newer schema leaves the raw document intact. Separate browser or installed-app storage partitions keep separate data.

### Schema 3 migration

The first load upgrades schema 1 or 2 through a single rewrite of the same key. Saved activity groups are unwrapped in order. Each child is kept once at the group’s original position. Migration retains routine identity and favorites, activity names, notes and durations, timer favorites, haptics and supported routine alert settings. Normalization drops retired fields, including category and history data when upgrading directly from schema 1.

A legacy checkpoint is restored paused. An in-progress countdown keeps its remaining time, original duration and elapsed time. For expanded plans, migration keeps the current occurrence, retains earlier distinct activity IDs for navigation, and removes future occurrences already encountered before the checkpoint. For each still-pending activity it keeps the first upcoming occurrence and any session-only edits to that occurrence. A checkpoint awaiting manual confirmation becomes a paused transition. On Resume it applies the routine delay if an unvisited activity remains, or finishes when none remains. It does not replay the previous activity’s alert. A previously repeating standalone timer finishes the current countdown. A preparation checkpoint keeps its already-running countdown, while starting or restarting a routine uses the new five-second duration.

## Timing and product decisions

- The timer subtracts observed deltas from `performance.now()`. Callback frequency and wave animation have no bearing on countdown accuracy. Late foreground callbacks carry their remaining delta through automatic activities. Obsolete spoken cues are dropped and multiple crossed boundaries produce at most one audible alert per callback.
- While closed or hidden, the app does not calculate elapsed time from the wall clock. An interruption stops feedback, checkpoints, pauses, and releases the screen wake lock. Recovery requires Resume or End. Screen wake lock is requested on a visible start or resume and released on pause, completion or end.
- Preparation lasts five seconds at each start or Restart routine. Activities advance automatically with the routine’s delay between them. The final activity goes straight to completion. Estimated time remaining includes countdowns and delays. Quick and precise time adjustments apply to activities and transitions. Navigation can deliberately skip preparation.
- Skip, jump, and restart preserve time already spent. Skips take effect immediately and bypass associated delays. The completed count tracks activity indices whose countdown reached zero. Restart routine clears that count, keeps elapsed time and retains temporary edits. Repeat from the completion screen starts a new session from the saved routine. An early end returns to the library.
- The Up next card shows the first activity during preparation and the next activity during a transition. Temporary edits change one upcoming activity in the checkpoint. Dragging reorders activities within a saved routine draft.
- Duration wheels support up to 99h 59m 59s. Activities and standalone runs require at least one second. The routine limit is 1,200 activities. A standalone favorite uses the current settings for a single countdown. Restart restores the original duration and keeps elapsed time. An adjustment changes remaining time only. Reducing to zero completes a running countdown or waits for explicit resume if paused.
- New routines default to a chime, with speech and vibration off. Standalone setup starts at five minutes. With speech enabled, the only remaining-time cue is at five seconds. The cue can be combined with a start announcement when the countdown starts at five seconds. The voice picker prefers a matching local device voice by default. Named voices may depend on connectivity. Silent mode suppresses playback sound, speech and vibration.
- The app’s countdown alerts run in the foreground. Reliable lock-screen, background execution and alerts, media compatibility, and device interruption behavior are outside the initial guarantee.
