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

async function namedActivity(page, name, seconds, advanced) {
  await sheet(page).getByLabel('Activity name', { exact: true }).fill(name);
  await wheel(sheet(page), 'activity-duration', 1, 0);
  await wheel(sheet(page), 'activity-duration', 2, seconds);
  if (advanced) {
    await sheet(page).getByText('Advanced settings').click();
    await advanced(sheet(page));
  }
  await button(sheet(page), 'Done').click();
}

async function beginClock(page) {
  const start = new Date(Date.now() + 1000);
  await page.clock.install({ time: new Date(start.getTime() - 1000) });
  await page.clock.pauseAt(start);
}

test('mobile library, editing, repeat groups, settings and reorder', async () => {
  const { page, context, failures } = await browserPage();
  try {
    await heading(page, 'Your routines');
    await page.screenshot({ path: 'test-results/01-library-empty.png' });
    await button(page, 'Settings').click();
    assert.deepEqual(await page.getByRole('navigation').getByRole('button').allTextContents(), ['Routines', 'Timer', 'Settings']);
    assert.equal(await button(page, 'Manage categories').count(), 0);
    assert.equal(await button(page, 'Notifications').count(), 0);
    await page.getByRole('switch', { name: 'Interface haptics' }).check();
    await button(page, 'Sound library').click();
    await button(sheet(page), 'Preview Soft chime').click();
    await button(sheet(page), 'Close').click();
    assert.equal((await saved(page)).settings.haptics, true);
    await button(page, 'Routines').click();
    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Unsaved');
    await button(page, 'Cancel').click();
    await heading(sheet(page), 'Discard changes?');
    await button(sheet(page), 'Discard changes').click();
    assert.equal((await saved(page)).routines.length, 0);

    await button(page, 'Create routine').click();
    await page.getByLabel('Routine name').fill('Morning mobility');
    await page.getByLabel('Sun', { exact: true }).check();
    await page.getByLabel('pink', { exact: true }).check();
    assert.equal(await page.getByLabel('Category', { exact: true }).count(), 0);
    await button(page, 'Add activity').click();
    await sheet(page).getByLabel(/Notes/).fill('Keep shoulders relaxed.\nBreathe slowly.');
    await namedActivity(page, 'Shoulder circles', 8, async (dialog) => {
      await choose(dialog, 'Advance to next activity', 'manual');
      await dialog.getByRole('switch', { name: 'Use a custom transition duration' }).check();
      await wheel(dialog, 'delay', 2, 2);
      await choose(dialog, 'Alert sound', 'none');
    });
    await button(page, 'Add group').click();
    await sheet(page).getByLabel('Group name').fill('Mobility set');
    await button(sheet(page), 'Done').click();
    await button(page, 'Add activity to group').click();
    await namedActivity(page, 'Deep breathing', 3);
    await button(page, 'Add activity to group').click();
    await namedActivity(page, 'Neck stretch', 4);
    const groupRows = page.locator('.group-children [data-reorder-item]');
    await groupRows.nth(1).evaluate((row) => row.scrollIntoView({ block: 'center' }));
    const drag = await groupRows.nth(1).locator('[data-drag]').boundingBox();
    const target = await groupRows.nth(0).boundingBox();
    await page.mouse.move(drag.x + drag.width / 2, drag.y + drag.height / 2);
    await page.mouse.down();
    await page.mouse.move(drag.x + drag.width / 2, target.y + 5, { steps: 8 });
    await page.mouse.up();
    assert.match(await groupRows.nth(0).innerText(), /Neck stretch/);
    await button(page, 'Options for Neck stretch').click();
    await button(sheet(page), 'Duplicate activity').click();
    await button(page, 'Options for Neck stretch copy').click();
    await button(sheet(page), 'Delete activity').click();
    assert.equal(await groupRows.count(), 2);
    await button(page, 'Routine settings').click();
    await sheet(page).getByLabel('Routine rounds').fill('2');
    await wheel(sheet(page), 'preparation', 2, 1);
    await button(sheet(page), 'Done').click();
    await button(page, 'Save').click();
    await heading(page, 'Routine details');
    assert.equal((await saved(page)).routines[0].settings.repeat, 2);
    assert.equal((await saved(page)).routines[0].items[0].overrides.delay, 2);
    assert.match(await page.locator('.summary-group').innerText(), /Neck stretch/);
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
    await page.clock.runFor(1130);
    await heading(page, 'Shoulder circles');
    await page.clock.runFor(8100);
    await heading(page, 'Activity complete');
    assert.equal(await page.getByRole('navigation').count(), 0);
    await page.clock.runFor(2200);
    await heading(page, 'Activity complete');
    await button(page, 'Start next activity').click();
    await heading(page, 'Transition');
    await page.clock.runFor(2100);
    await heading(page, 'Neck stretch');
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

test('offline subdirectory load, exact paused recovery, temporary editing, migration and repeat', async () => {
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
      stored.version = 1;
      stored.routines[0].category = 'wellness';
      stored.categories = [{ id: 'wellness', name: 'Wellness' }];
      stored.history = [{ id: 'legacy-session' }];
      localStorage.setItem(key, JSON.stringify(stored));
    });
    await context.setOffline(true);
    await page.reload();
    await page.getByText('Session recovered', { exact: true }).waitFor();
    assert.equal(await page.locator('#countdown').innerText(), pausedClock);
    const migrated = await saved(page);
    assert.equal(migrated.version, 2);
    assert.equal(Object.hasOwn(migrated, 'history'), false);
    assert.equal(Object.hasOwn(migrated, 'categories'), false);
    assert.equal(Object.hasOwn(migrated.routines[0], 'category'), false);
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

test('standalone favorites, current repeat, precise controls and unsupported capabilities', async () => {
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
    await choose(page, 'Repeat', 'fixed');
    await page.getByLabel('Total countdowns').fill('2');
    await page.getByRole('switch', { name: 'Vibration' }).check();
    await choose(page, 'Alert sound', 'bloom');
    await page.clock.runFor(4300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'test-results/05-timer-setup.png', fullPage: true });
    await button(page, '3s').click();
    await page.getByText('Round 1 of 2', { exact: true }).waitFor();
    assert.equal((await saved(page)).active.originalMs, 3000);
    assert.equal((await saved(page)).active.settings.sound, 'bloom');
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
    await page.getByText('Round 2 of 2').waitFor();
    await page.clock.runFor(3100);
    await page.getByText('Time is up', { exact: true }).waitFor();
    await button(page, 'Dismiss').click();
    await choose(page, 'Repeat', 'forever');
    await button(page, '3s').click();
    await page.clock.runFor(10100);
    await page.getByText('Round 4', { exact: true }).waitFor();
    await button(page, 'End').click();
    await button(sheet(page), 'End session').click();
    assert.equal(Object.hasOwn(await saved(page), 'history'), false);
    await button(page, 'Settings').click();
    assert.equal(await button(page, 'Notifications').count(), 0);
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
