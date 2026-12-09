# Routine Timer — UI/UX Design Specification

Version 1.6 | Approved feedback rounds 01–05

## 1. Visual identity
Routine Timer has a bold, playful, permanently light appearance. Feedback Round 05 supersedes Round 04’s muted palette treatment and compact typography. The Coinova reference informs the large gradient panels, bold geometric type, prominent icons and clean bottom bar. Use these cues within the existing layouts, navigation and control order.

| Color | Hex | Role |
| --- | --- | --- |
| Ocean Blue | `#4D8CC2` | Blue action gradient, stopwatch art and standalone control accents |
| Sky Blue | `#98CAFB` | Duration panel, blue action gradient and blue side of the standalone liquid |
| Ice Blue | `#C3E1FD` | Wheel selection, favorite durations and light side of mixed gradients |
| Blush Pink | `#FEC3D9` | Pink action gradient, wheel selection and warm tiles |
| Rose Pink | `#FE98BD` | Favorite durations, warm highlights and the pink side of mixed gradients |
| Vibrant Pink | `#FD6CA3` | Pink actions, favorite hearts, library empty state and standalone liquid |
| White | `#FFFFFF` | Canvas, browser chrome, bottom navigation and sheets |
| Soft off-white | `#F4F8FF` | Secondary cards, editing surfaces and wheel backgrounds |
| Primary ink | `#161616` | Titles, labels and countdowns |
| Secondary ink | `#51535D` | Body copy and supporting labels |
| Action blue | `#21588B` | Text and secondary control icons |
| Dark pink | `#A22454` | Favorites, voice-preview controls and supporting text |

- Use locally bundled Plus Jakarta Sans under the SIL Open Font License 1.1, with system fallback for other scripts. Main headings run 32–38 px, section headings about 21–25 px, and routine title rows about 17–21 px. Primary action text is usually 16 px and supporting labels are typically 13–15 px. Scale tabular countdown figures with their panel width, about 74 px at a 430 px viewport and up to 80 px. Use tabular numerals in wheels and session metrics.
- Use 18 px screen gutters and 16 px on narrower layouts. Main cards use 26 px corners, routine rows use 22 px, inset surfaces use 15 px, primary buttons use 17 px and sheets use 29 px at the top. Filled surfaces and shallow shadows establish depth. Primary actions are usually 54 px tall and touch targets are at least 44 px where practical.
- Use substantial blue, pink and mixed gradients on timers, primary actions and the existing library empty state. Derive routine cards, headers and waves from the saved routine color. Limit surface lightness and chroma for legibility while using the original hue for progress and decorative accents. Use dark text on colored surfaces and retain a mixed-color standalone liquid treatment.
- Carry the shared field, card and button styles through editing, alert settings, Sound library previews, menus, sheets, notices and completion. Use a strong colored wheel highlight at the existing 42 px row interval. Keep a visible keyboard focus outline and let long titles wrap.

## 2. Navigation
Two evenly spaced bottom tabs for Routines and Timer sit in a flat, full-width white bar with a blue-to-pink tile behind the active glyph. Both main screens have a top-right Settings gear with a 44 px touch target and safe-area padding. Settings has a Back action and does not appear during active or paused sessions. Launch directly into the routine library; empty state offers Create routine. No onboarding or templates. Hide tabs during active sessions; session-related sheets remain available. Users must complete or end a session to navigate elsewhere inside the app. This restriction also applies while paused. OS navigation remains possible.

## 3. Routine library
Vertical list with All and Favorites views and a sort button on one row. Each row uses its saved routine color for a gradient backdrop and shows name, custom icon/color, total duration, activity count and favorite indicator. Tap row to open details. Start routines only from the details screen; no quick-start button on library rows. Add button opens editor. Support duplication, deletion and manual ordering per PRD.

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
Setup: hours/minutes/seconds scroll wheels, favorite durations, built-in alert selection, an Enable sounds control, independent vibration and Start. No labels, recent timers or spoken announcements. Favorite tap starts immediately. The timer runs once. Favorites store duration only and use current alert settings. Active view uses liquid countdown, original duration, elapsed time, pause/resume, ±10s, restart, End and precise time adjustment. No routine-only fields or tabs during session, including while paused. Automatic screen wake lock applies where supported. At final completion stay on timer screen at zero with time-up indication and Dismiss; no separate summary. Standalone liquid uses Ice Blue, Sky Blue and Blush Pink with Ocean Blue accents.

## 9. Session retention
Routine completion uses the current session’s in-memory summary. A saved checkpoint supports interrupted sessions and is cleared when a session completes or ends.

## 10. Settings and alerts
Show Interface haptics and Sound library together. The library groups the five bundled alert sounds under Sounds and the four bundled voices under Voices. An available local device voice has its own preview. Each preview uses the execution player. Voice previews use one sample phrase. Closing the library or starting another preview stops the previous preview. Show a short message when playback fails.

Routine and standalone alerts start with Enable sounds, followed by the sound picker and independent vibration. Routine alerts also provide speech, voice, activity starts and completion. When sounds are off, hide sound and speech controls and retain their values.

## 11. Motion and feedback
Gentle liquid waves; text fades and liquid refill between activities. Subtle button shrink on press, optional interface haptics, smooth bottom sheets, animated drag reordering, favorite heart animation and minimal animated checkmark. No animation may delay timer progression, alerts or user controls. Respect system reduced-motion preferences as a proposed accessibility baseline. Exact animation durations and easing are not approved yet. Avoid excessive motion and battery usage.

## 12. Implementation and review
This is a textual specification, not pixel-perfect artwork or tested software. Prior chat mockups are illustrative; where they conflict with confirmed choices, follow this document and PRD. Validate small screens, long names/notes, readable digits, touch targets, contrast and system accessibility. Design empty, error, permission-denied, paused, interrupted and recovery states before feature completion. Implement the approved quick-start restriction, favorite settings, paused navigation and standalone controls; verify each before feature completion. Verify platform constraints before promising background audio, speech or lock-screen controls. Review real-device screenshots and interactions with owner before marking screens complete.
