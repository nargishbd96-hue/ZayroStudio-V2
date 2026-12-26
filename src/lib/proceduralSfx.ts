export type BuiltinSfxKind = 'sword-clash' | 'gunshot' | 'explosion' | 'footsteps' | 'portal-rift';

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let pos = 44;
  for (let i = 0; i < samples.length; i++, pos += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export function generateBuiltinSfxWavUrl(kind: BuiltinSfxKind): {
  url: string;
  durationSec: number;
  label: string;
} {
  const sr = 22050;
  let durationSec = 0.8;
  let label = 'SFX.wav';

  if (kind === 'sword-clash') {
    durationSec = 0.65;
    label = 'Sword_Clash_SFX.wav';
  } else if (kind === 'gunshot') {
    durationSec = 0.45;
    label = 'SWAT_Gunshot_SFX.wav';
  } else if (kind === 'explosion') {
    durationSec = 1.6;
    label = 'Portal_Explosion_SFX.wav';
  } else if (kind === 'footsteps') {
    durationSec = 1.2;
    label = 'Tactical_Footsteps_SFX.wav';
  } else if (kind === 'portal-rift') {
    durationSec = 2.4;
    label = 'Portal_Vortex_Hum.wav';
  }

  const len = Math.floor(sr * durationSec);
  const data = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const noise = Math.random() * 2 - 1;
    let sample = 0;

    if (kind === 'sword-clash') {
      const env = Math.exp(-t * 7.5);
      const ring = Math.sin(2 * Math.PI * 1950 * t) * 0.4 + Math.sin(2 * Math.PI * 2840 * t) * 0.35;
      const scrape = noise * Math.exp(-t * 18) * 0.55;
      sample = (ring * env + scrape) * 0.65;
    } else if (kind === 'gunshot') {
      const crack = noise * Math.exp(-t * 28) * 0.9;
      const thump = Math.sin(2 * Math.PI * (140 * Math.exp(-t * 12)) * t) * Math.exp(-t * 14) * 0.6;
      sample = crack + thump;
    } else if (kind === 'explosion') {
      const env = Math.exp(-t * 2.1);
      const sub = Math.sin(2 * Math.PI * (65 * Math.exp(-t * 1.6)) * t) * env * 0.7;
      const rumble = noise * env * 0.65;
      sample = (sub + rumble) * 0.8;
    } else if (kind === 'footsteps') {
      const stepPhase = t % 0.35;
      const hit = stepPhase < 0.09 ? Math.exp(-stepPhase * 38) : 0;
      sample = (noise * 0.5 + Math.sin(2 * Math.PI * 95 * stepPhase) * 0.6) * hit;
    } else if (kind === 'portal-rift') {
      const swell = Math.sin((t / durationSec) * Math.PI);
      const osc1 = Math.sin(2 * Math.PI * (110 + Math.sin(t * 4) * 18) * t);
      const osc2 = Math.sin(2 * Math.PI * (220 + Math.cos(t * 6) * 24) * t) * 0.5;
      sample = (osc1 * 0.4 + osc2 * 0.3 + noise * 0.15) * swell * 0.75;
    }

    data[i] = Math.max(-0.95, Math.min(0.95, sample));
  }

  const blob = encodeWavFromFloat32(data, sr);
  return { url: URL.createObjectURL(blob), durationSec, label };
}
