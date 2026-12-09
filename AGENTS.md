# Working on Routine Timer

- Read [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md) before changing product behavior. Treat them as approved specifications and preserve them unless the owner approves a revision.
- Use an implementation branch and prepare changes for review. GitHub Pages publishes from the root of main when branch deployment is enabled. Get owner approval before pushing public releases.
- Keep the app framework-free and offline-first. Runtime code belongs in `app/`, with browser APIs isolated from the clock engine. Development and build scripts use Node.js 22 or later.
- Keep timing deterministic. Pass a monotonic timestamp into the engine, separate animation and feedback from countdown state, and test every new boundary or recovery behavior with explicit timestamps.
- Keep checkpoint writes and schema migrations atomic at the local storage key. Preserve recoverability and the one-session guard when changing session control flow. Treat saved routines as immutable during execution. Keep runtime plans flat and put compatibility for retired shapes in storage migration.
- Keep the bundle independent of external networks. Use the shared media player for previews and execution, keep all audio cacheable, and send custom activity names only to voices declared local by the browser. Use relative URLs for `/routine-timer/`. Run the build after changing any site asset and commit the regenerated root `sw.js` alongside the change. Keep the root `.nojekyll` marker.
- Run `npm test`, `npm run build`, and the relevant `npm run test:browser` checks. Use `CHROMIUM_PATH` for an installed Chromium. Record observed tests and remaining real-device work in [TESTING.md](TESTING.md).
- Use the shared `styles.css` tokens and [DESIGN.md](DESIGN.md) for the bold, permanently light design. Preserve user-selected routine colors, tabular countdowns, safe areas, touch targets, reduced motion and small-screen text wrapping. Keep the duration wheel’s visual row height in sync with its interaction code.
- Ship any font changes with local files and their redistribution license. Verify font loading after an offline reload and review representative mobile screens. Avoid claiming device support based on emulation.
- Use synthetic data in tests and leave browser data, secrets, local settings, `dist/` and screenshots out of commits.
