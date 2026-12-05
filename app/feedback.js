import { lengthText, SPOKEN_CUE_SECONDS } from './model.js';
import { playSessionAudio, soundUrl, stopAudio, voiceUrl } from './audio.js';

let wakeLock;
let wakePending = false;
let keepAwake = false;

export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* Vibration is optional. */ }
}

export function stopFeedback() {
  stopAudio();
  vibrate(0);
}

function spokenDuration(seconds) {
  return lengthText(seconds).replace(/(\d+)([hms])/g, (_, amount, unit) =>
    amount + ' ' + { h: 'hour', m: 'minute', s: 'second' }[unit] + (amount === '1' ? '' : 's'));
}

function announcement(event, state) {
  if (!event?.rules.enableSounds || !event.rules.speech || state.kind !== 'routine') return null;
  const rules = event.rules;
  const remaining = `${spokenDuration(SPOKEN_CUE_SECONDS)} remaining.`;
  let phrase;
  let text;
  if (event.type === 'done' && rules.announceCompletion) {
    phrase = 'complete';
    text = 'Routine complete.';
  } else if (event.type === 'cue') {
    phrase = 'cue';
    text = remaining;
  } else if (event.type === 'start' && state.phaseElapsed < 850) {
    const phase = event.phase;
    const cue = event.cue && state.remaining > event.originalMs - 850;
    const name = { preparation: 'Get ready', transition: 'Transition' }[phase] ?? event.activity.name;
    const label = { preparation: 'ready', transition: 'transition' }[phase] ?? 'next';
    if (rules.announceActivity) {
      phrase = cue ? `${label}-cue` : label;
      text = `${name}. ${cue ? remaining : spokenDuration(event.originalMs / 1000) + '.'}`;
    } else if (cue) {
      phrase = 'cue';
      text = remaining;
    }
  }
  if (!phrase) return null;
  return { url: voiceUrl(rules.voice, phrase),
    ...(rules.voice === 'device' ? { text, voiceURI: rules.deviceVoiceURI } : {}) };
}

export function deliver(events, state) {
  if (!events.length || document.visibilityState !== 'visible') return Promise.resolve();
  const boundary = events.findLast((event) => event.type === 'boundary' && state.elapsed - event.elapsed < 850);
  if (boundary?.rules.vibration) vibrate([100, 50, 100]);
  const sound = boundary?.rules.enableSounds && soundUrl(boundary.rules.sound);
  const speech = announcement(events.at(-1), state);
  const phase = state.phase;
  const index = state.index;
  return playSessionAudio([sound ? { url: sound } : null, speech].filter(Boolean), () =>
    document.visibilityState === 'visible' && state.status !== 'paused' && state.phase === phase && state.index === index);
}

export async function setWakeLock(active) {
  keepAwake = active;
  if (!active) {
    const existing = wakeLock;
    wakeLock = null;
    try { await existing?.release(); } catch { /* Managed by the browser. */ }
    return;
  }
  if (wakePending || wakeLock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  wakePending = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!keepAwake || document.visibilityState !== 'visible') {
      await lock.release();
      return;
    }
    wakeLock = lock;
    lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; }, { once: true });
  } catch { /* Denied or unsupported. */ }
  finally { wakePending = false; }
}
