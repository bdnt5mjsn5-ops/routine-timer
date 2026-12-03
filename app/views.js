import { clock, lengthText, routineStats, SOUNDS } from './model.js';
import { action, accent, badge, dataId, durationControl, emptyState, esc, icon, iconButton, icons, input,
  numberField, options, soundPicker, swatches, toggle, toolRow } from './components.js';
import { notificationStatus } from './feedback.js';

const primary = (id, label, glyph = '', extra = '') => action(id, label,
  `class="button primary" ${extra}`, `${glyph ? icon(glyph, 19) : ''}${esc(label)}`);
export const secondary = (id, label, glyph = '', extra = '') => action(id, label,
  `class="button secondary" ${extra}`, `${glyph ? icon(glyph, 18) : ''}${esc(label)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const tabs = { routines: 'Routines', timer: 'Timer', history: 'History', settings: 'Settings' };

export function nav(tab) {
  return `<nav class="bottom-nav" aria-label="Main navigation"><div>${Object.entries(tabs).map(([id, label]) =>
    action('tab', label, `class="nav-item" ${dataId(id)} ${id === tab ? 'aria-current="page"' : ''}`,
      `<span class="nav-icon">${icon(id)}</span><span>${label}</span>`)).join('')}</div></nav>`;
}

function brand() {
  return `<div class="brand"><span class="brand-mark">${icon('logo', 20)}</span><span>Routine Timer</span></div>`;
}

function heading(title, text = '', button = '') {
  return `${brand()}<header class="page-heading"><div><h1 tabindex="-1">${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}</div>${button}</header>`;
}

function reorderHandle(label) {
  return `<button type="button" class="drag-handle" data-drag aria-label="${esc(label)}. Use arrow keys to move." title="Drag or use arrow keys to move">${icon('grip', 19)}</button>`;
}

export function libraryRows(routines, state) {
  const query = state.query.trim().toLocaleLowerCase();
  const visible = routines.filter((r) => (!query || r.name.toLocaleLowerCase().includes(query)) &&
    (state.filter === 'all' || (state.filter === 'favorites' ? r.favorite : r.category === state.filter)));
  const compareNames = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
  if (state.sort === 'alpha') visible.sort(compareNames);
  if (state.sort === 'recent') visible.sort((a, b) => b.lastUsed - a.lastUsed || compareNames(a, b));
  if (!visible.length) {
    if (!routines.length && state.filter === 'all' && !query) {
      return `<section class="empty library-empty">
        <div class="library-art" aria-hidden="true"><i></i><i></i><span class="art-star a">${icon('spark', 23)}</span><span class="art-star b">${icon('spark', 16)}</span><span class="art-watch">${icon('logo', 59)}</span></div>
        <h2>Make time for a routine</h2><p>Build a sequence of timed activities for whatever you want to do, one step at a time.</p>
        ${primary('new-routine', 'Create routine', 'plus')}
      </section>`;
    }
    return emptyState(query ? 'search' : 'routines', query ? 'No routines found' : 'No routines here',
      query ? 'Try a different search.' : state.filter === 'favorites' ? 'Mark a routine as a favorite to see it here.' : 'Routines in this category will appear here.');
  }
  return `<div class="routine-list" data-reorder="library">${visible.map((routine) => {
    const stats = routineStats(routine);
    return `<div class="routine-row" data-reorder-item ${dataId(routine.id)}>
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
  const entries = [['all', 'All', ''], ['favorites', 'Favorites', 'heart'], ...db.categories.map((c) => [c.id, c.name, '', c.color])];
  return `<div class="page library">${heading('Your routines', '', db.routines.length ? primary('new-routine', 'New routine', 'plus') : '')}
    <div class="library-tools">
      <label class="search">${icon('search', 19)}<input id="library-search" type="search" placeholder="Search routines" aria-label="Search routines" value="${esc(state.query)}" autocomplete="off"></label>
      ${action('sort', 'Sort and reorder routines', 'class="button sort-button" title="Sort and reorder routines"', icon('sort', 19))}
    </div>
    <div class="filters" aria-label="Routine filters">${entries.map(([id, label, glyph, color]) =>
      action('filter', label, `class="chip" ${dataId(id)} aria-pressed="${id === state.filter}"`,
        `${glyph ? icon(glyph, 15) : color ? `<span class="category-dot" ${accent(color)}></span>` : ''}${esc(label)}`)).join('')}</div>
    ${state.reordering ? `<div class="section-heading reorder-status"><p>Drag the handles to change the order.</p>${secondary('finish-reorder', 'Done')}</div>` : ''}
    <div id="library-results">${libraryRows(db.routines, state)}</div></div>`;
}

function secondaryHeader(back, title, end = '') {
  return `<header class="sub-header">${iconButton(back, 'Back', 'back')}<h1 tabindex="-1">${esc(title)}</h1><div class="header-end">${end}</div></header>`;
}

function activitySummary(activity, delay, showDelay) {
  return `<li><div class="activity-summary"><span class="activity-dot" ${accent(activity.color)}></span>
    <strong>${esc(activity.name)}</strong>${activity.notes ? `<span class="note-icon" aria-label="Has notes" title="Has notes">${icon('note', 17)}</span>` : ''}
    <span class="duration-text">${lengthText(activity.duration)}</span></div>
    ${showDelay && delay ? `<div class="phase-summary">${icon('timer', 14)} Transition <span>${lengthText(delay)}</span></div>` : ''}</li>`;
}

function lastDelay(item, settings) {
  if (item.type === 'group') return lastDelay(item.items.at(-1), settings);
  return item.overrides.delay ?? settings.delay;
}

export function details(routine, db) {
  const stats = routineStats(routine);
  const category = db.categories.find((c) => c.id === routine.category);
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
        ${category ? `<span>${icon('tag', 15)} ${esc(category.name)}</span>` : ''}</div>
    </section>
    <div class="section-heading"><h2>Activities</h2>${secondary('edit-routine', 'Edit', 'edit', dataId(routine.id))}</div>
    <ul class="summary-list">
      ${routine.settings.preparation ? `<li class="phase-summary">${icon('timer', 16)} Preparation <span>${lengthText(routine.settings.preparation)}</span></li>` : ''}
      ${routine.items.map((item, i) => {
        const following = i < routine.items.length - 1 || routine.settings.repeat > 1;
        if (item.type !== 'group') return activitySummary(item, lastDelay(item, routine.settings), following);
        return `<li class="summary-group"><div>${icon('group', 18)} <strong>${esc(item.name)}</strong><span>×${item.repeat}</span></div><ul>
          ${item.items.map((child, j) => activitySummary(child, lastDelay(child, routine.settings),
            j < item.items.length - 1 || item.repeat > 1 || following)).join('')}</ul></li>`;
      }).join('')}
      ${routine.settings.repeat > 1 ? `<li class="phase-summary">${icon('repeat', 16)} Whole routine <span>${routine.settings.repeat} rounds</span></li>` : ''}
    </ul>
    <div class="sticky-actions">${primary('start-routine', 'Start routine', 'play', dataId(routine.id))}</div>
    </div>`;
}

function groupDuration(group, settings) {
  if (!group.items.length) return 0;
  const duration = group.items.reduce((sum, activity) => sum + activity.duration + lastDelay(activity, settings), 0);
  return duration * group.repeat - lastDelay(group, settings);
}

function editorItem(item, parent, settings) {
  const label = item.type === 'group' ? 'Edit repeat group' : `Edit ${item.name}`;
  const editAction = item.type === 'group' ? 'edit-group' : 'edit-activity';
  const body = item.type === 'group'
    ? `<span class="tool-icon">${icon('group', 18)}</span><span class="row-copy"><strong>${esc(item.name)}</strong><small>${item.repeat} repeats · ${lengthText(groupDuration(item, settings))}</small></span>`
    : `<span class="activity-dot" ${accent(item.color)}></span><span class="row-copy"><strong>${esc(item.name)}</strong><small>${lengthText(item.duration)}${item.notes ? ' · Notes' : ''}</small></span>`;
  return `<div class="${item.type === 'group' ? 'editor-group' : 'editor-item'}" data-reorder-item ${dataId(item.id)}>
    <div class="editor-row">${reorderHandle(`Move ${item.name}`)}
      ${action(editAction, label, `class="row-open" ${dataId(item.id)} data-parent="${esc(parent)}"`, body + icon('edit', 15))}
      ${iconButton('item-menu', `Options for ${item.name}`, 'more', `${dataId(item.id)} data-parent="${esc(parent)}"`)}
    </div>
    ${item.type === 'group' ? `<div class="group-children" data-reorder="activities" data-parent="${esc(item.id)}">
      ${item.items.map((child) => editorItem(child, item.id, settings)).join('')}
      ${secondary('edit-activity', 'Add activity to group', 'plus', `data-parent="${esc(item.id)}"`)}
    </div>` : ''}</div>`;
}

export function editor(draft, db, isNew, message) {
  const stats = routineStats(draft);
  return `<div class="page editor">
    <header class="sub-header editor-header">${action('cancel-editor', 'Cancel', 'class="text-button"')}
      <h1 tabindex="-1">${isNew ? 'New routine' : 'Edit routine'}</h1>${primary('save-routine', 'Save')}</header>
    <div class="form-section editor-identity">
      ${input('name', 'Routine name', draft.name, 100, 'e.g. Morning stretch')}
      <div class="field"><span>Icon</span>${icons(draft.icon)}</div>
      <div class="field"><span>Color</span>${swatches('color', draft.color)}</div>
      ${options('category', 'Category', draft.category, [['', 'Uncategorized'], ...db.categories.map((c) => [c.id, c.name])])}
    </div>
    <div class="section-heading"><h2>Activities</h2><span class="muted">${stats.count ? lengthText(stats.duration) + ' total' : ''}</span></div>
    <div class="editor-items" data-reorder="activities">
      ${draft.items.map((item) => editorItem(item, '', draft.settings)).join('')}
    </div>
    <div class="button-row editor-add">${secondary('edit-activity', 'Add activity', 'plus')}${secondary('edit-group', 'Add group', 'group')}</div>
    ${toolRow('routine-settings', 'Routine settings', 'settings', `${draft.settings.repeat} ${draft.settings.repeat === 1 ? 'round' : 'rounds'} · ${draft.settings.mode === 'auto' ? 'Automatic' : 'Manual'} progression`)}
    <p class="error" role="status" id="editor-error">${esc(message)}</p>
    </div>`;
}

export function timerSetup(timer, message) {
  const repeat = timer.repeat === 'fixed' ? numberField('count', 'Total countdowns', timer.count) : '';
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
    <div class="section-heading"><h2>Timer settings</h2></div>
    <div class="form-section">
      ${soundPicker('sound', timer.sound)}
      ${toggle('vibration', 'Vibration', timer.vibration)}
      ${toggle('silent', 'Silent mode', timer.silent)}
      ${options('repeat', 'Repeat', timer.repeat, [['off', 'Off'], ['fixed', 'Fixed number'], ['forever', 'Indefinitely']])}
      ${repeat}
    </div></div>`;
}

export function history(historyEntries) {
  const groups = new Map();
  const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  for (const entry of [...historyEntries].sort((a, b) => b.endedAt - a.endedAt)) {
    const date = dateFormat.format(entry.endedAt);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(entry);
  }
  return `<div class="page history">${heading('History')}
    ${groups.size ? [...groups].map(([date, entries]) => `<section><h2 class="date-title">${esc(date)}</h2><div class="history-list">
      ${entries.map((entry) => `<article class="history-row">${badge(entry.icon, entry.color)}
        <span class="row-copy"><strong>${esc(entry.name)}</strong><small>${esc(timeFormat.format(entry.endedAt))} · ${lengthText(entry.elapsed / 1000)}</small></span>
        <span class="history-status ${entry.result}">${entry.result === 'completed' ? 'Completed' : 'Ended early'}</span></article>`).join('')}</div></section>`).join('')
      : emptyState('history', 'No routine history', 'Completed and early-ended routines will appear here.')}
    </div>`;
}

const notificationLabels = { default: 'Permission not requested', denied: 'Blocked by your browser', granted: 'Allowed', unsupported: 'Unavailable on this device' };

export function settings(db) {
  return `<div class="page settings">${heading('Settings')}
    <div class="section-heading"><h2>Feedback</h2></div><div class="settings-list">
      ${toolRow('notifications', 'Notifications', 'bell', notificationLabels[notificationStatus()])}
      <div class="setting-toggle"><span class="tool-icon">${icon('phone', 20)}</span>
      ${toggle('haptics', 'Interface haptics', db.settings.haptics, '<small>Subtle touch feedback where supported</small>')}</div>
      ${toolRow('sound-library', 'Sound library', 'sound', 'Preview built-in alerts')}
    </div>
    <div class="section-heading"><h2>Routines</h2></div><div class="settings-list">
      ${toolRow('categories', 'Manage categories', 'tag', db.categories.length ? plural(db.categories.length, 'category').replace('categorys', 'categories') : 'Organize your routine library')}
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
  const waiting = s.phase === 'waiting';
  const done = s.status === 'done';
  const paused = s.status === 'paused';
  const title = routine ? s.name : 'Timer';
  const currentTitle = s.phase === 'preparation' ? 'Get ready' : s.phase === 'transition' ? 'Transition' : activity?.name ?? '';
  const color = colorOf(routine ? activity?.color ?? s.color : 'teal');
  const round = routine ? (s.settings.repeat > 1 ? `Round ${activity.round} of ${s.settings.repeat}` : '')
    : s.settings.repeat === 'forever' ? `Round ${s.round}` : s.settings.repeat === 'fixed' ? `Round ${s.round} of ${s.settings.count}` : '';
  const group = routine && activity.groupTotal > 1 ? `${activity.groupName} ${activity.groupRound}/${activity.groupTotal}` : '';
  const nextCard = next ? `<div class="next-card"><span class="next-icon">${icon('next', 18)}</span><span class="row-copy">
    <small>Up next</small><strong>${esc(next.name)}</strong></span><span>${lengthText(next.duration)}</span></div>` : '';
  return `<div class="page active-page" style="--accent:${color}">
    <header class="active-header"><span class="brand-mark">${icon('logo', 19)}</span><h1 tabindex="-1">${esc(title)}</h1>
      ${!done ? action('end-confirm', 'End', 'class="text-button end-button"') : '<span></span>'}</header>
    ${routine ? `<div class="routine-progress"><div class="progress-meta"><span>Activity ${s.index + 1} of ${s.plan.length}</span>
      ${round ? `<span>${esc(round)}</span>` : ''}${group ? `<span>${esc(group)}</span>` : ''}</div>
      <div class="progress-track" id="progress" role="progressbar" aria-label="Overall progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div></div>` : round ? `<p class="timer-round">${round}</p>` : ''}
    ${s.recovered ? `<div class="recovery" role="status">${icon('info', 20)}<div><strong>Session recovered</strong><span>Resume when you’re ready, or end the session.</span></div></div>` : ''}
    ${routine && !waiting ? `<div class="current-activity"><h2>${esc(currentTitle)}</h2>
      ${s.phase === 'activity' && activity.notes ? `<p class="active-notes" tabindex="0">${esc(activity.notes)}</p>` : ''}</div>` : ''}
    ${waiting ? `<div class="waiting-card"><span class="complete-icon">${icon('check', 33)}</span><h2>Activity complete</h2>
      <p>${esc(activity.name)}</p>${paused ? '<span class="status-token">Paused</span>' : ''}</div>` : liquid(s, color)}
    <div class="session-metrics"><div><span>Elapsed</span><strong id="elapsed">${clock(s.elapsed / 1000)}</strong></div>
      ${routine ? '<div><span>Total remaining</span><strong id="total-remaining">00:00</strong></div>' : ''}</div>
    ${done ? `<div class="full-action">${primary('dismiss-timer', 'Dismiss')}</div>` : s.recovered ? `<div class="full-action">${primary('play-toggle', 'Resume', 'play')}</div>${nextCard}` : `
      <div class="playback" aria-label="Playback controls">
        ${!waiting ? control('minus', 'Subtract 10 seconds', null, 'quick', false, '−10s') : ''}
        ${routine ? control('previous', 'Previous activity', 'previous', 'skip', s.phase === 'preparation' || (s.index === 0 && s.phase === 'activity')) : ''}
        ${control('play-toggle', paused ? 'Resume' : 'Pause', paused ? 'play' : 'pause', 'main-control')}
        ${routine ? control('next', 'Next activity', 'next', 'skip', s.phase === 'waiting' || (s.phase !== 'preparation' && !next)) : ''}
        ${!waiting ? control('plus', 'Add 10 seconds', null, 'quick', false, '+10s') : ''}
      </div>
      ${nextCard}
      ${waiting ? `<div class="full-action">${primary('confirm-next', 'Start next activity', 'play', paused ? 'disabled' : '')}</div>` : ''}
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
    <p class="history-confirm">${icon('history', 17)} ${session.historySaved ? 'Saved to history' : 'History could not be saved to device storage'}</p>
    <div class="button-row">${secondary('repeat-routine', 'Repeat routine', 'repeat')}${primary('completion-done', 'Done', 'check')}</div>
  </section></div>`;
}

export function categoryRows(categories) {
  return `<div class="category-rows" data-reorder="categories">${categories.map((category) =>
    `<div class="category-row" data-reorder-item ${dataId(category.id)}>${reorderHandle(`Move ${category.name}`)}
      <span class="category-dot" ${accent(category.color)}></span><strong>${esc(category.name)}</strong>
      ${iconButton('edit-category', `Edit ${category.name}`, 'edit', dataId(category.id))}
      ${iconButton('delete-category', `Delete ${category.name}`, 'trash', dataId(category.id))}</div>`).join('')}</div>`;
}

export function soundRows() {
  return `<div class="sound-list">${Object.entries(SOUNDS).map(([id, label]) =>
    `<div class="sound-row"><span class="tool-icon">${icon(id === 'none' ? 'close' : 'sound', 19)}</span><strong>${label}</strong>
    ${id === 'none' ? '' : iconButton('preview-sound', `Preview ${label}`, 'play', dataId(id))}</div>`).join('')}</div>`;
}
