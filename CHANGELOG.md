# Changelog

## Feedback Round 06

- Replaced the blue and pink theme with indigo primary actions, Porcelain and white surfaces, lavender secondaries and coral accents. Refined controls, focus states, contrast, spacing and typography across the app.
- Kept Plus Jakarta Sans, restored natural kerning and opened up heading and countdown spacing. The timer uses larger tabular numerals with stable dark text across the fill range.
- Added eight coordinated routine swatches. New routines start in indigo and existing routine colors retain their stored values. Updated the offline cache release for the new styling.

## Feedback Round 05

- Replaced Round 04’s muted visual styling with a white canvas, saturated blue and pink gradients, larger type, substantial primary controls and a full-width white tab bar.
- Made saved routine colors prominent on library cards, detail headers and liquid countdowns. Kept Plus Jakarta Sans and increased the size of the tabular timer digits.
- Applied the same visual language to timer setup, duration wheels, editors, settings, sheets, sound and voice previews and completion. Rebuilt the offline app shell for the release.

## Feedback Round 04

- Refined the existing light interface with a six-color blue and pink palette, compact cards, stronger typography, quieter borders and shadows, and updated tabs, buttons, settings, wheels and sheets.
- Restyled the liquid timer with tabular numerals and a blue-to-pink standalone fill. Routine sessions still use the selected routine color.
- Bundled Plus Jakarta Sans under SIL OFL 1.1 and refreshed the production service worker to cache the fonts and redesigned assets for offline use.

## Feedback Round 03

- Replaced event-time tones with five bundled sound files and four consistent prerecorded voice profiles. Optional Device voice speaks custom activity names and durations locally, with bundled fallback for start failures.
- Added a shared foreground media player with gesture activation, bounded fallback, cancellation, diagnostics, and cached audio ranges.
- Replaced the routine and timer Silent Mode toggle with Enable sounds. Vibration is independent. New routines default to Chime, Female — Calm, and enabled alerts.
- Expanded the Sound library with voice previews and moved the application Settings gear to the top right.
- Upgraded storage to schema 4. Legacy Silent Mode choices become the audible master setting, Bloom maps to Zen, and explicitly chosen older voices remain local-only preferences.

## Feedback Round 02

- Added direct Routine Settings access above Duplicate and Delete. Moved application Settings to a top-left gear on Routines and Timer, leaving two bottom tabs.
- Simplified routines to a single activity list. Each run starts with five seconds of preparation, advances automatically, and uses the routine’s color and alert settings. With speech enabled, it announces remaining time at five seconds.
- Simplified activity editing to name, duration and notes. Standalone timers run once and can be restarted manually.
- Upgraded local storage to schema 3. Saved groups flatten in order without duplicate activities. The update retains saved routines, timer favorites, applicable preferences and recoverable checkpoints.

## Feedback Round 01

- Removed routine search, categories, system notifications, and history. The library uses one row for All, Favorites and sorting, and the tab bar uses three equally sized tabs.
- Kept the completion summary with elapsed time, activity count, Done and Repeat. Completed and early-ended sessions clear the active checkpoint.
- Upgraded local storage to schema 2. The update removes category assignments and old history while retaining saved routines, timer favorites, preferences and interrupted sessions.
