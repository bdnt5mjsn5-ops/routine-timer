# Routine Timer testing

## Commands and acceptance thresholds

Run `npm test` for deterministic engine, storage and audio tests and `npm run build` to refresh the root service worker. Run `npm run test:browser` for Chromium tests of the production build at `/routine-timer/`. Set `CHROMIUM_PATH=/usr/bin/chromium` for the Cloud environment’s browser.

Engine tests require exact millisecond results on scripted monotonic timestamps. The UI rounds remaining time up and elapsed time down to whole seconds. For device testing, compare a foreground five-minute countdown with a separate clock and expect a one-second or smaller display difference at the finish. Allow about one second of checkpoint granularity after sudden termination.

## Feedback Round 06 contrast and typography review

- Reviewed 30 Chromium states at 430 × 932 and 320 × 680 CSS px, including preparation, transition, running, paused, recovered, and completed views. Compared with the supplied recording, then separated wheel highlights from their edges and strengthened the routine liquid boundary. Checked long names, horizontal bounds, visible text clipping, wheel keyboard input, and the 99:59:59 display.
- Repeat rendered contrast checks with the eight current swatches, all eight legacy swatches, and custom light, dark and saturated values. Sample pixels behind the text with its paint hidden and compare with the actual computed foreground. Check gradients and both wave edges from empty through full. In 480 element and fill checks, the lowest sampled ratios were 5.04:1 for library cards, 5.08:1 for summary cards, 5.48:1 for routine liquid, and 5.93:1 for standalone liquid.
- Check relevant control edges, icons and their adjacent surfaces at 3:1 or higher. The tested switch, field and wheel edges measured 3.40:1 or above. White on the solid primary action measured 6.30:1. Test destructive actions, focus, toggle positions and selected states separately from decorative backgrounds.
- The production browser suite checks the rendered custom font in Chromium through DevTools after an offline reload, verifies all four local WOFF2 subsets and measures equal digit widths. Keep these checks alongside the retained routine and checkpoint color, audio, wake-lock and recovery checks.
- On a physical iPhone, check installation and cache updates, screen and keyboard safe areas, wheel scrolling, Reduce Motion, and actual audible output.

## Recorded results for Feedback Round 05

- **22 unit tests and seven Chromium scenarios passed.** The production build precached 64 assets under `/routine-timer/`. Runs covered routine and standalone playback, bundled alerts and speech, offline fonts, saved preferences and migration, wake lock, paused recovery and a waiting service worker update.
- Compared the first styling pass with the Coinova reference and the Round 04 screenshots, then deepened the routine gradients, adjusted the countdown tracking and refined the Timer panel and switch states. Captured 27 final states at 430 × 932 and 320 × 680 CSS pixels in Chromium.
- Checked horizontal bounds and clipping in the library, details, editors, sheets, Timer and favorites, active and paused sessions, completion and Sound library. Verified the 99:59:59 countdown fits at 320 px, long routine titles wrap, a saved black routine keeps its color, and duration wheels respond to keyboard inputs.
- Installed iPhone checks remain open for safe areas with the keyboard visible, touch scrolling in sheets and wheels, Reduce Motion, and audible output on hardware.

## Recorded results for Feedback Round 04

- **22 unit tests and seven production Chromium scenarios passed** under the `/routine-timer/` path. These exercised routine and standalone countdowns, bundled sounds and spoken announcements, session recovery, older saved data and service worker updates. The build precached 64 assets.
- The offline browser scenario reloads from the service worker, checks the computed font family and equal widths for all ten countdown digits, loads a representative character from each of the four WOFF2 subsets using the Font Loading API, and verifies that the same-origin font URLs return `200` with the `font/woff2` MIME type.
- Reviewed 24 screenshot states using Chromium at 430 × 932 CSS px and at 320 px wide. Coverage included the routines library, details, routine settings, editor, activity sheets, preparation, running and paused sessions, completion, Timer and favorites, app settings, sound and voice previews, and confirmations. Narrow viewport checks covered long names and the 99:59:59 countdown. Also checked horizontal bounds, duration-wheel keyboard input, equal tab widths, the Settings target and routine color inheritance.
- A physical iPhone pass is pending. On a Home Screen installation, check safe areas with the keyboard closed and open, sheet scrolling, control reach, long titles and wide countdowns. Load the app online once, close and reopen it in Airplane Mode, and compare the heading and countdown weight with the online view. Check Reduce Motion in iOS and run the audio checklist below.

## Recorded results for Feedback Round 03

- **22 unit tests passed.** The audio stubs verified gesture initialization, reuse of one media element, Audio Session selection, pre-start media failure, suspended Web Audio fallback, speech error and local-only selection, cancellation, and serialized alert and speech dispatch. Engine and storage tests covered fixed timing, cue deduplication, paused recovery, new defaults and schema 4 migration.
- **Seven Chromium scenarios passed.** Real media elements reported `playing` and `ended` for sound and voice previews on a cached offline load. The offline routine played the expected preparation, activity-start, five-second, boundary and completion clips. A standalone timer played its configured alert and no speech. A separate blocked-playback test surfaced an error and still finished the timer.
- **42 MP3s decoded** in Chromium while offline and decoded in FFmpeg with peak headroom. The service worker returned valid full media, `206` start and suffix ranges, and `416` for an unsatisfiable range. The tested paths were under `/routine-timer/`. The production build packaged 59 offline assets including the media.
- Browser tests also checked the right-side gear, alerts enabled for new routines, saved sound choice across master toggle changes, independent vibration, offline migration, recovery, cross-tab session ownership, and a service worker waiting to update.
- A recorded play request establishes dispatch. Browser `playing` and `ended` establish media playback progress. Actual audible output, sound balance, routing under iPhone Silent Mode and Focus, interruptions, and other-media behavior remain pending owner verification on hardware.

## Acceptance coverage

| Area | Verified behavior |
| --- | --- |
| Routine playback and controls | Fixed five-second preparation, automatic advancement, one pass, transition delay, manual navigation, and pause/resume. Audio failures do not delay or stop countdowns. |
| Audio coordinates with playback | One player across previews and execution, sequential alert and speech, one five-second cue per phase, and no replay when a checkpoint is restored. |
| Master setting and migration | Enable sounds hides audio options and preserves their values. Vibration is separate. Existing routine and timer preferences migrate automatically. Group flattening and order remain covered. |
| Offline and navigation | Relative media URLs, full-file caching and byte ranges at the deployment subpath. Routines and Timer remain the two tabs. Settings opens via the top-right gear. |
| Previous simplification | Basic activity editing and routine-level settings remain. Search, categories, system notifications and history remain absent. |

## Manual iPhone audio checklist

Perform these checks from the installed Home Screen app while the app is visible. Use a routine with at least two short activities, each longer than five seconds. Raise the media volume manually if needed.

1. Open the top-right gear and **Sound library**. Preview all five sounds and four bundled voices. Check clarity, distinguishability and even volume. Tap different previews in quick succession and close the sheet mid-preview.
2. Run a new routine with its defaults. Listen for preparation, activity starts, the five-second cue, transition if configured, and completion. Run it again to check consistency. If **Device voice** appears, select it and check a custom activity name and duration.
3. Repeat previews and the routine with the iPhone Silent Mode switch on and off. Repeat with Do Not Disturb enabled. Note built-in clips and device speech separately because the OS might route them differently.
4. Pause and resume mid-activity. Try force-closing mid-activity and reopening. Confirm the session restores paused, no audio replays, and future cues can play after tapping Resume.
5. Open the app online after an update, then try the same previews and routine in Airplane Mode. Test an installed device voice separately if available.
6. Turn **Enable sounds** off in Routine Settings and run the routine. Confirm silence while vibration follows its separate switch. Turn sounds back on and check that the prior voice and alert selections return.
7. Run a standalone timer to zero, both with sounds enabled and disabled. Listen for a single completion sound when enabled and confirm the timer reaches Time is up in both cases.
8. Record iPhone model, iOS version, installed-app or Safari mode, audible result, and any competing audio or output device. Confirm foreground audio on the owner’s iPhone before considering the reliability issue closed.
