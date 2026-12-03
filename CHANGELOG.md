# Changelog

## Feedback Round 02

- Added direct Routine Settings access above Duplicate and Delete. Moved application Settings to a top-left gear on Routines and Timer, leaving two bottom tabs.
- Simplified routines to a single activity list. Each run starts with five seconds of preparation, advances automatically, and uses the routine’s color and alert settings. With speech enabled, it announces remaining time at five seconds.
- Simplified activity editing to name, duration and notes. Standalone timers run once and can be restarted manually.
- Upgraded local storage to schema 3. Saved groups flatten in order without duplicate activities. The update retains saved routines, timer favorites, applicable preferences and recoverable checkpoints.

## Feedback Round 01

- Removed routine search, categories, system notifications, and history. The library uses one row for All, Favorites and sorting, and the tab bar uses three equally sized tabs.
- Kept the completion summary with elapsed time, activity count, Done and Repeat. Completed and early-ended sessions clear the active checkpoint.
- Upgraded local storage to schema 2. The update removes category assignments and old history while retaining saved routines, timer favorites, preferences and interrupted sessions.
