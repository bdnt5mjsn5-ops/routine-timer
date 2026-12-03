# Routine Timer testing

## Commands and acceptance thresholds

Run `npm test` for deterministic engine and storage checks and `npm run build` to refresh the root service worker. Run `npm run test:browser` for Chromium checks of the production build at `/routine-timer/`. Use `CHROMIUM_PATH=/usr/bin/chromium` for the Cloud environment’s browser.

Engine tests require exact millisecond results for scripted monotonic timestamps. The UI rounds remaining time up and elapsed time down to whole seconds. On physical devices, compare a foreground five-minute countdown with a separate time source. Expect one second or less of display difference at the finish. Allow one second of checkpoint granularity after sudden termination.

## Recorded results for Feedback Round 02

- The production build packaged 16 offline assets with a content-versioned service worker. The 18 files in the staged production package matched the checked-in root site files byte-for-byte.
- `npm test` passed 16 tests covering fixed preparation, single-pass execution, automatic transitions, manual playback controls, exact timing, spoken cues, migration from schemas 1 and 2, and recovery from legacy activity, preparation, transition and standalone timer checkpoints.
- The Chromium suite passed five integration scenarios covering direct routine settings, the two-tab navigation and gear, activity editing and reordering, offline migration and paused recovery, temporary edits, completion, standalone controls, cross-tab session ownership and service-worker update waiting. Wake lock and speech were tested with stubs.
- Reviewed mobile Chromium screenshots of the library, activity editor and direct routine settings. The 320 px recovery check verifies that long activity names and notes fit without horizontal page overflow. Physical device testing for this release remains pending.

## Requirements coverage

| Area | Acceptance check |
| --- | --- |
| Routine library and editing | The options menu begins with Routine Settings. Saving there changes the selected routine directly. The editor supports creating, editing, deleting, duplicating and reordering a single activity list. Sorting and favorites still work. |
| Routine playback | Five-second preparation, one pass, automatic advancement and the configured transition delay. Activities use routine color and alert settings. Previous, Next, Jump, pause, resume, restart and session-only edits remain available. Completion clears the checkpoint. |
| Speech | Five seconds is the only remaining-time cue. Enabled speech can announce an activity’s name and duration and routine completion. Silent mode suppresses feedback. |
| Standalone timer | Start or use a favorite with the current alert settings. A countdown completes once. Pause, restart, end and time changes work. |
| Navigation | Routines and Timer are the only tabs. The top-left gear opens Settings and Back returns to its originating screen. Settings is unavailable during an active or paused session. |
| Storage and updates | Old groups flatten in order. Existing routines, favorites and supported preferences survive an offline upgrade. Legacy checkpoints restore paused and keep remaining time wherever a countdown was active. An installed service worker waits for old clients to close. |
| Feedback Round 01 regressions | Search, categories, system notifications and history stay absent. A direct upgrade from schema 1 also discards those retired fields. |

## Manual iPhone checklist

1. Open the published app while online. Close and reopen it to let the service worker activate. Confirm saved routines, activity order, favorite durations, and settings.
2. Check the top-left gear and Back action from both tabs. Open Routine Settings directly from a routine’s options and save a transition delay. Edit an activity’s name, duration and notes using the touch wheels.
3. Start that routine and verify five seconds of preparation, automatic progression, the routine color, and the completion summary. Try Pause, Previous, Next, Jump, Restart and temporary editing.
4. Compare a five-minute foreground activity with another clock. Check screen wake lock, sound, the five-second spoken cue, vibration where supported, silent mode, VoiceOver and larger text.
5. Force-quit the app during an activity. Reopen and confirm the same countdown is paused. Verify explicit Resume, then try ending a recovered run.
6. With the app cached, repeat routine and standalone countdowns in Airplane Mode. Check that a standalone favorite finishes once and can be restarted manually.
7. Repeat the installation, timing, and recovery checks on physical Android hardware with Chrome. Record model, OS, browser and observed results.
