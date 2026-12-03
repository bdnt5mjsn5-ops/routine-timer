# Routine Timer testing

## Commands and acceptance thresholds

Run `npm test` for deterministic engine and storage checks. Run `npm run build` to refresh the root service worker and stage the same site files for browser tests. Run `npm run test:browser` for Chromium integration tests on the production build served at `/routine-timer/`. Use `CHROMIUM_PATH=/usr/bin/chromium` when using the Cloud environment’s installed Chromium.

Engine tests require exact millisecond results for scripted monotonic timestamps and exact completion counts. The UI shows remaining time rounded up to whole seconds and elapsed time rounded down. On physical devices, compare a foreground five-minute run with a separate time source and look for one second or less of display difference at the finish. Confirm the reloaded countdown stays at the last saved seconds, allowing one second of checkpoint granularity during an abrupt termination. Run the timing comparison with the app visible and the screen unlocked.

## Recorded results

- `npm test` passed 16 deterministic tests. The checks include drift, pause and resume, boundary and manual timing, nested-scope limits, repeat expansion, time changes, temporary edits, large checkpoints, interrupted sessions, schema validation and migration of saved data and both checkpoint types.
- The production build succeeded and packaged 16 offline assets with a content-versioned service worker. All 18 files in the tested package matched the checked-in repository-root site files byte-for-byte, including the service worker and `.nojekyll` marker.
- `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` passed five integration scenarios on Chromium 156. The scenarios covered routine editing and pointer reordering, manual transitions, offline reload and exact paused recovery, temporary edits, schema 1 migration during an offline reload, and the completion summary, Android-profile standalone controls with optional APIs missing, same-origin tab locking, and waiting updates. Wake-lock request and release were checked with a browser stub.
- Reviewed rendered mobile Chromium screenshots at 390px, 412px and 320px viewport widths. The narrow-screen check verified long names and notes without horizontal page overflow. Screenshots are regenerated in `test-results/` by browser tests.
- Physical iPhone and Android installation, audio, speech, vibration, wake lock, system accessibility, phone calls and device restart are pending.

## Requirements coverage

| Specification | Acceptance check | Verification |
| --- | --- | --- |
| PRD §2, DESIGN §3–5 | Empty launch, favorites, sorting and manual order. Details-only start. Create/edit/save/discard, duplicate/delete, icons and colors. | Browser suite for core flows. Physical touch and assistive technology remain open. |
| PRD §2, DESIGN §4–5 | Duration wheels, notes, activity/group editing and reorder, one-level groups, whole-routine rounds, prep, timing defaults and overrides. | Engine and browser suites. Review wheel gestures on iPhone. |
| PRD §3–4, DESIGN §6 | One session, no tabs during running or pause, activity/round/progress/totals/next, timed and manual phases, pause, skip, previous, restart, jump, precise and quick adjustment. | Engine checks for timing and controls. Browser checks for visible session navigation, manual transition, quick/precise adjustments and session controls. |
| PRD §3 and §6, DESIGN §6 | Paused recovery with explicit Resume or End, no elapsed closed time or replayed alerts, wake lock where supported, session-only upcoming edits, and safe app updates. | Engine tests, subdirectory offline browser reload, concurrent-tab ownership, waiting update and wake-lock API stub. Physical restart, interruption and wake lock remain open. |
| PRD §4 and §8, DESIGN §7 and §9 | Completion summary with elapsed time and activity count, Repeat with saved settings, and early end. Both outcomes clear the active checkpoint. | Engine and browser suites. |
| PRD §5, DESIGN §10–11 | Built-in sound and preview, silent mode, speech settings and intervals, vibration, haptics and capability fallbacks. | Engine cues, browser fallback checks and sound preview invocation. Actual audio, voices and vibration need device verification. |
| PRD §7, DESIGN §8 | Standalone H/M/S, duration-only favorites started with current settings, fixed and indefinite repeats, recovery, timer controls, and time-up. | Engine and browser suites. |
| PRD §6 and §9, DESIGN §1–2 and §11–12 | Permanent light UI, three tabs, animated liquid, responsive long text, reduced motion, manifest/icons, offline loading and scoped caching. | Production build, mobile Chromium screenshots and subdirectory PWA browser checks. Real Safari safe areas and standalone installation remain open. |
| Feedback Round 01 | Search, categories, system notifications and history are absent. Schema 1 data updates in place without storage clearing. | Browser and engine regression checks. |
| PRD §6–10, DESIGN §8–10 | Scope stays local and foreground, with no backend, templates, or alternate display modes. | Code and UI review. |

## Manual iPhone checklist

1. Open the approved GitHub Pages address in Safari. Add Routine Timer to the Home Screen and launch it from the icon while online. Check the icon, light appearance, bottom-tab spacing and top/bottom safe areas.
2. Add a routine with very long names and notes. Use the duration wheels by touch. Try dragging activities in a group. Save, reopen and confirm the order.
3. Start the routine from its details. Try prep, automatic transitions, manual confirmation, pause, time adjustments, jump, restart and temporary edits. Check notes, original time, progress, round position, and the single Up next card. Check VoiceOver navigation and large system text.
4. Time a five-minute foreground activity against another clock. Check whether the screen stays awake while the timer is running without touching the device. Compare pause and resume behavior.
5. Try sound previews, automatic alerts, speech with an installed voice, chosen remaining-time intervals and silent mode. Check vibration where the device supports it.
6. Start a routine, leave it active for several seconds, force-quit the installed app and wait. Reopen it and confirm the same activity is paused, time spent closed is uncounted, and alerts are quiet. Resume, verify the time continues, then repeat the test with an early end. Try switching apps, receiving a call and restarting the device as separate interruption checks.
7. Once the initial install has loaded online, turn on Airplane Mode. Close and reopen from the Home Screen. Verify a routine and standalone countdown can run offline, including the built-in alert. Check an offline device voice if available.
8. Check standalone favorites with different current repeat and alert settings. Verify time-up stays on the timer screen. If upgrading, confirm that routines, favorites and preferences are still available.
9. Repeat the installation, run, and recovery checks on physical Android hardware using Chrome. Record model, OS, browser, and actual results separately.
