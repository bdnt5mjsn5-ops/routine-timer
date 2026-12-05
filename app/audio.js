import { DEFAULT_VOICE, SOUNDS, VOICES } from './model.js';

const START_TIMEOUT = 900;
const CLIP_TIMEOUT = 7000;
export const VOICE_SAMPLE = 'Take a breath. You are ready to begin.';

let media;
let context;
let currentJob;
let reportFailure = () => {};

const asset = (path) => new URL(`../audio/${path}.mp3`, import.meta.url).href;
export const soundUrl = (sound) => sound !== 'none' && Object.hasOwn(SOUNDS, sound) ? asset(`sounds/${sound}`) : null;

export function voiceUrl(voice, phrase) {
  const bundled = voice !== 'device' && Object.hasOwn(VOICES, voice) ? voice : DEFAULT_VOICE;
  return asset(`voices/${bundled}/${phrase}`);
}

export function setAudioFailureHandler(handler) {
  reportFailure = handler;
}

function diagnose(operation, reason) {
  console.warn('[Routine Timer audio]', operation, reason);
}

function failure(code, started = false) {
  return { code, started };
}

function configurePlayback() {
  try {
    const session = globalThis.navigator?.audioSession;
    if (session && session.type !== 'playback') session.type = 'playback';
  } catch (error) {
    diagnose('Audio Session unavailable', error.name);
  }
}

function getMedia() {
  if (!media) {
    media = new Audio();
    media.preload = 'auto';
  }
  return media;
}

function activateFallback() {
  try {
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return;
    context ??= new AudioContext();
    if (context.state !== 'running') {
      void context.resume().catch((error) => diagnose('Web Audio gesture resume', error.name));
    }
  } catch (error) {
    diagnose('Web Audio unavailable', error.name);
  }
}

export function getLocalVoice(preferred = '') {
  try {
    // Never leave an unset voice on an utterance containing a custom name.
    const voices = (globalThis.speechSynthesis?.getVoices() ?? []).filter((voice) => voice.localService === true);
    const language = (globalThis.navigator?.language ?? 'en').toLowerCase();
    const base = language.split('-')[0];
    return voices.find((voice) => preferred && voice.voiceURI === preferred) ??
      voices.find((voice) => voice.lang.toLowerCase() === language) ??
      voices.find((voice) => voice.lang.toLowerCase().split('-')[0] === base) ??
      voices.find((voice) => voice.lang.toLowerCase().split('-')[0] === 'en') ?? null;
  } catch (error) {
    diagnose('Local voice discovery', error.name);
    return null;
  }
}

function waitUntilStarted(value, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => settle(reject, failure('start-timeout')), START_TIMEOUT);
    const abort = () => settle(reject, failure('cancelled'));
    function settle(callback, result) {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      callback(result);
    }
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    Promise.resolve(value).then((result) => settle(resolve, result),
      (error) => settle(reject, failure(error.name ?? 'start-failed')));
  });
}

function playMedia(url, signal) {
  return new Promise((resolve, reject) => {
    const element = getMedia();
    let started = false;
    let settled = false;
    let timer = setTimeout(() => end(failure('media-start-timeout')), START_TIMEOUT);

    function playing() {
      if (settled || started) return;
      started = true;
      clearTimeout(timer);
      timer = setTimeout(() => end(failure('media-finish-timeout', true)), CLIP_TIMEOUT);
    }
    const ended = () => end();
    const error = () => end(failure(`media-error-${element.error?.code ?? 'unknown'}`, started));
    const abort = () => end(failure('cancelled', started));
    const paused = () => {
      if (started && element.paused && !element.ended) end(failure('media-interrupted', true));
    };
    function end(problem) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      element.removeEventListener('playing', playing);
      element.removeEventListener('ended', ended);
      element.removeEventListener('error', error);
      element.removeEventListener('pause', paused);
      signal.removeEventListener('abort', abort);
      if (problem) {
        element.pause();
        reject(problem);
      } else resolve();
    }

    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) return abort();
    element.src = url;
    element.addEventListener('playing', playing);
    element.addEventListener('ended', ended);
    element.addEventListener('error', error);
    element.addEventListener('pause', paused);
    try {
      // Invoked in the gesture stack for the first preview and Start/Resume prime.
      const playingPromise = element.play();
      if (playingPromise) {
        Promise.resolve(playingPromise).then(playing, (cause) => end(failure(cause.name, started)));
      }
    } catch (cause) {
      end(failure(cause.name, started));
    }
  });
}

async function playWithWebAudio(url, signal, isFresh) {
  if (!context) throw failure('web-audio-unavailable');
  if (context.state !== 'running') {
    await waitUntilStarted(context.resume(), signal);
  }
  if (context.state !== 'running') throw failure(`web-audio-${context.state}`);

  const audio = await waitUntilStarted((async () => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('asset-unavailable');
    return context.decodeAudioData(await response.arrayBuffer());
  })(), signal);
  if (signal.aborted || !isFresh()) throw failure('expired');

  await new Promise((resolve, reject) => {
    const source = context.createBufferSource();
    source.buffer = audio;
    source.connect(context.destination);
    const abort = () => {
      source.onended = null;
      try { source.stop(); } catch { /* An ended source has already stopped. */ }
      finish(failure('cancelled', true));
    };
    const timer = setTimeout(() => {
      source.onended = null;
      try { source.stop(); } catch { /* An ended source has already stopped. */ }
      finish(failure('web-audio-finish-timeout', true));
    }, CLIP_TIMEOUT);
    function finish(problem) {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      source.disconnect();
      if (problem) reject(problem);
      else resolve();
    }
    signal.addEventListener('abort', abort, { once: true });
    source.onended = () => finish();
    try { source.start(); } catch (error) { finish(failure(error.name)); }
  });
}

async function playClip(url, signal, isFresh) {
  try {
    await playMedia(url, signal);
  } catch (error) {
    if (signal.aborted) return;
    diagnose('Media playback', error.code ?? error.name);
    if (error.started || !isFresh()) throw error;
    await playWithWebAudio(url, signal, isFresh);
  }
}

function playSpeech(text, voiceURI, signal) {
  const synth = globalThis.speechSynthesis;
  const voice = getLocalVoice(voiceURI);
  if (!voice || !synth || !globalThis.SpeechSynthesisUtterance) {
    return Promise.reject(failure('local-voice-unavailable'));
  }

  return new Promise((resolve, reject) => {
    let started = false;
    let settled = false;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    let timer = setTimeout(() => finish(failure('speech-start-timeout')), START_TIMEOUT);
    function finish(problem) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      utterance.onstart = utterance.onend = utterance.onerror = null;
      if (problem) {
        try { synth.cancel(); } catch (error) { diagnose('Speech cancel', error.name); }
        reject(problem);
      } else resolve();
    }
    const abort = () => finish(failure('cancelled', started));
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) return abort();
    utterance.onstart = () => {
      started = true;
      clearTimeout(timer);
      timer = setTimeout(() => finish(failure('speech-finish-timeout', true)), CLIP_TIMEOUT);
    };
    utterance.onend = () => finish(started ? undefined : failure('speech-ended-before-start'));
    utterance.onerror = (event) => finish(failure(event.error || 'speech-failed', started));
    try {
      synth.resume();
      synth.speak(utterance);
    } catch (error) {
      finish(failure(error.name, started));
    }
  });
}

export function stopAudio() {
  currentJob?.controller.abort();
  currentJob = null;
}

export function stopPreview() {
  if (currentJob?.category === 'preview') stopAudio();
}

function playParts(parts, category, relevant = () => true) {
  stopAudio();
  if (!parts.length) return Promise.resolve();
  const job = { category, controller: new AbortController() };
  const { signal } = job.controller;
  currentJob = job;
  const start = performance.now();
  const isFresh = () => !signal.aborted && relevant() && performance.now() - start < 2500;
  let reported = false;
  const report = () => {
    if (!reported && category !== 'prime' && !signal.aborted && relevant()) {
      reported = true;
      reportFailure(category);
    }
  };
  return (async () => {
    try {
      for (const part of parts) {
        if (!isFresh()) break;
        if (part.text) {
          try {
            await playSpeech(part.text, part.voiceURI, signal);
          } catch (error) {
            if (signal.aborted) break;
            diagnose('Device speech', error.code ?? error.name);
            if (error.started || !isFresh()) throw error;
            await playClip(part.url, signal, isFresh);
          }
        } else {
          try {
            await playClip(part.url, signal, isFresh);
          } catch (error) {
            // An alert failure should not prevent its independent speech cue.
            if (signal.aborted) break;
            diagnose('Audio clip', error.code ?? error.name);
            report();
          }
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      diagnose('Audio sequence', error.code ?? error.name);
      report();
    } finally {
      if (currentJob === job) currentJob = null;
    }
  })();
}

export function activateAudio() {
  configurePlayback();
  getLocalVoice();
  const activation = playParts([{ url: asset('prepare') }], 'prime');
  activateFallback();
  return activation;
}

export function playSessionAudio(parts, relevant) {
  return playParts(parts, 'session', relevant);
}

function preview(part) {
  configurePlayback();
  const attempt = playParts([part], 'preview');
  activateFallback();
  return attempt;
}

export function previewSound(sound) {
  const url = soundUrl(sound);
  return url ? preview({ url }) : Promise.resolve();
}

export function previewVoice(voice, voiceURI) {
  const part = { url: voiceUrl(voice, 'preview') };
  if (voice === 'device') Object.assign(part, { text: VOICE_SAMPLE, voiceURI });
  return preview(part);
}
