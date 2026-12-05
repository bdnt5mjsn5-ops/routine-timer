import { activityFrom, clock, colorOf, duplicateRoutine, newActivity,
  newRoutine, routineFrom, uid, validateRoutine } from './model.js';
import { Countdown, routineSession, timerSession } from './engine.js';
import { freshData, readData, saveData, STORE_KEY } from './storage.js';
import { deliver, setWakeLock, stopFeedback, vibrate } from './feedback.js';
import { activateAudio, getLocalVoice, previewSound, previewVoice, setAudioFailureHandler, stopPreview } from './audio.js';
import { dataId, durationValue, esc, iconButton, refreshVoicePicker, toolRow } from './components.js';
import { captureForm, enableReordering, mountWheels, move } from './interactions.js';
import * as view from './views.js';
import * as sheets from './sheets.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#navigation');
const sheet = document.querySelector('#sheet');
const notice = document.querySelector('#notice');
const tabId = uid();
const library = { favoritesOnly: false, sort: 'manual', reordering: false };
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
  const focused = document.activeElement;
  const detail = db.routines.find((routine) => routine.id === detailId);
  let content;
  if (engine) content = view.active(engine, colorOf);
  else if (remoteSession) content = `<div class="page remote-session"><h1 tabindex="-1">Session open in another tab</h1>
    <p>Continue in the tab with the active countdown.</p>${view.secondary('retry-recovery', 'Check again', 'repeat')}</div>`;
  else if (result) content = view.completion(result);
  else if (page === 'settings') content = view.settings(db);
  else if (page === 'editor') content = view.editor(draft, isNew, editorError);
  else if (page === 'details' && detail) content = view.details(detail);
  else if (tab === 'timer') content = view.timerSetup(db.timer, timerError);
  else content = view.library(db, library);

  syncDraftGuard();
  syncPolling();
  app.innerHTML = content;
  nav.innerHTML = !engine && !remoteSession && !result && page !== 'editor' && page !== 'settings' ? view.nav(tab) : '';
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
  stopPreview();
  if (!sheet.open) sheetTrigger = document.activeElement;
  sheetContext = context;
  sheet.innerHTML = `<div class="sheet-handle" aria-hidden="true"></div>
    <header class="sheet-header"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2>${iconButton('close-sheet', 'Close', 'close')}</header>
    <div class="sheet-content"><p class="error" data-audio-status role="status" hidden></p>${content}</div>`;
  if (!sheet.open) sheet.showModal();
  document.body.classList.add('sheet-open');
  mountWheels(sheet);
  sheet.querySelector('#sheet-title').focus({ preventScroll: true });
}

function closeSheet(restoreFocus = true) {
  stopPreview();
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

function itemEdit(id, index) {
  const temporary = index !== undefined;
  const activity = temporary ? engine?.state.plan[index] : draft.items.find((item) => item.id === id);
  if (temporary && (!activity || index < engine.firstUpcoming)) return;
  openSheet(temporary ? 'Edit upcoming activity' : activity ? 'Edit activity' : 'New activity',
    sheets.activityForm(activity ?? newActivity(), temporary, !activity),
    { kind: 'activity', id, index, temporary });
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

function hasAudio(session) {
  const { enableSounds, sound, speech } = session.settings;
  return enableSounds && (sound !== 'none' || (session.kind === 'routine' && speech));
}

async function start(getSession) {
  if (engine || acquiring || remoteSession || document.visibilityState !== 'visible') return;
  acquiring = true;
  try {
    const session = getSession();
    const activation = hasAudio(session) ? activateAudio() : Promise.resolve();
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
    void activation.then(() => {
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
  return [state.status, state.phase, state.index, state.recovered].join('/');
}

function finishSession(reason) {
  const session = engine.state;
  closeSheet(false);
  db.active = null;
  persist();
  freeLease();
  void setWakeLock(false);
  if (reason === 'completed' && session.kind === 'timer') {
    render(true);
    return;
  }
  engine = null;
  if (reason === 'completed') {
    result = session;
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
    }
    render();
    if (s.phase !== beforePhase || previousIndex !== s.index) {
      document.querySelector('#liquid')?.classList.add('phase-enter');
    }
  } else updateClock();
}

function playToggle() {
  const resuming = engine.state.status === 'paused';
  if (resuming && hasAudio(engine.state)) void activateAudio();
  if (!resuming) stopFeedback();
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

function duplicateItem(item) {
  const copy = structuredClone(item);
  copy.id = uid();
  copy.name = copy.name.slice(0, 95) + ' copy';
  return copy;
}

function pendingSound(button) {
  if (button.dataset.id) return button.dataset.id;
  return button.closest('.sound-field')?.querySelector('select')?.value;
}

function canUse(id) {
  if (remoteSession) return id === 'retry-recovery';
  if (!engine || engine.state.status === 'done') return true;
  const lockActions = ['end-confirm', 'confirm-sheet', 'close-sheet', 'play-toggle'];
  if (engine.state.recovered) return lockActions.includes(id);
  return lockActions.includes(id) || ['minus', 'plus', 'previous', 'next', 'more-controls', 'restart',
    'restart-routine', 'jump', 'jump-to', 'upcoming', 'edit-upcoming', 'adjust'].includes(id);
}

const handlers = {
  tab: (_, id) => goRoot(id),
  'app-settings': () => { page = 'settings'; render(true); },
  'close-settings': () => {
    goRoot();
    app.querySelector('[data-action="app-settings"]')?.focus({ preventScroll: true });
  },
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
  'show-all': () => { library.favoritesOnly = false; render(); },
  'show-favorites': () => { library.favoritesOnly = true; library.reordering = false; render(); },
  sort: () => openSheet('Sort routines', sheets.sortSheet(library.sort, db.routines.length > 1)),
  'set-sort': (_, id) => { library.sort = id; library.reordering = false; closeSheet(); render(); },
  'reorder-library': () => {
    Object.assign(library, { sort: 'manual', reordering: true, favoritesOnly: false });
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
    ${toolRow('routine-settings', 'Routine settings', 'settings', '', dataId(id))}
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
  'delete-routine': (_, id) => confirm('Delete routine?', 'This removes the saved routine from your library.', 'Delete routine', () => {
    db.routines = db.routines.filter((r) => r.id !== id);
    persist();
    goRoot('routines');
  }),
  'edit-activity': (_, id) => itemEdit(id),
  'routine-settings': (_, id) => {
    const routine = id ? db.routines.find((entry) => entry.id === id) : draft;
    if (routine) openSheet('Routine settings', sheets.routineSettingsForm(routine.settings, Boolean(id)), { id });
  },
  'item-menu': (_, id) => openSheet('Activity options', `<div class="sheet-list">
    ${toolRow('duplicate-item', 'Duplicate activity', 'copy')}
    ${toolRow('delete-item', 'Delete activity', 'trash')}</div>`, { id }),
  'duplicate-item': () => {
    const index = draft.items.findIndex((item) => item.id === sheetContext.id);
    if (index >= 0) draft.items.splice(index + 1, 0, duplicateItem(draft.items[index]));
    closeSheet(); render();
  },
  'delete-item': () => removeItem(),
  'delete-edited-activity': () => removeItem(),
  'close-sheet': () => closeSheet(),
  'confirm-sheet': () => { const next = confirmation; confirmation = null; next?.(); },
  'preview-sound': (button) => {
    clearAudioStatus();
    void previewSound(pendingSound(button));
  },
  'preview-voice': (button) => {
    clearAudioStatus();
    void previewVoice(button.closest('.voice-field').querySelector('select').value, button.dataset.id);
  },
  'preview-library-voice': (_, id) => {
    clearAudioStatus();
    void previewVoice(id);
  },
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
  'more-controls': () => openSheet('More controls', sheets.moreControls(engine)),
  restart: () => { closeSheet(); advance('restart'); },
  'restart-routine': () => { closeSheet(); advance('restart-routine'); },
  jump: () => openSheet('Jump to activity', sheets.activityPicker(engine, false)),
  'jump-to': (_, id) => { closeSheet(); advance('jump', Number(id)); },
  upcoming: () => openSheet('Edit upcoming activities', sheets.activityPicker(engine, true), { kind: 'upcoming' }),
  'edit-upcoming': (_, id) => itemEdit(undefined, Number(id)),
  adjust: () => openSheet('Adjust time', sheets.adjustSheet()),
  'end-confirm': () => confirm(engine.state.kind === 'routine' ? 'End routine?' : 'End timer?',
    'This will stop the current session.', 'End session', () => {
      advance();
      if (engine && engine.state.status !== 'done') finishSession('ended');
    }),
  'retry-recovery': () => void recover(),
  'completion-done': () => { stopFeedback(); result = null; goRoot('routines'); },
  'repeat-routine': () => startRoutine(result.routineId),
  'dismiss-timer': () => { stopFeedback(); engine = null; goRoot('timer'); },
  'sound-library': () => openSheet('Sound library', sheets.soundRows()),
};

function removeItem() {
  const { id } = sheetContext;
  const items = draft.items;
  const index = items.findIndex((item) => item.id === id);
  if (index >= 0) items.splice(index, 1);
  closeSheet(); render();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const id = button.dataset.action;
  if (!Object.hasOwn(handlers, id) || !canUse(id)) return;
  if (db.settings.haptics) vibrate(12);
  handlers[id](button, button.dataset.id);
});

sheet.addEventListener('cancel', (event) => { event.preventDefault(); closeSheet(); });
sheet.addEventListener('click', (event) => { if (event.target === sheet) closeSheet(); });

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
      const items = context.temporary ? engine.state.plan : draft.items;
      const old = context.temporary ? items[context.index] : items.find((a) => a.id === context.id);
      const activity = activityFrom({ ...old, name: label, duration, notes: values.value('notes') });
      closeSheet();
      if (context.temporary) advance('edit', { index: context.index, activity });
      else { addOrReplace(items, activity, context.id); render(); }
      break;
    }
    case 'routine-settings': {
      const routine = context.id ? db.routines.find((entry) => entry.id === context.id) : draft;
      if (!routine) return;
      routine.settings = { delay: durationValue(form, 'delay'), sound: values.value('sound'),
        vibration: values.checked('vibration'), enableSounds: values.checked('enableSounds'), speech: values.checked('speech'),
        deviceVoiceURI: routine.settings.deviceVoiceURI || '',
        voice: values.value('voice'), announceActivity: values.checked('announceActivity'),
        announceCompletion: values.checked('announceCompletion') };
      if (context.id) persist();
      closeSheet(); render();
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
  if (page === 'editor' && input.name === 'name') {
    draft.name = input.value;
    syncDraftGuard();
    editorError = '';
    app.querySelector('#editor-error').textContent = '';
  }
});

app.addEventListener('change', (event) => {
  const input = event.target;
  if (page === 'editor' && ['color', 'customColor', 'icon'].includes(input.name)) {
    draft[input.name === 'customColor' ? 'color' : input.name] = input.value;
    syncDraftGuard();
    return;
  }
  if (page === 'settings' && input.name === 'haptics') {
    db.settings.haptics = input.checked;
    if (input.checked) vibrate(12);
    persist();
  } else if (page === 'root' && tab === 'timer' && !engine && ['sound', 'vibration', 'enableSounds'].includes(input.name)) {
    db.timer[input.name] = input.type === 'checkbox' ? input.checked : input.value;
    persist();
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

function clearAudioStatus() {
  const status = sheet.querySelector('[data-audio-status]');
  if (status) status.hidden = true;
}

function syncAudioControls(event) {
  const input = event.target;
  if (input.name === 'enableSounds') {
    const root = sheet.contains(input) ? sheet : app;
    for (const options of root.querySelectorAll('[data-audio-options]')) options.hidden = !input.checked;
    if (!input.checked) stopPreview();
    clearAudioStatus();
  } else if (input.name === 'sound') {
    const preview = input.closest('.sound-field')?.querySelector('button');
    if (preview) preview.disabled = input.value === 'none';
    stopPreview();
    clearAudioStatus();
  } else if (input.name === 'voice') {
    stopPreview();
    clearAudioStatus();
  }
}

setAudioFailureHandler((category) => {
  const message = category === 'preview' ? 'Audio preview couldn’t play. Tap Preview to try again.' :
    (engine?.state.status === 'running' ? 'Audio couldn’t play. Pause and tap Resume to try again.' :
      'Audio couldn’t play. Try a preview in Settings.');
  const status = sheet.open && sheet.querySelector('[data-audio-status]');
  if (status) {
    status.hidden = false;
    status.textContent = message;
  } else notify(message);
});

app.addEventListener('change', (event) => markCustomColor(event.target));
app.addEventListener('change', syncAudioControls);
sheet.addEventListener('change', syncAudioControls);
function onMove(scope, id, target) {
  const items = scope === 'library' ? db.routines : draft?.items;
  if (!items) return;
  move(items, items.findIndex((item) => item.id === id), target);
  if (scope === 'activities') return render();
  persist();
  render();
}
enableReordering(app, onMove);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    stopFeedback();
    interrupt();
  }
});
window.addEventListener('pagehide', () => {
  stopFeedback();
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

getLocalVoice();
globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => {
  refreshVoicePicker(sheet);
  const library = sheet.open && sheet.querySelector('[data-voice-library]');
  if (library && !library.querySelector('[data-id="device"]') && getLocalVoice()) {
    library.insertAdjacentHTML('beforeend', view.voiceRows(true));
  }
});
