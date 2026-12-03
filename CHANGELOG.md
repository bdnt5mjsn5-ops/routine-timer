# Changelog

## Feedback Round 01

- Removed routine search, categories, system notifications, and history. The library uses one row for All, Favorites and sorting, and the tab bar uses three equally sized tabs.
- Kept the completion summary with elapsed time, activity count, Done and Repeat. Completed and early-ended sessions clear the active checkpoint.
- Upgraded local storage to schema 2. The update removes category assignments and old history while retaining saved routines, timer favorites, preferences and interrupted sessions.
