import { activityFrom, colorKey, ICONS, integer, MAX_ACTIVITIES, MAX_DURATION, SPOKEN_CUE_SECONDS,
  routineFrom, routineSettingsFrom, timerFrom, validateRoutine, VOICES } from './model.js';

export const STORE_KEY = 'routine-timer:data';
export const SCHEMA_VERSION = 4;
const MAX_MS = MAX_DURATION * 1000;

export function freshData() {
  return { version: SCHEMA_VERSION, routines: [], timer: timerFrom(),
    settings: { haptics: false }, active: null };
}

const list = (value) => Array.isArray(value) ? value : [];
const time = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const validId = (value) => typeof value === 'string' && value.length > 0 && value.length <= 128;
const name = (value) => typeof value === 'string' && value.trim() && value.length <= 100;

function validPlan(plan) {
  return Array.isArray(plan) && plan.length > 0 && plan.length <= MAX_ACTIVITIES &&
    plan.every((activity) => validId(activity?.id) && name(activity.name) && integer(activity.duration, 1, MAX_DURATION, 0));
}

function restoreActive(s) {
  if (!s || !validId(s.id) || !['running', 'paused'].includes(s.status) ||
    ![s.remaining, s.originalMs, s.elapsed, s.phaseElapsed].every(time) || s.remaining > MAX_MS ||
    s.originalMs > MAX_MS || !s.settings || typeof s.settings !== 'object') return null;

  const restored = {
    id: s.id, kind: s.kind, phase: s.phase, status: 'paused', recovered: true, owner: s.owner,
    remaining: s.remaining, originalMs: s.originalMs, elapsed: s.elapsed, phaseElapsed: s.phaseElapsed,
  };
  if (s.kind === 'timer' && s.phase === 'activity' && s.originalMs >= 1000) {
    return { ...restored, settings: timerFrom(s.settings) };
  }
  if (s.kind !== 'routine' || !validId(s.routineId) || !name(s.name) || !validPlan(s.plan) ||
    integer(s.index, 0, s.plan.length - 1, -1) === -1 || !['activity', 'preparation', 'transition'].includes(s.phase) ||
    (s.phase === 'preparation' && s.index !== 0) || (s.phase !== 'transition' && s.originalMs < 1000)) return null;

  return { ...restored, routineId: s.routineId, name: s.name,
    icon: Object.hasOwn(ICONS, s.icon) ? s.icon : 'spark', color: colorKey(s.color),
    settings: routineSettingsFrom(s.settings), cuePlayed: s.cuePlayed === true || s.remaining <= SPOKEN_CUE_SECONDS * 1000,
    index: s.index, plan: s.plan.map(activityFrom),
    completed: [...new Set(list(s.completed).filter((index) => Number.isInteger(index) && index >= 0 && index < s.plan.length))],
  };
}

function legacyOccurrences(plan) {
  if (Array.isArray(plan)) return plan;
  if (!Array.isArray(plan?.entries) || !Array.isArray(plan?.occurrences) ||
    plan.entries.length > MAX_ACTIVITIES || plan.occurrences.length > MAX_ACTIVITIES) return [];
  return plan.occurrences.map((position) => Array.isArray(position) ? plan.entries[position[0]] : null);
}

function migrateCheckpoint(s) {
  if (s?.kind !== 'routine') return restoreActive(s);
  const occurrences = legacyOccurrences(s.plan);
  if (!validPlan(occurrences) || !Number.isInteger(s.index) || !occurrences[s.index]) return null;
  const current = occurrences[s.index];
  const visited = new Map();
  const future = new Map();
  const completed = new Set(list(s.completed).map((index) => occurrences[index]?.id));
  for (const [index, activity] of occurrences.entries()) {
    // For an upcoming edit, prefer the earliest still-pending occurrence.
    if (index <= s.index) visited.set(activity.id, activity);
    else if (!visited.has(activity.id) && !future.has(activity.id)) future.set(activity.id, activity);
  }
  visited.delete(current.id);
  const plan = [...visited.values(), current, ...future.values()];
  const index = visited.size;
  const checkpoint = { ...s, plan, index,
    completed: plan.flatMap((activity, i) => completed.has(activity.id) ? [i] : []) };
  if (s.phase === 'waiting') {
    // The old activity already ended. Wait for explicit Resume, then use the
    // routine delay before the next new activity without replaying that alert.
    const delay = index + 1 < plan.length ? routineSettingsFrom(s.settings).delay * 1000 : 0;
    Object.assign(checkpoint, { phase: 'transition', originalMs: delay, remaining: delay, phaseElapsed: 0 });
  }
  return restoreActive(checkpoint);
}

function migrateAlerts(settings, routine) {
  const value = settings ?? {};
  const migrated = { ...value, enableSounds: value.enableSounds ?? (value.silent !== true),
    sound: value.sound === 'bloom' ? 'zen' : value.sound };
  if (!routine) return migrated;
  const saved = typeof value.voice === 'string' ? value.voice : '';
  if (saved && !Object.hasOwn(VOICES, saved)) {
    migrated.voice = 'device';
    migrated.deviceVoiceURI = saved;
  }
  // Schema 1–3 defaulted speech and vibration to off for routine alerts.
  return { ...migrated, speech: value.speech === true, vibration: value.vibration === true };
}

function normalizeData(value, version) {
  const legacyPlan = version < 3;
  const legacyAudio = version < SCHEMA_VERSION;
  const routines = list(value.routines).filter((routine) => validId(routine?.id)).map((routine) => {
    const items = legacyPlan ? list(routine.items).flatMap((item) => item?.type === 'group' ? list(item.items) : [item]) : routine.items;
    const settings = legacyAudio ? migrateAlerts(routine.settings, true) : routine.settings;
    return routineFrom({ ...routine, settings, items });
  }).filter((routine) => !validateRoutine(routine));
  const active = value.active && legacyAudio
    ? { ...value.active, settings: migrateAlerts(value.active.settings, value.active.kind === 'routine') } : value.active;
  return {
    version: SCHEMA_VERSION, routines,
    timer: timerFrom(legacyAudio ? migrateAlerts(value.timer, false) : value.timer),
    settings: { haptics: value.settings?.haptics === true },
    active: legacyPlan ? migrateCheckpoint(active) : restoreActive(active),
  };
}

export function readData(storage) {
  const raw = storage.getItem(STORE_KEY);
  if (!raw) return freshData();
  const value = JSON.parse(raw);
  const version = value?.version;
  if (!Number.isInteger(version) || version < 1 || version > SCHEMA_VERSION) throw new Error('This version cannot read the saved data.');
  const data = normalizeData(value, version);
  if (version < SCHEMA_VERSION) saveData(storage, data);
  return data;
}

export function saveData(storage, data) {
  storage.setItem(STORE_KEY, JSON.stringify(data));
}
