import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activateAudio, previewSound, previewVoice, setAudioFailureHandler, stopAudio, stopPreview } from '../app/audio.js';
import { deliver } from '../app/feedback.js';

const calls = [];
let mode = 'hold';
let playing = null;
let newest;

class Media extends EventTarget {
  constructor() {
    super();
    calls.push(['new-media']);
    newest = this;
  }

  play() {
    calls.push(['play', this.src.split('/').at(-1)]);
    if (mode === 'reject') return Promise.reject(new DOMException('blocked', 'NotAllowedError'));
    assert.equal(playing, null, 'two media clips must not overlap');
    playing = this;
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  }

  pause() {
    if (playing === this) playing = null;
    calls.push(['pause']);
  }

  finish() {
    playing = null;
    this.dispatchEvent(new Event('ended'));
  }
}
globalThis.Audio = Media;
globalThis.document = { visibilityState: 'visible' };
const audioSession = { type: 'auto' };
Object.defineProperty(navigator, 'audioSession', { value: audioSession, configurable: true });
const vibrations = [];
Object.defineProperty(navigator, 'vibrate', { value: (pattern) => vibrations.push(pattern), configurable: true });

const nextTask = () => new Promise((resolve) => setImmediate(resolve));

test('gesture activation primes one element and sound/voice previews cancel one another', async () => {
  const activation = activateAudio();
  assert.equal(audioSession.type, 'playback');
  assert.deepEqual(calls.at(-1), ['play', 'prepare.mp3']);
  newest.finish();
  await activation;

  const first = previewSound('chime');
  const second = previewVoice('male-clear');
  assert.deepEqual(calls.slice(-3), [['play', 'chime.mp3'], ['pause'], ['play', 'preview.mp3']]);
  stopPreview();
  await Promise.all([first, second]);
  assert.equal(playing, null);
  assert.equal(calls.filter(([event]) => event === 'new-media').length, 1);
});

test('a boundary plays the selected alert then the next announcement, with vibration independent', async () => {
  const rules = { enableSounds: true, speech: true, announceActivity: true, sound: 'bell', voice: 'female-clear', vibration: true };
  const state = { kind: 'routine', status: 'running', phase: 'activity', index: 1, remaining: 5000, elapsed: 5000, phaseElapsed: 0 };
  const events = [{ type: 'boundary', rules, elapsed: 5000 },
    { type: 'start', rules, phase: 'activity', originalMs: 5000, cue: true, activity: { name: 'Private name' } }];
  const played = deliver(events, state);
  assert.deepEqual(calls.at(-1), ['play', 'bell.mp3']);
  newest.finish();
  await nextTask();
  assert.deepEqual(calls.at(-1), ['play', 'next-cue.mp3']);
  newest.finish();
  await played;
  assert.deepEqual(vibrations.at(-1), [100, 50, 100]);
  rules.enableSounds = false;
  const count = calls.length;
  await deliver(events, state);
  assert.equal(calls.length, count);
  assert.equal(vibrations.length, 2);
});

test('an expired phase prevents the next clip and a failed preview reports a useful status', async (t) => {
  const rules = { enableSounds: true, speech: true, announceCompletion: true, sound: 'digital', voice: 'female-calm' };
  const state = { kind: 'routine', status: 'done', phase: 'activity', index: 0, elapsed: 5000 };
  const speaking = deliver([{ type: 'boundary', rules, elapsed: 5000 }, { type: 'done', rules }], state);
  assert.deepEqual(calls.at(-1), ['play', 'digital.mp3']);
  state.status = 'paused';
  newest.finish();
  await speaking;
  assert.deepEqual(calls.at(-1), ['play', 'digital.mp3']);

  const warnings = t.mock.method(console, 'warn', () => {});
  const errors = [];
  setAudioFailureHandler((category) => errors.push(category));
  mode = 'reject';
  await previewSound('zen');
  assert.deepEqual(errors, ['preview']);
  assert.ok(warnings.mock.calls.some(({ arguments: args }) => args.includes('NotAllowedError')));
  mode = 'hold';
});

test('device speech uses a local voice, then falls back on an error before speech starts', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const spoken = [];
  const remote = { voiceURI: 'remote', lang: 'en-US', localService: false };
  const local = { voiceURI: 'local', lang: 'en-US', localService: true };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.speechSynthesis = {
    getVoices: () => [remote, local],
    resume() {},
    cancel() {},
    speak(utterance) {
      spoken.push(utterance);
      if (spoken.length === 1) {
        utterance.onstart();
        utterance.onend();
      } else utterance.onerror({ error: 'synthesis-failed' });
    },
  };
  try {
    await previewVoice('device', 'remote');
    assert.equal(spoken[0].voice, local);
    assert.equal(spoken[0].text, 'Take a breath. You are ready to begin.');
    const fallback = previewVoice('device');
    await nextTask();
    assert.match(newest.src, /female-calm\/preview\.mp3$/);
    newest.finish();
    await fallback;

    globalThis.speechSynthesis.getVoices = () => [remote];
    const generic = previewVoice('device');
    await nextTask();
    assert.equal(spoken.length, 2, 'remote voices must never receive text');
    newest.finish();
    await generic;
  } finally {
    stopAudio();
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  }
});

test('a suspended Web Audio fallback resumes and decodes the clip after media denial', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { previewSound: fallbackPreview } = await import('../app/audio.js?fallback');
  const fallback = [];
  const priorFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    fallback.push(new URL(url).pathname.split('/').at(-1));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) };
  };
  globalThis.AudioContext = class {
    state = 'suspended';
    destination = {};
    async resume() { fallback.push('resume'); this.state = 'running'; }
    async decodeAudioData() { fallback.push('decode'); return {}; }
    createBufferSource() {
      return {
        connect() {},
        disconnect() {},
        start() { fallback.push('start'); this.onended(); },
      };
    }
  };
  try {
    mode = 'reject';
    await fallbackPreview('pulse');
    assert.deepEqual(fallback, ['resume', 'pulse.mp3', 'decode', 'start']);
  } finally {
    globalThis.fetch = priorFetch;
    delete globalThis.AudioContext;
    mode = 'hold';
  }
});
