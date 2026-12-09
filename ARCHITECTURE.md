# Routine Timer architecture

## Stack and deployment

The app uses HTML, CSS, native browser ES modules and a service worker. This keeps the runtime dependency-free, with no framework, CDN, analytics, backend or accounts. Node.js 22+ versions the root service worker and stages a matching static copy for automated browser testing. Node’s built-in test runner covers the timer and storage. Playwright is a development-only dependency for production browser checks.

GitHub Pages serves the checked-in root assets from `main` in branch deployment mode. The root `.nojekyll` marker serves those assets as static files. The build injects a content hash and a list of required assets into the generated root `sw.js` and stages matching production files in `dist/` for testing. All URLs are relative to the app. The manifest, app shell, icons, styles, JavaScript, bundled MP3 files and font assets are cached as one release. The service worker must cache that release successfully before activating. Updates wait for old clients to close. The worker then removes only old caches belonging to this app scope and leaves local data alone. After Pages is enabled, pushes to `main` trigger GitHub’s branch deployment.

## Modules

| Module | Responsibility |
| --- | --- |
| `model.js` | Defaults, limits, validation, duration formatting, and editable models |
| `engine.js` | Deterministic countdown phases, monotonic elapsed time, commands, and events |
| `storage.js` | Versioned local data, normalized saved models, checkpoint validation and paused recovery |
| `audio.js` | Gesture activation, reusable media element, Web Audio fallback and local speech coordination |
| `feedback.js` | Timing event selection, alert playlists, vibration and wake lock |
| `views.js`, `components.js`, `sheets.js` | Interface rendering, accessible controls, reusable fields and dialogs |
| `interactions.js` | Duration wheels, pointer and keyboard reordering, and form reading |
| `main.js` | Screen and sheet orchestration, active-session guard, persistence, and lifecycle events |
| `styles.css` | Shared design tokens, local font registration, light components, safe areas, responsive layout, motion and per-routine color |

## Styling and font assets

`styles.css` centralizes palette, gradient, spacing, type, radius and elevation tokens. The view emits the validated saved accent and a dark-appearance flag based on WCAG relative luminance. CSS uses white on dark routine cards and Ink over bounded sRGB tints on lighter cards. Liquid uses a separate light ramp so the text color stays stable as it drains. The editor lists the new presets and the current legacy selection where applicable. The model retains old color keys alongside new choices, using the same storage schema. Countdown type scales with the liquid panel, and the duration wheel keeps the 42 px row interval used by the interaction code.

`fonts/` contains four normal variable WOFF2 subsets of Plus Jakarta Sans, covering Latin, Latin Extended, Vietnamese and Cyrillic Extended. Their local Unicode-ranged CSS declarations let the browser select subsets or use system fallback for other scripts. The font files and license ship in the repository root and are versioned with the offline app shell. Source files are from [Tokotype’s Plus Jakarta Sans project](https://github.com/tokotype/PlusJakartaSans) via [Fontsource Variable 5.3.0](https://www.npmjs.com/package/@fontsource-variable/plus-jakarta-sans/v/5.3.0) under the [SIL Open Font License 1.1](fonts/OFL-1.1.txt).

## Local data

One versioned `routine-timer:data` document in `localStorage` contains ordered routines, timer settings and favorite durations, the interface haptics preference, and one optional active checkpoint. A routine has its own settings and a flat list of activities with an ID, name, duration and notes. The entire plan uses the routine’s settings and color. A favorite duration stores seconds only.

A checkpoint includes the working activity plan, current activity and phase, remaining time, elapsed active time, completed activity indices, and the original routine identity. The checkpoint stores the flat plan and preserves session-only activity edits. It is written at start, approximately once per second while running, on phase/control changes, and when the page becomes hidden or exits. A sudden termination can lose up to the latest checkpoint interval if the browser has not delivered the lifecycle event. Restoration validates the data, forces it to paused, and acquires the browser’s named Web Lock where available. The lock prevents a second same-origin tab from running a concurrent session. Storage events coordinate tabs on browsers without Web Locks, where simultaneous cross-tab starts can race.

Completion and early ending clear the checkpoint. The routine completion summary stays in memory until Done or Repeat. Storage is bounded by browser quota and may be cleared or evicted. The app reports write failures and can continue in the current page with volatile data. An unreadable or newer schema leaves the raw document intact. Separate browser or installed-app storage partitions keep separate data.

### Schema migration

The first load migrates schemas 1–3 to schema 4 with one rewrite of the same key. For schemas 1 and 2, it also normalizes the older activity plans. Saved activity groups are unwrapped in order. Each child is kept once at the group’s original position. Migration retains routine identity and favorites, activity names, notes and durations, timer favorites, haptics and supported routine alert settings. Normalization drops retired fields, including category and history data when upgrading directly from schema 1.

A legacy checkpoint is restored paused. An in-progress countdown keeps its remaining time, original duration and elapsed time. For expanded plans, migration keeps the current occurrence, retains earlier distinct activity IDs for navigation, and removes future occurrences already encountered before the checkpoint. For each still-pending activity it keeps the first upcoming occurrence and any session-only edits to that occurrence. A checkpoint awaiting manual confirmation becomes a paused transition. On Resume it applies the routine delay if an unvisited activity remains, or finishes when none remains. It does not replay the previous activity’s alert. A previously repeating standalone timer finishes the current countdown. A preparation checkpoint keeps its already-running countdown, while starting or restarting a routine uses the new five-second duration.

Schema 4 maps the old Silent Mode boolean to Enable sounds, with the opposite value. Existing vibration choices stay independent, so an old silent routine with vibration enabled can now vibrate. Speech and per-event choices are retained. Bloom maps to Zen, None stays None, and unknown sound IDs use Chime. A legacy nonempty voice URI becomes a preference for Device voice, usable only if reported local. The bundled Female — Calm voice covers an empty selection or missing/failing local speech. Standard data validation also applies to paused checkpoints, without dispatching any audio on recovery.

## Timing and product decisions

- The timer subtracts observed deltas from `performance.now()`. Callback frequency and wave animation have no bearing on countdown accuracy. Late foreground callbacks carry their remaining delta through automatic activities. Obsolete spoken cues are dropped and multiple crossed boundaries produce at most one audible alert per callback.
- While closed or hidden, the app does not calculate elapsed time from the wall clock. An interruption stops feedback, checkpoints, pauses, and releases the screen wake lock. Recovery requires Resume or End. Screen wake lock is requested on a visible start or resume and released on pause, completion or end.
- Preparation lasts five seconds at each start or Restart routine. Activities advance automatically with the routine’s delay between them. The final activity goes straight to completion. Estimated time remaining includes countdowns and delays. Quick and precise time adjustments apply to activities and transitions. Navigation can deliberately skip preparation.
- Skip, jump, and restart preserve time already spent. Skips take effect immediately and bypass associated delays. The completed count tracks activity indices whose countdown reached zero. Restart routine clears that count, keeps elapsed time and retains temporary edits. Repeat from the completion screen starts a new session from the saved routine. An early end returns to the library.
- The Up next card shows the first activity during preparation and the next activity during a transition. Temporary edits change one upcoming activity in the checkpoint. Dragging reorders activities within a saved routine draft.
- Duration wheels support up to 99h 59m 59s. Activities and standalone runs require at least one second. The routine limit is 1,200 activities. A standalone favorite uses the current settings for a single countdown. Restart restores the original duration and keeps elapsed time. An adjustment changes remaining time only. Reducing to zero completes a running countdown or waits for explicit resume if paused.
- New routine defaults enable sounds, speech, activity starts, routine completion and vibration with Chime and Female — Calm. Standalone setup starts at five minutes. A routine issues the five-second cue once per phase. When a phase starts at five seconds the cue may share its start phrase.
- The app’s countdown alerts run in the foreground. Reliable lock-screen, background execution and alerts, media compatibility, and device interruption behavior are outside the initial guarantee.


## Foreground audio

### Confirmed defects and platform questions

The old player depended on a running AudioContext each time it scheduled tones. If the context was suspended or interrupted at the boundary, the alert was dropped. Resume failures and a blocked sound preview had no user status. Speech used whatever voice list happened to be available, could fall back to a nonlocal default, and lacked start, error and timeout handling. Every utterance cancelled the preceding one, and sounds and speech were independent and could overlap. Those are confirmed code defects. The symptoms' exact causes on the owner's iPhone, including audio routing under Silent Mode or Focus and gesture differences between Safari and the installed app, remain device questions. The old implementation generated its tones in memory, so a missing tone file or broken tone URL could not explain its original failures.

### Media engine

A single reusable HTMLAudioElement plays MP3s for previews and execution. Start and Resume begin a quiet, finite activation clip in the click handler when audio is enabled. Previews play their first clip or utterance directly in the click handler. Browser autoplay grants can be per element, so clips update that element's source. Where the Audio Session API is implemented the app requests the `playback` category. Where unsupported it uses the browser's normal media routing. It changes neither volume nor output device. Web Audio is primed during explicit gestures as a fallback. If a media clip fails before it starts, the fallback can resume the AudioContext and decode the same cached asset within a bounded time. A started but interrupted clip is not repeated.

One cancellable job handles a boundary alert followed by the current speech clip. A new job, phase change, pause, end, or backgrounding eliminates stale playback. Closing a preview sheet stops its preview. Timing uses the independent monotonic countdown and never waits for audio. The player bounds media and speech start/finish waits and reports unresolved playback failures in the interface and developer console. Diagnostics record the operation and error code in memory only, without activity names or persistent logs.

The four bundled voices use the same speaker for all fixed phrases. Device voice discovers local voices on load and refreshes when the browser reports a voice change. Synthesis explicitly selects a voice with `localService === true`; only that path receives a custom name. Its error or start timeout triggers a generic recording if speech did not start. An interrupted utterance that already started is cancelled rather than spoken again. Device synthesizer availability and routing remain OS-dependent.

Every MP3 is precached with the build and addressed relative to the app module, so GitHub Pages and offline reloads use the same assets. The worker answers single-byte-range requests from cached full files. See [audio asset sources and licenses](AUDIO_ASSETS.md).

The requested playback category is intended for foreground media. iPhone Silent Mode and Focus, and whether this player pauses or ducks other media, require physical-device verification. Locked-screen and background timing and music/podcast compatibility remain deferred.

[WebKit media gesture guidance](https://webkit.org/blog/7734/auto-play-policy-changes-for-macos/) · [Audio Session specification](https://www.w3.org/TR/audio-session/) · [Local speech voice semantics](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
