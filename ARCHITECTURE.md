# Routine Timer architecture

## Stack and deployment

The app uses HTML, CSS, native browser ES modules and a service worker. This keeps the runtime dependency-free, with no framework, CDN, analytics, backend or accounts. Node.js 22+ versions the root service worker and stages a matching static copy for automated browser testing. Node’s built-in test runner covers the timer and storage. Playwright is a development-only dependency for production browser checks.

GitHub Pages serves the checked-in root assets from `main` in branch deployment mode. The root `.nojekyll` marker serves those assets as static files. The build injects a content hash and a list of required assets into the generated root `sw.js` and stages matching production files in `dist/` for testing. All URLs are relative to the app. The manifest, app shell, icons, styles and JavaScript are cached as one release. The service worker must cache that release successfully before activating. Updates wait for old clients to close. The worker then removes only old caches belonging to this app scope and leaves local data alone. After Pages is enabled, pushes to `main` trigger GitHub’s branch deployment.

## Modules

| Module | Responsibility |
| --- | --- |
| `model.js` | Defaults, limits, validation, duration formatting, editable models and repeat expansion |
| `engine.js` | Deterministic countdown phases, monotonic elapsed time, commands, events and history snapshots |
| `storage.js` | Versioned local data, normalized saved models, checkpoint validation and paused recovery |
| `feedback.js` | Built-in Web Audio tones, browser speech, vibration, wake lock and notification permissions |
| `views.js`, `components.js`, `sheets.js` | Interface rendering, accessible controls, reusable fields and dialogs |
| `interactions.js` | Duration wheels, pointer and keyboard reordering, and form reading |
| `main.js` | Screen and sheet orchestration, active-session guard, persistence, and lifecycle events |
| `styles.css` | Light theme, safe areas, responsive layout, motion and activity color |

## Local data

One versioned `routine-timer:data` document in `localStorage` contains ordered routines and categories, timer settings and favorite durations, the interface haptics preference, immutable history entries, and one optional active checkpoint. A routine has its own settings and a list of activities or one-level repeat groups. Activities carry optional overrides. A category is attached by ID. A favorite duration stores seconds only.

A checkpoint includes the working activity plan, current occurrence and phase, remaining time, elapsed active time, completed occurrence indices, and the original routine identity. The checkpoint stores repeated plan entries once and preserves occurrence-specific changes. It is written at start, approximately once per second while running, on phase/control changes, and when the page becomes hidden or exits. A sudden termination can lose up to the latest checkpoint interval if the browser has not delivered the lifecycle event. Restoration validates the data, forces it to paused, and acquires the browser’s named Web Lock where available. The lock prevents a second same-origin tab from running a concurrent session. Storage events coordinate tabs on browsers without Web Locks, where simultaneous cross-tab starts can race.

Completion or early ending appends an immutable history snapshot and removes the checkpoint in one local storage write. The session ID prevents duplicate history records. Standalone timers remove their checkpoint without adding history. Invalid records are validated on read. An unreadable or newer schema leaves the raw document intact. Storage is bounded by browser quota and may be cleared or evicted. The app reports write failures and can continue in the current page with volatile data. There is no data transfer between Safari, an installed web app or another browser if the platform gives them separate storage.

## Timing and product decisions

- The timer subtracts observed deltas from `performance.now()`. Callback frequency and wave animation have no bearing on countdown accuracy. Late foreground callbacks carry their remaining delta through automatic activities. Obsolete spoken cues are dropped and multiple crossed boundaries produce at most one audible alert per callback.
- While closed or hidden, the app does not calculate elapsed time from the wall clock. A foreground interruption stops feedback, checkpoints, pauses, and releases the screen wake lock. Recovery requires Resume or End even in a manual transition. Screen wake lock is requested on a visible start or resume and is released on pause, completion or end.
- Preparation happens once per start or Restart routine, before the first activity. Transition settings belong to the outgoing activity, including between group passes and routine rounds. There is no transition after the last activity. In manual mode, confirmation starts the configured transition clock. Manual wait is active time unless paused. Estimated total remaining includes countdowns and configured delays and omits future manual waiting.
- Skip, jump, and restart preserve time already spent. Skips take effect immediately and bypass associated transition delays. The completed count tracks occurrences whose countdown reached zero, counting each once during the current pass through the routine. Restart routine clears that count, keeps actual accumulated time, and retains temporary session edits. A session completes when its final activity reaches zero, including after skips. Repeat from the completion screen starts a fresh session from the original saved routine. An early end records the session and returns to the library.
- The main screen shows the first activity during preparation as Up next and shows the next activity during a transition. Temporary edits target a single upcoming occurrence and are saved in the session checkpoint only. Dragging reorders siblings within their current routine or group.
- Duration wheels support up to 99h 59m 59s. Activities and standalone runs require at least one second. Preparation and transitions default to zero. Repeat counts are 1–99, with a maximum of 1,200 activity occurrences per routine to bound plan size. A standalone favorite uses the current settings. A standalone restart resets the current countdown to its original duration while keeping repeat count and elapsed time. An adjustment changes remaining time without changing original duration. Reducing to zero completes the countdown while running or on explicit resume if paused.
- New routine defaults use automatic progression, one round, a chime, and optional speech and vibration off. The standalone timer starts with five minutes selected and repeats off. The default enabled speech cue selections are 10, 3, 2, and 1 seconds. Preparation uses routine speech settings. Activities and transitions use applicable activity overrides. The voice picker uses reported device voices and prefers locally installed voices for the default. Named voices may depend on connectivity. Silent mode suppresses playback sound, speech and vibration.
- Notification settings reflect browser permission and explain how to change it. The app’s countdown alerts run in the foreground. Reliable lock-screen, background execution and alerts, media compatibility, and device interruption behavior are outside the initial guarantee.
