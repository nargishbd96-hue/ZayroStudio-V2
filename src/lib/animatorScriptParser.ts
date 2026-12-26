export type EasingCurve = 'ease-in-out' | 'ease-in' | 'ease-out' | 'linear';

export type ActionKind =
  | 'idle'
  | 'walk'
  | 'run'
  | 'dash'
  | 'dodge-left'
  | 'dodge-right'
  | 'jump'
  | 'double-jump'
  | 'swing'
  | 'combo-slash-3'
  | 'spin-attack'
  | 'aim-weapon'
  | 'shoot'
  | 'block'
  | 'take-hit'
  | 'knockback'
  | 'fall-down'
  | 'kneel'
  | 'crouch'
  | 'sit'
  | 'wave'
  | 'cheer'
  | 'turn'
  | 'turn-around'
  | 'look-camera'
  | 'hold-pose'
  | 'slow-motion'
  | 'cast-portal';

export type CameraPresetMode =
  | 'free'
  | 'pan'
  | 'orbit-turntable'
  | 'cinematic-zoom'
  | 'follow-character'
  | 'over-shoulder'
  | 'low-hero'
  | 'top-down'
  | 'depth-of-field';

export type VfxKind =
  | 'sword-trail'
  | 'muzzle-flash'
  | 'hit-sparks'
  | 'smoke-explosion'
  | 'portal-vortex'
  | 'blue-energy';

export type LightingCuePreset = 'bunker-blue' | 'cyan-alert' | 'city-storm' | 'fire-clash';

export interface LightingCue {
  id: string;
  startSec: number;
  endSec: number;
  preset: LightingCuePreset;
  label: string;
}

export interface ScreenOverlayCue {
  id: string;
  kind: 'location-tag' | 'end-card' | 'fade-black';
  text: string;
  startSec: number;
  endSec: number;
}

export interface ActorActionClip {
  id: string;
  actorName: string;
  kind: ActionKind;
  label: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  easing: EasingCurve;
  blendSec: number;
  /** Direction in actor-local space: +1 forward, -1 backward */
  moveDirZ: number;
  /** Lateral strafe direction: -1 left, +1 right */
  moveDirX: number;
  /** Distance in world blocks/meters */
  distance: number;
  /** Turn delta in degrees (positive = left/CCW) */
  turnDeg: number;
  /** Time dilation multiplier for slow-motion clips (default 1) */
  timeScale?: number;
  /** Optional target actor or 'camera' */
  target?: string;
}

export interface DialogueCue {
  id: string;
  speaker: string;
  text: string;
  startSec: number;
  endSec: number;
}

export interface CameraCue {
  id: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  preset: CameraPresetMode;
  shakeIntensity: number;
  dofAmount: number;
  panX: number;
  panY: number;
  zoomDistance: number;
  targetActorName?: string;
}

export interface VfxCue {
  id: string;
  kind: VfxKind;
  label: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  actorName?: string;
  position: [number, number, number];
  color: string;
  intensity: number;
}

export interface ParsedTimelinePlan {
  actions: ActorActionClip[];
  dialogues: DialogueCue[];
  cameraCues: CameraCue[];
  vfxCues: VfxCue[];
  screenOverlays: ScreenOverlayCue[];
  lightingCues: LightingCue[];
  totalDurationSec: number;
  warnings: string[];
}

export interface ActorPoseFrame {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  yawOffsetRad: number;
  activeKind: ActionKind;
  actionProgress: number;
  headYawOffset: number;
  headPitch: number;
  torsoPitch: number;
  torsoRoll: number;
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmY: number;
  rightArmZ: number;
  leftLegX: number;
  rightLegX: number;
  swordSlashActive: boolean;
  swordSlashProgress: number;
  slashComboIndex: number;
  muzzleFlashActive: boolean;
  lookAtCamera: boolean;
}

export const MAX_ANIMATION_DURATION_SEC = 3600; // 60 minutes per chapter part (supports multi-part 2-3 hour series)

export const DEFAULT_ANIMATOR_SCRIPT = `@Dr_Vex: cast portal 2.5s, step back 2 steps, take hit, fall down
@Demon1: walk forward 4 steps, combo slash 3, roar cheer 1.5s
@BlackTracer: kneel 1.2s, aim weapon 1.2s, shoot projectile, dash forward 4 steps, combo slash 3, look at camera
@Camera: pan 2.5s, zoom 3.5s, shake 0.6 1.5s, dof 3.0s
@VFX: portal-vortex 0s 5s, muzzle-flash 3.2s 0.4s, hit-sparks 4.8s 0.8s`;

export const DEFAULT_DIALOGUE_SCRIPT = `[00:00.4] Dr_Vex: Dimensional rift stabilizing... wait—the containment field is failing! (2.6s)
[00:03.2] BlackTracer: Breach confirmed! Hold the perimeter—engaging hostiles! (2.8s)
[00:06.4] Demon1: Your world belongs to the Abyss now! (2.4s)`;

export function parseTimecodeToSec(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function formatTimecode(sec: number, alwaysShowHours = false): string {
  const clamped = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0 || alwaysShowHours) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimecodeMs(sec: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  const prefix = hrs > 0 ? `${String(hrs).padStart(2, '0')}:` : '';
  return `${prefix}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function applyEasing(t: number, curve: EasingCurve): number {
  const x = Math.max(0, Math.min(1, t));
  switch (curve) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
    default:
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
}

function parseDurationToken(clause: string, fallback: number): number {
  const m = clause.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/i);
  if (m) return Math.max(0.2, Math.min(3600, parseFloat(m[1])));
  return fallback;
}

function parseNumberToken(clause: string, fallback: number): number {
  const m = clause.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : fallback;
}

function parseEasingToken(clause: string): EasingCurve {
  const lower = clause.toLowerCase();
  if (lower.includes('linear')) return 'linear';
  if (lower.includes('ease-in-out') || lower.includes('smooth')) return 'ease-in-out';
  if (lower.includes('ease-in')) return 'ease-in';
  if (lower.includes('ease-out')) return 'ease-out';
  return 'ease-in-out';
}

function parseVfxLine(line: string, cursorSec: number, idx: number): VfxCue[] {
  const clauses = line
    .split(/(?:\s*,\s*|\s*;\s*)/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: VfxCue[] = [];
  let t = cursorSec;
  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    const lower = c.toLowerCase();
    let kind: VfxKind = 'hit-sparks';
    let color = '#fbbf24';
    if (lower.includes('portal')) {
      kind = 'portal-vortex';
      color = '#a855f7';
    } else if (lower.includes('blue') || lower.includes('energy') || lower.includes('glow')) {
      kind = 'blue-energy';
      color = '#00e5ff';
    } else if (lower.includes('muzzle') || lower.includes('flash')) {
      kind = 'muzzle-flash';
      color = '#fde047';
    } else if (lower.includes('smoke') || lower.includes('explo')) {
      kind = 'smoke-explosion';
      color = '#f97316';
    } else if (lower.includes('trail') || lower.includes('slash')) {
      kind = 'sword-trail';
      color = '#38bdf8';
    } else if (lower.includes('spark') || lower.includes('hit')) {
      kind = 'hit-sparks';
      color = '#fb923c';
    }

    const timeNums = Array.from(c.matchAll(/(\d+(?:\.\d+)?)\s*s\b/gi)).map((m) => parseFloat(m[1]));
    const startSec = timeNums.length >= 2 ? timeNums[0] : t;
    const durationSec = timeNums.length >= 2 ? Math.max(0.2, timeNums[1]) : timeNums.length === 1 ? Math.max(0.2, timeNums[0]) : 1.2;

    out.push({
      id: `vfx-${idx}-${i}`,
      kind,
      label: kind.replace('-', ' '),
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      position: [0, kind === 'portal-vortex' ? 1.5 : 1.1, kind === 'portal-vortex' ? -5.5 : 0],
      color,
      intensity: lower.includes('massive') ? 1.45 : 1,
    });
    t = startSec + durationSec;
  }
  return out;
}

function parseSingleActionClause(
  clauseRaw: string,
  actorName: string,
  startSec: number,
  idx: number
): { clip?: ActorActionClip; cameraCue?: CameraCue } {
  const clause = clauseRaw.trim();
  const lower = clause.toLowerCase();
  if (!lower) return {};

  // Camera line / clause
  if (
    lower.startsWith('camera ') ||
    lower.startsWith('cam ') ||
    actorName.toLowerCase() === 'camera' ||
    actorName.toLowerCase() === 'cam'
  ) {
    let preset: CameraPresetMode = 'pan';
    let shake = 0;
    let dof = 0;
    if (lower.includes('zoom') || lower.includes('dolly') || lower.includes('close')) preset = 'cinematic-zoom';
    else if (lower.includes('follow') || lower.includes('track')) preset = 'follow-character';
    else if (lower.includes('shoulder') || lower.includes('over')) preset = 'over-shoulder';
    else if (lower.includes('low') || lower.includes('hero')) preset = 'low-hero';
    else if (lower.includes('orbit') || lower.includes('dramatic')) preset = 'orbit-turntable';
    else if (lower.includes('top') || lower.includes('aerial') || lower.includes('wide')) preset = 'top-down';
    else if (lower.includes('dof') || lower.includes('depth')) {
      preset = 'depth-of-field';
      dof = 0.75;
    } else if (lower.includes('pan')) preset = 'pan';

    if (lower.includes('shake')) {
      shake = Math.min(1, Math.max(0.25, parseNumberToken(lower, 0.55)));
    }
    const dur = parseDurationToken(lower, 2.5);
    return {
      cameraCue: {
        id: `cam-${idx}`,
        startSec,
        endSec: startSec + dur,
        durationSec: dur,
        preset,
        shakeIntensity: shake,
        dofAmount: dof,
        panX: lower.includes('left') ? -2 : 2,
        panY: 0,
        zoomDistance: 5,
      },
    };
  }

  let kind: ActionKind = 'idle';
  let durationSec = 1.2;
  let moveDirZ = 0;
  let moveDirX = 0;
  let distance = 0;
  let turnDeg = 0;
  let timeScale = 1;
  let target: string | undefined;
  const easing = parseEasingToken(clause);

  if (/\bslow\s*motion\b|\bslo\s*-?\s*mo\b/.test(lower)) {
    kind = 'slow-motion';
    const multMatch = lower.match(/(\d+(?:\.\d+)?)\s*x\b/);
    timeScale = multMatch ? Math.max(0.1, Math.min(1, parseFloat(multMatch[1]))) : 0.3;
    durationSec = parseDurationToken(lower, 2.5);
  } else if (/\bhold\s*pose\b|\bfreeze\b|\bstand\s*tall\b|\battention\b/.test(lower)) {
    kind = 'hold-pose';
    durationSec = parseDurationToken(lower, parseNumberToken(lower, 2.0));
  } else if (/\bdash\b/.test(lower)) {
    kind = 'dash';
    distance = parseNumberToken(lower, 4) * 0.95;
    durationSec = parseDurationToken(lower, 0.55);
    if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else if (/\bback\b/.test(lower)) moveDirZ = -1;
    else moveDirZ = 1;
  } else if (/\bdodge\s*left\b|\bevad\w*\s*left\b/.test(lower)) {
    kind = 'dodge-left';
    moveDirX = -1;
    distance = parseNumberToken(lower, 2.2);
    durationSec = parseDurationToken(lower, 0.55);
  } else if (/\bdodge\s*right\b|\bevad\w*\s*right\b/.test(lower)) {
    kind = 'dodge-right';
    moveDirX = 1;
    distance = parseNumberToken(lower, 2.2);
    durationSec = parseDurationToken(lower, 0.55);
  } else if (/\bcombo\s*(slash|attack)?\s*3\b|\btriple\s*slash\b/.test(lower)) {
    kind = 'combo-slash-3';
    durationSec = parseDurationToken(lower, 1.65);
    moveDirZ = 1;
    distance = 0.85;
  } else if (/\bshoot\b|\bfire\b|\bblaster\b|\bprojectile\b|\bplasma\b/.test(lower)) {
    kind = 'shoot';
    durationSec = parseDurationToken(lower, 0.85);
  } else if (/\baim\b|\bpoint\b/.test(lower)) {
    kind = 'aim-weapon';
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\bknockback\b|\blaunch\w*\s*back\b/.test(lower)) {
    kind = 'knockback';
    moveDirZ = -1;
    distance = parseNumberToken(lower, 2.6);
    durationSec = parseDurationToken(lower, 0.95);
  } else if (/\btake\s*hit\b|\bhit\b|\bflinch\b|\bdamage\b/.test(lower)) {
    kind = 'take-hit';
    moveDirZ = -1;
    distance = 0.45;
    durationSec = parseDurationToken(lower, 0.65);
  } else if (/\bfall\s*down\b|\bcollapse\b|\bknocked\s*out\b|\bko\b/.test(lower)) {
    kind = 'fall-down';
    durationSec = parseDurationToken(lower, 1.6);
  } else if (/\bkneel\b|\bslam\b|\bpress\s*button\b/.test(lower)) {
    kind = 'kneel';
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\bcast\s*portal\b|\bopen\s*portal\b|\bsummon\b/.test(lower)) {
    kind = 'cast-portal';
    durationSec = parseDurationToken(lower, 2.4);
  } else if (/\bturn\s*around\b|\b180\b/.test(lower)) {
    kind = 'turn-around';
    turnDeg = 180;
    durationSec = parseDurationToken(lower, 0.75);
  } else if (/\b(sprint|run|charge)\b/.test(lower)) {
    kind = 'run';
    const steps = parseNumberToken(lower, 4);
    distance = steps * 0.72;
    durationSec = parseDurationToken(lower, Math.max(0.65, steps * 0.28));
    if (/\b(back|backward|retreat)\b/.test(lower)) moveDirZ = -1;
    else if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else moveDirZ = 1;
  } else if (/\b(walk|step|move|advance|march)\b/.test(lower)) {
    kind = 'walk';
    const steps = parseNumberToken(lower, 3);
    distance = steps * 0.65;
    durationSec = parseDurationToken(lower, Math.max(0.75, steps * 0.45));
    if (/\b(back|backward|retreat)\b/.test(lower)) moveDirZ = -1;
    else if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else moveDirZ = 1;
  } else if (/\bdouble\s*jump\b|\bflip\b/.test(lower)) {
    kind = 'double-jump';
    durationSec = parseDurationToken(lower, 1.3);
    if (/\bforward\b/.test(lower)) {
      moveDirZ = 1;
      distance = 1.4;
    }
  } else if (/\b(jump|leap|hop|drop)\b/.test(lower)) {
    kind = 'jump';
    durationSec = parseDurationToken(lower, 0.9);
    if (/\bforward\b/.test(lower)) {
      moveDirZ = 1;
      distance = 1.0;
    }
  } else if (/\bspin\s*(attack|slash|sword)?\b/.test(lower)) {
    kind = 'spin-attack';
    durationSec = parseDurationToken(lower, 1.05);
    turnDeg = 360;
  } else if (/\b(swing|slash|sword|attack|strike)\b/.test(lower)) {
    kind = 'swing';
    durationSec = parseDurationToken(lower, 0.85);
  } else if (/\b(block|guard|parry|shield)\b/.test(lower)) {
    kind = 'block';
    durationSec = parseDurationToken(lower, 1.25);
  } else if (/\b(look\s+at\s+camera|face\s+camera|look\s+around)\b/.test(lower)) {
    kind = 'look-camera';
    durationSec = parseDurationToken(lower, 1.6);
    target = 'camera';
  } else if (/\bturn\b|\brotate\b/.test(lower)) {
    kind = 'turn';
    const deg = parseNumberToken(lower, 90);
    turnDeg = /\bright\b/.test(lower) ? -deg : deg;
    durationSec = parseDurationToken(lower, Math.max(0.4, Math.abs(deg) / 180));
  } else if (/\b(crouch|sneak|duck)\b/.test(lower)) {
    kind = 'crouch';
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\b(sit|rest)\b/.test(lower)) {
    kind = 'sit';
    durationSec = parseDurationToken(lower, 1.8);
  } else if (/\b(wave|greet|salute)\b/.test(lower)) {
    kind = 'wave';
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\b(cheer|victory|roar|celebrate|emote)\b/.test(lower)) {
    kind = 'cheer';
    durationSec = parseDurationToken(lower, 1.8);
  } else {
    kind = 'idle';
    durationSec = parseDurationToken(lower, 1.2);
  }

  return {
    clip: {
      id: `act-${idx}-${kind}`,
      actorName,
      kind,
      label: clause,
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      easing,
      blendSec: 0.22,
      moveDirZ,
      moveDirX,
      distance,
      turnDeg,
      timeScale,
      target,
    },
  };
}

export function parseDialogueScript(raw: string): DialogueCue[] {
  const text = raw.trim();
  if (!text) return [];

  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as Record<string, unknown>)?.dialogues)
          ? ((parsed as Record<string, unknown>).dialogues as unknown[])
          : [];
      if (arr.length > 0) {
        return arr.map((item, idx) => {
          const rec = item as Record<string, unknown>;
          const start = Number(rec.startSec ?? rec.start ?? 0) || 0;
          const dur = Number(rec.durationSec ?? rec.duration ?? 2.5) || 2.5;
          const end = Number(rec.endSec ?? rec.end ?? start + dur) || start + dur;
          return {
            id: `dlg-${idx}`,
            speaker: String(rec.speaker ?? rec.actor ?? 'Narrator'),
            text: String(rec.text ?? rec.line ?? ''),
            startSec: Math.max(0, start),
            endSec: Math.min(MAX_ANIMATION_DURATION_SEC, Math.max(start + 0.4, end)),
          };
        });
      }
    } catch {
      // fallback
    }
  }

  const cues: DialogueCue[] = [];
  const srtRegex =
    /(?:\d+\s*\r?\n)?(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*\r?\n([\s\S]*?)(?=\r?\n\s*\r?\n|$)/g;
  let srtMatch: RegExpExecArray | null;
  let srtIdx = 0;
  while ((srtMatch = srtRegex.exec(text)) !== null) {
    const startSec = parseTimecodeToSec(srtMatch[1]);
    const endSec = Math.max(startSec + 0.5, parseTimecodeToSec(srtMatch[2]));
    const body = srtMatch[3].replace(/\r?\n/g, ' ').trim();
    if (!body) continue;
    const colonIdx = body.indexOf(':');
    const hasSpeaker = colonIdx > 0 && colonIdx < 24;
    cues.push({
      id: `srt-${srtIdx++}`,
      speaker: hasSpeaker ? body.slice(0, colonIdx).trim() : 'Dialogue',
      text: hasSpeaker ? body.slice(colonIdx + 1).trim() : body,
      startSec,
      endSec: Math.min(MAX_ANIMATION_DURATION_SEC, endSec),
    });
  }
  if (cues.length > 0) return cues;

  let autoCursor = 0;
  let currentBlockSpeaker: string | null = null;
  const lines = text.split(/\r?\n/);
  lines.forEach((rawLine, idx) => {
    let line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//') || /^[-=]{4,}$/.test(line)) return;

    // Handle block headers like `[DIALOGUE - RUS_General (grim voice)]:` or `[VOICEOVER - NARRATOR]:`
    const headerMatch = line.match(/^\[(?:DIALOGUE|VOICEOVER)\s*[-:]\s*([^\]]+)\]\s*:?\s*$/i);
    if (headerMatch) {
      currentBlockSpeaker = headerMatch[1].replace(/\([^)]*\)/g, '').trim();
      if (/narrator/i.test(currentBlockSpeaker)) currentBlockSpeaker = 'NARRATOR';
      return;
    }
    if (/^\[/.test(line) && !/^\[\d/.test(line)) {
      currentBlockSpeaker = null;
      return;
    }

    let startSec = autoCursor;
    const rangeMatch = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*(.+)$/);
    let forcedDuration: number | null = null;
    if (rangeMatch) {
      startSec = parseTimecodeToSec(rangeMatch[1]);
      forcedDuration = Math.max(0.8, parseTimecodeToSec(rangeMatch[2]) - startSec);
      line = rangeMatch[3].trim();
    } else {
      const tsMatch = line.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (tsMatch) {
        startSec = parseTimecodeToSec(tsMatch[1]);
        line = tsMatch[2].trim();
      }
    }

    let durationSec = forcedDuration ?? 3.4;
    const durMatch = line.match(/\((\d+(?:\.\d+)?)\s*s?\)\s*$/i);
    if (durMatch) {
      durationSec = Math.max(0.4, Math.min(600, parseFloat(durMatch[1])));
      line = line.slice(0, durMatch.index).trim();
    }

    let speaker = currentBlockSpeaker || 'Narrator';
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 32 && !line.startsWith('"')) {
      speaker = line.slice(0, colonIdx).replace(/^@/, '').trim();
      line = line.slice(colonIdx + 1).trim();
    }
    line = line.replace(/^[-•]\s*/, '').replace(/^["']|["']$/g, '').trim();
    if (!line) return;

    cues.push({
      id: `dlg-line-${idx}`,
      speaker,
      text: line,
      startSec,
      endSec: Math.min(MAX_ANIMATION_DURATION_SEC, startSec + durationSec),
    });
    autoCursor = startSec + durationSec + 0.35;
  });

  return cues;
}

export function parseAnimationScript(
  actionScriptRaw: string,
  dialogueScriptRaw = '',
  defaultActorName = 'BlackTracer'
): ParsedTimelinePlan {
  const actions: ActorActionClip[] = [];
  const cameraCues: CameraCue[] = [];
  const vfxCues: VfxCue[] = [];
  const screenOverlays: ScreenOverlayCue[] = [];
  const lightingCues: LightingCue[] = [];
  const warnings: string[] = [];
  const actorCursors = new Map<string, number>();
  let cameraCursor = 0;

  const trimmed = actionScriptRaw.trim();
  if (trimmed.length > 0 && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    const lines = trimmed.split(/\r?\n/);
    let globalIdx = 0;
    let inLocationTagSection = false;
    let inEndTextSection = false;

    for (const rawLine of lines) {
      let line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('//') || /^[-=]{4,}$/.test(line)) continue;

      if (/^\[ON-SCREEN LOCATION TAG\]/i.test(line)) {
        inLocationTagSection = true;
        inEndTextSection = false;
        continue;
      }
      if (/^\[ON-SCREEN END TEXT\]/i.test(line)) {
        inEndTextSection = true;
        inLocationTagSection = false;
        continue;
      }
      if (/^\[/.test(line) && !/^\[\d/.test(line)) {
        inLocationTagSection = false;
        inEndTextSection = false;
      }
      if (/^\[[^\]]+\]:?$/.test(line)) continue;
      if (/^(MOVIE|DIRECTOR|HELPERS|HERO SKIN|LOCATION):/i.test(line)) continue;

      // On-screen tags like `- 06:02 | "CLASSIFIED BUNKER..."`
      const tagMatch = line.match(/^(?:[-•]\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*"?([^"]+)"?$/);
      if (tagMatch && (inLocationTagSection || inEndTextSection || !tagMatch[2].includes(':'))) {
        const startSec = parseTimecodeToSec(tagMatch[1]);
        const isEnd = inEndTextSection || /PART 3/i.test(tagMatch[2]);
        screenOverlays.push({
          id: `ov-${globalIdx++}`,
          kind: isEnd ? 'end-card' : 'location-tag',
          text: tagMatch[2].trim(),
          startSec,
          endSec: startSec + (isEnd ? 5.5 : 7.5),
        });
        continue;
      }

      // Pipe-delimited timeline format: `06:00 - 06:20 | BD_Commander: cmd | Camera: ... | Lighting: ... | VFX: ... | Screen: fade to black`
      const pipeRangeMatch = line.match(
        /^(\d{1,2}:\d{2}(?::\d{2})?)\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*(.+)$/
      );
      if (pipeRangeMatch) {
        const segStart = parseTimecodeToSec(pipeRangeMatch[1]);
        const segEnd = Math.max(segStart + 1, parseTimecodeToSec(pipeRangeMatch[2]));
        const segDur = segEnd - segStart;
        const segments = pipeRangeMatch[3]
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean);

        for (const seg of segments) {
          const kv = seg.match(/^([A-Za-z0-9 _.-]{1,30}):\s*(.+)$/);
          if (!kv) continue;
          const key = kv[1].trim();
          const keyLower = key.toLowerCase();
          const val = kv[2].trim();

          if (keyLower === 'camera' || keyLower === 'cam') {
            const { cameraCue } = parseSingleActionClause(`Camera ${val} ${segDur}s`, 'Camera', segStart, globalIdx++);
            if (cameraCue) cameraCues.push(cameraCue);
          } else if (keyLower === 'lighting') {
            const lVal = val.toLowerCase();
            let preset: LightingCuePreset = 'bunker-blue';
            if (lVal.includes('cyan') || lVal.includes('alert')) preset = 'cyan-alert';
            else if (lVal.includes('fire') || lVal.includes('red')) preset = 'fire-clash';
            else if (lVal.includes('storm') || lVal.includes('night')) preset = 'city-storm';
            lightingCues.push({
              id: `light-${globalIdx++}`,
              startSec: segStart,
              endSec: segEnd,
              preset,
              label: val,
            });
          } else if (keyLower === 'vfx') {
            vfxCues.push(...parseVfxLine(`${val} ${segStart}s ${Math.min(segDur, 4)}s`, segStart, globalIdx++));
          } else if (keyLower === 'screen' && val.toLowerCase().includes('fade')) {
            screenOverlays.push({
              id: `fade-${globalIdx++}`,
              kind: 'fade-black',
              text: 'Fade to Black',
              startSec: Math.max(segStart, segEnd - 3.5),
              endSec: segEnd,
            });
          } else {
            const clauses = val
              .split(/(?:\s*,\s*|\s*;\s*|\s+\bthen\b\s+)/i)
              .map((s) => s.trim())
              .filter(Boolean);
            let subCursor = segStart;
            const perClauseDur = Math.max(1.2, segDur / Math.max(1, clauses.length));
            for (const c of clauses) {
              const { clip } = parseSingleActionClause(
                /\d+\s*s\b/i.test(c) ? c : `${c} ${perClauseDur.toFixed(1)}s`,
                key,
                subCursor,
                globalIdx++
              );
              if (clip) {
                actions.push(clip);
                subCursor = clip.endSec;
              }
            }
          }
        }
        continue;
      }

      let actorName = defaultActorName;
      let explicitStart: number | null = null;

      const tsMatch = line.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (tsMatch) {
        explicitStart = parseTimecodeToSec(tsMatch[1]);
        line = tsMatch[2].trim();
      }

      const actorMatch = line.match(/^@?([A-Za-z0-9 _.-]{1,28}):\s*(.+)$/);
      if (actorMatch) {
        actorName = actorMatch[1].trim() || defaultActorName;
        line = actorMatch[2].trim();
      }

      if (actorName.toLowerCase() === 'vfx') {
        vfxCues.push(...parseVfxLine(line, explicitStart ?? 0, globalIdx++));
        continue;
      }

      let cursor =
        actorName.toLowerCase() === 'camera' || actorName.toLowerCase() === 'cam'
          ? (explicitStart ?? cameraCursor)
          : (explicitStart ?? (actorCursors.get(actorName) ?? 0));

      const clauses = line
        .split(/(?:\s*,\s*|\s*;\s*|\s+\bthen\b\s+)/i)
        .map((s) => s.trim())
        .filter(Boolean);

      for (const clause of clauses) {
        const { clip, cameraCue } = parseSingleActionClause(clause, actorName, cursor, globalIdx++);
        if (cameraCue) {
          cameraCues.push(cameraCue);
          if (actorName.toLowerCase() === 'camera' || actorName.toLowerCase() === 'cam') {
            cursor = cameraCue.endSec;
            cameraCursor = cursor;
          }
          continue;
        }
        if (clip) {
          if (clip.startSec >= MAX_ANIMATION_DURATION_SEC) {
            warnings.push('Chapter reached 60-minute cap (create Part 2 for longer movies).');
            break;
          }
          if (clip.endSec > MAX_ANIMATION_DURATION_SEC) {
            clip.endSec = MAX_ANIMATION_DURATION_SEC;
            clip.durationSec = Math.max(0.2, clip.endSec - clip.startSec);
          }
          actions.push(clip);
          cursor = clip.endSec;
          actorCursors.set(actorName, cursor);
        }
      }
    }
  }

  const dialogues = parseDialogueScript(dialogueScriptRaw);

  let maxEnd = 0;
  for (const a of actions) if (a.endSec > maxEnd) maxEnd = a.endSec;
  for (const d of dialogues) if (d.endSec > maxEnd) maxEnd = d.endSec;
  for (const c of cameraCues) if (c.endSec > maxEnd) maxEnd = c.endSec;
  for (const v of vfxCues) if (v.endSec > maxEnd) maxEnd = v.endSec;
  for (const o of screenOverlays) if (o.endSec > maxEnd) maxEnd = o.endSec;

  return {
    actions,
    dialogues,
    cameraCues,
    vfxCues,
    screenOverlays,
    lightingCues,
    totalDurationSec: Math.min(MAX_ANIMATION_DURATION_SEC, Math.max(2, Math.ceil(maxEnd * 10) / 10)),
    warnings,
  };
}

function evaluateSingleClipPose(
  kind: ActionKind,
  pRaw: number,
  easing: EasingCurve,
  timeSec: number,
  durationSec: number
): Omit<
  ActorPoseFrame,
  'offsetX' | 'offsetY' | 'offsetZ' | 'yawOffsetRad' | 'activeKind' | 'actionProgress'
> & {
  deltaY: number;
} {
  const p = applyEasing(pRaw, easing);
  const breath = Math.sin(timeSec * 2.2) * 0.035;

  let deltaY = 0;
  let headYawOffset = 0;
  let headPitch = 0;
  let torsoPitch = 0;
  let torsoRoll = 0;
  let leftArmX = breath;
  let leftArmY = 0;
  let leftArmZ = 0.06;
  let rightArmX = -breath;
  let rightArmY = 0;
  let rightArmZ = -0.06;
  let leftLegX = 0;
  let rightLegX = 0;
  let swordSlashActive = false;
  let swordSlashProgress = 0;
  let slashComboIndex = 0;
  let muzzleFlashActive = false;
  let lookAtCamera = false;

  switch (kind) {
    case 'walk': {
      const cycle = Math.sin(timeSec * 8.5);
      deltaY = Math.abs(Math.sin(pRaw * Math.PI * Math.max(2, Math.round(durationSec * 3)))) * 0.07;
      leftLegX = cycle * 0.58;
      rightLegX = -cycle * 0.58;
      leftArmX = -cycle * 0.45;
      rightArmX = cycle * 0.45;
      torsoPitch = 0.06;
      break;
    }
    case 'run': {
      const cycle = Math.sin(timeSec * 14);
      deltaY = Math.abs(Math.sin(pRaw * Math.PI * Math.max(3, Math.round(durationSec * 4.5)))) * 0.14;
      leftLegX = cycle * 0.92;
      rightLegX = -cycle * 0.92;
      leftArmX = -cycle * 0.85;
      rightArmX = cycle * 0.85;
      torsoPitch = 0.2;
      break;
    }
    case 'dash': {
      const burst = Math.sin(pRaw * Math.PI);
      deltaY = burst * 0.18;
      torsoPitch = 0.42 * burst;
      leftArmX = 0.85 * burst;
      rightArmX = 0.85 * burst;
      leftLegX = -0.55 * burst;
      rightLegX = 0.65 * burst;
      break;
    }
    case 'dodge-left': {
      const burst = Math.sin(pRaw * Math.PI);
      deltaY = burst * 0.24;
      torsoRoll = 0.34 * burst;
      leftArmX = -0.5 * burst;
      rightArmX = -0.5 * burst;
      break;
    }
    case 'dodge-right': {
      const burst = Math.sin(pRaw * Math.PI);
      deltaY = burst * 0.24;
      torsoRoll = -0.34 * burst;
      leftArmX = -0.5 * burst;
      rightArmX = -0.5 * burst;
      break;
    }
    case 'jump': {
      const lift = Math.sin(pRaw * Math.PI);
      deltaY = lift * 1.15;
      leftArmX = -1.2 * lift;
      rightArmX = -1.2 * lift;
      leftArmZ = 0.35 * lift;
      rightArmZ = -0.35 * lift;
      leftLegX = 0.38 * lift;
      rightLegX = -0.32 * lift;
      break;
    }
    case 'double-jump': {
      const apex =
        pRaw < 0.5
          ? Math.sin(pRaw * 2 * Math.PI) * 0.95
          : Math.sin((pRaw - 0.5) * 2 * Math.PI) * 1.35 + 0.35;
      deltaY = Math.max(0, apex);
      leftArmX = -1.25;
      rightArmX = -1.25;
      if (pRaw > 0.42) torsoPitch = (pRaw - 0.42) * 3.6 * Math.PI;
      break;
    }
    case 'swing':
    case 'spin-attack': {
      const w = pRaw < 0.25 ? applyEasing(pRaw / 0.25, 'ease-out') : 1;
      const s = pRaw >= 0.25 ? applyEasing((pRaw - 0.25) / 0.47, 'ease-in-out') : 0;
      const r = pRaw > 0.72 ? applyEasing((pRaw - 0.72) / 0.28, 'ease-out') : 0;
      rightArmX = (-2.1 * w + 2.65 * s) * (1 - r * 0.85);
      rightArmY = (-0.4 + 1.2 * s) * (1 - r);
      rightArmZ = (-0.45 + 0.7 * s) * (1 - r);
      leftArmX = -0.35 * (1 - r);
      torsoPitch = 0.2 * s * (1 - r);
      swordSlashActive = pRaw >= 0.22 && pRaw <= 0.78;
      swordSlashProgress = Math.max(0, Math.min(1, (pRaw - 0.22) / 0.56));
      break;
    }
    case 'combo-slash-3': {
      const seg = pRaw * 3;
      slashComboIndex = Math.min(2, Math.floor(seg));
      const lp = seg - slashComboIndex;
      const sw = Math.sin(lp * Math.PI);
      if (slashComboIndex === 0) {
        rightArmX = -1.7 + lp * 2.5;
        rightArmZ = -0.6 + lp * 1.1;
        torsoPitch = 0.14 * sw;
      } else if (slashComboIndex === 1) {
        rightArmX = 0.6 - lp * 2.4;
        rightArmY = 0.8 - lp * 1.6;
        torsoRoll = 0.2 * sw;
      } else {
        rightArmX = -2.5 + lp * 3.1;
        deltaY = Math.sin(lp * Math.PI) * 0.45;
        torsoPitch = 0.28 * sw;
      }
      leftArmX = -0.55;
      swordSlashActive = lp >= 0.15 && lp <= 0.85;
      swordSlashProgress = Math.max(0, Math.min(1, (lp - 0.15) / 0.7));
      break;
    }
    case 'aim-weapon': {
      rightArmX = -1.48;
      rightArmY = 0.18;
      leftArmX = -1.35;
      leftArmY = -0.45;
      torsoPitch = 0.08;
      headPitch = 0.04;
      break;
    }
    case 'shoot': {
      const recoil = pRaw < 0.35 ? Math.sin((pRaw / 0.35) * Math.PI) : 0;
      rightArmX = -1.52 - recoil * 0.28;
      rightArmY = 0.12;
      leftArmX = -1.38 - recoil * 0.2;
      leftArmY = -0.42;
      torsoPitch = -recoil * 0.14;
      muzzleFlashActive = pRaw >= 0.08 && pRaw <= 0.32;
      break;
    }
    case 'block': {
      rightArmX = -1.05;
      rightArmY = 0.75;
      rightArmZ = 0.35;
      leftArmX = -0.9;
      leftArmY = -0.55;
      leftArmZ = -0.25;
      torsoPitch = 0.12;
      break;
    }
    case 'take-hit': {
      const snap = Math.sin(pRaw * Math.PI);
      torsoPitch = -0.48 * snap;
      headPitch = -0.35 * snap;
      leftArmX = -0.6 * snap;
      rightArmX = -0.4 * snap;
      leftArmZ = 0.4 * snap;
      rightArmZ = -0.4 * snap;
      break;
    }
    case 'knockback': {
      const arc = Math.sin(pRaw * Math.PI);
      deltaY = arc * 0.85;
      torsoPitch = -0.65 * arc;
      leftArmX = -1.5 * arc;
      rightArmX = -1.5 * arc;
      leftLegX = -0.5 * arc;
      rightLegX = 0.4 * arc;
      break;
    }
    case 'fall-down': {
      const drop = Math.min(1, applyEasing(pRaw / 0.45, 'ease-in'));
      deltaY = -0.82 * drop;
      torsoPitch = 1.38 * drop;
      headPitch = -0.35 * drop;
      leftArmX = -0.6 * drop;
      rightArmX = -0.4 * drop;
      leftLegX = 0.25 * drop;
      rightLegX = -0.18 * drop;
      break;
    }
    case 'kneel': {
      const down = Math.min(1, pRaw * 3);
      deltaY = -0.36 * down;
      torsoPitch = 0.15 * down;
      leftLegX = -1.1 * down;
      rightLegX = 0.75 * down;
      rightArmX = -1.25 * down;
      leftArmX = -0.95 * down;
      break;
    }
    case 'crouch': {
      deltaY = -0.24 * Math.min(1, pRaw * 4);
      torsoPitch = 0.34;
      leftLegX = -0.45;
      rightLegX = 0.35;
      leftArmX = -0.32;
      rightArmX = -0.28;
      break;
    }
    case 'sit': {
      deltaY = -0.44 * Math.min(1, pRaw * 4);
      leftLegX = -1.35;
      rightLegX = -1.35;
      leftArmX = -0.2;
      rightArmX = -0.2;
      break;
    }
    case 'wave': {
      rightArmX = -2.45;
      rightArmZ = -0.45 + Math.sin(pRaw * Math.PI * 6) * 0.38;
      headPitch = -0.08;
      torsoRoll = 0.06;
      break;
    }
    case 'cheer': {
      deltaY = Math.abs(Math.sin(pRaw * Math.PI * 4)) * 0.22;
      leftArmX = -2.75 + Math.sin(pRaw * Math.PI * 8) * 0.22;
      rightArmX = -2.75 - Math.sin(pRaw * Math.PI * 8) * 0.22;
      leftArmZ = 0.25;
      rightArmZ = -0.25;
      headPitch = -0.14;
      break;
    }
    case 'cast-portal': {
      const surge = Math.sin(pRaw * Math.PI * 3) * 0.15;
      leftArmX = -2.05 + surge;
      rightArmX = -2.05 - surge;
      leftArmZ = 0.45;
      rightArmZ = -0.45;
      torsoPitch = -0.12;
      headPitch = -0.22;
      break;
    }
    case 'look-camera': {
      lookAtCamera = true;
      break;
    }
    default: {
      break;
    }
  }

  return {
    deltaY,
    headYawOffset,
    headPitch,
    torsoPitch,
    torsoRoll,
    leftArmX,
    leftArmY,
    leftArmZ,
    rightArmX,
    rightArmY,
    rightArmZ,
    leftLegX,
    rightLegX,
    swordSlashActive,
    swordSlashProgress,
    slashComboIndex,
    muzzleFlashActive,
    lookAtCamera,
  };
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates cumulative world movement + cross-fade blended articulated bone pose for any actor at `timeSec`.
 */
export function evaluateActorPoseAtTime(
  actorName: string,
  allActions: ActorActionClip[],
  timeSec: number,
  worldHeadingYawRad = 0
): ActorPoseFrame {
  const actorActions = allActions
    .filter((a) => a.actorName.toLowerCase() === actorName.toLowerCase())
    .sort((a, b) => a.startSec - b.startSec);

  let curX = 0;
  let curZ = 0;
  let curYaw = 0;

  let activeClip: ActorActionClip | null = null;
  let prevClip: ActorActionClip | null = null;
  let lastFinishedClip: ActorActionClip | null = null;

  for (const clip of actorActions) {
    if (timeSec < clip.startSec) break;
    const rawP = Math.max(0, Math.min(1, (timeSec - clip.startSec) / Math.max(0.001, clip.durationSec)));
    const easeP = applyEasing(rawP, clip.easing || 'ease-in-out');

    if (clip.distance !== 0) {
      const totalYaw = worldHeadingYawRad + curYaw;
      const forwardX = Math.sin(totalYaw);
      const forwardZ = Math.cos(totalYaw);
      const rightX = Math.cos(totalYaw);
      const rightZ = -Math.sin(totalYaw);
      const d = clip.distance * (rawP < 1 ? easeP : 1);
      curX += (forwardX * clip.moveDirZ + rightX * clip.moveDirX) * d;
      curZ += (forwardZ * clip.moveDirZ + rightZ * clip.moveDirX) * d;
    }

    if (clip.turnDeg !== 0) {
      curYaw += ((clip.turnDeg * Math.PI) / 180) * (rawP < 1 ? easeP : 1);
    }

    if (timeSec >= clip.startSec && timeSec <= clip.endSec) {
      prevClip = lastFinishedClip;
      activeClip = clip;
    } else if (timeSec > clip.endSec) {
      lastFinishedClip = clip;
    }
  }

  // Handle 'hold-pose': freeze the previous clip's final pose cleanly
  let effectiveClip = activeClip;
  let pRaw = 0;
  if (activeClip) {
    if (activeClip.kind === 'hold-pose' && lastFinishedClip) {
      effectiveClip = lastFinishedClip;
      pRaw = 1;
    } else {
      pRaw = Math.max(
        0,
        Math.min(1, (timeSec - activeClip.startSec) / Math.max(0.001, activeClip.durationSec))
      );
    }
  }

  const baseEval = effectiveClip
    ? evaluateSingleClipPose(
        effectiveClip.kind,
        pRaw,
        effectiveClip.easing || 'ease-in-out',
        timeSec,
        effectiveClip.durationSec
      )
    : evaluateSingleClipPose('idle', 0, 'linear', timeSec, 1);

  // Smooth cross-fade blend from previous clip's exit pose into new clip's entry pose
  if (activeClip && prevClip && activeClip.kind !== 'hold-pose') {
    const blendWindow = Math.min(activeClip.blendSec ?? 0.22, activeClip.durationSec * 0.45);
    const elapsedInClip = timeSec - activeClip.startSec;
    if (blendWindow > 0.02 && elapsedInClip < blendWindow) {
      const w = applyEasing(elapsedInClip / blendWindow, 'ease-in-out');
      const prevEval = evaluateSingleClipPose(
        prevClip.kind,
        1,
        prevClip.easing || 'ease-in-out',
        prevClip.endSec,
        prevClip.durationSec
      );
      baseEval.deltaY = lerpNum(prevEval.deltaY, baseEval.deltaY, w);
      baseEval.headYawOffset = lerpNum(prevEval.headYawOffset, baseEval.headYawOffset, w);
      baseEval.headPitch = lerpNum(prevEval.headPitch, baseEval.headPitch, w);
      baseEval.torsoPitch = lerpNum(prevEval.torsoPitch, baseEval.torsoPitch, w);
      baseEval.torsoRoll = lerpNum(prevEval.torsoRoll, baseEval.torsoRoll, w);
      baseEval.leftArmX = lerpNum(prevEval.leftArmX, baseEval.leftArmX, w);
      baseEval.leftArmY = lerpNum(prevEval.leftArmY, baseEval.leftArmY, w);
      baseEval.leftArmZ = lerpNum(prevEval.leftArmZ, baseEval.leftArmZ, w);
      baseEval.rightArmX = lerpNum(prevEval.rightArmX, baseEval.rightArmX, w);
      baseEval.rightArmY = lerpNum(prevEval.rightArmY, baseEval.rightArmY, w);
      baseEval.rightArmZ = lerpNum(prevEval.rightArmZ, baseEval.rightArmZ, w);
      baseEval.leftLegX = lerpNum(prevEval.leftLegX, baseEval.leftLegX, w);
      baseEval.rightLegX = lerpNum(prevEval.rightLegX, baseEval.rightLegX, w);
    }
  }

  return {
    offsetX: curX,
    offsetY: baseEval.deltaY,
    offsetZ: curZ,
    yawOffsetRad: curYaw,
    activeKind: activeClip?.kind || 'idle',
    actionProgress: pRaw,
    headYawOffset: baseEval.headYawOffset,
    headPitch: baseEval.headPitch,
    torsoPitch: baseEval.torsoPitch,
    torsoRoll: baseEval.torsoRoll,
    leftArmX: baseEval.leftArmX,
    leftArmY: baseEval.leftArmY,
    leftArmZ: baseEval.leftArmZ,
    rightArmX: baseEval.rightArmX,
    rightArmY: baseEval.rightArmY,
    rightArmZ: baseEval.rightArmZ,
    leftLegX: baseEval.leftLegX,
    rightLegX: baseEval.rightLegX,
    swordSlashActive: baseEval.swordSlashActive,
    swordSlashProgress: baseEval.swordSlashProgress,
    slashComboIndex: baseEval.slashComboIndex,
    muzzleFlashActive: baseEval.muzzleFlashActive,
    lookAtCamera: baseEval.lookAtCamera,
  };
}
