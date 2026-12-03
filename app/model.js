export const COLORS = {
  teal: '#087f86', mint: '#27a88d', blue: '#4b76ce', violet: '#805ac2',
  pink: '#d34d7a', orange: '#c96b35', yellow: '#b58220', slate: '#617489',
};
export const ICONS = {
  spark: 'Sparkles', sun: 'Sun', moon: 'Moon', bolt: 'Bolt', heart: 'Heart',
  leaf: 'Leaf', book: 'Book', flame: 'Flame', coffee: 'Coffee', target: 'Target',
  stretch: 'Movement', music: 'Music',
};
export const SOUNDS = { none: 'None', chime: 'Soft chime', bell: 'Glass bell', pulse: 'Pulse', bloom: 'Bloom' };
export const CUES = [60, 30, 10, 5, 3, 2, 1];
export const MAX_DURATION = 359999;
export const MAX_REPEAT = 99;
export const MAX_OCCURRENCES = 1200;

export function colorKey(value) {
  if (typeof value !== 'string') return 'teal';
  if (Object.hasOwn(COLORS, value)) return value;
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : 'teal';
}
export const colorOf = (value) => {
  const key = colorKey(value);
  return COLORS[key] ?? key;
};
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const integer = (n, min, max, fallback = min) => Number.isInteger(n) && n >= min && n <= max ? n : fallback;
const choice = (value, choices, fallback) => typeof value === 'string' && Object.hasOwn(choices, value) ? value : fallback;
const string = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
const object = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const list = (value) => Array.isArray(value) ? value : [];
const id = (value) => string(value, 128) || uid();
const bool = (value, fallback = false) => typeof value === 'boolean' ? value : fallback;

export function newDefaults() {
  return { repeat: 1, preparation: 0, delay: 0, mode: 'auto', sound: 'chime', speech: false,
    voice: '', announceActivity: true, announceCompletion: true, cues: [10, 3, 2, 1], vibration: false, silent: false };
}

export function newRoutine() {
  return { id: uid(), name: '', icon: 'spark', color: 'teal', category: '', favorite: false,
    lastUsed: 0, items: [], settings: newDefaults() };
}

export function newActivity(color = 'teal') {
  return { id: uid(), type: 'activity', name: '', duration: 60, notes: '', color, overrides: {} };
}

export function newGroup() {
  return { id: uid(), type: 'group', name: 'Repeat group', repeat: 2, items: [] };
}

export function newTimer() {
  return { duration: 300, sound: 'chime', vibration: false, silent: false, repeat: 'off', count: 2, favorites: [] };
}

function rules(input, partial = false) {
  const value = object(input);
  const defaults = newDefaults();
  const normalized = {
    repeat: integer(value.repeat, 1, MAX_REPEAT, 1),
    preparation: integer(value.preparation, 0, MAX_DURATION, 0),
    delay: integer(value.delay, 0, MAX_DURATION, 0),
    mode: value.mode === 'manual' ? 'manual' : 'auto',
    sound: choice(value.sound, SOUNDS, defaults.sound),
    speech: bool(value.speech), voice: string(value.voice, 400),
    announceActivity: bool(value.announceActivity, true), announceCompletion: bool(value.announceCompletion, true),
    cues: Array.isArray(value.cues) ? CUES.filter((cue) => value.cues.includes(cue)) : defaults.cues,
    vibration: bool(value.vibration), silent: bool(value.silent),
  };
  if (!partial) return normalized;
  const keys = ['delay', 'mode', 'sound', 'speech', 'voice', 'announceActivity', 'cues', 'vibration'];
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(value, key)).map((key) => [key, normalized[key]]));
}

export function activityFrom(input) {
  const value = object(input);
  return { id: id(value.id), type: 'activity', name: string(value.name, 100), notes: string(value.notes, 2000),
    duration: integer(value.duration, 1, MAX_DURATION, 60), color: colorKey(value.color),
    overrides: rules(value.overrides, true) };
}

export function routineFrom(input) {
  const value = object(input);
  return {
    id: id(value.id), name: string(value.name, 100), icon: choice(value.icon, ICONS, 'spark'),
    color: colorKey(value.color), category: string(value.category, 128),
    favorite: bool(value.favorite), lastUsed: integer(value.lastUsed, 0, Number.MAX_SAFE_INTEGER, 0),
    settings: rules(value.settings),
    items: list(value.items).slice(0, MAX_OCCURRENCES).map((item) => item?.type === 'group' ? {
      id: id(item.id), type: 'group', name: string(item.name, 100) || 'Repeat group',
      repeat: integer(item.repeat, 1, MAX_REPEAT, 2), items: list(item.items)
        .filter((child) => child?.type !== 'group').slice(0, MAX_OCCURRENCES).map(activityFrom),
    } : activityFrom(item)),
  };
}

export function categoryFrom(input) {
  const value = object(input);
  return { id: id(value.id), name: string(value.name, 60), color: colorKey(value.color) };
}

export function timerFrom(input) {
  const value = object(input);
  const defaults = newTimer();
  return { duration: integer(value.duration, 0, MAX_DURATION, defaults.duration),
    sound: choice(value.sound, SOUNDS, defaults.sound), vibration: bool(value.vibration), silent: bool(value.silent),
    repeat: ['off', 'fixed', 'forever'].includes(value.repeat) ? value.repeat : 'off',
    count: integer(value.count, 1, MAX_REPEAT, defaults.count),
    favorites: [...new Set(list(value.favorites).filter((d) => Number.isInteger(d) && d > 0 && d <= MAX_DURATION))],
  };
}

export function routineStats(routine) {
  const count = routine.items.reduce((total, item) => total + (item.type === 'group' ? item.items.length * item.repeat : 1), 0);
  const duration = (items) => items.reduce((total, item) => total + (item.type === 'group' ?
    item.repeat * duration(item.items) : item.duration), 0);
  const delays = (items) => items.reduce((total, item) => total + (item.type === 'group' ?
    item.repeat * delays(item.items) : (item.overrides.delay ?? routine.settings.delay)), 0);
  const finalItem = routine.items.findLast((item) => item.type !== 'group' || item.items.length);
  const finalActivity = finalItem?.type === 'group' ? finalItem.items.at(-1) : finalItem;
  const repeat = routine.settings.repeat;
  return {
    count: count * repeat,
    duration: count ? (duration(routine.items) + delays(routine.items)) * repeat + routine.settings.preparation -
      (finalActivity?.overrides.delay ?? routine.settings.delay) : 0,
  };
}

export function validateRoutine(routine) {
  if (!routine.name.trim()) return 'Give your routine a name.';
  if (!routine.items.length) return 'Add at least one activity.';
  if (!integer(routine.settings.repeat, 1, MAX_REPEAT, 0)) return 'Choose a valid number of routine rounds.';
  for (const item of routine.items) {
    if (item.type === 'group') {
      if (!item.items.length) return 'Add an activity to each repeat group.';
      if (!integer(item.repeat, 1, MAX_REPEAT, 0)) return 'Choose a valid repeat count for each group.';
    }
    const activities = item.type === 'group' ? item.items : [item];
    if (activities.some((activity) => !activity.name.trim() || !integer(activity.duration, 1, MAX_DURATION, 0))) {
      return 'Give each activity a name and a duration greater than zero.';
    }
  }
  if (routineStats(routine).count > MAX_OCCURRENCES) return `Use at most ${MAX_OCCURRENCES.toLocaleString()} activity occurrences.`;
  return '';
}

export function duplicateRoutine(routine) {
  const copy = structuredClone(routine);
  copy.id = uid();
  copy.name = `${copy.name.slice(0, 95)} copy`;
  copy.lastUsed = 0;
  copy.favorite = false;
  return copy;
}

export function compileRoutine(routine) {
  const error = validateRoutine(routine);
  if (error) throw new Error(error);
  const plan = [];
  for (let round = 1; round <= routine.settings.repeat; round++) {
    for (const item of routine.items) {
      if (item.type === 'activity') {
        plan.push({ ...structuredClone(item), round, groupRound: 0, groupTotal: 0, groupName: '' });
      } else {
        for (let groupRound = 1; groupRound <= item.repeat; groupRound++) {
          for (const activity of item.items) {
            plan.push({ ...structuredClone(activity), round, groupRound, groupTotal: item.repeat, groupName: item.name });
          }
        }
      }
    }
  }
  return plan;
}

export function effectiveRules(settings, activity) {
  return { ...settings, ...activity?.overrides };
}

export function clock(seconds, showHours = false) {
  const value = Math.max(0, Math.floor(seconds));
  const h = Math.floor(value / 3600);
  const m = Math.floor(value / 60) % 60;
  const s = value % 60;
  return [h || showHours ? String(h).padStart(2, '0') : null,
    String(m).padStart(2, '0'), String(s).padStart(2, '0')].filter((part) => part !== null).join(':');
}

export function lengthText(seconds) {
  const value = Math.max(0, Math.floor(seconds));
  const parts = [
    [Math.floor(value / 3600), 'h'], [Math.floor(value / 60) % 60, 'm'], [value % 60, 's'],
  ];
  return parts.filter(([n]) => n).map(([n, unit]) => `${n}${unit}`).join(' ') || '0s';
}
