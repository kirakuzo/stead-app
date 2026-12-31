/**
 * Stead — Procedural Web Audio soundscape synthesizer & gentle chimes.
 * Zero external audio files. Lazy AudioContext creation on user gesture.
 */

const VALID_SOUNDS = ['none', 'brownNoise', 'softRain', 'forestWind'];

let ctx = null;
let masterGain = null;
let activeNodes = [];
let activeSound = 'none';
let enabled = true;
let volume = 0.45;
const changeListeners = new Set();

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? volume : 0;
      masterGain.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function createNoiseBuffer(audioCtx, type = 'white', seconds = 4) {
  const sampleRate = audioCtx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = audioCtx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lastOut = 0;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;

    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.1;
      } else if (type === 'pink') {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.8;
      } else {
        data[i] = white * 0.5;
      }
    }
  }
  return buffer;
}

function stopNodesNow(fadeSec = 0.6) {
  if (!ctx || activeNodes.length === 0) {
    activeNodes = [];
    return;
  }
  const now = ctx.currentTime;
  const snapshot = activeNodes;
  activeNodes = [];

  snapshot.forEach((entry) => {
    try {
      if (entry.gain) {
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setTargetAtTime(0.0001, now, Math.max(0.05, fadeSec / 4));
      }
      if (entry.source && typeof entry.source.stop === 'function') {
        entry.source.stop(now + fadeSec + 0.1);
      }
      window.setTimeout(() => {
        try {
          entry.disconnect?.();
        } catch {
          // ignore
        }
      }, Math.round((fadeSec + 0.25) * 1000));
    } catch {
      // ignore teardown errors
    }
  });
}

function notify() {
  changeListeners.forEach((fn) => {
    try {
      fn(activeSound, enabled, volume);
    } catch {
      // ignore listener errors
    }
  });
}

function buildBrownNoise(audioCtx) {
  const src = audioCtx.createBufferSource();
  src.buffer = createNoiseBuffer(audioCtx, 'brown', 5);
  src.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 340;
  filter.Q.value = 0.6;

  const gain = audioCtx.createGain();
  gain.gain.value = 0.0001;

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start();
  gain.gain.setTargetAtTime(0.65, audioCtx.currentTime, 0.35);

  return [{ source: src, gain, disconnect: () => { src.disconnect(); filter.disconnect(); gain.disconnect(); } }];
}

function buildSoftRain(audioCtx) {
  const src = audioCtx.createBufferSource();
  src.buffer = createNoiseBuffer(audioCtx, 'pink', 5);
  src.loop = true;

  const highpass = audioCtx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 420;

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 2600;

  const lfo = audioCtx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.11;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 350;
  lfo.connect(lfoGain);
  lfoGain.connect(lowpass.frequency);

  const bedGain = audioCtx.createGain();
  bedGain.gain.value = 0.0001;

  src.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(bedGain);
  bedGain.connect(masterGain);

  src.start();
  lfo.start();
  bedGain.gain.setTargetAtTime(0.45, audioCtx.currentTime, 0.4);

  return [
    {
      source: src,
      gain: bedGain,
      disconnect: () => { src.disconnect(); highpass.disconnect(); lowpass.disconnect(); bedGain.disconnect(); },
    },
    {
      source: lfo,
      disconnect: () => { lfo.disconnect(); lfoGain.disconnect(); },
    },
  ];
}

function buildForestWind(audioCtx) {
  const src = audioCtx.createBufferSource();
  src.buffer = createNoiseBuffer(audioCtx, 'pink', 6);
  src.loop = true;

  const band = audioCtx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 360;
  band.Q.value = 1.4;

  const lfo = audioCtx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.075;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain);
  lfoGain.connect(band.frequency);

  const ampLfo = audioCtx.createOscillator();
  ampLfo.type = 'sine';
  ampLfo.frequency.value = 0.055;
  const ampLfoGain = audioCtx.createGain();
  ampLfoGain.gain.value = 0.16;

  const gain = audioCtx.createGain();
  gain.gain.value = 0.0001;
  ampLfo.connect(ampLfoGain);
  ampLfoGain.connect(gain.gain);

  src.connect(band);
  band.connect(gain);
  gain.connect(masterGain);

  src.start();
  lfo.start();
  ampLfo.start();
  gain.gain.setTargetAtTime(0.42, audioCtx.currentTime, 0.55);

  return [
    { source: src, gain, disconnect: () => { src.disconnect(); band.disconnect(); gain.disconnect(); } },
    { source: lfo, disconnect: () => { lfo.disconnect(); lfoGain.disconnect(); } },
    { source: ampLfo, disconnect: () => { ampLfo.disconnect(); ampLfoGain.disconnect(); } },
  ];
}

function playTone(audioCtx, freq, startOffset, duration, peakGain = 0.12, type = 'sine') {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime + startOffset);

  const start = audioCtx.currentTime + startOffset;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export const audio = {
  SOUNDS: VALID_SOUNDS,

  getActiveSound() {
    return activeSound;
  },

  isEnabled() {
    return enabled;
  },

  getVolume() {
    return volume;
  },

  setEnabled(next) {
    enabled = Boolean(next);
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(enabled ? volume : 0.0001, ctx.currentTime, 0.12);
    }
    if (!enabled && activeSound !== 'none') {
      stopNodesNow(0.4);
      activeSound = 'none';
    }
    notify();
  },

  setVolume(nextVol) {
    volume = Math.min(1, Math.max(0, Number(nextVol) || 0));
    if (ctx && masterGain && enabled) {
      masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
    }
    notify();
  },

  /**
   * Plays a continuous procedural soundscape ('brownNoise' | 'softRain' | 'forestWind' | 'none').
   */
  playSoundscape(name) {
    const target = VALID_SOUNDS.includes(name) ? name : 'none';
    if (target === 'none' || !enabled) {
      stopNodesNow(0.5);
      activeSound = 'none';
      notify();
      return;
    }
    if (target === activeSound && activeNodes.length > 0) return;

    const audioCtx = ensureContext();
    if (!audioCtx) return;

    stopNodesNow(0.45);
    activeSound = target;
    if (target === 'brownNoise') activeNodes = buildBrownNoise(audioCtx);
    else if (target === 'softRain') activeNodes = buildSoftRain(audioCtx);
    else if (target === 'forestWind') activeNodes = buildForestWind(audioCtx);
    notify();
  },

  stopSoundscape() {
    stopNodesNow(0.55);
    activeSound = 'none';
    notify();
  },

  /**
   * Gentle harmonic chimes aligned with Stead's calm pacing.
   * Kinds: 'start' | 'pause' | 'complete' | 'breatheIn' | 'breatheOut' | 'cutoff' | 'soft'
   */
  playChime(kind = 'soft') {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    try {
      switch (kind) {
        case 'start':
          playTone(audioCtx, 392.0, 0, 0.55, 0.14, 'sine'); // G4
          playTone(audioCtx, 523.25, 0.09, 0.75, 0.1, 'sine'); // C5
          break;
        case 'pause':
          playTone(audioCtx, 440.0, 0, 0.35, 0.1, 'sine'); // A4
          playTone(audioCtx, 329.63, 0.08, 0.45, 0.08, 'sine'); // E4
          break;
        case 'complete':
          playTone(audioCtx, 392.0, 0, 0.8, 0.13, 'sine'); // G4
          playTone(audioCtx, 493.88, 0.14, 0.9, 0.11, 'sine'); // B4
          playTone(audioCtx, 587.33, 0.28, 1.35, 0.12, 'triangle'); // D5
          break;
        case 'breatheIn':
          playTone(audioCtx, 261.63, 0, 1.1, 0.06, 'sine'); // C4
          break;
        case 'breatheOut':
          playTone(audioCtx, 196.0, 0, 1.35, 0.06, 'sine'); // G3
          break;
        case 'cutoff':
          playTone(audioCtx, 329.63, 0, 1.0, 0.11, 'sine'); // E4
          playTone(audioCtx, 392.0, 0.22, 1.2, 0.1, 'sine'); // G4
          playTone(audioCtx, 261.63, 0.46, 1.6, 0.11, 'triangle'); // C4
          break;
        default:
          playTone(audioCtx, 440.0, 0, 0.28, 0.06, 'sine');
          break;
      }
    } catch {
      // swallow audio errors silently
    }
  },

  subscribe(fn) {
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
  },
};
