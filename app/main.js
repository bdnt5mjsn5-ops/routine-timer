import { activityFrom, categoryFrom, clock, colorOf, duplicateRoutine, integer, MAX_REPEAT, newActivity,
  newGroup, newRoutine, routineFrom, uid, validateRoutine } from './model.js';
import { Countdown, conclude, routineSession, timerSession } from './engine.js';
import { freshData, readData, saveData, STORE_KEY } from './storage.js';
import { deliver, notificationStatus, previewSound, requestNotifications, setWakeLock, stopFeedback, unlockAudio, vibrate } from './feedback.js';
import { dataId, durationValue, esc, iconButton, refreshVoicePicker, toolRow } from './components.js';
import { captureForm, enableReordering, mountWheels, move } from './interactions.js';
import * as view from './views.js';
import * as sheets from './sheets.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#navigation');
const sheet = document.querySelector('#sheet');
const notice = document.querySelector('#notice');
const tabId = uid();
const library = { query: '', filter: 'all', sort: 'manual', reordering: false };
let db;
let readable = true;
let storageAvailable = true;
let tab = 'routines';
let page = 'root';
let detailId;
let draft;
let originalDraft;
let preventDiscard = false;
let isNew;
let editorError = '';
let timerError = '';
let engine;
let result;
let remoteSession = false;
let releaseLease;
let acquiring = false;
let noticeTimeout;
let confirmation;
let sheetContext;
let sheetTrigger;
let lastCheckpoint = 0;
let poller;

try {
  db = readData(localStorage);
} catch (error) {
  db = freshData();
  readable = false;
  storageAvailable = false;
  notice.textContent = 'Saved data could not be read. It will stay untouched. Changes made now last only while this page is open.';
  notice.hidden = false;
  notice.classList.add('notice-persistent');
}

function notify(text, persistent = false) {
  notice.hidden = false;
  notice.classList.toggle('notice-persistent', persistent);
  notice.textContent = text;
  clearTimeout(noticeTimeout);
  if (!persistent) noticeTimeout = setTimeout(() => { notice.hidden = true; }, 4200);
}

function persist() {
  if (!readable) return false;
  try {
    saveData(localStorage, db);
    storageAvailable = true;
    return true;
  } catch {
    if (storageAvailable) notify('Device storage is unavailable. Keep this page open to retain the latest changes.', true);
    storageAvailable = false;
    return false;
  }
}

function focusPage() {
  app.querySelector('h1')?.focus({ preventScroll: true });
}

function render(resetScroll = false) {
  const filterScroll = app.querySelector('.filters')?.scrollLeft;
  const focused = document.activeElement;
  const detail = db.routines.find((routine) => routine.id === detailId);
  let content;
  if (engine) content = view.active(engine, colorOf);
  else if (remoteSession) content = `<div class="page remote-session"><h1 tabindex="-1">Session open in another tab</h1>
    <p>Continue in the tab with the active countdown.</p>${view.secondary('retry-recovery', 'Check again', 'history')}</div>`;
  else if (result) content = view.completion(result);
  else if (page === 'editor') content = view.editor(draft, db, isNew, editorError);
  else if (page === 'details' && detail) content = view.details(detail, db);
  else if (tab === 'timer') content = view.timerSetup(db.timer, timerError);
  else if (tab === 'history') content = view.history(db.history);
  else if (tab === 'settings') content = view.settings(db);
  else content = view.library(db, library);

  syncDraftGuard();
  syncPolling();
  app.innerHTML = content;
  const filters = app.querySelector('.filters');
  if (filters && filterScroll) filters.scrollLeft = filterScroll;
  nav.innerHTML = !engine && !remoteSession && !result && page !== 'editor' ? view.nav(tab) : '';
  document.body.classList.toggle('with-nav', Boolean(nav.innerHTML));
  document.body.classList.toggle('session', Boolean(engine || result));
  mountWheels(app, (key) => {
    if (key !== 'timer' || tab !== 'timer' || page !== 'root' || engine) return;
    db.timer.duration = durationValue(app, 'timer');
    timerError = '';
    const error = document.querySelector('#timer-error');
    if (error) error.textContent = '';
    persist();
  });
  updateClock();
  if (resetScroll) {
    window.scrollTo(0, 0);
    focusPage();
  } else if (focused instanceof HTMLElement && !focused.isConnected && !sheet.open &&
    document.activeElement === document.body && focused.dataset.action) {
    const replacement = [...document.querySelectorAll('[data-action]')].find((element) =>
      element.dataset.action === focused.dataset.action && element.dataset.id === focused.dataset.id);
    replacement?.focus({ preventScroll: true });
  }
}

function updateClock() {
  if (!engine) return;
  const s = engine.state;
  const display = (id, seconds) => {
    const node = document.getElementById(id);
    if (!node) return;
    const text = clock(seconds);
    if (node.textContent !== text) node.textContent = text;
  };
  display('countdown', Math.ceil(s.remaining / 1000));
  display('elapsed', s.elapsed / 1000);
  if (s.kind === 'routine') display('total-remaining', Math.ceil(engine.remainingTotal() / 1000));
  const budget = Math.max(s.phaseElapsed + s.remaining, 1);
  const fill = Math.min(1, s.remaining / budget);
  const liquid = document.querySelector('#liquid');
  if (liquid) {
    liquid.style.setProperty('--level', (fill * 100).toFixed(3) + '%');
    liquid.toggleAttribute('data-empty', fill === 0);
    liquid.toggleAttribute('data-still', s.status !== 'running');
  }
  const bar = document.querySelector('#progress');
  if (bar) {
    const fraction = s.phase === 'preparation' ? 0 : s.phase === 'activity' ? 1 - fill : 1;
    const percent = (s.index + fraction) / s.plan.length * 100;
    bar.style.setProperty('--progress', percent + '%');
    bar.setAttribute('aria-valuenow', String(Math.round(percent)));
  }
}

function openSheet(title, content, context = {}) {
  if (!sheet.open) sheetTrigger = document.activeElement;
  sheetContext = context;
  sheet.innerHTML = `<div class="sheet-handle" aria-hidden="true"></div>
    <header class="sheet-header"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2>${iconButton('close-sheet', 'Close', 'close')}</header>
    <div class="sheet-content">${content}</div>`;
  if (!sheet.open) sheet.showModal();
  document.body.classList.add('sheet-open');
  mountWheels(sheet);
  sheet.querySelector('#sheet-title').focus({ preventScroll: true });
}

function closeSheet(restoreFocus = true) {
  if (sheet.open) sheet.close();
  document.body.classList.remove('sheet-open');
  confirmation = null;
  sheetContext = null;
  if (restoreFocus && sheetTrigger?.isConnected) sheetTrigger.focus({ preventScroll: true });
  sheetTrigger = null;
}

function confirm(title, text, label, callback) {
  confirmation = callback;
  openSheet(title, sheets.confirmation(text, label));
}

function confirmLeaving(event) {
  event.preventDefault();
  event.returnValue = true;
}

function syncDraftGuard() {
  const dirty = page === 'editor' && draft && JSON.stringify(draft) !== originalDraft;
  if (Boolean(dirty) === preventDiscard) return;
  preventDiscard = Boolean(dirty);
  if (preventDiscard) window.addEventListener('beforeunload', confirmLeaving);
  else window.removeEventListener('beforeunload', confirmLeaving);
}

function goRoot(next = tab) {
  closeSheet(false);
  tab = next;
  page = 'root';
  draft = null;
  library.reordering = false;
  render(true);
}

function openDetails(id) {
  closeSheet(false);
  page = 'details';
  tab = 'routines';
  detailId = id;
  render(true);
}

function openEditor(routine) {
  isNew = !routine;
  draft = routine ? structuredClone(routine) : newRoutine();
  originalDraft = JSON.stringify(draft);
  editorError = '';
  page = 'editor';
  render(true);
}

function itemsIn(parent) {
  return parent ? draft?.items.find((item) => item.type === 'group' && item.id === parent)?.items : draft?.items;
}

function itemEdit(parent, id, index) {
  const temporary = index !== undefined;
  const items = temporary ? engine?.state.plan : itemsIn(parent);
  const activity = temporary ? items?.[index] : items?.find((item) => item.id === id);
  if (temporary && (!activity || index < engine.firstUpcoming)) return;
  openSheet(temporary ? 'Edit upcoming activity' : activity ? 'Edit activity' : 'New activity',
    sheets.activityForm(activity ?? newActivity(draft?.color), temporary, !activity),
    { kind: 'activity', parent, id, index, temporary });
}

function groupEdit(id) {
  const selected = draft.items.find((item) => item.type === 'group' && item.id === id);
  openSheet(selected ? 'Edit repeat group' : 'New repeat group', sheets.groupForm(selected ?? newGroup()), { id });
}

function categoryEdit(id) {
  const selected = db.categories.find((category) => category.id === id);
  openSheet(selected ? 'Edit category' : 'New category', sheets.categoryForm(selected ?? categoryFrom()), { id });
}

function categoryManager() {
  openSheet('Manage categories', sheets.categoriesSheet(db.categories), { kind: 'categories' });
}

function addOrReplace(items, next, oldId) {
  const index = items.findIndex((item) => item.id === oldId);
  if (index >= 0) items[index] = next;
  else items.push(next);
}

function saveRoutine() {
  editorError = validateRoutine(draft);
  if (editorError) {
    const error = document.querySelector('#editor-error');
    error.textContent = editorError;
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  const routine = routineFrom({ ...draft, name: draft.name.trim() });
  addOrReplace(db.routines, routine, draft.id);
  persist();
  draft = null;
  openDetails(routine.id);
}

function storeActive(now = performance.now()) {
  if (!engine || engine.state.status === 'done') return;
  db.active = { ...engine.state, owner: tabId };
  lastCheckpoint = now;
  persist();
}

function acquireLease() {
  if (!navigator.locks?.request) return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks.request(STORE_KEY + ':session', { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(false);
        return;
      }
      return new Promise((release) => {
        releaseLease = release;
        resolve(true);
      });
    }).catch(() => resolve(true));
  });
}

function freeLease() {
  releaseLease?.();
  releaseLease = null;
}

function latest() {
  if (!readable || !storageAvailable) return db;
  try { return readData(localStorage); } catch { return db; }
}

async function recover() {
  if (engine || acquiring) return;
  acquiring = true;
  try {
    const stored = latest();
    if (!stored.active) {
      remoteSession = false;
      db = stored;
      render();
      return;
    }
    if (!(await acquireLease())) {
      remoteSession = true;
      render(true);
      return;
    }
    db = latest();
    remoteSession = false;
    if (db.active) {
      engine = new Countdown(db.active, performance.now());
      tab = db.active.kind === 'timer' ? 'timer' : 'routines';
      page = 'root';
      await setWakeLock(false);
      storeActive();
    } else {
      freeLease();
    }
    render(true);
  } finally { acquiring = false; }
}

async function start(getSession) {
  if (engine || acquiring || remoteSession || document.visibilityState !== 'visible') return;
  const unlocked = unlockAudio();
  acquiring = true;
  try {
    if (!(await acquireLease())) {
      remoteSession = true;
      render(true);
      return;
    }
    if (document.visibilityState !== 'visible') {
      freeLease();
      return;
    }
    const current = latest();
    if (current.active) {
      freeLease();
      acquiring = false;
      await recover();
      return;
    }
    const session = getSession();
    const now = performance.now();
    engine = new Countdown(session, now);
    if (session.kind === 'routine') {
      const saved = db.routines.find((r) => r.id === session.routineId);
      if (saved) saved.lastUsed = Date.now();
    }
    result = null;
    closeSheet(false);
    storeActive(now);
    render(true);
    void setWakeLock(true);
    engine.announce();
    const events = engine.drainEvents();
    const phase = session.phase;
    void unlocked.then(() => {
      if (engine?.state.id === session.id && engine.state.status === 'running' &&
        engine.state.phase === phase && engine.state.index === 0) deliver(events, session);
    });
  } catch (error) {
    freeLease();
    notify(error.message);
  } finally { acquiring = false; }
}

function startRoutine(id) {
  const routine = db.routines.find((r) => r.id === id);
  if (routine) void start(() => routineSession(routine));
  else notify('This routine is no longer in your library.');
}

function startTimer(duration) {
  if (!duration) {
    timerError = 'Choose a duration greater than zero.';
    const error = document.querySelector('#timer-error');
    if (error) error.textContent = timerError;
    return;
  }
  void start(() => timerSession(db.timer, duration));
}

function signature(state) {
  return [state.status, state.phase, state.index, state.round, state.recovered].join('/');
}

function finishSession(reason) {
  const session = engine.state;
  closeSheet(false);
  const current = latest();
  if (current.history !== db.history) {
    const ids = new Set(db.history.map((entry) => entry.id));
    db.history.push(...current.history.filter((entry) => !ids.has(entry.id)));
  }
  conclude(db, session, reason, Date.now());
  const saved = persist();
  freeLease();
  void setWakeLock(false);
  if (reason === 'completed' && session.kind === 'timer') {
    render(true);
    return;
  }
  engine = null;
  if (reason === 'completed') {
    result = { ...session, historySaved: saved };
    render(true);
  } else {
    stopFeedback();
    goRoot(session.kind === 'timer' ? 'timer' : 'routines');
  }
}

function advance(operation, value, audio = true) {
  if (!engine || engine.state.status === 'done') return;
  const before = signature(engine.state);
  const beforePhase = engine.state.phase;
  const previousIndex = engine.state.index;
  const now = performance.now();
  if (operation) engine.command(operation, now, value);
  else engine.advance(now);
  const events = engine.drainEvents();
  const s = engine.state;
  if (audio && s.status !== 'paused') deliver(events, s);
  if (s.status === 'done') {
    finishSession('completed');
    return;
  }
  if (operation || now - lastCheckpoint >= 900 || signature(s) !== before) storeActive(now);
  if (signature(s) !== before || operation === 'edit') {
    if (sheetContext?.kind === 'activity' && sheetContext.temporary && sheetContext.index < engine.firstUpcoming) {
      closeSheet(false);
      notify('This activity has already started.');
    } else if (sheetContext?.kind === 'upcoming' && (previousIndex !== s.index || beforePhase !== s.phase)) {
      openSheet('Edit upcoming activities', sheets.activityPicker(engine, true), { kind: 'upcoming' });
    } else if (sheetContext?.kind === 'adjust' && s.phase === 'waiting') {
      closeSheet(false);
    }
    render();
    if (s.phase !== beforePhase || previousIndex !== s.index) {
      document.querySelector('#liquid')?.classList.add('phase-enter');
    }
  } else updateClock();
}

function playToggle() {
  const resuming = engine.state.status === 'paused';
  if (resuming) void unlockAudio();
  else stopFeedback();
  advance(resuming ? 'resume' : 'pause');
  void setWakeLock(engine?.state.status === 'running');
  app.querySelector('[data-action="play-toggle"]')?.focus({ preventScroll: true });
}

function interrupt() {
  if (!engine || engine.state.status === 'done') return;
  if (engine.state.status === 'paused') return;
  closeSheet(false);
  stopFeedback();
  advance('pause', undefined, false);
  if (!engine || engine.state.status === 'done') return;
  engine.state.recovered = true;
  storeActive();
  void setWakeLock(false);
  render();
}

function renderVisibleRows() {
  const rows = document.querySelector('#library-results');
  if (rows) rows.innerHTML = view.libraryRows(db.routines, library);
}

function duplicateItem(item) {
  const copy = structuredClone(item);
  copy.id = uid();
  copy.name = copy.name.slice(0, 95) + ' copy';
  if (copy.items) copy.items.forEach((activity) => { activity.id = uid(); });
  return copy;
}

function pendingSound(button) {
  if (button.dataset.id) return button.dataset.id;
  const value = button.closest('.sound-field')?.querySelector('select')?.value;
  return value === 'inherit' ? (sheetContext?.temporary ? engine?.state.settings.sound : draft?.settings.sound) : value;
}

function canUse(id) {
  if (remoteSession) return id === 'retry-recovery';
  if (!engine || engine.state.status === 'done') return true;
  const lockActions = ['end-confirm', 'confirm-sheet', 'close-sheet', 'play-toggle'];
  if (engine.state.recovered) return lockActions.includes(id);
  return lockActions.includes(id) || ['minus', 'plus', 'previous', 'next', 'confirm-next', 'more-controls', 'restart',
    'restart-routine', 'jump', 'jump-to', 'upcoming', 'edit-upcoming', 'adjust', 'preview-sound'].includes(id);
}

const handlers = {
  tab: (_, id) => goRoot(id),
  library: () => goRoot('routines'),
  details: (_, id) => openDetails(id),
  'new-routine': () => openEditor(),
  'edit-routine': (_, id) => openEditor(db.routines.find((r) => r.id === id)),
  'save-routine': saveRoutine,
  'cancel-editor': () => {
    const leave = () => isNew ? goRoot('routines') : openDetails(draft.id);
    if (JSON.stringify(draft) === originalDraft) leave();
    else confirm('Discard changes?', 'Your unsaved edits will be lost.', 'Discard changes', leave);
  },
  filter: (_, id) => { library.filter = id; library.reordering = false; render(); },
  sort: () => openSheet('Sort routines', sheets.sortSheet(library.sort, db.routines.length > 1)),
  'set-sort': (_, id) => { library.sort = id; library.reordering = false; closeSheet(); render(); },
  'reorder-library': () => {
    Object.assign(library, { sort: 'manual', reordering: true, query: '', filter: 'all' });
    closeSheet(); render();
  },
  'finish-reorder': () => { library.reordering = false; render(); },
  'favorite-routine': (button, id) => {
    const routine = db.routines.find((r) => r.id === id);
    if (!routine) return;
    routine.favorite = !routine.favorite;
    persist();
    render();
    const next = [...app.querySelectorAll('[data-action="favorite-routine"]')].find((node) => node.dataset.id === id);
    next?.focus({ preventScroll: true });
    if (routine.favorite && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      next?.animate([{ transform: 'scale(.84)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 240);
    }
  },
  'routine-menu': (_, id) => openSheet('Routine options', `<div class="sheet-list">
    ${toolRow('duplicate-routine', 'Duplicate routine', 'copy', '', dataId(id))}
    ${toolRow('delete-routine', 'Delete routine', 'trash', '', dataId(id))}</div>`),
  'duplicate-routine': (_, id) => {
    const original = db.routines.find((r) => r.id === id);
    if (!original) return;
    const copy = duplicateRoutine(original);
    db.routines.push(copy);
    persist();
    openDetails(copy.id);
  },
  'delete-routine': (_, id) => confirm('Delete routine?', 'This removes the saved routine. Its past sessions stay in History.', 'Delete routine', () => {
    db.routines = db.routines.filter((r) => r.id !== id);
    persist();
    goRoot('routines');
  }),
  'edit-activity': (button, id) => itemEdit(button.dataset.parent, id),
  'edit-group': (_, id) => groupEdit(id),
  'routine-settings': () => openSheet('Routine settings', sheets.routineSettingsForm(draft.settings)),
  'item-menu': (button, id) => {
    const parent = button.dataset.parent || '';
    const item = itemsIn(parent)?.find((entry) => entry.id === id);
    if (!item) return;
    const group = item.type === 'group';
    openSheet(group ? 'Group options' : 'Activity options', `<div class="sheet-list">
      ${toolRow('duplicate-item', group ? 'Duplicate group' : 'Duplicate activity', 'copy')}
      ${toolRow('delete-item', group ? 'Delete group' : 'Delete activity', 'trash')}</div>`, { parent, id });
  },
  'duplicate-item': () => {
    const { parent, id } = sheetContext;
    const items = itemsIn(parent);
    const index = items.findIndex((item) => item.id === id);
    items.splice(index + 1, 0, duplicateItem(items[index]));
    closeSheet(); render();
  },
  'delete-item': () => removeItem(),
  'delete-edited-activity': () => removeItem(),
  'close-sheet': () => closeSheet(),
  'confirm-sheet': () => { const next = confirmation; confirmation = null; next?.(); },
  'preview-sound': (button) => void previewSound(pendingSound(button)),
  'start-routine': (_, id) => startRoutine(id),
  'start-timer': () => startTimer(durationValue(app, 'timer')),
  'start-favorite': (_, id) => startTimer(Number(id)),
  'add-favorite': () => {
    const duration = durationValue(app, 'timer');
    if (!duration) {
      timerError = 'Give the favorite a duration greater than zero.';
      document.querySelector('#timer-error').textContent = timerError;
    } else if (!db.timer.favorites.includes(duration)) {
      db.timer.favorites.push(duration);
      const saved = persist();
      render();
      if (saved) notify('Favorite duration saved.');
    } else notify('This duration is already a favorite.');
  },
  'manage-favorites': () => openSheet('Favorite durations', sheets.favoriteSheet(db.timer.favorites)),
  'remove-favorite': (_, id) => {
    db.timer.favorites = db.timer.favorites.filter((duration) => duration !== Number(id));
    persist(); render();
    openSheet('Favorite durations', sheets.favoriteSheet(db.timer.favorites));
  },
  'play-toggle': playToggle,
  minus: () => advance('adjust', -10),
  plus: () => advance('adjust', 10),
  previous: () => advance('previous'),
  next: () => advance('next'),
  'confirm-next': () => advance('confirm'),
  'more-controls': () => openSheet('More controls', sheets.moreControls(engine)),
  restart: () => { closeSheet(); advance('restart'); },
  'restart-routine': () => { closeSheet(); advance('restart-routine'); },
  jump: () => openSheet('Jump to activity', sheets.activityPicker(engine, false)),
  'jump-to': (_, id) => { closeSheet(); advance('jump', Number(id)); },
  upcoming: () => openSheet('Edit upcoming activities', sheets.activityPicker(engine, true), { kind: 'upcoming' }),
  'edit-upcoming': (_, id) => itemEdit('', '', Number(id)),
  adjust: () => openSheet('Adjust time', sheets.adjustSheet(), { kind: 'adjust' }),
  'end-confirm': () => confirm(engine.state.kind === 'routine' ? 'End routine?' : 'End timer?',
    engine.state.kind === 'routine' ? 'This session will be saved to History as ended early.' : 'This will stop the current countdown.', 'End session', () => {
      advance();
      if (engine && engine.state.status !== 'done') finishSession('ended');
    }),
  'retry-recovery': () => void recover(),
  'completion-done': () => { result = null; goRoot('routines'); },
  'repeat-routine': () => startRoutine(result.routineId),
  'dismiss-timer': () => { engine = null; goRoot('timer'); },
  notifications: () => openSheet('Notifications', sheets.notificationSheet(notificationStatus()), { kind: 'notifications' }),
  'request-notifications': async () => {
    await requestNotifications();
    if (sheet.open && sheetContext?.kind === 'notifications' && !engine) {
      render();
      openSheet('Notifications', sheets.notificationSheet(notificationStatus()), { kind: 'notifications' });
    }
  },
  'sound-library': () => openSheet('Sound library', sheets.soundRows()),
  categories: categoryManager,
  'edit-category': (_, id) => categoryEdit(id),
  'delete-category': (_, id) => confirm('Delete category?', 'Routines in this category will become uncategorized.', 'Delete category', () => {
    db.categories = db.categories.filter((c) => c.id !== id);
    for (const routine of db.routines) if (routine.category === id) routine.category = '';
    if (library.filter === id) library.filter = 'all';
    persist(); render();
    categoryManager();
  }),
};

function removeItem() {
  const { parent, id } = sheetContext;
  const items = itemsIn(parent);
  const index = items.findIndex((item) => item.id === id);
  if (index >= 0) items.splice(index, 1);
  closeSheet(); render();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const id = button.dataset.action;
  if (!Object.hasOwn(handlers, id) || !canUse(id)) return;
  if (db.settings.haptics && !engine?.rules.silent) vibrate(12);
  handlers[id](button, button.dataset.id);
});

sheet.addEventListener('cancel', (event) => { event.preventDefault(); closeSheet(); });
sheet.addEventListener('click', (event) => { if (event.target === sheet) closeSheet(); });

function activityOverrides(form, values) {
  const overrides = {};
  for (const key of ['mode', 'sound', 'voice']) if (values.value(key) !== 'inherit') overrides[key] = values.value(key);
  for (const key of ['vibration', 'speech', 'announceActivity']) {
    if (values.value(key) !== 'inherit') overrides[key] = values.value(key) === 'on';
  }
  if (values.checked('useDelay')) overrides.delay = durationValue(form, 'delay');
  if (values.checked('useCues')) overrides.cues = values.list('cues');
  return overrides;
}

sheet.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const values = captureForm(form);
  const label = values.value('name').trim();
  const context = sheetContext;
  const formError = (message) => { form.querySelector('[data-form-error]').textContent = message; };
  switch (form.dataset.form) {
    case 'activity': {
      const duration = durationValue(form, 'activity-duration');
      if (!label || !duration) {
        formError(!label ? 'Give the activity a name.' : 'Choose a duration greater than zero.');
        return;
      }
      if (context.temporary && (!engine || engine.state.recovered)) return;
      const items = context.temporary ? engine.state.plan : itemsIn(context.parent);
      const old = context.temporary ? items[context.index] : items.find((a) => a.id === context.id);
      const activity = activityFrom({ ...old, name: label, duration, notes: values.value('notes'),
        color: values.value('color') || values.value('customColor'), overrides: activityOverrides(form, values) });
      closeSheet();
      if (context.temporary) advance('edit', { index: context.index, activity });
      else { addOrReplace(items, activity, context.id); render(); }
      break;
    }
    case 'group': {
      if (!label) { formError('Give the group a name.'); return; }
      const old = draft.items.find((i) => i.id === context.id);
      addOrReplace(draft.items, { ...(old ?? newGroup()), name: label, repeat: values.number('repeat') }, context.id);
      closeSheet(); render();
      break;
    }
    case 'routine-settings':
      draft.settings = { repeat: values.number('repeat'), preparation: durationValue(form, 'preparation'),
        delay: durationValue(form, 'delay'), mode: values.value('mode'), sound: values.value('sound'),
        vibration: values.checked('vibration'), silent: values.checked('silent'), speech: values.checked('speech'),
        voice: values.value('voice'), announceActivity: values.checked('announceActivity'),
        announceCompletion: values.checked('announceCompletion'), cues: values.list('cues') };
      closeSheet(); render();
      break;
    case 'category': {
      if (!label) { formError('Give the category a name.'); return; }
      if (db.categories.some((c) => c.id !== context.id && c.name.toLocaleLowerCase() === label.toLocaleLowerCase())) {
        formError('A category with this name already exists.');
        return;
      }
      const next = categoryFrom({ id: context.id, name: label, color: values.value('color') || values.value('customColor') });
      addOrReplace(db.categories, next, context.id);
      persist(); render(); categoryManager();
      break;
    }
    case 'adjust':
      if (!engine || engine.state.recovered) return;
      closeSheet();
      advance('adjust', values.number('direction') * durationValue(form, 'adjustment'));
      break;
  }
});

app.addEventListener('input', (event) => {
  const input = event.target;
  if (input.id === 'library-search') {
    library.query = input.value;
    if (library.reordering) {
      library.reordering = false;
      render();
      const field = document.querySelector('#library-search');
      field.focus();

    } else renderVisibleRows();
  } else if (page === 'editor' && input.name === 'name') {
    draft.name = input.value;
    syncDraftGuard();
    editorError = '';
    app.querySelector('#editor-error').textContent = '';
  }
});

app.addEventListener('change', (event) => {
  const input = event.target;
  if (page === 'editor' && ['category', 'color', 'customColor', 'icon'].includes(input.name)) {
    draft[input.name === 'customColor' ? 'color' : input.name] = input.value;
    syncDraftGuard();
    return;
  }
  if (tab === 'settings' && input.name === 'haptics') {
    db.settings.haptics = input.checked;
    if (input.checked) vibrate(12);
    persist();
  } else if (tab === 'timer' && !engine && ['sound', 'vibration', 'silent', 'repeat', 'count'].includes(input.name)) {
    db.timer[input.name] = input.type === 'checkbox' ? input.checked :
      input.name === 'count' ? integer(Number(input.value), 1, MAX_REPEAT, db.timer.count) : input.value;
    if (input.name === 'count') input.value = db.timer.count;
    persist();
    if (input.name === 'repeat') render();
  }
});

function markCustomColor(input) {
  if (!['color', 'customColor'].includes(input.name)) return;
  const swatches = input.closest('.swatches');
  const custom = swatches.querySelector('.custom-color-dot');
  const active = input.name === 'customColor';
  if (active) {
    for (const radio of swatches.querySelectorAll('input[type="radio"]')) radio.checked = false;
    custom.style.setProperty('--custom-color', input.value);
  }
  custom.classList.toggle('is-custom', active);
}

app.addEventListener('change', (event) => markCustomColor(event.target));
sheet.addEventListener('change', (event) => {
  const input = event.target;
  markCustomColor(input);
  if (!['useDelay', 'useCues'].includes(input.name)) return;
  const container = sheet.querySelector(`[data-conditional="${input.name}"]`);
  container.hidden = !input.checked;
  for (const wheel of container.querySelectorAll('.wheel')) wheel.dispatchEvent(new Event('wheel-align'));
});

function onMove(scope, parent, id, target) {
  const items = scope === 'library' ? db.routines : scope === 'categories' ? db.categories : itemsIn(parent);
  if (!items) return;
  move(items, items.findIndex((item) => item.id === id), target);
  if (scope === 'activities') return render();
  persist();
  render();
  if (scope === 'categories') categoryManager();
}
enableReordering(app, onMove);
enableReordering(sheet, onMove);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') interrupt();
});
window.addEventListener('pagehide', () => {
  interrupt();
  freeLease();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    engine = null;
    void recover();
  }
});
window.addEventListener('storage', (event) => {
  if (event.key !== STORE_KEY) return;
  const incoming = latest();
  if (engine?.state.status === 'done') return;
  if (engine && releaseLease) return;
  if (engine && incoming.active?.owner !== tabId) {
    engine = null;
    closeSheet(false);
    void setWakeLock(false);
    stopFeedback();
  }
  if (engine) return;
  const wasRemote = remoteSession;
  db = incoming;
  remoteSession = Boolean(db.active);
  if (wasRemote && remoteSession) return;
  if (remoteSession) closeSheet(false);
  render();
});

function poll() {
  if (!engine || document.visibilityState !== 'visible' || engine.state.status !== 'running') return;
  advance();
}
function syncPolling() {
  const running = engine?.state.status === 'running' && document.visibilityState === 'visible';
  if (running && poller === undefined) poller = setInterval(poll, 80);
  else if (!running && poller !== undefined) {
    clearInterval(poller);
    poller = undefined;
  }
}
remoteSession = Boolean(db.active);
render();
if (db.active) void recover();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* First load remains usable if caching is unavailable. */ });
}

globalThis.speechSynthesis?.addEventListener('voiceschanged', () => refreshVoicePicker(sheet));
