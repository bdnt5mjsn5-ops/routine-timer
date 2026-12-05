import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Countdown, routineSession, timerSession } from '../app/engine.js';
import { duplicateRoutine, MAX_ACTIVITIES, newActivity, newRoutine, newTimer, routineStats, validateRoutine } from '../app/model.js';
import { freshData, readData, saveData, STORE_KEY } from '../app/storage.js';

function activity(name, duration) {
  return { ...newActivity(), name, duration };
}

function fixture(items = [activity('First', 10), activity('Second', 20)], settings = {}) {
  const routine = newRoutine();
  return { ...routine, name: 'My routine', items, settings: { ...routine.settings, ...settings } };
}

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, value); }
}

test('absolute time crosses a fixed preparation, automatic transitions and one pass', () => {
  const first = { ...activity('First', 2), overrides: { delay: 19, mode: 'manual', sound: 'pulse' }, color: 'pink' };
  const routine = fixture([first, activity('Second', 3)], { preparation: 99, delay: 1, repeat: 12, mode: 'manual', sound: 'bell' });
  const e = new Countdown(routineSession(routine), 42);
  assert.equal(e.state.remaining, 5000);
  assert.equal(e.remainingTotal(), 11000);
  assert.deepEqual(routineStats(routine), { count: 2, duration: 11 });
  e.command('adjust', 42, -10);
  assert.equal(e.state.remaining, 5000);
  e.advance(5041);
  assert.equal(e.state.phase, 'preparation');
  assert.equal(e.state.remaining, 1);
  e.advance(7042);
  assert.equal(e.state.phase, 'transition');
  assert.equal(e.state.remaining, 1000);
  assert.equal(e.drainEvents().find((event) => event.type === 'boundary').rules.sound, 'bell');
  e.advance(8142);
  assert.equal(e.activity.name, 'Second');
  assert.equal(e.state.remaining, 2900);
  e.advance(42000);
  assert.equal(e.state.status, 'done');
  assert.equal(e.state.elapsed, 11000);
  assert.deepEqual(e.state.completed, [0, 1]);
  assert.equal(e.drainEvents().filter((event) => event.type === 'done').length, 1);
  e.advance(43000);
  assert.equal(e.drainEvents().length, 0);
});

test('pause and rapid repeated controls preserve the latest monotonic position', () => {
  const e = new Countdown(routineSession(fixture()), 100);
  e.command('next', 100);
  e.command('pause', 1099);
  e.command('pause', 1100);
  e.advance(2100);
  assert.equal(e.state.remaining, 9001);
  e.command('adjust', 2100, 10);
  e.command('resume', 2100);
  e.command('resume', 2100);
  e.advance(3201);
  e.advance(2900);
  assert.equal(e.state.remaining, 17900);
  assert.equal(e.state.originalMs, 10000);
  assert.equal(e.state.elapsed, 2100);
});

test('previous, jump and restart keep elapsed time and count completed activities once', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 2), activity('B', 2), activity('C', 2)])), 0);
  e.command('next', 0);
  e.advance(2000);
  e.command('previous', 2350);
  e.advance(4350);
  e.command('jump', 4600, 2);
  assert.equal(e.activity.name, 'C');
  e.command('restart', 4850);
  e.advance(6850);
  assert.deepEqual(e.state.completed, [0, 2]);
  assert.equal(e.state.elapsed, 6850);
});

test('restart routine returns to fixed preparation and keeps total time', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 1), activity('B', 2)])), 0);
  e.advance(6100);
  assert.deepEqual(e.state.completed, [0]);
  e.command('restart-routine', 6200);
  assert.equal(e.state.index, 0);
  assert.equal(e.state.phase, 'preparation');
  assert.equal(e.state.remaining, 5000);
  assert.equal(e.state.elapsed, 6200);
  assert.deepEqual(e.state.completed, []);
});

test('temporary edits affect only upcoming activities and survive recovery', () => {
  const routine = fixture();
  const e = new Countdown(routineSession(routine), 0);
  e.command('edit', 100, { index: 0, activity: activity('New intro', 5) });
  e.advance(5000);
  e.command('edit', 5100, { index: 1, activity: activity('Temporary', 30) });
  e.command('edit', 5150, { index: 0, activity: activity('Already started', 1) });
  const db = freshData();
  db.routines = [routine];
  db.active = e.state;
  const disk = new MemoryStorage();
  saveData(disk, db);
  const restored = readData(disk);
  assert.equal(restored.active.status, 'paused');
  assert.deepEqual(restored.active.plan.map((item) => item.name), ['New intro', 'Temporary']);
  assert.equal(restored.active.plan[1].duration, 30);
  assert.deepEqual(restored.routines[0], routine);
});

test('interrupted activity resumes from the checkpoint without passing closed time', () => {
  const e = new Countdown(routineSession(fixture()), 0);
  e.advance(8250);
  const disk = new MemoryStorage();
  saveData(disk, { ...freshData(), active: e.state });
  const next = new Countdown(readData(disk).active, 100000000);
  next.advance(100500000);
  assert.equal(next.state.remaining, 6750);
  assert.equal(next.state.elapsed, 8250);
  assert.deepEqual(next.drainEvents(), []);
  next.command('resume', 100500000);
  next.advance(100501000);
  assert.equal(next.state.remaining, 5750);
  assert.equal(next.state.recovered, false);
});

test('schemas 1 and 2 flatten groups once in order and retain app preferences', () => {
  const a = { ...activity('A', 3), color: 'pink', notes: 'keep', overrides: { sound: 'none' } };
  const b = activity('B', 4);
  const c = activity('C', 8);
  const routine = { ...fixture([a, { id: 'g', type: 'group', repeat: 99, items: [b, c] }],
    { repeat: 5, preparation: 15, mode: 'manual', cues: [10], delay: 2, sound: 'bloom',
      vibration: true, speech: true, voice: 'voice', announceCompletion: false, silent: true }),
    favorite: true, color: '#243344', icon: 'sun', category: 'legacy' };
  for (const version of [1, 2]) {
    delete routine.settings.enableSounds;
    const timer = { ...newTimer(), duration: 42, favorites: [42, 180], repeat: 'forever', count: 2, vibration: true };
    const disk = new MemoryStorage();
    disk.setItem(STORE_KEY, JSON.stringify({ version, routines: [routine], timer, settings: { haptics: true },
      categories: [{ id: 'legacy' }], history: [{ id: 'old-session' }], active: null }));
    const migrated = readData(disk);
    const raw = disk.getItem(STORE_KEY);
    assert.equal(migrated.version, 4);
    assert.equal(migrated.routines[0].name, routine.name);
    assert.equal(migrated.routines[0].color, routine.color);
    assert.equal(migrated.routines[0].icon, routine.icon);
    assert.equal(migrated.routines[0].favorite, true);
    assert.deepEqual(migrated.routines[0].items, [
      { id: a.id, name: 'A', duration: 3, notes: 'keep' }, b, c,
    ]);
    assert.deepEqual(migrated.routines[0].settings, { delay: 2, sound: 'zen', vibration: true, speech: true,
      voice: 'device', deviceVoiceURI: 'voice', announceActivity: true, announceCompletion: false, enableSounds: false });
    assert.deepEqual(migrated.timer, { ...newTimer(), duration: 42, favorites: [42, 180], vibration: true });
    assert.equal(migrated.settings.haptics, true);
    assert.deepEqual(JSON.parse(raw), migrated);
    assert.deepEqual(readData(disk), migrated);
    assert.equal(disk.getItem(STORE_KEY), raw);
  }
});

function legacyCheckpoint(phase, index, remaining, entries, positions) {
  const routine = fixture(entries, { delay: 2 });
  return { ...routineSession(routine), phase, index, remaining, originalMs: phase === 'waiting' ? 0 : 9000,
    elapsed: 20000, phaseElapsed: phase === 'waiting' ? 0 : 4000,
    settings: { ...routine.settings, mode: 'manual', repeat: 2 },
    plan: { entries, occurrences: positions.map((entry) => [entry, 1, 1, 2, 'Group']) },
    completed: [0, 1] };
}

test('migration keeps the exact current repeated occurrence and removes replayed future entries', () => {
  const a = activity('A', 7);
  const b = activity('B', 8);
  const c = activity('C', 9);
  const disk = new MemoryStorage();
  const active = legacyCheckpoint('activity', 2, 4750, [a, b, c, { ...a, name: 'Edited A', duration: 9 }], [0, 1, 3, 1, 2]);
  disk.setItem(STORE_KEY, JSON.stringify({ ...freshData(), version: 2, active }));
  const e = new Countdown(readData(disk).active, 100000);
  assert.equal(e.activity.name, 'Edited A');
  assert.equal(e.next.name, 'C');
  assert.deepEqual(e.state.plan.map((item) => item.id), [b.id, a.id, c.id]);
  assert.equal(e.state.remaining, 4750);
  assert.equal(e.state.phaseElapsed, 4000);
  assert.equal(e.state.elapsed, 20000);
  assert.equal(e.state.id, active.id);
  e.advance(200000);
  assert.equal(e.state.remaining, 4750);
  assert.deepEqual(e.drainEvents(), []);
  e.command('resume', 200000);
  e.advance(206750);
  assert.equal(e.activity.name, 'C');
  assert.equal(e.state.remaining, 9000);
});

test('a legacy manual wait resumes automatically via the routine delay without replaying an alert', () => {
  const disk = new MemoryStorage();
  const entries = [activity('A', 7), activity('B', 8)];
  for (const positions of [[0, 1], [0, 0]]) {
    const active = legacyCheckpoint('waiting', 0, 0, entries, positions);
    disk.setItem(STORE_KEY, JSON.stringify({ ...freshData(), version: 2, active }));
    const e = new Countdown(readData(disk).active, 100);
    assert.equal(e.state.phase, 'transition');
    e.advance(5000);
    assert.equal(e.state.status, 'paused');
    e.command('resume', 5000);
    e.advance(7000);
    assert.equal(e.state.status, positions[1] ? 'running' : 'done');
    if (positions[1]) assert.equal(e.activity.name, 'B');
    assert.equal(e.drainEvents().some((event) => event.type === 'boundary'), false);
  }
});

test('legacy preparation and timed transitions keep their remaining countdown when restored', () => {
  const disk = new MemoryStorage();
  const entries = [activity('A', 7), activity('B', 8)];
  for (const phase of ['preparation', 'transition']) {
    const active = legacyCheckpoint(phase, 0, 6250, entries, [0, 1]);
    disk.setItem(STORE_KEY, JSON.stringify({ ...freshData(), version: 2, active }));
    const e = new Countdown(readData(disk).active, 0);
    assert.equal(e.state.phase, phase);
    assert.equal(e.state.status, 'paused');
    assert.equal(e.state.remaining, 6250);
    e.command('resume', 1000);
    e.advance(7250);
    assert.equal(e.activity.name, phase === 'preparation' ? 'A' : 'B');
  }
});

test('legacy standalone repetition ends after the current countdown, and manual restart still works', () => {
  const disk = new MemoryStorage();
  const active = { ...timerSession(newTimer(), 3), round: 45, index: 0, elapsed: 134000,
    remaining: 1000, settings: { ...newTimer(), repeat: 'forever' } };
  disk.setItem(STORE_KEY, JSON.stringify({ ...freshData(), version: 2, active }));
  const e = new Countdown(readData(disk).active, 10);
  assert.equal(e.state.remaining, 1000);
  assert.equal(e.state.elapsed, 134000);
  assert.equal(Object.hasOwn(e.state, 'round'), false);
  e.command('restart', 20);
  assert.equal(e.state.remaining, 3000);
  e.command('resume', 5000);
  e.advance(20000);
  assert.equal(e.state.status, 'done');
  assert.equal(e.state.elapsed, 137000);
  assert.equal(e.drainEvents().filter((event) => event.type === 'boundary').length, 1);
});

test('five seconds is the only running cue, with speech or sounds disabled yielding none', () => {
  for (const settings of [{ speech: true }, { speech: false }, { speech: true, enableSounds: false }]) {
    const e = new Countdown(routineSession(fixture([activity('A', 12)], { ...settings, cues: [10, 3, 1] })), 0);
    e.advance(5000);
    e.drainEvents();
    for (const now of [7000, 11990, 12000, 14000, 16000]) e.advance(now);
    assert.deepEqual(e.drainEvents().map((event) => event.cue), settings.speech && settings.enableSounds !== false ? [5] : []);
  }
});

test('marks a five-second activity cue at start and never replays it on pause or adjust', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 5)])), 0);
  e.advance(5000);
  assert.equal(e.drainEvents().at(-1).cue, true);
  e.command('pause', 5000);
  const disk = new MemoryStorage();
  saveData(disk, { ...freshData(), active: e.state });
  const resumed = new Countdown(readData(disk).active, 9000);
  resumed.command('resume', 9000);
  assert.deepEqual(resumed.drainEvents(), []);
  resumed.command('adjust', 9000, 2);
  resumed.advance(11000);
  assert.deepEqual(resumed.drainEvents(), []);
});

test('new routine alerts default on and version 3 preserves explicit alert choices', () => {
  const routine = fixture();
  assert.deepEqual(routine.settings, { delay: 0, enableSounds: true, sound: 'chime', speech: true,
    voice: 'female-calm', deviceVoiceURI: '', announceActivity: true, announceCompletion: true, vibration: true });
  const disk = new MemoryStorage();
  const settings = { delay: 3, sound: 'none', silent: true, speech: false, voice: '', announceActivity: false,
    announceCompletion: true, vibration: true };
  const timer = { sound: 'bloom', silent: false, vibration: false, favorites: [5, 20] };
  const active = { ...routineSession(routine), settings };
  disk.setItem(STORE_KEY, JSON.stringify({ ...freshData(), version: 3, routines: [{ ...routine, settings }], timer, active }));
  const migrated = readData(disk);
  const saved = migrated.routines[0].settings;
  assert.equal(saved.enableSounds, false);
  assert.equal(saved.speech, false);
  assert.equal(saved.vibration, true);
  assert.equal(saved.sound, 'none');
  assert.equal(saved.voice, 'female-calm');
  assert.equal(saved.announceActivity, false);
  assert.equal(saved.delay, 3);
  assert.equal(migrated.active.status, 'paused');
  assert.deepEqual(migrated.active.settings, saved);
  assert.equal(migrated.timer.enableSounds, true);
  assert.equal(migrated.timer.sound, 'zen');
  assert.deepEqual(migrated.timer.favorites, [5, 20]);
});

test('invalid durations and oversized routines cannot start', () => {
  for (const invalid of [0, -10, 5.2, 360000]) assert.throws(() => timerSession(newTimer(), invalid), /duration/);
  assert.throws(() => routineSession(fixture([activity('Zero', 0)])), /duration/);
  assert.match(validateRoutine(fixture(Array.from({ length: MAX_ACTIVITIES + 1 }, () => activity('A', 3)))), /activities/);
});

test('malformed snapshots are rejected and newer databases are preserved', () => {
  const disk = new MemoryStorage();
  const db = freshData();
  db.active = { ...routineSession(fixture()), index: -1 };
  saveData(disk, db);
  assert.equal(readData(disk).active, null);
  db.active.index = 0;
  db.active.plan[0].duration = -1;
  saveData(disk, db);
  assert.equal(readData(disk).active, null);
  disk.setItem(STORE_KEY, '{"version":5}');
  assert.throws(() => readData(disk), /cannot read/);
  assert.equal(disk.getItem(STORE_KEY), '{"version":5}');
});

test('duplicated routines have their own identity and independently editable activities', () => {
  const original = fixture();
  const duplicate = duplicateRoutine(original);
  assert.notEqual(original.id, duplicate.id);
  duplicate.items[0].name = 'Changed';
  assert.equal(original.items[0].name, 'First');
});
