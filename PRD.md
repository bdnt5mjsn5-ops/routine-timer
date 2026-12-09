# Routine Timer — Product Requirements Document

**Version:** 1.6 (approved feedback rounds 01–03)

**Working name:** Routine Timer  
**Stage:** Initial feasibility complete; design decisions confirmed; technical planning underway

## 1. Product vision
A beautiful, intuitive, universal countdown routine timer for iPhone and Android. Users create and save sequences of individually timed activities for stretching, workouts, studying, cooking, meditation or other purposes. The app is initially for the owner's personal use, with a possible public release after several months of testing. The owner has no programming experience.

Prioritize simplicity, customization, reliable timing, offline operation and polished design. Avoid unnecessary infrastructure and feature creep.

## 2. Routine library and editing
- Create, edit, save, delete and duplicate routines.
- Display routines in a simple list. Tap a routine to open details, then Start; no library quick-start button.
- Support favorites, manual ordering, alphabetical sorting and sorting by recent usage.
- Allow custom routine icons and colors.
- Create, duplicate, delete and drag to reorder individual countdown activities.
- Each activity has a name, duration and optional notes. It uses the routine’s color and applicable settings.
- A routine contains a single ordered list of activities and runs one pass.
- The routine options menu starts with Routine Settings, followed by Duplicate and Delete. Settings can be saved from that menu or edited as part of a routine draft. Transitions between activities use the routine’s configurable delay.
- No temporary unsaved routines.

- Manual saving with unsaved-change confirmation; activity editing via bottom sheets and duration scroll wheels.

## 3. Routine execution
- Only one active countdown timer or routine at a time.
- Every routine starts with five seconds of preparation. Activities progress automatically, using the configured transition delay when there is a next activity.
- Controls: pause/resume, restart current activity, skip forward, return to previous activity, add/subtract time, restart routine, end routine and jump to any activity.
- Allow editing upcoming activities during playback; changes apply to the current session only, never silently change the saved routine.
- Users cannot navigate elsewhere inside the app while a session is active (including paused sessions). Session-related controls and editing remain accessible. Complete or end the session to return to other app areas.
- Confirm before ending a session to prevent accidental termination.
- No simultaneous timers or stopwatch mode.

## 4. Active timer display
Standard display only initially. Include routine name, current activity name, current activity remaining time and original duration, notes, overall progress, activity position, total elapsed time, total remaining time and the immediately following activity with its duration. Make playback controls accessible without clutter. No expandable upcoming-activity list and no minimalist display mode. Use a liquid-fill countdown with the routine color, ±10-second quick adjustments, and a more-controls bottom sheet. See DESIGN.md.

- Completion: minimal checkmark, routine name, actual duration, completed activity count, Done and Repeat. Repeat starts a new session from saved settings. Early ending returns directly to the library.

## 5. Audio and feedback
- Enable sounds is the audible master control for routine and standalone alerts. Turning it off preserves subordinate choices and suppresses audible output. Vibration and interface haptics are independent.
- New routines enable sounds, vibration, speech, activity starts and routine completion by default. Chime and Female — Calm are the defaults. Existing explicit choices persist through migration.
- Routines use five seconds as the sole remaining-time cue. Speech covers preparation, the next activity when it begins, timed transitions and completion. Four bundled English voices provide consistent fixed phrases. When a local synthesizer voice is available, Device voice can speak activity names and durations. If it cannot start, use a fixed bundled phrase. Standalone timers provide alert sounds and vibration.
- Use foreground media playback shared with previews. Route through the Audio Session playback category where supported. The target is foreground operation under iPhone Silent Mode and Focus, subject to physical-device verification. Keep user media volume and output unchanged. Background and locked-screen execution and compatibility with other media remain deferred.

## 6. Reliability and interruptions
- Initial scope: foreground execution in an installed, offline-first Progressive Web App (PWA), hosted on GitHub Pages. iPhone-first testing; Android compatibility remains a goal, not a verified result.
- Continue normally without internet after initial installation and caching.
- Persist active routine state locally. After unexpected closure, restore the last saved activity and remaining time as paused; require explicit Resume or End. Do not advance based on time spent closed or replay missed alerts.
- Locked-screen execution, background progression and alerts, lock-screen controls, and music/podcast compatibility are deferred. Reliable support may require a different architecture later.
- Phone-call interruption behavior and device-restart recovery require further validation; do not promise uninterrupted execution.
- Automatically keep the screen awake during active foreground sessions where supported, without a user-facing setting; verify on real devices.

## 7. Regular timer
Provide a standalone countdown timer with hours/minutes/seconds, favorite durations, customizable alerts. No label field, recent-timer list or stopwatch. Same one-active-session constraint applies. Each timer runs once and stays on the timer screen at completion. Favorites start immediately using the current alert settings. No spoken announcements. Controls: pause/resume, restart, end, ±10-second quick adjustments and precise time adjustment.

## 8. Session summary and retention
The completion summary is temporary and shows actual duration and completed activity count. Actual duration includes preparation and transitions and excludes paused time. Saved routines and active checkpoints persist on the device.

## 9. Design and accessibility
One permanent light design. No dark mode, system-theme switching, custom app accent settings, landscape support, keep-awake setting or dedicated larger-text setting requested. No extra display mode initially. Baseline legibility, accessible controls and platform accessibility compatibility should still be evaluated; do not intentionally disable system accessibility without review. The visual system uses Porcelain and white, solid Electric Indigo actions, lavender secondary surfaces, coral accents, and selective gradients. Pair foregrounds and backgrounds to meet WCAG 2.2 AA contrast, including throughout the liquid countdown. Use locally bundled Plus Jakarta Sans with natural kerning and large tabular countdowns. Apply it across the existing screens, including the two tabs (Routines and Timer), and retain saved routine colors. See DESIGN.md for the palette and component styles.

A top-right gear on both main screens opens application Settings with interface haptics and a built-in offline Sound library with sound and voice previews. A Back action returns to the screen that opened it. No imported sounds, help, feedback, privacy or about screens initially. First launch opens empty library directly; no onboarding. Public-release privacy obligations remain to be reviewed.

## 10. Data and business model
Local storage, offline-first, no accounts, advertisements or subscriptions initially. No backend or cloud service required by current product scope. Consider import/export, backups and cloud synchronization later. Review privacy and data retention before any public release or account features.

## 11. Proposed implementation sequence (not yet approved)
1. Complete technical planning for the approved foreground PWA scope; initial iPhone prototype feasibility testing is complete.
2. Establish countdown engine, persistence, routine editing and standalone timer.
3. Add transitions, session recovery and playback controls.
4. Add speech, sound, vibration and customization.
5. Add library organization, duplication and favorite durations.
6. Refine visual design and test all approved features on real iPhone and Android devices.
7. Personal-use release and extended testing; consider public release only afterward.

All confirmed features remain intended for the personal-use product except the explicitly deferred capabilities in section 6. Milestones are incremental implementation proposals.

## 12. Acceptance and verification goals
- Saved routines persist after reopening; routine order and individual durations are respected.
- Foreground countdown accuracy and paused session recovery are verified with real-device tests. Background and lock scenarios are deferred.
- Routines prepare for five seconds, run their activities once and automatically honor configured delays.
- Temporary playback edits leave saved routines unchanged.
- Starting another session is impossible during an active session via normal in-app navigation.
- Voice and sound follow Enable sounds and their individual routine settings. Vibration is independent. The five-second cue plays once per phase. Asset playback, offline cache and foreground iPhone audio are verified separately.
- Standalone timers finish after a single countdown and can be restarted manually.
- The routine completion summary shows actual duration and completed activity count. Duration excludes pauses and includes preparation and transitions. Ending early returns directly to the library.
- Library starts routines only from details; paused sessions prevent in-app navigation.
- Standalone favorites use current alert settings; approved controls work correctly.
- Automatic screen wake lock works where supported.
- Core functionality is usable offline without signing up.

Detailed acceptance tests and timing tolerances will be defined before implementation. The disposable Routine Timer Lab v0.1 prototype passed foreground countdown/transitions, foreground sound/voice, offline launch/execution and pause/resume on the owner’s iPhone. Locked-screen testing failed; music paused during the compatibility test; background operation was deferred without a separate test. Session recovery failed (session lost) and must be implemented and retested. These results do not certify the production application or Android behavior.

## 13. Open decisions
- Final app name and install icon.
- Specific PWA framework, storage implementation and development setup; platform-specific capabilities and fallbacks.
- Duration limits and default settings for new routines.
- Exact semantics of transition timing, pause/resume, skip, restart, time adjustment and completion summary calculations.
- Interruption handling and available offline voices.
- Detailed standalone timer defaults and adjustment semantics; wake-lock behavior during interruptions and paused sessions.
- Accessibility details and release requirements.

## 14. Project workflow
Use ChatGPT for product/design decisions and mentorship; use Codex for repository-aware technical planning, implementation, testing and review when development begins. Obtain owner approval for significant decisions. Keep this document updated as approved requirements change; later store it in the code repository alongside design, architecture, testing and agent instructions. Build incrementally and verify before declaring features complete.
