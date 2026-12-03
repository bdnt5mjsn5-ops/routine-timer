import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Countdown, routineSession, timerSession } from '../app/engine.js';
import { compileRoutine, duplicateRoutine, newActivity, newGroup, newRoutine, newTimer, routineStats, validateRoutine } from '../app/model.js';
import { freshData, readData, saveData, STORE_KEY } from '../app/storage.js';

function activity(name, duration, overrides = {}) {
  return { ...newActivity(), name, duration, overrides };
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

test('absolute foreground time catches up across preparation, activities and delay', () => {
  const routine = fixture([activity('First', 2), activity('Second', 3)], { preparation: 1, delay: 1 });
  const e = new Countdown(routineSession(routine), 42);
  e.advance(42 + 4100);
  assert.equal(e.activity.name, 'Second');
  assert.equal(e.state.phase, 'activity');
  assert.equal(e.state.remaining, 2900);
  assert.equal(e.state.elapsed, 4100);
  e.advance(8200);
  assert.equal(e.state.status, 'done');
  assert.equal(e.state.elapsed, 7000);
  assert.deepEqual(e.state.completed, [0, 1]);
  assert.equal(e.drainEvents().filter((event) => event.type === 'done').length, 1);
  e.advance(42000);
  assert.equal(e.drainEvents().length, 0);
});

test('pause and rapid repeated controls preserve the latest monotonic position', () => {
  const e = new Countdown(routineSession(fixture()), 100);
  e.command('pause', 1099);
  e.command('pause', 1100);
  e.advance(2100);
  assert.equal(e.state.remaining, 9001);
  e.command('adjust', 2100, 10);
  e.command('resume', 2100);
  e.command('resume', 2100);
  e.advance(3201);
  e.advance(2900); // A stale clock reading cannot rewind.
  assert.equal(e.state.remaining, 17900);
  assert.equal(e.state.originalMs, 10000);
  assert.equal(e.state.elapsed, 2100);
});

test('manual wait does not advance and configured countdown follows confirmation', () => {
  const routine = fixture([activity('First', 2, { mode: 'manual', delay: 3 }), activity('Next', 4)]);
  const e = new Countdown(routineSession(routine), 0);
  e.advance(5500);
  assert.equal(e.state.phase, 'waiting');
  assert.equal(e.remainingTotal(), 7000);
  e.command('pause', 6000);
  e.command('confirm', 7900);
  assert.equal(e.state.phase, 'waiting');
  e.command('resume', 8000);
  e.command('confirm', 9000);
  assert.equal(e.state.phase, 'transition');
  assert.equal(e.state.remaining, 3000);
  e.advance(13000);
  assert.equal(e.activity.name, 'Next');
  assert.equal(e.state.remaining, 3000);
  assert.equal(e.state.elapsed, 11000);
});

test('group and whole-routine rounds expand and get one preparation', () => {
  const group = { ...newGroup(), repeat: 3, items: [activity('A', 2), activity('B', 1)] };
  const routine = fixture([group, activity('C', 4)], { repeat: 2, preparation: 4, delay: 1 });
  const plan = compileRoutine(routine);
  assert.deepEqual(plan.map((a) => a.name).join(''), 'ABABABCABABABC');
  assert.deepEqual(plan.map((a) => a.round), [...Array(7).fill(1), ...Array(7).fill(2)]);
  assert.deepEqual(plan.map((a) => a.groupRound).slice(0, 7), [1, 1, 2, 2, 3, 3, 0]);
  const e = new Countdown(routineSession(routine), 1);
  assert.equal(e.remainingTotal(), 43000);
  assert.deepEqual(routineStats(routine), { count: 14, duration: 43 });
  e.advance(43001);
  assert.equal(e.state.completed.length, 14);
  assert.equal(e.state.status, 'done');
});

test('skip, jump and restart count exhausted occurrences once and keep actual time', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 2), activity('B', 2), activity('C', 2)])), 0);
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

test('restart routine repeats preparation, keeps total time and resets the completion tally', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 1), activity('B', 2)], { preparation: 2 })), 0);
  e.advance(3100);
  assert.deepEqual(e.state.completed, [0]);
  e.command('restart-routine', 4000);
  assert.equal(e.state.index, 0);
  assert.equal(e.state.phase, 'preparation');
  assert.equal(e.state.remaining, 2000);
  assert.equal(e.state.elapsed, 4000);
  assert.deepEqual(e.state.completed, []);
  e.command('next', 4100);
  assert.equal(e.activity.name, 'A');
  assert.equal(e.state.phase, 'activity');
});

test('temporary edits only affect a selected future occurrence and survive recovery', () => {
  const routine = fixture([activity('Intro', 5), activity('Original', 6)], { repeat: 2 });
  const e = new Countdown(routineSession(routine), 0);
  e.command('edit', 100, { index: 1, activity: activity('Temporary', 30) });
  e.command('edit', 150, { index: 0, activity: activity('No change', 30) });
  e.command('edit', 200, { index: 3, activity: activity('Invalid', 0) });
  assert.deepEqual(e.state.plan.map((a) => a.name), ['Intro', 'Temporary', 'Intro', 'Original']);
  assert.equal(routine.items[1].name, 'Original');
  const db = freshData();
  db.routines = [routine];
  db.active = e.state;
  const disk = new MemoryStorage();
  saveData(disk, db);
  const restored = readData(disk);
  assert.equal(restored.active.status, 'paused');
  assert.equal(restored.active.plan[1].duration, 30);
  assert.equal(restored.active.plan[3].duration, 6);
  assert.equal(restored.routines[0].items[1].duration, 6);
});

test('interrupted countdown resumes from the checkpoint regardless of how long it was closed', () => {
  const e = new Countdown(routineSession(fixture()), 0);
  e.advance(3250);
  const db = freshData();
  db.active = e.state;
  const disk = new MemoryStorage();
  saveData(disk, db);
  const reopened = readData(disk);
  const next = new Countdown(reopened.active, 100000000);
  next.advance(100500000);
  assert.equal(next.state.remaining, 6750);
  assert.equal(next.state.elapsed, 3250);
  assert.deepEqual(next.drainEvents(), []);
  next.command('resume', 100500000);
  next.advance(100501000);
  assert.equal(next.state.remaining, 5750);
  assert.equal(next.state.recovered, false);
});

test('schema 1 migration removes retired data and preserves routines, settings and checkpoints', () => {
  const routine = { ...fixture(), favorite: true, color: '#243344' };
  for (const checkpoint of [routineSession(routine), timerSession(newTimer(), 42)]) {
    const disk = new MemoryStorage();
    const db = freshData();
    db.routines = [{ ...routine, category: 'old-category' }, fixture()];
    db.timer = { ...db.timer, favorites: [42, 180], sound: 'bloom', vibration: true };
    db.settings.haptics = true;
    const engine = new Countdown(checkpoint, 0);
    engine.advance(1550);
    db.active = engine.state;
    saveData(disk, db);
    const original = JSON.parse(disk.getItem(STORE_KEY));
    disk.setItem(STORE_KEY, JSON.stringify({ ...original, version: 1, categories: [{ id: 'old-category' }],
      history: [{ id: 'old-session' }] }));

    const upgraded = readData(disk);
    const raw = disk.getItem(STORE_KEY);
    assert.deepEqual(JSON.parse(raw), { ...original, version: 2, routines: [routine, db.routines[1]] });
    assert.deepEqual(upgraded.routines, [routine, db.routines[1]]);
    assert.deepEqual(upgraded.timer, db.timer);
    assert.equal(upgraded.settings.haptics, true);
    assert.equal(upgraded.active.status, 'paused');
    assert.equal(upgraded.active.remaining, checkpoint.remaining);
    assert.equal(upgraded.active.elapsed, 1550);
    assert.deepEqual(upgraded.active.plan, checkpoint.plan);
    assert.deepEqual(readData(disk), upgraded);
    assert.equal(disk.getItem(STORE_KEY), raw);
  }
});

test('standalone fixed count and indefinite repetition honor the original duration after adjustments', () => {
  const fixed = new Countdown(timerSession({ ...newTimer(), repeat: 'fixed', count: 3 }, 2), 0);
  fixed.command('adjust', 500, -2);
  assert.equal(fixed.state.round, 2);
  assert.equal(fixed.state.remaining, 2000);
  fixed.advance(4500);
  assert.equal(fixed.state.status, 'done');
  assert.equal(fixed.state.elapsed, 4500);
  const infinite = new Countdown(timerSession({ ...newTimer(), repeat: 'forever' }, 1), 0);
  infinite.advance(89000100);
  assert.equal(infinite.state.round, 89001);
  assert.equal(infinite.state.remaining, 900);
  assert.equal(infinite.state.elapsed, 89000100);
  assert.equal(infinite.remainingTotal(), Infinity);
});

test('invalid durations and oversized routines cannot start', () => {
  assert.throws(() => timerSession(newTimer(), 0), /duration/);
  assert.throws(() => timerSession(newTimer(), -10), /duration/);
  assert.throws(() => timerSession(newTimer(), 5.2), /duration/);
  assert.throws(() => timerSession(newTimer(), 360000), /duration/);
  assert.throws(() => routineSession(fixture([activity('Zero', 0)])), /duration/);
  const group = { ...newGroup(), repeat: 99, items: [activity('A', 3)] };
  assert.match(validateRoutine(fixture([group], { repeat: 99 })), /occurrences/);
  assert.throws(() => routineSession(fixture([newGroup()])), /group/);
});

test('malformed snapshots are rejected and newer databases are preserved', () => {
  const disk = new MemoryStorage();
  const db = freshData();
  db.active = { ...routineSession(fixture()), index: -1 };
  saveData(disk, db);
  assert.equal(readData(disk).active, null);
  db.active.index = 0;
  db.active.plan = [{ ...db.active.plan[0], duration: -1 }, ...db.active.plan.slice(1)];
  saveData(disk, db);
  assert.equal(readData(disk).active, null);
  disk.setItem(STORE_KEY, '{"version":3}');
  assert.throws(() => readData(disk), /cannot read/);
  assert.equal(disk.getItem(STORE_KEY), '{"version":3}');
});

test('duplicated routines have their own identity and independently editable activities', () => {
  const original = fixture();
  const duplicate = duplicateRoutine(original);
  assert.notEqual(original.id, duplicate.id);
  assert.notEqual(original.name, duplicate.name);
  duplicate.items[0].name = 'Changed';
  assert.equal(original.items[0].name, 'First');
});

test('speech cues skip stale threshold crossings after a delayed callback', () => {
  const e = new Countdown(routineSession(fixture([activity('A', 12)], { speech: true })), 0);
  e.advance(4000);
  assert.deepEqual(e.drainEvents(), []);
  e.advance(9000);
  assert.equal(e.drainEvents().at(-1).cue, 3);
  e.advance(11600);
  assert.equal(e.drainEvents().at(-1).cue, 1);
});

test('large repeated notes use a compact checkpoint and retain custom colors', () => {
  const notes = 'Practice as directed. '.repeat(90);
  const item = { ...activity('Move', 3), notes, color: '#284060' };
  const routine = fixture([{ ...newGroup(), repeat: 12, items: [item] }], { repeat: 99 });
  const db = freshData();
  db.routines = [routine];
  db.active = routineSession(routine);
  const disk = new MemoryStorage();
  saveData(disk, db);
  assert.ok(disk.getItem(STORE_KEY).length < 65000);
  const reopened = readData(disk);
  assert.equal(reopened.active.plan.length, 1188);
  assert.equal(reopened.active.plan.at(-1).notes, notes);
  assert.equal(reopened.active.plan.at(-1).color, '#284060');
});

test('preparation leaves the first upcoming activity editable and respects its outgoing delay', () => {
  const routine = fixture([activity('Intro', 5, { delay: 2 }), activity('Finish', 6)], { preparation: 3, delay: 9 });
  const e = new Countdown(routineSession(routine), 0);
  assert.equal(e.firstUpcoming, 0);
  assert.equal(e.remainingTotal(), 16000);
  e.command('edit', 100, { index: 0, activity: activity('Updated intro', 4, { delay: 2 }) });
  assert.equal(e.remainingTotal(), 14900);
  e.advance(3000);
  assert.equal(e.activity.name, 'Updated intro');
  assert.equal(e.firstUpcoming, 1);
  assert.equal(routine.items[0].name, 'Intro');
});
