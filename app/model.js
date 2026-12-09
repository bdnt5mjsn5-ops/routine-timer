export const ROUTINE_COLORS = {
  indigo: '#5145e5', periwinkle: '#818cf8', sky: '#8cc9ef', 'soft-mint': '#95dcca',
  lavender: '#cbbbf7', coral: '#ff9eaa', peach: '#ffc4a3', rose: '#f5a9ce',
};
const LEGACY_COLORS = {
  teal: '#087f86', mint: '#27a88d', blue: '#4b76ce', violet: '#805ac2',
  pink: '#d34d7a', orange: '#c96b35', yellow: '#b58220', slate: '#617489',
};
export const COLORS = { ...LEGACY_COLORS, ...ROUTINE_COLORS };
export const ICONS = {
  spark: 'Sparkles', sun: 'Sun', moon: 'Moon', bolt: 'Bolt', heart: 'Heart',
  leaf: 'Leaf', book: 'Book', flame: 'Flame', coffee: 'Coffee', target: 'Target',
  stretch: 'Movement', music: 'Music',
};
export const SOUNDS = { none: 'None', chime: 'Chime', bell: 'Bell', digital: 'Digital', zen: 'Zen', pulse: 'Pulse' };
export const VOICES = {
  'female-calm': 'Female — Calm', 'female-clear': 'Female — Clear',
  'male-calm': 'Male — Calm', 'male-clear': 'Male — Clear', device: 'Device voice',
};
export const DEFAULT_VOICE = 'female-calm';
export const PREPARATION_SECONDS = 5;
export const SPOKEN_CUE_SECONDS = 5;
export const MAX_DURATION = 359999;
export const MAX_ACTIVITIES = 1200;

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
  return { delay: 0, enableSounds: true, sound: 'chime', speech: true,
    voice: DEFAULT_VOICE, deviceVoiceURI: '', announceActivity: true, announceCompletion: true, vibration: true };
}

export function newRoutine() {
  return { id: uid(), name: '', icon: 'spark', color: 'indigo', favorite: false,
    lastUsed: 0, items: [], settings: newDefaults() };
}

export function newActivity() {
  return { id: uid(), name: '', duration: 60, notes: '' };
}

export function newTimer() {
  return { duration: 300, enableSounds: true, sound: 'chime', vibration: false, favorites: [] };
}

export function routineSettingsFrom(input) {
  const value = object(input);
  return {
    delay: integer(value.delay, 0, MAX_DURATION, 0),
    enableSounds: bool(value.enableSounds, true), sound: choice(value.sound, SOUNDS, 'chime'),
    speech: bool(value.speech, true), voice: choice(value.voice, VOICES, DEFAULT_VOICE),
    deviceVoiceURI: string(value.deviceVoiceURI, 400),
    announceActivity: bool(value.announceActivity, true), announceCompletion: bool(value.announceCompletion, true),
    vibration: bool(value.vibration, true),
  };
}

export function activityFrom(input) {
  const value = object(input);
  return { id: id(value.id), name: string(value.name, 100), notes: string(value.notes, 2000),
    duration: integer(value.duration, 1, MAX_DURATION, 60) };
}

export function routineFrom(input) {
  const value = object(input);
  return {
    id: id(value.id), name: string(value.name, 100), icon: choice(value.icon, ICONS, 'spark'),
    color: colorKey(value.color),
    favorite: bool(value.favorite), lastUsed: integer(value.lastUsed, 0, Number.MAX_SAFE_INTEGER, 0),
    settings: routineSettingsFrom(value.settings),
    items: list(value.items).map(activityFrom),
  };
}

export function timerFrom(input) {
  const value = object(input);
  const defaults = newTimer();
  return { duration: integer(value.duration, 0, MAX_DURATION, defaults.duration),
    enableSounds: bool(value.enableSounds, true), sound: choice(value.sound, SOUNDS, defaults.sound), vibration: bool(value.vibration),
    favorites: [...new Set(list(value.favorites).filter((d) => Number.isInteger(d) && d > 0 && d <= MAX_DURATION))],
  };
}

export function routineStats(routine) {
  const count = routine.items.length;
  const activities = routine.items.reduce((total, activity) => total + activity.duration, 0);
  return { count, duration: count ? PREPARATION_SECONDS + activities + (count - 1) * routine.settings.delay : 0 };
}

export function validateRoutine(routine) {
  if (!routine.name.trim()) return 'Give your routine a name.';
  if (!routine.items.length) return 'Add at least one activity.';
  if (routine.items.some((activity) => !activity.name.trim() || !integer(activity.duration, 1, MAX_DURATION, 0))) {
    return 'Give each activity a name and a duration greater than zero.';
  }
  if (routine.items.length > MAX_ACTIVITIES) return `Use at most ${MAX_ACTIVITIES.toLocaleString()} activities.`;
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
