# Routine Timer

Routine Timer is a light, offline-first countdown app for iPhone and Android. Build a sequence of activities, save it on your device, and follow it with a liquid countdown. A separate Timer tab handles one-off countdowns and favorite durations. The app has no account or server.

## Open the app

Open [Routine Timer](https://bdnt5mjsn5-ops.github.io/routine-timer/) in Safari on your iPhone. Choose **Create routine**, give it a name, add a timed activity, and save. Open the routine’s details and choose **Start routine**.

To install it, tap **Share → Add to Home Screen** and enable **Open as Web App** if offered. Open the app from its icon while online so it can cache the release. On Android, choose **Install app** or **Add to Home screen** in Chrome’s menu when offered.

The website is public. Each installation stores its own routines, timer favorites, and preferences. Clearing site data or removing the app can remove those records.

## GitHub Pages settings

In the [repository’s Pages settings](https://github.com/bdnt5mjsn5-ops/routine-timer/settings/pages), choose **Deploy from a branch** under **Build and deployment → Source**. Set **Branch** to **main**, select **/ (root)**, and choose **Save**. GitHub Pages publishes the checked-in site files from that folder.

## Development

With Node.js 22 or later, use `npm run dev` for local development and `npm test` for timer and storage tests. For browser tests, use `npm ci`, `npx playwright install chromium`, and `npm run test:browser`. You can set `CHROMIUM_PATH` to an installed Chromium binary.

Run `npm run build` after changing any site asset. Commit the regenerated root `sw.js` with the change. The build also stages identical production files in `dist/` for testing. An installed service worker updates when the last tab running the previous version closes.

Routine Timer pairs a Porcelain canvas and solid indigo actions with lavender and coral surfaces, saved-color routine cards, and locally bundled Plus Jakarta Sans. The app caches the font subsets alongside the other production assets for offline use. See [the design specification](DESIGN.md) and [font license](fonts/OFL-1.1.txt).

## Using the app

- **Routines** opens the library. Use the sort button for manual, alphabetical, and recent ordering. In the editor, use the drag handles to reorder rows and the row menus to duplicate or delete them. Open an activity to edit its name, time or notes. Routines start with five seconds of preparation and advance automatically. From routine details, open **Routine options → Routine settings** to change the transition delay, alerts or speech.
- **Timer** sets a standalone countdown. The heart saves the current duration. Tapping a saved duration starts immediately with the current alert settings and ends after one countdown.
- Tap the gear at the top right of **Routines** or **Timer** to open Settings. The Sound library previews five alert sounds and four bundled English voices. When an offline device voice is available, you can preview it and select it in Routine Settings.

During a session, use **End** or finish the countdown to return to the tabs. If a session is interrupted, open the app and choose **Resume** or **End**. Keep the app open in the foreground while timing. Enable sounds controls audible alerts and speech. Vibration has its own switch. Bundled voices use fixed phrases, while Device voice speaks custom activity names and durations using a local voice reported by the browser. If device speech cannot start, the app plays a generic bundled phrase. The app requests media playback routing where supported. Foreground audio with the iPhone Silent Mode switch, Focus, and other media still needs device verification. See [audio attribution](AUDIO_ASSETS.md).

The approved requirements are in [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md). [ARCHITECTURE.md](ARCHITECTURE.md) documents implementation choices. [TESTING.md](TESTING.md) records coverage and device checks.
