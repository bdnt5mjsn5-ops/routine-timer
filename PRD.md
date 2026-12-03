# Routine Timer — Product Requirements Document

**Version:** 1.3 (approved design decisions)  
**Working name:** Routine Timer  
**Stage:** Initial feasibility complete; design decisions confirmed; technical planning underway

## 1. Product vision
A beautiful, intuitive, universal countdown routine timer for iPhone and Android. Users create and save sequences of individually timed activities for stretching, workouts, studying, cooking, meditation or other purposes. The app is initially for the owner's personal use, with a possible public release after several months of testing. The owner has no programming experience.

Prioritize simplicity, customization, reliable timing, offline operation and polished design. Avoid unnecessary infrastructure and feature creep.

## 2. Routine library and editing
- Create, edit, save, delete and duplicate routines.
- Display routines in a simple list with optional categories. Tap a routine to open details, then Start; no library quick-start button.
- Support search, favorites, manual ordering, alphabetical sorting and sorting by recent usage.
- Allow custom routine icons and colors.
- Create, duplicate, delete and drag to reorder individual countdown activities.
- Each activity has a name, duration, optional notes/instructions, custom color, alert sound and transition behavior.
- Support repeating groups of activities and repeating an entire routine. Groups cannot contain other groups.
- Support optional customizable preparation countdowns and transition periods between activities.
- Configure each routine manually; no templates or global routine-setting presets. Applicable routine-level settings may be overridden on individual activities.
- No temporary unsaved routines.

- Manual saving with unsaved-change confirmation; activity editing via bottom sheets and duration scroll wheels.
- Categories are user-created, optional (one per routine), colored and reorderable. Deleting a category uncategorizes its routines.

## 3. Routine execution
- Only one active countdown timer or routine at a time.
- Support automatic progression or waiting for user confirmation, with configurable transitions.
- Controls: pause/resume, restart current activity, skip forward, return to previous activity, add/subtract time, restart routine, end routine and jump to any activity.
- Allow editing upcoming activities during playback; changes apply to the current session only, never silently change the saved routine.
- Users cannot navigate elsewhere inside the app while a session is active (including paused sessions). Session-related controls and editing remain accessible. Complete or end the session to return to other app areas.
- Confirm before ending a session to prevent accidental termination.
- No simultaneous timers or stopwatch mode.

## 4. Active timer display
Standard display only initially. Include routine name, current activity name, current activity remaining time and original duration, notes, overall progress, activity position, round position when repeating, total elapsed time, total remaining time and the immediately following activity with its duration. Make playback controls accessible without clutter. No expandable upcoming-activity list and no minimalist display mode. Use a liquid-fill countdown with coordinated activity colors, ±10-second quick adjustments, a more-controls bottom sheet and a dedicated manual transition display. See DESIGN.md.

- Completion: minimal checkmark, routine name, actual duration, completed activity count, history confirmation, Done and Repeat. Repeat starts a new session from saved settings. Early ending returns directly to the library and records history.

## 5. Audio and feedback
Optional and customizable sound alerts, spoken countdowns, vibration and silent mode. Provide spoken announcements of activity names and durations, remaining time at selected intervals and routine completion. Allow enabling/disabling announcements and choosing available voices. No controls for speaking speed or voice volume, and no spoken announcements of upcoming activities. Prefer offline device text-to-speech where feasible; actual voice availability must be validated on both platforms; background behavior is deferred.

## 6. Reliability and interruptions
- Initial scope: foreground execution in an installed, offline-first Progressive Web App (PWA), hosted on GitHub Pages. iPhone-first testing; Android compatibility remains a goal, not a verified result.
- Continue normally without internet after initial installation and caching.
- Persist active routine state locally. After unexpected closure, restore the last saved activity and remaining time as paused; require explicit Resume or End. Do not advance based on time spent closed or replay missed alerts.
- Locked-screen execution, background progression and alerts, lock-screen controls, and music/podcast compatibility are deferred. Reliable support may require a different architecture later.
- Phone-call interruption behavior and device-restart recovery require further validation; do not promise uninterrupted execution.
- Automatically keep the screen awake during active foreground sessions where supported, without a user-facing setting; verify on real devices.

## 7. Regular timer
Provide a standalone countdown timer with hours/minutes/seconds, favorite durations, customizable alerts and optional automatic repetition. No label field, recent-timer list or stopwatch. Same one-active-session constraint applies. Favorites start immediately. Support fixed-count and indefinite repetition. No spoken announcements. Remain on the timer screen at completion. Favorites store duration only and use current alert and repeat settings. Controls: pause/resume, restart, end, ±10-second quick adjustments and precise time adjustment.

## 8. Completion history
Keep a simple local history containing routine name, date/time, actual session duration and whether completed or ended early. No individual deletion or clear-history action. Detailed statistics and streaks are deferred. Uninstalling or clearing app data may remove history; retention is not guaranteed against OS-level deletion. Actual duration excludes paused time and includes preparation and transitions. Define how skips, restarts and manual-transition waiting affect duration and completion status during detailed design. Exclude standalone timers. Group history by date, newest first; no filters, search or details screen. Preserve original routine name, icon and color even after rename or deletion.

## 9. Design and accessibility
One permanent light design. No dark mode, system-theme switching, custom app accent settings, landscape support, keep-awake setting or dedicated larger-text setting requested. No extra display mode initially. Baseline legibility, accessible controls and platform accessibility compatibility should still be evaluated; do not intentionally disable system accessibility without review. Approved direction: modern, premium, playful; balanced colors, soft corners, four tabs (Routines, Timer, History, Settings). See DESIGN.md; exact design tokens remain preliminary.

Settings: notifications, optional interface haptics, built-in offline sound library with previews, category management. No imported sounds, help, feedback, privacy or about screens initially. First launch opens empty library directly; no onboarding. Public-release privacy obligations remain to be reviewed.

## 10. Data and business model
Local storage, offline-first, no accounts, advertisements or subscriptions initially. No backend or cloud service required by current product scope. Consider import/export, backups and cloud synchronization later. Review privacy and data retention before any public release or account features.

## 11. Proposed implementation sequence (not yet approved)
1. Complete technical planning for the approved foreground PWA scope; initial iPhone prototype feasibility testing is complete.
2. Establish countdown engine, persistence, routine editing and standalone timer.
3. Add routine repetition, transitions, session recovery and advanced playback.
4. Add speech, sound, vibration and customization.
5. Add library organization, duplication, history and favorite durations.
6. Refine visual design and test all approved features on real iPhone and Android devices.
7. Personal-use release and extended testing; consider public release only afterward.

All confirmed features remain intended for the personal-use product except the explicitly deferred capabilities in section 6. Milestones are incremental implementation proposals.

## 12. Acceptance and verification goals
- Saved routines persist after reopening; routine order, group repetition and individual durations are respected.
- Foreground countdown accuracy and paused session recovery are verified with real-device tests. Background and lock scenarios are deferred.
- Manual transitions wait for confirmation; automatic transitions honor configured delays.
- Temporary playback edits leave saved routines unchanged.
- Starting another session is impossible during an active session via normal in-app navigation.
- Voice/sound/vibration respect applicable routine and activity settings.
- Standalone countdown and repeat operate correctly.
- History reflects completed and early-ended routines, excludes paused time, includes preparation and transitions, and provides no deletion action.
- Library starts routines only from details; paused sessions prevent in-app navigation.
- Standalone favorites use current alert/repeat settings; approved controls work correctly.
- Automatic screen wake lock works where supported.
- Core functionality is usable offline without signing up.

Detailed acceptance tests and timing tolerances will be defined before implementation. The disposable Routine Timer Lab v0.1 prototype passed foreground countdown/transitions, foreground sound/voice, offline launch/execution and pause/resume on the owner’s iPhone. Locked-screen testing failed; music paused during the compatibility test; background operation was deferred without a separate test. Session recovery failed (session lost) and must be implemented and retested. These results do not certify the production application or Android behavior.

## 13. Open decisions
- Final app name, icon, exact typography, spacing and palette tokens.
- Specific PWA framework, storage implementation and development setup; platform-specific capabilities and fallbacks.
- Duration limits, repeat limits, default settings for new routines.
- Exact semantics of transition timing, pause/resume, skip, restart, time adjustment and session history calculations.
- Exact announcement timing, interruption handling and available offline voices.
- Detailed standalone timer defaults and repeat/adjustment semantics; wake-lock behavior during interruptions and paused sessions.
- Accessibility details and release requirements.

## 14. Project workflow
Use ChatGPT for product/design decisions and mentorship; use Codex for repository-aware technical planning, implementation, testing and review when development begins. Obtain owner approval for significant decisions. Keep this document updated as approved requirements change; later store it in the code repository alongside design, architecture, testing and agent instructions. Build incrementally and verify before declaring features complete.
