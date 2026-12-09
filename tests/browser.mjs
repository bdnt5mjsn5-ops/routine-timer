import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from 'playwright';

const port = Number(process.env.BROWSER_TEST_PORT) || 3419;
const url = `http://localhost:${port}/routine-timer/`;
let server;
let browser;

before(async () => {
  await mkdir('test-results', { recursive: true });
  server = spawn(process.execPath, ['scripts/serve.mjs'], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error('Preview failed with status ' + code)));
  });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
});
after(async () => {
  await browser?.close();
  server?.kill();
});

async function browserPage(overrides = {}) {
  const context = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: 'chromium',
    deviceScaleFactor: 1, ...overrides });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto(url);
  return { context, page, failures };
}

const button = (root, name) => root.getByRole('button', { name, exact: true });
const sheet = (page) => page.getByRole('dialog');
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('routine-timer:data')));
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor();
const choose = (root, name, value) => root.getByLabel(name, { exact: true }).selectOption(value);

async function wheel(root, key, unit, value) {
  const element = root.locator(`[data-duration="${key}"] .wheel`).nth(unit);
  await element.focus();
  const current = Number(await element.getAttribute('aria-valuenow'));
  const step = current === 0 || value < current ? 'Home' : 'ArrowUp';
  if (current !== value) {
    await element.press(step);
    let initial = step === 'Home' ? 0 : current + 1;
    while (initial + 5 <= value) { await element.press('PageUp'); initial += 5; }
    for (; initial < value; initial++) await element.press('ArrowUp');
  }
  assert.equal(Number(await element.getAttribute('aria-valuenow')), value);
}

async function namedActivity(page, name, seconds) {
  await sheet(page).getByLabel('Activity name', { exact: true }).fill(name);
  await wheel(sheet(page), 'activity-duration', 1, 0);
  await wheel(sheet(page), 'activity-duration', 2, seconds);
  await button(sheet(page), 'Done').click();
}

async function beginClock(page) {
  const start = new Date(Date.now() + 1000);
  await page.clock.install({ time: new Date(start.getTime() - 1000) });
  await page.clock.pauseAt(start);
}

test('mobile editing, sorting, app navigation and direct routine settings', async () => {
  const { page, context, failures } = await browserPage();
  try {
    await heading(page, 'Your routines');
    await page.screenshot({ path: 'test-results/01-library-empty.png' });
    assert.deepEqual(await page.getByRole('navigation').getByRole('button').allTextContents(), ['Routines', 'Timer']);
    const gear = await button(page, 'Settings').boundingBox();
    assert.ok(gear.x + gear.width > 355 && gear.y < 50 && gear.width >= 44 && gear.height >= 44);
    await button(page, 'Settings').click();
    await heading(page, 'Settings');
    assert.equal(await page.getByRole('navigation').count(), 0);
    assert.equal(await button(page, 'Manage categories').count(), 0);
    assert.equal(await button(page, 'Notifications').count(), 0);
    await page.getByRole('switch', { name: 'Interface haptics' }).check();
    await button(page, 'Sound library').click();
    await button(sheet(page), 'Preview Chime').click();
    await button(sheet(page), 'Close').click();
    assert.equal((await saved(page)).settings.haptics, true);
    await button(page, 'Back').click();
    await heading(page, 'Your routines');
    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Unsaved');
    await button(page, 'Cancel').click();
    await heading(sheet(page), 'Discard changes?');
    await button(sheet(page), 'Discard changes').click();
    assert.equal((await saved(page)).routines.length, 0);

    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Morning mobility');
    await page.getByLabel('Sun', { exact: true }).check();
    assert.equal(await page.getByRole('radio', { name: 'indigo', exact: true }).isChecked(), true);
    await page.getByRole('radio', { name: 'coral', exact: true }).check();
    assert.equal(await page.getByLabel('Category', { exact: true }).count(), 0);
    await button(page, 'Add activity').click();
    await sheet(page).getByLabel(/Notes/).fill('Keep shoulders relaxed.\nBreathe slowly.');
    assert.equal(await sheet(page).getByText('Advanced settings', { exact: true }).count(), 0);
    assert.equal(await sheet(page).getByRole('group', { name: 'Color' }).count(), 0);
    await page.screenshot({ path: 'test-results/06-edit-activity.png' });
    await namedActivity(page, 'Shoulder circles', 8);
    assert.equal(await button(page, 'Add group').count(), 0);
    await button(page, 'Add activity').click();
    await namedActivity(page, 'Deep breathing', 3);
    await button(page, 'Add activity').click();
    await namedActivity(page, 'Neck stretch', 4);
    const activityRows = page.locator('.editor-items [data-reorder-item]');
    await activityRows.nth(2).evaluate((row) => row.scrollIntoView({ block: 'center' }));
    const drag = await activityRows.nth(2).locator('[data-drag]').boundingBox();
    const target = await activityRows.nth(1).boundingBox();
    await page.mouse.move(drag.x + drag.width / 2, drag.y + drag.height / 2);
    await page.mouse.down();
    await page.mouse.move(drag.x + drag.width / 2, target.y + 5, { steps: 8 });
    await page.mouse.up();
    assert.match(await activityRows.nth(1).innerText(), /Neck stretch/);
    await button(page, 'Options for Neck stretch').click();
    await button(sheet(page), 'Duplicate activity').click();
    await button(page, 'Options for Neck stretch copy').click();
    await button(sheet(page), 'Delete activity').click();
    assert.equal(await activityRows.count(), 3);
    await button(page, 'Routine settings').click();
    for (const label of ['Enable sounds', 'Vibration', 'Enable speech', 'Activity starts', 'Routine completion']) {
      assert.equal(await sheet(page).getByRole('switch', { name: label, exact: true }).isChecked(), true);
    }
    assert.equal(await sheet(page).getByLabel('Voice', { exact: true }).inputValue(), 'female-calm');
    await choose(sheet(page), 'Alert sound', 'pulse');
    await button(sheet(page), 'Done').click();
    await button(page, 'Save').click();
    await heading(page, 'Routine details');
    assert.equal((await saved(page)).routines[0].color, 'coral');
    assert.equal((await saved(page)).routines[0].settings.sound, 'pulse');
    await button(page, 'Routine options').click();
    assert.deepEqual(await sheet(page).locator('.tool-row').evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('aria-label'))), ['Routine settings', 'Duplicate routine', 'Delete routine']);
    await button(sheet(page), 'Routine settings').click();
    for (const field of ['Routine rounds', 'Preparation', 'Advance to next activity', 'Speak remaining time']) {
      assert.equal(await sheet(page).getByText(field, { exact: true }).count(), 0);
    }
    await wheel(sheet(page), 'delay', 2, 2);
    await choose(sheet(page), 'Alert sound', 'zen');
    await sheet(page).getByRole('switch', { name: 'Enable sounds' }).uncheck();
    assert.equal(await sheet(page).getByLabel('Alert sound').isVisible(), false);
    assert.equal(await sheet(page).getByLabel('Voice', { exact: true }).isVisible(), false);
    assert.equal(await sheet(page).getByRole('switch', { name: 'Vibration' }).isVisible(), true);
    await button(sheet(page), 'Save').click();
    assert.equal((await saved(page)).routines[0].settings.enableSounds, false);
    assert.equal((await saved(page)).routines[0].settings.sound, 'zen');
    await button(page, 'Routine options').click();
    await button(sheet(page), 'Routine settings').click();
    assert.equal(await sheet(page).getByLabel('Alert sound').isVisible(), false);
    await sheet(page).getByRole('switch', { name: 'Enable sounds' }).check();
    assert.equal(await sheet(page).getByLabel('Alert sound').inputValue(), 'zen');
    await page.screenshot({ path: 'test-results/07-direct-routine-settings.png' });
    await button(sheet(page), 'Save').click();
    await heading(page, 'Routine details');
    assert.equal((await saved(page)).routines[0].settings.delay, 2);
    assert.equal((await saved(page)).routines[0].settings.sound, 'zen');
    assert.deepEqual((await saved(page)).routines[0].items.map((activity) => activity.name),
      ['Shoulder circles', 'Neck stretch', 'Deep breathing']);
    await page.screenshot({ path: 'test-results/02-routine-details.png', fullPage: true });

    await button(page, 'Add to favorites').click();
    await button(page, 'Routine options').click();
    await button(sheet(page), 'Duplicate routine').click();
    await page.getByRole('heading', { name: 'Morning mobility copy' }).waitFor();
    await button(page, 'Back').click();
    assert.equal(await button(page, 'Start routine').count(), 0);
    await button(page, 'Favorites').click();
    await button(page, 'Morning mobility').waitFor();
    assert.equal(await button(page, 'Morning mobility copy').count(), 0);
    await button(page, 'Sort and reorder routines').click();
    await button(sheet(page), 'Reorder routines').click();
    await page.getByRole('button', { name: /Move Morning mobility copy/ }).press('ArrowUp');
    await button(page, 'Done').click();
    assert.equal((await saved(page)).routines[0].name, 'Morning mobility copy');
    assert.equal(await page.getByRole('searchbox').count(), 0);
    await button(page, 'Sort and reorder routines').click();
    await button(sheet(page), 'Name A–Z').click();
    assert.equal(await page.locator('.routine-row .row-open').first().getAttribute('aria-label'), 'Morning mobility');
    await button(page, 'Morning mobility').click();
    await beginClock(page);
    await button(page, 'Start routine').click();
    await heading(page, 'Get ready');
    assert.equal(await page.locator('#countdown').innerText(), '00:05');
    assert.equal(await button(page, 'Add 10 seconds').count(), 0);
    assert.equal(await button(page, 'Settings').count(), 0);
    await page.clock.runFor(4900);
    await heading(page, 'Get ready');
    await page.clock.runFor(200);
    await heading(page, 'Shoulder circles');
    assert.equal(await page.locator('#liquid').evaluate((node) =>
      getComputedStyle(node).getPropertyValue('--routine-source').trim()), '#ff9eaa');
    await page.clock.runFor(8000);
    await heading(page, 'Transition');
    assert.equal(await page.getByRole('navigation').count(), 0);
    await page.clock.runFor(2100);
    await heading(page, 'Neck stretch');
    assert.equal(await page.locator('#liquid').evaluate((node) =>
      getComputedStyle(node).getPropertyValue('--routine-source').trim()), '#ff9eaa');
    await page.screenshot({ path: 'test-results/03-active-routine.png', fullPage: true });
    await button(page, 'End').click();
    await button(sheet(page), 'End session').click();
    await heading(page, 'Your routines');
    await button(page, 'Sort and reorder routines').click();
    await button(sheet(page), 'Recently used').click();
    assert.equal(await page.locator('.routine-row .row-open').first().getAttribute('aria-label'), 'Morning mobility');
    await button(page, 'Morning mobility copy').click();
    await button(page, 'Routine options').click();
    await button(sheet(page), 'Delete routine').click();
    await button(sheet(page), 'Delete routine').click();
    assert.equal((await saved(page)).routines.length, 1);
    assert.equal((await saved(page)).active, null);
    assert.equal(Object.hasOwn(await saved(page), 'history'), false);
    assert.deepEqual(failures, []);
  } finally { await context.close(); }
});

test('offline migration, exact paused recovery, temporary editing and manual replay', async () => {
  const { page, context, failures } = await browserPage({ viewport: { width: 320, height: 680 } });
  try {
    const original = 'A very long first activity name wraps on narrow screens even with a continuous word';
    const note = 'Instructions repeat. '.repeat(65);
    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Recovery and saved settings');
    await button(page, 'Add activity').click();
    await sheet(page).getByLabel(/Notes/).fill(note);
    await namedActivity(page, original, 9);
    await button(page, 'Add activity').click();
    await namedActivity(page, 'Original follow-up', 5);
    await button(page, 'Save').click();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const pwa = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const manifest = await (await fetch('./manifest.webmanifest')).json();
      const sizes = await Promise.all(manifest.icons.map(async (icon) => {
        const response = await fetch(icon.src);
        const bitmap = await createImageBitmap(await response.blob());
        return bitmap.width + 'x' + bitmap.height;
      }));
      return { scope: registration.scope, start: manifest.start_url, display: manifest.display, sizes, caches: await caches.keys() };
    });
    assert.equal(pwa.scope, url);
    assert.equal(pwa.start, './');
    assert.equal(pwa.display, 'standalone');
    assert.deepEqual(pwa.sizes, ['192x192', '512x512', '512x512']);
    assert.match(pwa.caches[0], /routine-timer:\/routine-timer\//);
    await beginClock(page);
    await button(page, 'Start routine').click();
    await heading(page, 'Get ready');
    await page.clock.runFor(5050);
    await heading(page, original);
    await page.clock.runFor(2100);
    await button(page, 'Pause').click();
    const pausedClock = await page.locator('#countdown').innerText();
    await page.clock.runFor(5100);
    assert.equal(await page.locator('#countdown').innerText(), pausedClock);
    assert.equal(await page.getByRole('navigation').count(), 0);
    await button(page, 'More controls').click();
    await button(sheet(page), 'Edit upcoming activities').click();
    await sheet(page).getByRole('button', { name: /Original follow-up/ }).click();
    await sheet(page).getByLabel('Activity name', { exact: true }).fill('Temporary follow-up');
    await button(sheet(page), 'Done').click();
    await page.getByText('Temporary follow-up', { exact: true }).waitFor();
    assert.equal((await saved(page)).routines[0].items[1].name, 'Original follow-up');
    await page.evaluate(() => {
      const key = 'routine-timer:data';
      const stored = JSON.parse(localStorage.getItem(key));
      stored.version = 2;
      const routine = stored.routines[0];
      const [first, second] = routine.items;
      routine.color = 'blue';
      stored.active.color = 'blue';
      first.color = 'blue';
      first.overrides = { mode: 'manual', sound: 'none' };
      routine.settings.repeat = 2;
      routine.items = [{ id: 'group', type: 'group', repeat: 3, items: [first, second] }];
      routine.favorite = true;
      stored.timer.favorites = [5, 42];
      stored.timer.repeat = 'forever';
      delete stored.timer.enableSounds;
      stored.timer.silent = true;
      stored.active.plan = { entries: stored.active.plan, occurrences: [[0], [1], [0], [1]] };
      localStorage.setItem(key, JSON.stringify(stored));
    });
    await context.setOffline(true);
    await page.reload();
    await page.getByText('Session recovered', { exact: true }).waitFor();
    assert.equal(await page.locator('#countdown').innerText(), pausedClock);
    const migrated = await saved(page);
    assert.equal(migrated.version, 4);
    assert.equal(Object.hasOwn(migrated, 'history'), false);
    assert.equal(Object.hasOwn(migrated, 'categories'), false);
    assert.equal(migrated.routines[0].favorite, true);
    assert.equal(migrated.routines[0].color, 'blue');
    assert.equal(migrated.active.color, 'blue');
    assert.equal(await page.locator('.active-page').evaluate((node) =>
      getComputedStyle(node).getPropertyValue('--routine-source').trim()), '#4b76ce');
    assert.deepEqual(migrated.routines[0].items.map((activity) => activity.name), [original, 'Original follow-up']);
    assert.equal(migrated.routines[0].items[0].notes, note);
    assert.equal(Object.hasOwn(migrated.routines[0].items[0], 'overrides'), false);
    assert.equal(Object.hasOwn(migrated.routines[0].items[0], 'color'), false);
    assert.equal(Object.hasOwn(migrated.routines[0].settings, 'repeat'), false);
    assert.deepEqual(migrated.timer.favorites, [5, 42]);
    assert.equal(migrated.timer.enableSounds, false);
    assert.equal(Object.hasOwn(migrated.timer, 'repeat'), false);
    assert.equal(await button(page, 'More controls').count(), 0);
    assert.equal(await page.getByRole('navigation').count(), 0);
    await page.screenshot({ path: 'test-results/04-recovered-320px.png', fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await button(page, 'Resume').click();
    await button(page, 'More controls').click();
    await button(sheet(page), 'Adjust time').click();
    await sheet(page).getByLabel('Subtract time').check();
    await wheel(sheet(page), 'adjustment', 2, 8);
    await button(sheet(page), 'Apply adjustment').click();
    await heading(page, 'Temporary follow-up');
    await page.clock.runFor(5300);
    await heading(page, 'Routine complete');
    await page.getByText('Actual duration').waitFor();
    await page.getByText('Activities completed').waitFor();
    assert.equal(await page.getByText(/saved to history/i).count(), 0);
    assert.equal((await saved(page)).active, null);
    await button(page, 'Repeat routine').click();
    await heading(page, 'Get ready');
    await page.clock.runFor(5050);
    await heading(page, original);
    await page.getByText('Original follow-up', { exact: true }).waitFor();
    await button(page, 'End').click();
    await button(sheet(page), 'End session').click();
    assert.equal((await saved(page)).active, null);
    assert.equal(Object.hasOwn(await saved(page), 'history'), false);
    await page.reload();
    await heading(page, 'Your routines');
    await button(page, 'Recovery and saved settings').waitFor();
    assert.deepEqual(failures, []);
  } finally { await context.close(); }
});

test('standalone favorites, single countdown, precise controls and unsupported capabilities', async () => {
  const context = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    for (const name of ['vibrate', 'wakeLock']) Object.defineProperty(navigator, name, { value: undefined });
    for (const name of ['AudioContext', 'webkitAudioContext', 'speechSynthesis', 'Notification']) {
      Object.defineProperty(window, name, { value: undefined });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(url);
    await button(page, 'Timer').click();
    await beginClock(page);
    await wheel(page, 'timer', 1, 0);
    await wheel(page, 'timer', 2, 3);
    await button(page, 'Save duration as a favorite').click();
    assert.equal(await page.getByLabel('Repeat', { exact: true }).count(), 0);
    assert.equal(await page.getByLabel('Total countdowns').count(), 0);
    await page.getByRole('switch', { name: 'Vibration' }).check();
    await choose(page, 'Alert sound', 'zen');
    await page.getByRole('switch', { name: 'Enable sounds' }).uncheck();
    assert.equal(await page.getByLabel('Alert sound').isVisible(), false);
    assert.equal(await page.getByRole('switch', { name: 'Vibration' }).isChecked(), true);
    await page.getByRole('switch', { name: 'Enable sounds' }).check();
    assert.equal(await page.getByLabel('Alert sound').inputValue(), 'zen');
    await page.clock.runFor(4300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'test-results/05-timer-setup.png', fullPage: true });
    await button(page, '3s').click();
    await page.locator('#countdown').waitFor();
    assert.equal((await saved(page)).active.originalMs, 3000);
    assert.equal((await saved(page)).active.settings.sound, 'zen');
    await button(page, 'Add 10 seconds').click();
    assert.equal(await page.locator('#countdown').innerText(), '00:13');
    await button(page, 'Restart').click();
    assert.equal(await page.locator('#countdown').innerText(), '00:03');
    await button(page, 'Pause').click();
    await page.clock.runFor(4000);
    assert.equal(await page.locator('#countdown').innerText(), '00:03');
    await button(page, 'Adjust time').click();
    await wheel(sheet(page), 'adjustment', 2, 1);
    await button(sheet(page), 'Apply adjustment').click();
    assert.equal(await page.locator('#countdown').innerText(), '00:04');
    await button(page, 'Resume').click();
    await page.clock.runFor(4100);
    await page.getByText('Time is up', { exact: true }).waitFor();
    await page.clock.runFor(10100);
    assert.equal(await page.locator('#countdown').innerText(), '00:00');
    assert.equal((await saved(page)).active, null);
    await button(page, 'Dismiss').click();
    await button(page, '3s').click();
    await page.locator('#countdown').waitFor();
    await button(page, 'End').click();
    await button(sheet(page), 'End session').click();
    assert.equal(Object.hasOwn(await saved(page), 'history'), false);
    await button(page, 'Settings').click();
    assert.equal(await button(page, 'Notifications').count(), 0);
    await button(page, 'Back').click();
    await heading(page, 'Timer');
    assert.equal(await button(page, '3s').count(), 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('a second tab cannot take over while the first tab owns a session', async () => {
  const { page, context, failures } = await browserPage();
  try {
    await button(page, 'Timer').click();
    await button(page, 'Start timer').click();
    await page.locator('#countdown').waitFor();
    const other = await context.newPage();
    await other.goto(url);
    await heading(other, 'Session open in another tab');
    assert.equal(await other.getByRole('navigation').count(), 0);
    await page.close();
    await button(other, 'Check again').click();
    await other.getByText('Session recovered', { exact: true }).waitFor();
    await other.getByRole('button', { name: 'Resume', exact: true }).waitFor();
    assert.deepEqual(failures, []);
  } finally { await context.close(); }
});

test('wake lock follows a foreground session and a service worker upgrade waits', async () => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.wakeRequests = 0;
    window.wakeReleases = 0;
    Object.defineProperty(navigator, 'wakeLock', { value: {
      async request(type) {
        if (type !== 'screen') throw new Error('Unexpected wake lock type');
        window.wakeRequests++;
        const lock = new EventTarget();
        lock.release = async () => {
          window.wakeReleases++;
          lock.dispatchEvent(new Event('release'));
        };
        return lock;
      },
    } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  try {
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await button(page, 'Timer').click();
    await button(page, 'Start timer').click();
    await button(page, 'Pause').waitFor();
    await page.waitForFunction(() => window.wakeRequests === 1);
    await button(page, 'Pause').click();
    await page.waitForFunction(() => window.wakeReleases === 1);
    await button(page, 'Resume').click();
    await page.waitForFunction(() => window.wakeRequests === 2);

    const active = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('./sw.js?update-check');
    });
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration()).waiting?.scriptURL.includes('update-check'));
    assert.equal(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL), active);
    await button(page, 'Pause').waitFor();
    assert.ok((await saved(page)).active);
    await button(page, 'End').click();
    await button(sheet(page), 'End session').click();
    await page.waitForFunction(() => window.wakeReleases === 2);
    assert.equal((await saved(page)).active, null);
  } finally { await context.close(); }
});

test('the offline library decodes every clip and the browser plays previews and a routine', async () => {
  const context = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    window.mediaEvents = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      const path = new URL(this.src).pathname;
      window.mediaEvents.push(['requested', path]);
      for (const event of ['playing', 'ended']) {
        this.addEventListener(event, () => window.mediaEvents.push([event, path]), { once: true });
      }
      return play.apply(this, args);
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  try {
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await heading(page, 'Your routines');
    const cachedFont = await page.evaluate(async () => {
      const face = '770 32px "Plus Jakarta Sans"';
      const loaded = await document.fonts.load(face, 'Routine Timer 0123456789');
      const extended = await document.fonts.load(face, 'Český');
      const vietnamese = await document.fonts.load(face, 'Việt');
      const cyrillicExt = await document.fonts.load(face, 'Ґ');
      const urls = ['latin', 'latin-ext', 'vietnamese', 'cyrillic-ext'].map((subset) =>
        new URL(`./fonts/plus-jakarta-sans-${subset}.woff2`, location.href));
      const assets = await Promise.all(urls.map(async (url) => {
        const response = await fetch(url);
        return [response.status, response.headers.get('content-type'), url.pathname];
      }));
      const sample = document.createElement('span');
      sample.className = 'countdown';
      sample.style.position = 'absolute';
      sample.style.visibility = 'hidden';
      document.body.append(sample);
      const digitWidths = [...'0123456789'].map((digit) => {
        sample.textContent = digit;
        return sample.getBoundingClientRect().width;
      });
      sample.remove();
      return { cssFamily: getComputedStyle(document.querySelector('h1')).fontFamily, digitWidths,
        statuses: [loaded, extended, vietnamese, cyrillicExt].map((faces) => faces.map((font) => font.status)),
        assets };
    });
    assert.match(cachedFont.cssFamily, /^"Plus Jakarta Sans"/);
    assert.equal(new Set(cachedFont.digitWidths).size, 1, 'countdown digits have equal widths');
    assert.ok(cachedFont.statuses.every((statuses) => statuses.length && statuses.every((status) => status === 'loaded')));
    assert.ok(cachedFont.assets.every(([status, type, path]) =>
      status === 200 && type === 'font/woff2' && path.startsWith('/routine-timer/fonts/')));
    const devtools = await context.newCDPSession(page);
    await devtools.send('DOM.enable');
    await devtools.send('CSS.enable');
    const { root } = await devtools.send('DOM.getDocument');
    const { nodeId } = await devtools.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'h1' });
    const { fonts } = await devtools.send('CSS.getPlatformFontsForNode', { nodeId });
    assert.ok(fonts.some((font) => font.familyName === 'Plus Jakarta Sans' && font.isCustomFont && font.glyphCount));
    await devtools.detach();

    const decoded = await page.evaluate(async () => {
      const names = await caches.keys();
      const cache = await caches.open(names.find((entry) => entry.startsWith('routine-timer:')));
      const clips = (await cache.keys()).map((request) => request.url).filter((url) => new URL(url).pathname.endsWith('.mp3'));
      const audio = new AudioContext();
      try {
        const lengths = await Promise.all(clips.map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error('Offline clip missing');
          return (await audio.decodeAudioData(await response.arrayBuffer())).duration;
        }));
        const range = await fetch('./audio/sounds/chime.mp3', { headers: { Range: 'bytes=0-1' } });
        const suffix = await fetch('./audio/sounds/chime.mp3', { headers: { Range: 'bytes=-4' } });
        const invalid = await fetch('./audio/sounds/chime.mp3', { headers: { Range: 'bytes=999999-1000000' } });
        return { clips, lengths, range: range.status, contentRange: range.headers.get('content-range'),
          bytes: (await range.arrayBuffer()).byteLength, suffix: (await suffix.arrayBuffer()).byteLength,
          invalid: invalid.status };
      } finally { await audio.close(); }
    });
    assert.equal(decoded.clips.length, 42);
    assert.ok(decoded.clips.every((clip) => clip.startsWith(url + 'audio/')));
    assert.ok(decoded.lengths.every((length) => length > 0 && length < 5));
    assert.equal(decoded.range, 206);
    assert.equal(decoded.bytes, 2);
    assert.equal(decoded.suffix, 4);
    assert.equal(decoded.invalid, 416);
    assert.match(decoded.contentRange, /^bytes 0-1\/\d+$/);

    await button(page, 'Settings').click();
    await button(page, 'Sound library').click();
    await heading(sheet(page), 'Sounds');
    await heading(sheet(page), 'Voices');
    const previews = [
      ['Chime', 'sounds/chime'], ['Bell', 'sounds/bell'], ['Digital', 'sounds/digital'], ['Zen', 'sounds/zen'], ['Pulse', 'sounds/pulse'],
      ['Female — Calm', 'voices/female-calm/preview'], ['Female — Clear', 'voices/female-clear/preview'],
      ['Male — Calm', 'voices/male-calm/preview'], ['Male — Clear', 'voices/male-clear/preview'],
    ];
    for (const [label, clip] of previews) {
      await button(sheet(page), 'Preview ' + label).click();
      await page.waitForFunction((clip) => window.mediaEvents.some(([event, path]) => event === 'ended' && path.endsWith(clip + '.mp3')), clip);
    }
    const events = await page.evaluate(() => window.mediaEvents);
    assert.equal(events.filter(([event]) => event === 'playing').length, previews.length);
    // Closing the sheet synchronously stops a preview that has already started.
    const count = events.filter(([event]) => event === 'ended').length;
    await button(sheet(page), 'Preview Female — Calm').click();
    await button(sheet(page), 'Close').click();
    assert.equal(await page.evaluate(() => window.mediaEvents.filter(([event]) => event === 'ended').length), count);
    await button(page, 'Back').click();
    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Audio check');
    await button(page, 'Add activity').click();
    await namedActivity(page, 'Stretch', 6);
    await button(page, 'Save').click();
    const messagesBeforeRun = await page.evaluate(() => window.mediaEvents.length);
    await button(page, 'Start routine').click();
    await page.getByRole('heading', { name: 'Routine complete', exact: true }).waitFor({ timeout: 16000 });
    await page.waitForFunction(() => window.mediaEvents.some(([event, path]) => event === 'ended' && path.endsWith('/complete.mp3')));
    const played = await page.evaluate((index) => window.mediaEvents.slice(index)
      .filter(([event]) => event === 'playing').map(([, path]) => path.split('/').at(-1)), messagesBeforeRun);
    assert.deepEqual(played, ['prepare.mp3', 'ready-cue.mp3', 'next.mp3', 'cue.mp3', 'chime.mp3', 'complete.mp3']);

    await button(page, 'Done').click();
    await button(page, 'Timer').click();
    const gear = await button(page, 'Settings').boundingBox();
    assert.ok(gear.x + gear.width > 355 && gear.y < 50 && gear.width >= 44);
    await choose(page, 'Alert sound', 'pulse');
    await wheel(page, 'timer', 1, 0);
    await wheel(page, 'timer', 2, 1);
    const beforeTimer = await page.evaluate(() => window.mediaEvents.length);
    await button(page, 'Start timer').click();
    await page.getByText('Time is up', { exact: true }).waitFor();
    await page.waitForFunction((index) => window.mediaEvents.slice(index).some(([event, path]) =>
      event === 'ended' && path.endsWith('/pulse.mp3')), beforeTimer);
    const timerClips = await page.evaluate((index) => window.mediaEvents.slice(index)
      .filter(([event]) => event === 'playing').map(([, path]) => path.split('/').at(-1)), beforeTimer);
    assert.deepEqual(timerClips, ['prepare.mp3', 'pulse.mp3']);
  } finally { await context.close(); }
});

test('blocked audio surfaces an error while the timer still completes', async () => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', { value: undefined });
    Object.defineProperty(window, 'webkitAudioContext', { value: undefined });
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Blocked by test', 'NotAllowedError'));
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  try {
    await page.goto(url);
    await button(page, 'Settings').click();
    await button(page, 'Sound library').click();
    await button(sheet(page), 'Preview Chime').click();
    await sheet(page).getByText(/Audio preview couldn’t play/).waitFor();
    await button(sheet(page), 'Close').click();
    await button(page, 'Back').click();
    await button(page, 'Timer').click();
    await wheel(page, 'timer', 1, 0);
    await wheel(page, 'timer', 2, 1);
    await button(page, 'Start timer').click();
    await page.getByText('Time is up', { exact: true }).waitFor();
    await page.getByText(/Audio couldn’t play/).waitFor();
  } finally { await context.close(); }
});
