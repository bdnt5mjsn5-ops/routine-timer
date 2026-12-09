import { clock, lengthText, PREPARATION_SECONDS, routineStats, SOUNDS } from './model.js';
import { action, accent, alertFields, availableVoices, badge, dataId, durationControl, emptyState, esc, icon, iconButton, icons, input,
  swatches, toggle, toolRow } from './components.js';

const primary = (id, label, glyph = '', extra = '') => action(id, label,
  `class="button primary" ${extra}`, `${glyph ? icon(glyph, 19) : ''}${esc(label)}`);
export const secondary = (id, label, glyph = '', extra = '') => action(id, label,
  `class="button secondary" ${extra}`, `${glyph ? icon(glyph, 18) : ''}${esc(label)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const tabs = { routines: 'Routines', timer: 'Timer' };

export function nav(tab) {
  return `<nav class="bottom-nav" aria-label="Main navigation"><div>${Object.entries(tabs).map(([id, label]) =>
    action('tab', label, `class="nav-item" ${dataId(id)} ${id === tab ? 'aria-current="page"' : ''}`,
      `<span class="nav-icon">${icon(id)}</span><span>${label}</span>`)).join('')}</div></nav>`;
}

function brand() {
  return `<div class="brand"><span class="brand-mark">${icon('logo', 20)}</span><span>Routine Timer</span>${action('app-settings', 'Settings', 'class="icon-button settings-gear" title="Settings"', icon('settings', 19))}</div>`;
}

function heading(title, text = '', button = '') {
  return `${brand()}<header class="page-heading"><div><h1 tabindex="-1">${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}</div>${button}</header>`;
}

function reorderHandle(label) {
  return `<button type="button" class="drag-handle" data-drag aria-label="${esc(label)}. Use arrow keys to move." title="Drag or use arrow keys to move">${icon('grip', 19)}</button>`;
}

export function libraryRows(routines, state) {
  const visible = state.favoritesOnly ? routines.filter((routine) => routine.favorite) : [...routines];
  const compareNames = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
  if (state.sort === 'alpha') visible.sort(compareNames);
  if (state.sort === 'recent') visible.sort((a, b) => b.lastUsed - a.lastUsed || compareNames(a, b));
  if (!visible.length) {
    if (!routines.length) {
      return `<section class="empty library-empty">
        <div class="library-art" aria-hidden="true"><i></i><i></i><span class="art-star a">${icon('spark', 23)}</span><span class="art-star b">${icon('spark', 16)}</span><span class="art-watch">${icon('logo', 59)}</span></div>
        <h2>Make time for a routine</h2><p>Build a sequence of timed activities for whatever you want to do, one step at a time.</p>
        ${primary('new-routine', 'Create routine', 'plus')}
      </section>`;
    }
    return emptyState('heart', 'No favorite routines', 'Mark a routine as a favorite to see it here.');
  }
  return `<div class="routine-list" data-reorder="library">${visible.map((routine) => {
    const stats = routineStats(routine);
    return `<div class="routine-row" data-reorder-item ${dataId(routine.id)} ${accent(routine.color)}>
      ${state.reordering ? reorderHandle(`Move ${routine.name}`) : ''}
      ${action('details', routine.name, `class="row-open" ${dataId(routine.id)} ${state.reordering ? 'disabled' : ''}`,
        `${badge(routine.icon, routine.color)}<span class="row-copy"><strong>${esc(routine.name)}</strong>
          <small>${lengthText(stats.duration)} <span aria-hidden="true">·</span> ${plural(stats.count, 'activity').replace('activitys', 'activities')}</small></span>`)}
      ${!state.reordering ? action('favorite-routine', routine.favorite ? 'Remove from favorites' : 'Add to favorites',
        `class="icon-button favorite ${routine.favorite ? 'is-favorite' : ''}" ${dataId(routine.id)} aria-pressed="${routine.favorite}"`, icon('heart', 20)) : ''}
    </div>`;
  }).join('')}</div>`;
}

export function library(db, state) {
  return `<div class="page library">${heading('Your routines', '', db.routines.length ? primary('new-routine', 'New routine', 'plus') : '')}
    ${db.routines.length ? `<div class="library-tools">
      <div class="favorite-views" role="group" aria-label="Routine views">
        ${action('show-all', 'All', `class="chip" aria-pressed="${!state.favoritesOnly}"`)}
        ${action('show-favorites', 'Favorites', `class="chip" aria-pressed="${state.favoritesOnly}"`, icon('heart', 15) + 'Favorites')}
      </div>
      ${action('sort', 'Sort and reorder routines', 'class="button sort-button" title="Sort and reorder routines"', icon('sort', 19))}
    </div>` : ''}
    ${state.reordering ? `<div class="section-heading reorder-status"><p>Drag the handles to change the order.</p>${secondary('finish-reorder', 'Done')}</div>` : ''}
    ${libraryRows(db.routines, state)}</div>`;
}

function secondaryHeader(back, title, end = '') {
  return `<header class="sub-header">${iconButton(back, 'Back', 'back')}<h1 tabindex="-1">${esc(title)}</h1><div class="header-end">${end}</div></header>`;
}

function activitySummary(activity, color, delay, showDelay) {
  return `<li><div class="activity-summary"><span class="activity-dot" ${accent(color)}></span>
    <strong>${esc(activity.name)}</strong>${activity.notes ? `<span class="note-icon" aria-label="Has notes" title="Has notes">${icon('note', 17)}</span>` : ''}
    <span class="duration-text">${lengthText(activity.duration)}</span></div>
    ${showDelay && delay ? `<div class="phase-summary">${icon('timer', 14)} Transition <span>${lengthText(delay)}</span></div>` : ''}</li>`;
}

export function details(routine) {
  const stats = routineStats(routine);
  return `<div class="page details">
    ${secondaryHeader('library', 'Routine details', iconButton('routine-menu', 'Routine options', 'more', dataId(routine.id)))}
    <section class="detail-hero" ${accent(routine.color)}>
      <div class="hero-tools">${badge(routine.icon, routine.color)}
        ${action('favorite-routine', routine.favorite ? 'Remove from favorites' : 'Add to favorites',
          `class="icon-button favorite ${routine.favorite ? 'is-favorite' : ''}" ${dataId(routine.id)} aria-pressed="${routine.favorite}"`, icon('heart'))}
      </div>
      <h2>${esc(routine.name)}</h2>
      <div class="hero-meta"><span>${icon('timer', 16)} ${lengthText(stats.duration)}</span>
        <span>${stats.count} ${stats.count === 1 ? 'activity' : 'activities'}</span>
      </div>
    </section>
    <div class="section-heading"><h2>Activities</h2>${secondary('edit-routine', 'Edit', 'edit', dataId(routine.id))}</div>
    <ul class="summary-list">
      <li class="phase-summary">${icon('timer', 16)} Preparation <span>${lengthText(PREPARATION_SECONDS)}</span></li>
      ${routine.items.map((activity, index) => activitySummary(activity, routine.color, routine.settings.delay,
        index < routine.items.length - 1)).join('')}
    </ul>
    <div class="sticky-actions">${primary('start-routine', 'Start routine', 'play', dataId(routine.id))}</div>
    </div>`;
}

function editorItem(activity, color) {
  const id = dataId(activity.id);
  const body = `<span class="activity-dot" ${accent(color)}></span><span class="row-copy">
    <strong>${esc(activity.name)}</strong><small>${lengthText(activity.duration)}${activity.notes ? ' · Notes' : ''}</small></span>`;
  return `<div class="editor-item" data-reorder-item ${id}>
    <div class="editor-row">${reorderHandle(`Move ${activity.name}`)}
      ${action('edit-activity', `Edit ${activity.name}`, `class="row-open" ${id}`, body + icon('edit', 15))}
      ${iconButton('item-menu', `Options for ${activity.name}`, 'more', id)}
    </div></div>`;
}

export function editor(draft, isNew, message) {
  const stats = routineStats(draft);
  return `<div class="page editor">
    <header class="sub-header editor-header">${action('cancel-editor', 'Cancel', 'class="text-button"')}
      <h1 tabindex="-1">${isNew ? 'New routine' : 'Edit routine'}</h1>${primary('save-routine', 'Save')}</header>
    <div class="form-section editor-identity">
      ${input('name', 'Routine name', draft.name, 100, 'e.g. Morning stretch')}
      <div class="field"><span>Icon</span>${icons(draft.icon)}</div>
      <div class="field"><span>Color</span>${swatches('color', draft.color)}</div>
    </div>
    <div class="section-heading"><h2>Activities</h2><span class="muted">${stats.count ? lengthText(stats.duration) + ' total' : ''}</span></div>
    <div class="editor-items" data-reorder="activities">
      ${draft.items.map((item) => editorItem(item, draft.color)).join('')}
    </div>
    <div class="button-row editor-add">${secondary('edit-activity', 'Add activity', 'plus')}</div>
    ${toolRow('routine-settings', 'Routine settings', 'settings')}
    <p class="error" role="status" id="editor-error">${esc(message)}</p>
    </div>`;
}

export function timerSetup(timer, message) {
  const favorites = timer.favorites.map((duration) => action('start-favorite', lengthText(duration),
    `class="chip duration-chip" ${dataId(duration)}`, `${icon('play', 14)}${lengthText(duration)}`)).join('');
  return `<div class="page timer-setup">
    ${heading('Timer', 'Set a countdown or start a favorite.')}
    <section class="timer-config">
      ${durationControl('timer', 'Duration', timer.duration)}
      <div class="button-row timer-start">${primary('start-timer', 'Start timer', 'play')}
        ${iconButton('add-favorite', 'Save duration as a favorite', 'heart')}</div>
      <p class="error" role="status" id="timer-error">${esc(message)}</p>
    </section>
    <div class="section-heading"><h2>Favorite durations</h2>${timer.favorites.length ? action('manage-favorites', 'Edit', 'class="text-button"') : ''}</div>
    ${favorites ? `<div class="favorites-list">${favorites}</div>` : '<p class="inline-empty">Tap the heart to save this duration.</p>'}
    <div class="section-heading"><h2>Alerts</h2></div>
    <div class="form-section">
      ${alertFields(timer)}
    </div></div>`;
}

export function settings(db) {
  return `<div class="page settings">${secondaryHeader('close-settings', 'Settings')}
    <div class="settings-list">
      <div class="setting-toggle"><span class="tool-icon">${icon('phone', 20)}</span>
      ${toggle('haptics', 'Interface haptics', db.settings.haptics, '<small>Subtle touch feedback where supported</small>')}</div>
      ${toolRow('sound-library', 'Sound library', 'sound', 'Preview built-in alerts')}
    </div></div>`;
}

function liquid(state, color) {
  return `<div class="liquid" id="liquid" style="--accent:${color};--level:100%">
    <div class="liquid-fill" aria-hidden="true"><div class="wave wave-back"></div><div class="wave wave-front"></div></div>
    <div class="liquid-content">
      <span class="liquid-status">${state.status === 'done' ? 'Time is up' : state.status === 'paused' ? 'Paused' : state.phase === 'preparation' ? 'Preparation' : state.phase === 'transition' ? 'Transition' : 'Remaining'}</span>
      <strong class="countdown" id="countdown" role="timer">${clock(Math.ceil(state.remaining / 1000))}</strong>
      <span class="liquid-original">of ${clock(state.originalMs / 1000)}</span>
    </div></div>`;
}

function control(id, label, glyph, cls, disabled = false, body = '') {
  return action(id, label, `class="play-control ${cls}" title="${esc(label)}" ${disabled ? 'disabled' : ''}`,
    glyph ? icon(glyph, cls === 'main-control' ? 30 : 22) : body);
}

export function active(engine, colorOf) {
  const s = engine.state;
  const routine = s.kind === 'routine';
  const activity = engine.activity;
  const next = s.phase === 'preparation' ? activity : engine.next;
  const preparation = s.phase === 'preparation';
  const done = s.status === 'done';
  const paused = s.status === 'paused';
  const title = routine ? s.name : 'Timer';
  const currentTitle = s.phase === 'preparation' ? 'Get ready' : s.phase === 'transition' ? 'Transition' : activity?.name ?? '';
  const color = colorOf(routine ? s.color : 'teal');
  const nextCard = next ? `<div class="next-card"><span class="next-icon">${icon('next', 18)}</span><span class="row-copy">
    <small>Up next</small><strong>${esc(next.name)}</strong></span><span>${lengthText(next.duration)}</span></div>` : '';
  return `<div class="page active-page" style="--accent:${color}">
    <header class="active-header"><span class="brand-mark">${icon('logo', 19)}</span><h1 tabindex="-1">${esc(title)}</h1>
      ${!done ? action('end-confirm', 'End', 'class="text-button end-button"') : '<span></span>'}</header>
    ${routine ? `<div class="routine-progress"><div class="progress-meta"><span>Activity ${s.index + 1} of ${s.plan.length}</span></div>
      <div class="progress-track" id="progress" role="progressbar" aria-label="Overall progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div></div>` : ''}
    ${s.recovered ? `<div class="recovery" role="status">${icon('info', 20)}<div><strong>Session recovered</strong><span>Resume when you’re ready, or end the session.</span></div></div>` : ''}
    ${routine ? `<div class="current-activity"><h2>${esc(currentTitle)}</h2>
      ${s.phase === 'activity' && activity.notes ? `<p class="active-notes" tabindex="0">${esc(activity.notes)}</p>` : ''}</div>` : ''}
    ${liquid(s, color)}
    <div class="session-metrics"><div><span>Elapsed</span><strong id="elapsed">${clock(s.elapsed / 1000)}</strong></div>
      ${routine ? '<div><span>Total remaining</span><strong id="total-remaining">00:00</strong></div>' : ''}</div>
    ${done ? `<div class="full-action">${primary('dismiss-timer', 'Dismiss')}</div>` : s.recovered ? `<div class="full-action">${primary('play-toggle', 'Resume', 'play')}</div>${nextCard}` : `
      <div class="playback" aria-label="Playback controls">
        ${!preparation ? control('minus', 'Subtract 10 seconds', null, 'quick', false, '−10s') : ''}
        ${routine ? control('previous', 'Previous activity', 'previous', 'skip', s.phase === 'preparation' || (s.index === 0 && s.phase === 'activity')) : ''}
        ${control('play-toggle', paused ? 'Resume' : 'Pause', paused ? 'play' : 'pause', 'main-control')}
        ${routine ? control('next', 'Next activity', 'next', 'skip', !preparation && !next) : ''}
        ${!preparation ? control('plus', 'Add 10 seconds', null, 'quick', false, '+10s') : ''}
      </div>
      ${nextCard}
      <div class="more-bar">${routine ? secondary('more-controls', 'More controls', 'more') :
        secondary('restart', 'Restart', 'repeat') + secondary('adjust', 'Adjust time', 'timer')}</div>`}
    </div>`;
}

export function completion(session) {
  return `<div class="page completion"><section>
    <div class="complete-icon">${icon('check', 42)}</div><h1 tabindex="-1">Routine complete</h1>
    <p class="completed-name">${esc(session.name)}</p>
    <div class="completion-stats"><div><span>Actual duration</span><strong>${lengthText(session.elapsed / 1000)}</strong></div>
      <div><span>Activities completed</span><strong>${session.completed.length}</strong></div></div>
    <div class="button-row">${secondary('repeat-routine', 'Repeat routine', 'repeat')}${primary('completion-done', 'Done', 'check')}</div>
  </section></div>`;
}

function audioLibraryRows(entries, preview, glyph) {
  return entries.map(([id, label]) =>
    `<div class="sound-row"><span class="tool-icon">${icon(glyph, 19)}</span><strong>${esc(label)}</strong>
    ${iconButton(preview, `Preview ${label}`, 'play', dataId(id))}</div>`).join('');
}

export function voiceRows(deviceOnly = false) {
  const voices = availableVoices().filter(([key]) => !deviceOnly || key === 'device');
  return audioLibraryRows(voices, 'preview-library-voice', 'sound');
}

export function soundRows() {
  const sounds = Object.entries(SOUNDS).filter(([id]) => id !== 'none');
  return `<div class="audio-library">
    <section><h3>Sounds</h3><div class="sound-list">${audioLibraryRows(sounds, 'preview-sound', 'sound')}</div></section>
    <section><h3>Voices</h3><div class="sound-list" data-voice-library>${voiceRows()}</div></section>
    </div>`;
}
