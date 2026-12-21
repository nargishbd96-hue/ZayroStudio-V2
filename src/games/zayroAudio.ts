// Shared procedural Web Audio API synthesizer for all 12 Zayro Arcade games.
// Zero external audio files required.

let sharedCtx: AudioContext | null = null;
let globalMuted = false;

export function setZayroAudioMuted(muted: boolean): void {
  globalMuted = muted;
}

export function isZayroAudioMuted(): boolean {
  return globalMuted;
}

export function getAudioCtx(): AudioContext | null {
  if (globalMuted) return null;
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playTone(
  freq: number,
  duration = 0.08,
  type: OscillatorType = 'sine',
  volume = 0.12,
  endFreq?: number
): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (typeof endFreq === 'number') {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNoiseBurst(duration = 0.12, volume = 0.1, filterFreq = 900): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

export const zayroSfx = {
  hit: () => playTone(880, 0.06, 'triangle', 0.14, 1320),
  miss: () => playTone(170, 0.1, 'sawtooth', 0.07, 110),
  beep: (high = false) => playTone(high ? 1046 : 523, 0.09, 'sine', 0.1),
  jump: () => playTone(260, 0.14, 'square', 0.07, 540),
  crash: () => {
    playNoiseBurst(0.24, 0.16, 420);
    playTone(130, 0.25, 'sawtooth', 0.12, 38);
  },
  laser: () => playTone(920, 0.09, 'sawtooth', 0.08, 220),
  explosion: () => {
    playNoiseBurst(0.28, 0.18, 320);
    playTone(110, 0.28, 'triangle', 0.14, 28);
  },
  powerup: () => {
    playTone(523, 0.08, 'sine', 0.1, 659);
    setTimeout(() => playTone(784, 0.12, 'triangle', 0.11, 1046), 60);
  },
  coin: () => {
    playTone(987, 0.06, 'sine', 0.11);
    setTimeout(() => playTone(1318, 0.1, 'sine', 0.11), 45);
  },
  whoosh: () => playNoiseBurst(0.1, 0.08, 1600),
  slice: () => {
    playNoiseBurst(0.08, 0.1, 2200);
    playTone(620, 0.07, 'triangle', 0.1, 280);
  },
  checkpoint: () => {
    playTone(523, 0.09, 'triangle', 0.12);
    setTimeout(() => playTone(659, 0.09, 'triangle', 0.12), 70);
    setTimeout(() => playTone(1046, 0.18, 'triangle', 0.12), 140);
  },
  bounce: (pitchScale = 1) => playTone(320 * pitchScale, 0.07, 'sine', 0.11, 420 * pitchScale),
  reload: () => {
    playTone(300, 0.06, 'square', 0.07);
    setTimeout(() => playTone(480, 0.08, 'square', 0.08), 110);
  },
  waveStart: () => {
    playTone(293, 0.12, 'sawtooth', 0.08);
    setTimeout(() => playTone(440, 0.16, 'sawtooth', 0.09), 110);
    setTimeout(() => playTone(587, 0.24, 'triangle', 0.1), 220);
  },
  piano: (freq: number) => playTone(freq, 0.28, 'triangle', 0.16, freq * 0.996),
};
