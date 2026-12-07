export const AUDIO_STORAGE_KEY = 'crash_court_audio_v1';

let audioCtx: AudioContext | null = null;
let ambienceSource: AudioBufferSourceNode | null = null;
let ambienceGain: GainNode | null = null;

function readSavedAudioEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    return window.localStorage.getItem(AUDIO_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function writeSavedAudioEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(AUDIO_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage restriction errors gracefully
  }
}

let audioEnabled = readSavedAudioEnabled();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (audioCtx) {
    return audioCtx;
  }
  try {
    const AudioCtor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) {
      return null;
    }
    audioCtx = new AudioCtor();
    return audioCtx;
  } catch {
    return null;
  }
}

function startAmbience(ctx: AudioContext): void {
  if (ambienceSource) {
    return;
  }
  try {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 1.4;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;

    const gain = ctx.createGain();
    gain.gain.value = 0.016;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    ambienceSource = src;
    ambienceGain = gain;
  } catch {
    ambienceSource = null;
    ambienceGain = null;
  }
}

function stopAmbience(): void {
  try {
    ambienceGain?.disconnect();
    ambienceSource?.stop();
    ambienceSource?.disconnect();
  } catch {
    // Ignore teardown errors cleanly
  }
  ambienceSource = null;
  ambienceGain = null;
}

function readyContext(): AudioContext | null {
  if (!audioEnabled) {
    return null;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return null;
  }
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state === 'running' && !ambienceSource) {
      startAmbience(ctx);
    }
  } catch {
    return null;
  }
  return ctx;
}

export function isAudioEnabled(): boolean {
  return audioEnabled;
}

export function setAudioEnabled(next: boolean): boolean {
  audioEnabled = next;
  writeSavedAudioEnabled(next);
  if (next) {
    const ctx = getAudioContext();
    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          void ctx.resume().then(() => {
            if (audioEnabled) {
              startAmbience(ctx);
            }
          });
        } else {
          startAmbience(ctx);
        }
      } catch {
        // Ignore audio resume failures
      }
    }
    playSwitchClick();
  } else {
    stopAmbience();
  }
  return audioEnabled;
}

export function toggleAudioEnabled(): boolean {
  return setAudioEnabled(!audioEnabled);
}

/** Tiny 15ms high-frequency rotary encoder tick on hover */
export function playHoverTick(): void {
  const ctx = readyContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1950, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.015);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.018);
  } catch {
    // Safe no-op
  }
}

/** Crisp 25ms tactile mechanical toggle switch click */
export function playSwitchClick(): void {
  const ctx = readyContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  } catch {
    // Safe no-op
  }
}

/** Subtle hardware sonar/telemetry ping when clicking a 3D drone subsystem */
export function playInspectPing(): void {
  const ctx = readyContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch {
    // Safe no-op
  }
}

/** Crisp double-click latch when pinning clue evidence */
export function playPinSnap(): void {
  const ctx = readyContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const [offset, freq] of [
      [0, 620],
      [0.045, 980],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.045, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.04);
    }
  } catch {
    // Safe no-op
  }
}

/** Deep low-pass mechanical lock thud when filing an official verdict */
export function playVerdictThud(): void {
  const ctx = readyContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.2);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // Safe no-op
  }
}
