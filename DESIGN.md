# Routine Timer — UI/UX Design Specification

Version 1.1 | Approved design decisions | Implementation pending

## 1. Visual identity
Modern, premium, playful. Apple-inspired intuitive interactions combined with colorful accents, balanced intensity, soft rounded corners and a permanent light appearance. Prioritize readable typography, generous spacing and simple navigation. No appearance customization or alternate timer display.

Preliminary palette (not locked implementation tokens):

| Role | Hex |
|---|---|
| Deep midnight / text | #052731 |
| Deep teal / actions | #035E70 |
| Turquoise / progress | #05B1B8 |
| Electric mint / positive feedback | #00F5C3 |
| Pink / accent | #FF497C |
| Soft white / background | #F5F8F8 |

Use white surfaces, tinted cards and custom routine/activity colors. Ensure contrast across all fill levels. Exact typography, dimensions, icons, shades and spacing require implementation review. The app name and icon are placeholders.

## 2. Navigation
Four bottom tabs: Routines, Timer, History, Settings. Launch directly into the routine library; empty state offers Create routine. No onboarding or templates. Hide tabs during active sessions; session-related sheets remain available. Users must complete or end a session to navigate elsewhere inside the app. This restriction also applies while paused. OS navigation remains possible.

## 3. Routine library
Compact vertical list; search, sorting and horizontally scrollable category filters (All, Favorites and user categories). Each row shows name, custom icon/color, total duration, activity count and favorite indicator. Tap row to open details. Start routines only from the details screen; no quick-start button on library rows. Add button opens editor. Support duplication, deletion and manual ordering per PRD.

## 4. Routine details
Colorful header using routine color, icon, name, duration, activity count and optional category. Favorite and overflow actions. Read-only activity list with duration and color; show note indicator rather than note text. Visually distinguish preparation, transitions and repeat groups. Separate Edit action. Sticky Start routine button remains visible while scrolling. Routine settings accessible via editor; exact placement of summary/settings shortcut remains provisional.

## 5. Routine editor
Shared create/edit screen. Cancel and Save; manual commit, confirm discard of unsaved changes. Name, icon, color and optional category. Activity rows with drag handles, names, durations and edit affordances. Add activity and Add group actions. Groups contain activities only, never other groups; whole routine can repeat. Show group repeat count and computed total duration. Allow duplication/deletion and reordering. Routine settings provide inherited defaults with activity overrides; no global presets.

Activity editor opens as an expandable bottom sheet. Basic fields: name, duration (hours/minutes/seconds scroll wheels), optional notes and color. Advanced section contains applicable sound, voice, countdown, vibration and transition overrides, with Inherit option. Done commits to draft; routine Save persists draft. Numeric keypad is not approved. Exact validation, duration/repeat limits and defaults remain open.

## 6. Active routine
Immersive standard screen without tabs. Top: routine name, End action (confirmation), activity position, round position when relevant, overall progress. Center: activity name, notes, large countdown and original duration. Signature rounded liquid-fill container drains as time decreases; gentle wave surface, coordinated activity color, subtle background tint and playback accents. Below: total elapsed and total remaining, −10s, previous, pause/resume, next, +10s. More controls bottom sheet: restart activity, restart routine, jump to activity, edit upcoming activities temporarily, precise time adjustment. Jump picker is on demand, not an expandable upcoming list. Show only the immediately following activity and duration. No minimalist mode. Automatically keep the screen awake during active foreground sessions where supported, without a user-facing setting. Verify behavior on real devices. Keep activity color in final seconds; no warning-color switch.

Manual transition state: dedicated activity-complete display, next activity name/duration, Start next activity and necessary session controls. No automatic advance while awaiting confirmation. Exact transition and pause semantics to be specified. Timing must be independent of animation; visual state reflects actual session state after interruption or resume.

## 7. Routine completion
Minimal animated checkmark, no confetti or trophies. Show routine name, actual session duration, completed activity count, saved-to-history confirmation, Done and Repeat routine. Repeat starts immediately from original saved settings, not temporary session edits. Early ending (after confirmation) returns directly to library and records ended-early history; no summary screen.

## 8. Standalone timer
Setup: hours/minutes/seconds scroll wheels, favorite durations, built-in alert selection, vibration, automatic repeat and Start. No labels, recent timers or spoken announcements. Favorite tap starts immediately. Support fixed-count and indefinite repetition. Favorites store duration only and use current alert/repeat settings. Active view uses liquid countdown, original duration, elapsed time, pause/resume, ±10s, restart, End and precise time adjustment. No routine-only fields or tabs during session, including while paused. Automatic screen wake lock applies where supported. At final completion stay on timer screen at zero with time-up indication and Dismiss; no separate summary. No history records. Default turquoise is provisional.

## 9. History
Read-only list grouped by date, newest first. Each entry shows original routine name/icon/color, session date/time, actual duration and completed/ended-early status. Preserve snapshots after routine rename/delete. No filters, search, detail screen, deletion, clear-history action, charts or streaks. Actual duration excludes paused time and includes preparation and transitions. Define skip, restart, manual-transition waiting and completion counting semantics before implementation.

## 10. Settings
Only Notifications (permission status and relevant system settings), Interface haptics toggle, Sound library and Manage categories. Built-in offline sounds with preview and None option; no imported audio. Categories are user-created, optional, one per routine, with custom color and reorder/rename/delete actions. Category deletion leaves routines uncategorized. No help, feedback, privacy or about screens initially. Review public-release obligations later.

## 11. Motion and feedback
Gentle liquid waves; smooth color blends, text fades and liquid refill between activities. Subtle button shrink on press, optional interface haptics, smooth bottom sheets, animated drag reordering, favorite heart animation and minimal animated checkmark. No animation may delay timer progression, alerts or user controls. Respect system reduced-motion preferences as a proposed accessibility baseline. Exact animation durations and easing are not approved yet. Avoid excessive motion and battery usage.

## 12. Implementation and review
This is a textual specification, not pixel-perfect artwork or tested software. Prior chat mockups are illustrative; where they conflict with confirmed choices, follow this document and PRD. Validate small screens, long names/notes, readable digits, touch targets, contrast and system accessibility. Design empty, error, permission-denied, paused, interrupted and recovery states before feature completion. Implement the approved quick-start restriction, favorite settings, paused navigation and standalone controls; verify each before feature completion. Verify platform constraints before promising background audio, speech or lock-screen controls. Review real-device screenshots and interactions with owner before marking screens complete.
