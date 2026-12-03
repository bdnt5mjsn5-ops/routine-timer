import { activityFrom, categoryFrom, colorKey, ICONS, integer, MAX_DURATION, MAX_OCCURRENCES, MAX_REPEAT,
  routineFrom, timerFrom, validateRoutine } from './model.js';

export const STORE_KEY = 'routine-timer:data';
export const SCHEMA_VERSION = 1;
const MAX_MS = MAX_DURATION * 1000;
const packedPlans = new WeakMap();

function packPlan(plan) {
  if (packedPlans.has(plan)) return packedPlans.get(plan);
  const entries = [];
  const lookup = new Map();
  const occurrences = plan.map(({ round, groupRound, groupTotal, groupName, ...activity }) => {
    const key = JSON.stringify(activity);
    if (!lookup.has(key)) {
      lookup.set(key, entries.length);
      entries.push(activity);
    }
    return [lookup.get(key), round, groupRound, groupTotal, groupName];
  });
  const packed = { entries, occurrences };
  packedPlans.set(plan, packed);
  return packed;
}

function unpackPlan(plan) {
  if (Array.isArray(plan)) return plan;
  if (!Array.isArray(plan?.entries) || !Array.isArray(plan?.occurrences) ||
    plan.entries.length > MAX_OCCURRENCES || plan.occurrences.length > MAX_OCCURRENCES) return [];
  return plan.occurrences.map((values) => {
    const [index, round, groupRound, groupTotal, groupName] = Array.isArray(values) ? values : [];
    const entry = Number.isInteger(index) && index >= 0 ? plan.entries[index] : null;
    return { ...entry, round, groupRound, groupTotal, groupName };
  });
}

export function freshData() {
  return { version: SCHEMA_VERSION, routines: [], categories: [], history: [], timer: timerFrom(),
    settings: { haptics: false }, active: null };
}

const list = (value) => Array.isArray(value) ? value : [];
const time = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const validId = (value) => typeof value === 'string' && value.length > 0 && value.length <= 128;
const name = (value) => typeof value === 'string' && value.trim() && value.length <= 100;

export function restoreActive(s) {
  if (!s || !validId(s.id) || !['running', 'paused'].includes(s.status) ||
    !['activity', 'preparation', 'transition', 'waiting'].includes(s.phase) ||
    ![s.remaining, s.originalMs, s.elapsed, s.phaseElapsed].every(time) || s.remaining > MAX_MS ||
    s.originalMs > MAX_MS || !s.settings || typeof s.settings !== 'object') return null;
  const restored = { ...s, status: 'paused', recovered: true };
  if (s.kind === 'timer' && s.phase === 'activity' && s.originalMs >= 1000 &&
    integer(s.round, 1, Number.MAX_SAFE_INTEGER, 0) && s.index === 0) {
    const settings = timerFrom(s.settings);
    if (settings.repeat !== 'forever' && s.round > (settings.repeat === 'fixed' ? settings.count : 1)) return null;
    return { ...restored, completed: [], settings };
  }
  if (s.kind !== 'routine') return null;
  s = { ...s, plan: unpackPlan(s.plan) };
  if (!validId(s.routineId) || !name(s.name) ||
    !s.plan.length || s.plan.length > MAX_OCCURRENCES || integer(s.index, 0, s.plan.length - 1, -1) === -1 ||
    !s.plan[s.index] || (['transition', 'waiting'].includes(s.phase) && !s.plan[s.index + 1]) ||
    (s.phase === 'preparation' && s.index !== 0) ||
    (s.phase === 'waiting' ? s.originalMs !== 0 || s.remaining !== 0 : s.originalMs < 1000)) return null;
  if (s.plan.some((a) => !name(a?.name) || !integer(a.duration, 1, MAX_DURATION, 0))) return null;
  return { ...restored,
    icon: Object.hasOwn(ICONS, s.icon) ? s.icon : 'spark', color: colorKey(s.color),
    settings: routineFrom({ settings: s.settings }).settings,
    completed: [...new Set(list(s.completed).filter((index) => Number.isInteger(index) && index >= 0 && index < s.plan.length))],
    plan: s.plan.map((a) => ({
      ...activityFrom(a), round: integer(a.round, 1, MAX_REPEAT, 1), groupRound: integer(a.groupRound, 0, MAX_REPEAT, 0),
      groupTotal: integer(a.groupTotal, 0, MAX_REPEAT, 0), groupName: name(a.groupName) ? a.groupName : '',
    })),
  };
}

export function readData(storage) {
  const raw = storage.getItem(STORE_KEY);
  if (!raw) return freshData();
  const value = JSON.parse(raw);
  if (!value || value.version !== SCHEMA_VERSION) throw new Error('This version cannot read the saved data.');
  const categories = list(value.categories).filter((c) => validId(c?.id)).map(categoryFrom).filter((c) => c.name.trim());
  const routines = list(value.routines).filter((r) => validId(r?.id)).map(routineFrom).filter((r) => !validateRoutine(r));
  const knownCategories = new Set(categories.map((c) => c.id));
  for (const routine of routines) if (!knownCategories.has(routine.category)) routine.category = '';
  const history = list(value.history).filter((h) => validId(h?.id) && name(h.name) && time(h.endedAt) &&
    h.endedAt <= 8640000000000000 && time(h.elapsed) && ['completed', 'ended'].includes(h.result)).map((h) => ({
    ...h, icon: Object.hasOwn(ICONS, h.icon) ? h.icon : 'spark', color: colorKey(h.color),
  }));
  return {
    version: SCHEMA_VERSION, routines, categories, history: [...new Map(history.map((h) => [h.id, h])).values()],
    timer: timerFrom(value.timer), settings: { haptics: value.settings?.haptics === true },
    active: restoreActive(value.active),
  };
}

export function saveData(storage, data) {
  const active = data.active;
  const snapshot = active?.kind === 'routine' ? { ...active, plan: packPlan(active.plan) } : active;
  storage.setItem(STORE_KEY, JSON.stringify({ ...data, active: snapshot }));
}
