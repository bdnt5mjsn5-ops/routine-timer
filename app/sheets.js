import { action, activitySettings, badge, durationControl, esc, icon, iconButton, input, numberField,
  routineSettings, swatches, toolRow } from './components.js';
import { lengthText } from './model.js';
import { categoryRows, secondary, soundRows } from './views.js';

const submit = (label) => `<button type="submit" class="button primary">${esc(label)}</button>`;
const form = (type, body, label = 'Done', footer = '') =>
  `<form data-form="${type}">${body}<p class="error" role="status" data-form-error></p>
    <div class="sheet-actions">${footer}${submit(label)}</div></form>`;

export function activityForm(activity, temporary, isNew) {
  const body = `${temporary ? '<p class="sheet-lede">Changes apply to this session only.</p>' : ''}
    ${input('name', 'Activity name', activity.name, 100, 'e.g. Deep breathing')}
    ${durationControl('activity-duration', 'Duration', activity.duration)}
    ${inputNotes(activity.notes)}<div class="field"><span>Color</span>${swatches('color', activity.color)}</div>
    <details class="advanced"><summary>Advanced settings ${icon('down', 18)}</summary>
      <div>${activitySettings(activity.overrides)}</div></details>`;
  const deleteAction = !temporary && !isNew ? action('delete-edited-activity', 'Delete activity', 'class="button danger-outline"', icon('trash', 18) + 'Delete') : '';
  return form('activity', body, 'Done', deleteAction);
}

function inputNotes(notes) {
  return `<label class="field"><span>Notes <small>Optional</small></span>
    <textarea name="notes" maxlength="2000" rows="3" placeholder="Add instructions or a reminder">${esc(notes)}</textarea></label>`;
}

export const routineSettingsForm = (settings) => form('routine-settings', routineSettings(settings));

export const groupForm = (group) => form('group',
  input('name', 'Group name', group.name) + numberField('repeat', 'Repeats', group.repeat));

export const categoryForm = (category) => form('category',
  input('name', 'Name', category.name, 60, 'e.g. Wellness') + `<div class="field"><span>Color</span>${swatches('color', category.color)}</div>`);

export function confirmation(text, label, destructive = true) {
  return `<p class="sheet-lede">${esc(text)}</p><div class="sheet-actions">
    ${secondary('close-sheet', 'Cancel')}
    ${action('confirm-sheet', label, `class="button ${destructive ? 'danger' : 'primary'}"`)}</div>`;
}

export function sortSheet(sort, hasRoutines) {
  const values = [['manual', 'Manual order'], ['alpha', 'Name A–Z'], ['recent', 'Recently used']];
  return `<div class="sheet-list">${values.map(([id, label]) => action('set-sort', label,
    `class="choice-row" data-id="${id}" aria-pressed="${sort === id}"`, `<span>${label}</span>${sort === id ? icon('check', 20) : ''}`)).join('')}</div>
    ${hasRoutines ? `<div class="sheet-actions">${secondary('reorder-library', 'Reorder routines', 'grip')}</div>` : ''}`;
}

export function moreControls(engine) {
  const s = engine.state;
  return `<div class="sheet-list">
    ${toolRow('restart', 'Restart activity', 'repeat')}
    ${toolRow('restart-routine', 'Restart routine', 'history')}
    ${toolRow('jump', 'Jump to activity', 'jump')}
    ${s.plan[engine.firstUpcoming] ? toolRow('upcoming', 'Edit upcoming activities', 'edit', 'Applies to this session') : ''}
    ${s.phase !== 'waiting' ? toolRow('adjust', 'Adjust time', 'timer') : ''}</div>`;
}

export function activityPicker(engine, upcoming) {
  const s = engine.state;
  return `<div class="sheet-list activity-picker" data-activity-picker="${upcoming ? 'upcoming' : 'jump'}">
    ${s.plan.map((a, index) => {
      if (upcoming && index < engine.firstUpcoming) return '';
      const position = [`Activity ${index + 1}`, s.settings.repeat > 1 ? `round ${a.round}` : '',
        a.groupTotal > 1 ? `group pass ${a.groupRound}` : ''].filter(Boolean).join(' · ');
      return action(upcoming ? 'edit-upcoming' : 'jump-to', `${a.name}, ${position}`,
        `class="picker-row" data-id="${index}"`, `${badge('timer', a.color)}<span class="row-copy"><strong>${esc(a.name)}</strong>
        <small>${position}</small></span><span>${lengthText(a.duration)}</span>`);
    }).join('') || '<p class="sheet-lede">There are no upcoming activities left to edit.</p>'}</div>`;
}

export function adjustSheet() {
  return form('adjust', `<div class="field"><span>Adjustment</span><div class="segments">
    <label><input name="direction" value="1" checked type="radio"><span>Add time</span></label>
    <label><input name="direction" value="-1" type="radio"><span>Subtract time</span></label></div></div>
    ${durationControl('adjustment', 'Amount', 10)}`, 'Apply adjustment');
}

export function categoriesSheet(categories) {
  return `${categories.length ? categoryRows(categories) : '<p class="sheet-lede">You haven’t created any categories yet.</p>'}
    <div class="sheet-actions">${secondary('edit-category', 'Add category', 'plus')}</div>`;
}

export function notificationSheet(status) {
  const copy = {
    unsupported: 'Notifications are unavailable in this browser or installation. On iPhone, web notifications require an app added to the Home Screen.',
    default: 'Allow or manage permission for Routine Timer in your device or browser notification settings.',
    granted: 'Notifications are allowed. To change access, open your device or browser notification settings for Routine Timer.',
    denied: 'Notifications are blocked. To change access, open your device or browser notification settings for Routine Timer.',
  };
  return `<p class="sheet-lede">${copy[status]}</p><p class="sheet-lede">Countdown alerts play while the app is open.</p>
    ${status === 'default' ? `<div class="sheet-actions">${action('request-notifications', 'Request permission', 'class="button primary"')}</div>` : ''}`;
}

export function favoriteSheet(favorites) {
  return `<div class="sheet-list">${favorites.map((duration) => `<div class="sound-row"><span class="tool-icon">${icon('timer', 19)}</span><strong>${lengthText(duration)}</strong>
    ${iconButton('remove-favorite', `Remove ${lengthText(duration)} favorite`, 'trash', `data-id="${duration}"`)}</div>`).join('') || '<p class="sheet-lede">No saved durations.</p>'}</div>`;
}

export { soundRows };
