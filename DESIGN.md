# Routine Timer — UI/UX Design Specification

Version 1.4 | Approved feedback rounds 01–03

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

Use white surfaces, tinted cards and custom routine colors. Ensure contrast across all fill levels. Exact typography, dimensions, icons, shades and spacing require implementation review. The app name and icon are placeholders.

## 2. Navigation
Two evenly spaced bottom tabs for Routines and Timer. Both main screens have a top-right Settings gear with a 44 px touch target and safe-area padding. Settings has a Back action and does not appear during active or paused sessions. Launch directly into the routine library; empty state offers Create routine. No onboarding or templates. Hide tabs during active sessions; session-related sheets remain available. Users must complete or end a session to navigate elsewhere inside the app. This restriction also applies while paused. OS navigation remains possible.

## 3. Routine library
Compact vertical list with All and Favorites views and a sort button on one row. Each row shows name, custom icon/color, total duration, activity count and favorite indicator. Tap row to open details. Start routines only from the details screen; no quick-start button on library rows. Add button opens editor. Support duplication, deletion and manual ordering per PRD.

## 4. Routine details
Colorful header using routine color, icon, name, duration, activity count. Favorite and overflow actions. Read-only activity list with duration and markers tinted with the routine color; show note indicator rather than note text. Visually distinguish the five-second preparation and configured transitions. Separate Edit action. Sticky Start routine button remains visible while scrolling. The routine options menu shows Routine Settings, Duplicate and Delete in that order. Routine Settings opens the shared sheet and saves directly to the selected routine.

## 5. Routine editor
Shared create/edit screen. Cancel and Save; manual commit, confirm discard of unsaved changes. Name, icon, color. Activity rows with drag handles, names, durations and edit affordances. The Add activity action appends a row. Allow activity duplication, deletion and reordering. Routine settings set transition delay, alerts and speech options for the entire routine.

The activity bottom sheet has a name, duration wheels and optional notes. Done commits the activity to the draft and routine Save persists the draft. Activities use the routine’s color.

## 6. Active routine
Immersive standard screen without tabs. Top: routine name, End action (confirmation), activity position and overall progress. Center: activity name, notes, large countdown and original duration. Signature rounded liquid-fill container drains as time decreases; gentle wave surface, the routine color, subtle background tint and playback accents. Below: total elapsed and total remaining, −10s, previous, pause/resume, next, +10s. More controls bottom sheet: restart activity, restart routine, jump to activity, edit upcoming activities temporarily, precise time adjustment. Jump picker is on demand, not an expandable upcoming list. Show only the immediately following activity and duration. No minimalist mode. Automatically keep the screen awake during active foreground sessions where supported, without a user-facing setting. Verify behavior on real devices. Keep the routine color in the final seconds; no warning-color switch.

Preparation starts at five seconds and has no time-adjustment controls. Activities advance automatically after any configured transition countdown. Timing is independent of animation, and visual state reflects the saved position on recovery.

## 7. Routine completion
Minimal animated checkmark, no confetti or trophies. Show routine name, actual session duration, completed activity count, Done and Repeat routine. Repeat starts immediately from original saved settings, not temporary session edits. Early ending (after confirmation) returns directly to library; no summary screen.

## 8. Standalone timer
Setup: hours/minutes/seconds scroll wheels, favorite durations, built-in alert selection, an Enable sounds control, independent vibration and Start. No labels, recent timers or spoken announcements. Favorite tap starts immediately. The timer runs once. Favorites store duration only and use current alert settings. Active view uses liquid countdown, original duration, elapsed time, pause/resume, ±10s, restart, End and precise time adjustment. No routine-only fields or tabs during session, including while paused. Automatic screen wake lock applies where supported. At final completion stay on timer screen at zero with time-up indication and Dismiss; no separate summary. Default turquoise is provisional.

## 9. Session retention
Routine completion uses the current session’s in-memory summary. A saved checkpoint supports interrupted sessions and is cleared when a session completes or ends.

## 10. Settings and alerts
Show Interface haptics and Sound library together. The library groups the five bundled alert sounds under Sounds and the four bundled voices under Voices. An available local device voice has its own preview. Each preview uses the execution player. Voice previews use one sample phrase. Closing the library or starting another preview stops the previous preview. Show a short message when playback fails.

Routine and standalone alerts start with Enable sounds, followed by the sound picker and independent vibration. Routine alerts also provide speech, voice, activity starts and completion. When sounds are off, hide sound and speech controls and retain their values.

## 11. Motion and feedback
Gentle liquid waves; text fades and liquid refill between activities. Subtle button shrink on press, optional interface haptics, smooth bottom sheets, animated drag reordering, favorite heart animation and minimal animated checkmark. No animation may delay timer progression, alerts or user controls. Respect system reduced-motion preferences as a proposed accessibility baseline. Exact animation durations and easing are not approved yet. Avoid excessive motion and battery usage.

## 12. Implementation and review
This is a textual specification, not pixel-perfect artwork or tested software. Prior chat mockups are illustrative; where they conflict with confirmed choices, follow this document and PRD. Validate small screens, long names/notes, readable digits, touch targets, contrast and system accessibility. Design empty, error, permission-denied, paused, interrupted and recovery states before feature completion. Implement the approved quick-start restriction, favorite settings, paused navigation and standalone controls; verify each before feature completion. Verify platform constraints before promising background audio, speech or lock-screen controls. Review real-device screenshots and interactions with owner before marking screens complete.
