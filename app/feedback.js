import { SPOKEN_CUE_SECONDS } from './model.js';
import { lengthText } from './model.js';

const melodies = {
  chime: [[659.25, 0, .28], [880, .13, .42], [1046.5, .27, .5]],
  bell: [[1046.5, 0, .45], [1567.98, .03, .36], [1318.51, .34, .45]],
  pulse: [[523.25, 0, .21], [523.25, .28, .21], [783.99, .56, .31]],
  bloom: [[392, 0, .45], [493.88, .09, .45], [587.33, .18, .52], [783.99, .28, .62]],
};
let context;
let audioNodes = [];
let wakeLock;
let wakePending = false;
let keepAwake = false;

export async function unlockAudio() {
  try {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return false;
    context ??= new Audio();
    if (context.state !== 'running') await context.resume();
    return context.state === 'running';
  } catch {
    return false;
  }
}

function stopAudio() {
  for (const node of audioNodes) {
    try { node.stop(); } catch { /* Already ended. */ }
  }
  audioNodes = [];
}

export function playSound(sound) {
  const notes = melodies[sound];
  if (!notes || context?.state !== 'running') return;
  stopAudio();
  const now = context.currentTime;
  for (const [frequency, offset, duration] of notes) {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const start = now + offset;
    oscillator.type = sound === 'pulse' ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(.001, start);
    volume.gain.exponentialRampToValueAtTime(.17, start + .025);
    volume.gain.exponentialRampToValueAtTime(.001, start + duration);
    oscillator.connect(volume).connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      volume.disconnect();
      audioNodes = audioNodes.filter((node) => node !== oscillator);
    };
    audioNodes.push(oscillator);
    oscillator.start(start);
    oscillator.stop(start + duration + .01);
  }
}

export async function previewSound(sound) {
  if (await unlockAudio()) playSound(sound);
}

export function voices() {
  try {
    return [...(globalThis.speechSynthesis?.getVoices() ?? [])]
      .sort((a, b) => Number(b.localService) - Number(a.localService) || a.name.localeCompare(b.name));
  } catch { return []; }
}

function speak(message, requested) {
  const synth = globalThis.speechSynthesis;
  if (!synth || !globalThis.SpeechSynthesisUtterance) return;
  try {
    const available = voices();
    const lang = navigator.language.toLowerCase().split('-')[0];
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.voice = available.find((voice) => requested && voice.voiceURI === requested) ??
      available.find((voice) => voice.localService && voice.lang.toLowerCase().startsWith(lang)) ??
      available.find((voice) => voice.default) ?? null;
    synth.cancel();
    synth.speak(utterance);
  } catch { /* Speech is optional. */ }
}

export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* Vibration is optional. */ }
}

export function stopFeedback() {
  stopAudio();
  try { globalThis.speechSynthesis?.cancel(); } catch { /* Speech is optional. */ }
  vibrate(0);
}

function spokenDuration(seconds) {
  return lengthText(seconds).replace(/(\d+)([hms])/g, (_, amount, unit) =>
    amount + ' ' + { h: 'hour', m: 'minute', s: 'second' }[unit] + (amount === '1' ? '' : 's'));
}

export function deliver(events, state) {
  if (!events.length || document.visibilityState !== 'visible') return;
  const boundary = events.findLast((event) => event.type === 'boundary');
  if (boundary && !boundary.rules.silent) {
    playSound(boundary.rules.sound);
    if (boundary.rules.vibration) vibrate([100, 50, 100]);
  }
  const completion = events.findLast((event) => event.type === 'done');
  if (completion && state.kind === 'routine') {
    if (!completion.rules.silent && completion.rules.speech && completion.rules.announceCompletion) {
      speak('Routine complete.', completion.rules.voice);
    }
    return;
  }
  const last = events.at(-1);
  if (last.rules.silent || !last.rules.speech) return;
  if (last.type === 'cue') speak(spokenDuration(last.cue) + ' remaining', last.rules.voice);
  if (last.type === 'start') {
    const seconds = last.originalMs / 1000;
    const atCue = seconds === SPOKEN_CUE_SECONDS && state.remaining > last.originalMs - 850;
    if (!last.rules.announceActivity && !atCue) return;
    const name = { preparation: 'Get ready', transition: 'Transition' }[last.phase] ?? last.activity.name;
    const duration = spokenDuration(seconds) + (atCue ? ' remaining' : '');
    speak(last.rules.announceActivity ? `${name}. ${duration}.` : duration, last.rules.voice);
  }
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
