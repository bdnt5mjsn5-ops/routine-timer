# Routine Timer — UI/UX Design Specification

Version 1.7 | Approved feedback rounds 01–06

## 1. Visual identity
Routine Timer has a permanently light, playful design with crisp typography, solid brand actions and focused use of gradients. Feedback Round 06 supersedes the previous blue and pink identity. The existing layout, navigation and order of controls continue to define each screen.

| Color | Hex | Intended pairing or role |
| --- | --- | --- |
| Electric Indigo | `#5145E5` | White labels and icons on primary actions and the selected tab |
| Periwinkle | `#818CF8` | Primary Ink over the standalone liquid and stronger secondary surfaces |
| Soft Lavender | `#E9E7FF` | Primary Ink, Secondary Slate or deep indigo over secondary cards and controls |
| Coral Pink | `#FF9EAA` | Primary Ink over warm accents and the standalone liquid |
| Soft Blush | `#FFE4E8` | Primary Ink over warm controls and previews |
| Porcelain | `#FAF9FF` | Primary Ink and Secondary Slate on the page canvas and browser chrome |
| Pure White | `#FFFFFF` | Primary Ink and Secondary Slate in sheets, fields and cards |
| Primary Ink | `#171725` | Titles, body text and time values |
| Secondary Slate | `#626276` | Supporting labels on light surfaces |
| Destructive | `#B4233C` | End, delete and error states |
| Success | `#18794E` | Completion check on the pale green success surface |
| Decorative border | `#E5E3EF` | Fine dividers and outlines that carry no state |
| Control boundary | `#7B778E` | Field, switch and wheel edges that carry state |
| Deep indigo | `#3D32B3` | Text and icons on tinted panels, keyboard focus outlines |

Use at least 4.5:1 for standard text, 3:1 for qualifying large text, and 3:1 for essential icons and control edges. Use stable foregrounds on liquid panels and check the background across the wave, gradient and fill range. Lavender is the default secondary surface. Reserve saturated gradients for routine summaries, favorite routine cards and liquid fill. A soft blush accent does not signify confirmation or success.

New routines default to Indigo. The editor offers Indigo, Periwinkle, Sky, Soft Mint, Lavender, Coral, Peach and Rose plus the custom color control. Older named colors and custom hex values retain their original definitions and saved values. The editor shows the stored legacy swatch when relevant. Dark routine cards use white once the source color provides at least 4.75:1. Other routine cards use Ink over bounded tints. Icons and progress marks use a darker version of the routine color. Routine liquid uses a light ramp with Ink across all fill levels.

Plus Jakarta Sans ships locally as an upright variable font under SIL OFL 1.1. Enable natural kerning and use the font's own weights and tabular figures. Reserve moderately tight tracking for headings and large numerals. Keep body, secondary and navigation text at natural spacing.

| Text | Mobile styling |
| --- | --- |
| Main headings | 32–40 px responsive, about 770, −0.035 em and 1.15 line height |
| Section headings | About 22–26 px, 700, −0.025 em and 1.25 line height |
| Routine row titles | About 18–21 px, 700, −0.015 em and 1.3 line height |
| Primary labels and body | 16 px, with 680 for primary actions and 450 for body |
| Supporting text and navigation | Typically 14–15 px at 500, and 13 px at 600 for navigation |
| Countdown | 730 with tabular figures, −0.02 em, about 83 px at a 430 px viewport and up to 92 px |

Use 18 px page gutters, 16 px on narrow phones, 24 px main cards, 20 px routine rows, 16 px buttons and 14 px inset controls. Primary buttons are generally 52 px high with 44 px minimum targets where practical. The wheel uses its existing 42 px row interval. Use consistent shadow depth, colored focus rings and a clear pressed state. Preserve legible wrapping and safe-area spacing.

## 2. Navigation
Two evenly spaced bottom tabs for Routines and Timer sit in a flat, full-width white bar with an indigo tile and white active glyph. Both main screens have a top-right Settings gear with a 44 px touch target and safe-area padding. Settings has a Back action and does not appear during active or paused sessions. Launch directly into the routine library; empty state offers Create routine. No onboarding or templates. Hide tabs during active sessions; session-related sheets remain available. Users must complete or end a session to navigate elsewhere inside the app. This restriction also applies while paused. OS navigation remains possible.

## 3. Routine library
Vertical list with All and Favorites views and a sort button on one row. Each row uses its saved routine color, with a gradient on favorites, and shows name, custom icon/color, total duration, activity count and favorite indicator. Tap row to open details. Start routines only from the details screen; no quick-start button on library rows. Add button opens editor. Support duplication, deletion and manual ordering per PRD.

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
Setup: hours/minutes/seconds scroll wheels, favorite durations, built-in alert selection, an Enable sounds control, independent vibration and Start. No labels, recent timers or spoken announcements. Favorite tap starts immediately. The timer runs once. Favorites store duration only and use current alert settings. Active view uses liquid countdown, original duration, elapsed time, pause/resume, ±10s, restart, End and precise time adjustment. No routine-only fields or tabs during session, including while paused. Automatic screen wake lock applies where supported. At final completion stay on timer screen at zero with time-up indication and Dismiss; no separate summary. Standalone liquid blends Soft Lavender, Periwinkle and Coral Pink beneath stable Ink text.

## 9. Session retention
Routine completion uses the current session’s in-memory summary. A saved checkpoint supports interrupted sessions and is cleared when a session completes or ends.

## 10. Settings and alerts
Show Interface haptics and Sound library together. The library groups the five bundled alert sounds under Sounds and the four bundled voices under Voices. An available local device voice has its own preview. Each preview uses the execution player. Voice previews use one sample phrase. Closing the library or starting another preview stops the previous preview. Show a short message when playback fails.

Routine and standalone alerts start with Enable sounds, followed by the sound picker and independent vibration. Routine alerts also provide speech, voice, activity starts and completion. When sounds are off, hide sound and speech controls and retain their values.

## 11. Motion and feedback
Keep the gentle liquid waves and the refill motion between activities. Keep text fully opaque through countdown and sheet transitions. Subtle button shrink on press, optional interface haptics, smooth bottom sheets, animated drag reordering, favorite heart animation and minimal animated checkmark. No animation may delay timer progression, alerts or user controls. Respect system reduced-motion preferences as a proposed accessibility baseline. Exact animation durations and easing are not approved yet. Avoid excessive motion and battery usage.

## 12. Implementation and review
This is a textual specification, not pixel-perfect artwork or tested software. Prior chat mockups are illustrative; where they conflict with confirmed choices, follow this document and PRD. Validate small screens, long names/notes, readable digits, touch targets, contrast and system accessibility. Design empty, error, permission-denied, paused, interrupted and recovery states before feature completion. Implement the approved quick-start restriction, favorite settings, paused navigation and standalone controls; verify each before feature completion. Verify platform constraints before promising background audio, speech or lock-screen controls. Review real-device screenshots and interactions with owner before marking screens complete.
