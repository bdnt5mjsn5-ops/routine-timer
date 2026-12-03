import { COLORS, ICONS, CUES, MAX_DURATION, MAX_REPEAT, SOUNDS, colorOf } from './model.js';
import { voices } from './feedback.js';

const paths = {
  spark: '<path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z"/><path d="M19 3v4m-2-2h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon: '<path d="M20 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  heart: '<path d="M20.5 5.7a5 5 0 0 0-7.1 0L12 7.1l-1.4-1.4a5 5 0 0 0-7.1 7.1L12 21l8.5-8.2a5 5 0 0 0 0-7.1Z"/>',
  leaf: '<path d="M20 4C8 4 4 9 5 15c1 5 8 5 12 1 3-3 3-8 3-12ZM3 21l10-10"/>',
  book: '<path d="M12 6a7 7 0 0 0-8-1v14a7 7 0 0 1 8 1 7 7 0 0 1 8-1V5a7 7 0 0 0-8 1Zm0 0v14"/>',
  flame: '<path d="M13 3c1 5 6 6 6 12a7 7 0 0 1-14 0c0-3 2-6 4-7 0 2 1 3 2 3 2-3 2-5 2-8Z"/>',
  coffee: '<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a2 2 0 1 1 0 4h-2M3 21h17M8 3v2m5-2v2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  stretch: '<circle cx="12" cy="4" r="2"/><path d="m4 8 8 3 8-3m-8 3v5m0 0-5 5m5-5 5 5"/>',
  music: '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  logo: '<circle cx="12" cy="13" r="8"/><path d="M12 5V2m-2 0h4m5 4 1.5-1.5M5 14c3 0 4-2 7-2s4 2 7 2"/>',
  routines: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2m-4-13h4m-2 0v3m6.5 2.5L20 6"/>',
  history: '<path d="M3 12a9 9 0 1 1 2.7 6.4M3 5v7h7m2-4v4l3 2"/>',
  settings: '<path d="m10 3-.5 2.4-2 .9-2.2-1.1-2 3.5L5 10.4a8 8 0 0 0 0 2.2l-1.7 1.7 2 3.5 2.2-1.1 2 .9.5 2.4h4l.5-2.4 2-.9 2.2 1.1 2-3.5-1.7-1.7a8 8 0 0 0 0-2.2l1.7-1.7-2-3.5-2.2 1.1-2-.9L14 3Z"/><circle cx="12" cy="11.5" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  sort: '<path d="M8 4v16m-3-3 3 3 3-3M16 20V4m-3 3 3-3 3 3"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="m14 6 4 4M4 20l4-.8L20 7l-4-4L4.8 15Z"/>',
  play: '<path d="m8 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  next: '<path d="m5 5 11 7-11 7Zm14 0v14"/>',
  previous: '<path d="m19 5-11 7 11 7ZM5 5v14"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15m-14 16-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  note: '<path d="M6 3h9l4 4v14H6Zm8 0v5h5M9 12h7m-7 4h7"/>',
  group: '<rect x="3" y="4" width="18" height="16" rx="4" stroke-dasharray="3 3"/><path d="M9 9h6m-6 6h6"/>',
  grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 5V4H5v11h1"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 4-2 5-2 7h16c0-2-2-3-2-7m-8 10a2 2 0 0 0 4 0"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4Zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2M3 9v6m18-6v6"/>',
  tag: '<path d="M3 4h8l10 10-7 7L3 10Zm4 4h.01" stroke-linecap="round"/>',
  jump: '<path d="M4 6h16M4 12h10M4 18h6m6-3 3 3-3 3m3-3h-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  flag: '<path d="M5 21V4c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',
};

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);

export function icon(key, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key] ?? paths.spark}</svg>`;
}

export const action = (id, label, extra = '', body = esc(label)) =>
  `<button type="button" data-action="${id}" aria-label="${esc(label)}" ${extra}>${body}</button>`;
export const iconButton = (id, label, glyph, extra = '') =>
  action(id, label, `class="icon-button" title="${esc(label)}" ${extra}`, icon(glyph));
export const dataId = (id) => `data-id="${esc(id)}"`;
export const accent = (color) => `style="--accent:${colorOf(color)}"`;
export const badge = (glyph, color) => `<span class="item-icon" ${accent(color)}>${icon(glyph)}</span>`;
export const selected = (a, b) => a === b ? ' selected' : '';
export const checked = (value) => value ? ' checked' : '';

export function field(label, body, extra = '') {
  return `<label class="field ${extra}"><span>${esc(label)}</span>${body}</label>`;
}

export function input(key, label, value, limit = 100, placeholder = '') {
  return field(label, `<input name="${key}" value="${esc(value)}" maxlength="${limit}" placeholder="${esc(placeholder)}" autocomplete="off">`);
}

export function options(key, label, value, entries) {
  return field(label, `<select name="${key}" aria-label="${esc(label)}">${entries.map(([entry, caption]) =>
    `<option value="${esc(entry)}"${selected(String(value), String(entry))}>${esc(caption)}</option>`).join('')}</select>`);
}

export function toggle(key, label, value, extra = '') {
  return `<label class="toggle-row"><span>${esc(label)}${extra}</span><input type="checkbox" name="${key}" role="switch"${checked(value)}><span class="switch" aria-hidden="true"></span></label>`;
}

export function swatches(name, current) {
  const custom = current.startsWith('#');
  return `<div class="swatches" role="group" aria-label="Color">${Object.entries(COLORS).map(([key, color]) =>
    `<label class="swatch" style="--swatch:${color}" title="${key}"><input type="radio" name="${name}" value="${key}" aria-label="${key}"${checked(current === key)}><span>${icon('check', 15)}</span></label>`).join('')}
    <label class="custom-swatch" title="Custom color"><input type="color" name="customColor" aria-label="Custom color" value="${colorOf(current)}">
      <span class="custom-color-dot ${custom ? 'is-custom' : ''}" aria-hidden="true" style="--custom-color:${colorOf(current)}">${icon('plus', 15)}${icon('check', 15)}</span></label></div>`;
}

export function icons(current) {
  return `<div class="icon-grid" role="group" aria-label="Routine icon">${Object.entries(ICONS).map(([key, label]) =>
    `<label title="${label}"><input type="radio" name="icon" value="${key}" aria-label="${label}"${checked(current === key)}><span>${icon(key)}</span></label>`).join('')}</div>`;
}

export function soundPicker(key, value, inherited = false) {
  const entries = Object.entries(SOUNDS);
  if (inherited) entries.unshift(['inherit', 'Inherit from routine']);
  return `<div class="sound-field">${options(key, 'Alert sound', value, entries)}
    ${iconButton('preview-sound', 'Preview selected sound', 'play')}</div>`;
}

function voiceOptions(value, override) {
  const entries = voices().map((voice) => [voice.voiceURI, voice.name + (voice.localService ? '' : ' (may need internet)')]);
  if (value && value !== 'inherit' && !entries.some(([key]) => key === value)) entries.unshift([value, 'Previously selected voice']);
  entries.unshift(['', 'Device default']);
  if (override) entries.unshift(['inherit', 'Inherit from routine']);
  return entries;
}

function voicePicker(value, override = false) {
  return options('voice', 'Voice', value, voiceOptions(value, override));
}

export function refreshVoicePicker(root) {
  const picker = root.querySelector('select[name="voice"]');
  if (!picker) return;
  const value = picker.value;
  const override = [...picker.options].some((option) => option.value === 'inherit');
  picker.replaceChildren(...voiceOptions(value, override).map(([key, label]) => new Option(label, key)));
  picker.value = value;
}

function cuePicker(cues) {
  return `<div class="field"><span>Speak remaining time</span><div class="cue-grid">${CUES.map((cue) =>
    `<label><input type="checkbox" name="cues" value="${cue}"${checked(cues.includes(cue))}><span>${cue}s</span></label>`).join('')}</div></div>`;
}

const modes = [['auto', 'Automatic'], ['manual', 'Wait for confirmation']];
const states = [['inherit', 'Inherit from routine'], ['on', 'On'], ['off', 'Off']];
const stateOf = (value) => value === undefined ? 'inherit' : value ? 'on' : 'off';

export function numberField(key, label, value, max = MAX_REPEAT) {
  return field(label, `<input name="${key}" type="number" inputmode="numeric" min="1" max="${max}" step="1" required value="${esc(value)}">`);
}

export function routineSettings(settings) {
  return `
    <div class="form-section"><h3>Timing</h3>
      ${numberField('repeat', 'Routine rounds', settings.repeat)}
      ${durationControl('preparation', 'Preparation', settings.preparation)}
      ${options('mode', 'Advance to next activity', settings.mode, modes)}
      ${durationControl('delay', 'Time between activities', settings.delay)}
    </div>
    <div class="form-section"><h3>Alerts</h3>
      ${soundPicker('sound', settings.sound)}
      ${toggle('vibration', 'Vibration', settings.vibration)}
      ${toggle('silent', 'Silent mode', settings.silent, '<small>Mutes sound, speech and vibration.</small>')}
    </div>
    <div class="form-section"><h3>Spoken announcements</h3>
      ${toggle('speech', 'Enable speech', settings.speech)}
      ${voicePicker(settings.voice)}
      ${toggle('announceActivity', 'Activity names and durations', settings.announceActivity)}
      ${toggle('announceCompletion', 'Routine completion', settings.announceCompletion)}
      ${cuePicker(settings.cues)}
    </div>`;
}

export function activitySettings(overrides) {
  return `
    ${options('mode', 'Advance to next activity', overrides.mode ?? 'inherit', [['inherit', 'Inherit from routine'], ...modes])}
    ${toggle('useDelay', 'Use a custom transition duration', overrides.delay !== undefined)}
    <div data-conditional="useDelay" ${overrides.delay === undefined ? 'hidden' : ''}>${durationControl('delay', 'Transition duration', overrides.delay ?? 0)}</div>
    ${soundPicker('sound', overrides.sound ?? 'inherit', true)}
    ${options('vibration', 'Vibration', stateOf(overrides.vibration), states)}
    ${options('speech', 'Spoken announcements', stateOf(overrides.speech), states)}
    ${voicePicker(overrides.voice ?? 'inherit', true)}
    ${options('announceActivity', 'Activity name and duration', stateOf(overrides.announceActivity), states)}
    ${toggle('useCues', 'Use custom spoken intervals', overrides.cues !== undefined)}
    <div data-conditional="useCues" ${overrides.cues === undefined ? 'hidden' : ''}>${cuePicker(overrides.cues ?? [])}</div>`;
}

export function durationControl(key, label, seconds) {
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return `<fieldset class="duration" data-duration="${key}"><legend>${esc(label)}</legend><div class="wheel-set">
    ${['Hours', 'Minutes', 'Seconds'].map((unit, i) =>
    `<div class="wheel-column"><span aria-hidden="true">${unit}</span>
      <div class="wheel-window"><div class="wheel" tabindex="0" role="spinbutton" aria-label="${esc(label)} ${unit.toLowerCase()}" aria-valuemin="0" aria-valuemax="${i ? 59 : 99}" aria-valuenow="${values[i]}" data-value="${values[i]}">
      ${Array.from({ length: i ? 60 : 100 }, (_, n) => `<div class="wheel-number" aria-hidden="true" data-option="${n}">${String(n).padStart(2, '0')}</div>`).join('')}
      </div></div></div>`).join('')}</div></fieldset>`;
}

export function durationValue(root, key) {
  const wheels = root.querySelectorAll(`[data-duration="${key}"] .wheel`);
  if (!wheels.length) return 0;
  return Math.min(MAX_DURATION, [...wheels].reduce((sum, wheel, i) => sum + Number(wheel.dataset.value) * [3600, 60, 1][i], 0));
}

export function simpleDuration(key, label, seconds) {
  return `<div class="compact-duration">${durationControl(key, label, seconds)}</div>`;
}

export function emptyState(glyph, heading, description, buttons = '') {
  return `<section class="empty"><div class="empty-symbol">${icon(glyph, 31)}</div><h2>${esc(heading)}</h2>
    <p>${esc(description)}</p>${buttons}</section>`;
}

export function toolRow(id, label, glyph, desc = '', extra = '') {
  const inner = `<span class="tool-icon">${icon(glyph, 20)}</span><span class="row-copy"><strong>${esc(label)}</strong>${desc ? `<small>${esc(desc)}</small>` : ''}</span>${icon('chevron', 18)}`;
  return action(id, label, `class="tool-row" ${extra}`, inner);
}
