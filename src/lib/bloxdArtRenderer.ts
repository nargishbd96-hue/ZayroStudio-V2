import {
  BloxdCharacterConfig,
  BloxdEyeStyle,
  BloxdMouthStyle,
  BloxdPose,
  PfpTemplateId,
  StickerTemplateInfo,
  UNIQUE_STICKER_DESIGNS,
} from './bloxdCharacter';

export type PfpFrameShape = 'square' | 'rounded' | 'circle' | 'hex';
export type StickerOutlineStyle = 'white' | 'neon' | 'gold' | 'holo';

export interface PfpRenderOptions {
  template: PfpTemplateId;
  frameShape: PfpFrameShape;
  auraColor: string;
  topTag: string;
  bottomName: string;
  pose: BloxdPose;
  snapshotImg?: HTMLImageElement | null;
  officialSkinImg?: HTMLImageElement | null;
  zoom?: number;
}

export interface NametagRenderOptions {
  playerName: string;
  clanTag: string;
  rankId:
    | 'none'
    | 'youtuber'
    | 'super'
    | 'creator'
    | 'developer'
    | 'owner'
    | 'vip'
    | 'mvp';
  nameColorMode: 'white' | 'emerald' | 'aqua' | 'gold' | 'crimson' | 'violet' | 'rainbow';
  backdrop: 'skywars' | 'nether' | 'lush' | 'void' | 'transparent';
  showHearts: boolean;
  heartsCount: number;
  showShadowBox: boolean;
  fontScale: number;
  officialSkinImg?: HTMLImageElement | null;
}

export const NAMETAG_RANKS: Record<
  NametagRenderOptions['rankId'],
  { label: string; bg: string; fg: string; border: string; icon: string }
> = {
  none: { label: '', bg: '', fg: '#ffffff', border: '', icon: '' },
  youtuber: { label: 'YouTuber', bg: '#dc2626', fg: '#ffffff', border: '#fca5a5', icon: '▶' },
  super: { label: 'Super', bg: '#0284c7', fg: '#ffffff', border: '#7dd3fc', icon: '★' },
  creator: { label: 'Creator', bg: '#7c3aed', fg: '#ffffff', border: '#ddd6fe', icon: '✦' },
  developer: { label: 'Dev', bg: '#059669', fg: '#ffffff', border: '#6ee7b7', icon: '⚙' },
  owner: { label: 'Owner', bg: '#d97706', fg: '#ffffff', border: '#fde68a', icon: '♛' },
  vip: { label: 'VIP', bg: '#eab308', fg: '#0f172a', border: '#fef08a', icon: '◆' },
  mvp: { label: 'MVP++', bg: '#db2777', fg: '#ffffff', border: '#fbcfe8', icon: '⚡' },
};

function clipShape(ctx: CanvasRenderingContext2D, size: number, shape: PfpFrameShape) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  } else if (shape === 'rounded') {
    const r = size * 0.14;
    ctx.roundRect(4, 4, size - 8, size - 8, r);
  } else if (shape === 'hex') {
    const cx = size / 2;
    const cy = size / 2;
    const rad = size * 0.48;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + rad * Math.cos(a);
      const py = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.rect(0, 0, size, size);
  }
  ctx.clip();
}

function drawPolygonBorder(
  ctx: CanvasRenderingContext2D,
  size: number,
  shape: PfpFrameShape,
  stroke: string | CanvasGradient,
  lineWidth: number
) {
  ctx.save();
  ctx.beginPath();
  const inset = lineWidth / 2 + 2;
  if (shape === 'circle') {
    ctx.arc(size / 2, size / 2, size / 2 - inset, 0, Math.PI * 2);
  } else if (shape === 'rounded') {
    ctx.roundRect(inset, inset, size - inset * 2, size - inset * 2, size * 0.14);
  } else if (shape === 'hex') {
    const cx = size / 2;
    const cy = size / 2;
    const rad = size * 0.48 - inset * 0.5;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + rad * Math.cos(a);
      const py = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.rect(inset, inset, size - inset * 2, size - inset * 2);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp stylized 2.5D Bloxd character (head, torso, arms, hats, gear, expressions)
 * centered around (cx, cy) at given scale.
 */
export function drawStylizedBloxdCharacter(
  ctx: CanvasRenderingContext2D,
  config: BloxdCharacterConfig,
  cx: number,
  cy: number,
  scale: number,
  options?: {
    pose?: BloxdPose;
    overrideEye?: BloxdEyeStyle;
    overrideMouth?: BloxdMouthStyle;
    moodEffect?: StickerTemplateInfo['id'];
    outlineColor?: string;
    outlineWidth?: number;
    officialSkinImg?: HTMLImageElement | null;
  }
) {
  const pose = options?.pose || 'idle';
  const eyeStyle = options?.overrideEye || config.eyeStyle;
  const mouthStyle = options?.overrideMouth || config.mouthStyle;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (pose === 'dab') ctx.rotate(-0.08);
  if (pose === 'sprint') ctx.rotate(0.06);

  if (options?.outlineColor && options.outlineWidth) {
    ctx.shadowColor = options.outlineColor;
    ctx.shadowBlur = options.outlineWidth;
  }

  const officialImg =
    config.useOfficialSkin && options?.officialSkinImg && options.officialSkinImg.width >= 64
      ? options.officialSkinImg
      : null;

  if (officialImg) {
    const prevSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Legs & Shoes (below torso)
    ctx.drawImage(officialImg, 4, 41, 4, 6, -42, 114, 38, 44);
    ctx.drawImage(officialImg, 4, 51, 4, 3, -42, 154, 38, 22);
    ctx.drawImage(officialImg, 4, 58, 4, 5, -42, 172, 38, 30);

    ctx.drawImage(officialImg, 4, 41, 4, 6, 4, 114, 38, 44);
    ctx.drawImage(officialImg, 4, 51, 4, 3, 4, 154, 38, 22);
    ctx.drawImage(officialImg, 4, 58, 4, 5, 4, 172, 38, 30);

    // Torso Front + Belt
    ctx.drawImage(officialImg, 5, 22, 8, 11, -46, 24, 92, 94);
    ctx.drawImage(officialImg, 41, 13, 8, 3, -48, 92, 96, 26);

    const drawOfficialArm = (ax: number, ay: number, angle: number, uBase: number) => {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.drawImage(officialImg, uBase, 41, 4, 6, -15, 0, 30, 44);
      ctx.drawImage(officialImg, uBase, 51, 4, 3, -15, 42, 30, 22);
      ctx.drawImage(officialImg, uBase, 58, 4, 4, -15, 62, 30, 28);
      ctx.restore();
    };

    if (pose === 'victory') {
      drawOfficialArm(-58, 34, -2.55, 20);
      drawOfficialArm(58, 34, 2.55, 52);
    } else if (pose === 'wave') {
      drawOfficialArm(-58, 34, 0.18, 20);
      drawOfficialArm(58, 34, 2.35, 52);
    } else if (pose === 'dab') {
      drawOfficialArm(-58, 34, -1.9, 20);
      drawOfficialArm(58, 34, -1.35, 52);
    } else if (pose === 'sword-slash') {
      drawOfficialArm(-58, 34, 0.35, 20);
      drawOfficialArm(58, 34, 1.35, 52);
    } else {
      drawOfficialArm(-58, 34, 0.14, 20);
      drawOfficialArm(58, 34, -0.14, 52);
    }

    // Head Side Depth + Official Face (9,9,9,9) + Eyes + Eyebrows + Hair/Bangs Overlay (37,21,9,15)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(46, -78, 12, 98);
    ctx.drawImage(officialImg, 9, 9, 9, 9, -52, -82, 100, 100);

    // Right Eye (mirrored horizontally from u:47..63, v:1..13) & Left Eye
    ctx.save();
    ctx.translate(-27, -34);
    ctx.scale(-1, 1);
    ctx.drawImage(officialImg, 47, 1, 16, 12, -22, -16, 44, 33);
    ctx.restore();
    ctx.drawImage(officialImg, 47, 1, 16, 12, 3, -50, 44, 33);

    // Right Eyebrow (mirrored u:28..46, v:0..3) & Left Eyebrow (u:28..46, v:4..7)
    ctx.save();
    ctx.translate(-27, -54);
    ctx.scale(-1, 1);
    ctx.drawImage(officialImg, 28, 0, 18, 3, -25, -4, 50, 9);
    ctx.restore();
    ctx.drawImage(officialImg, 28, 4, 18, 3, -2, -58, 50, 9);

    // Hair / Hat Band 2D Overlay
    ctx.drawImage(officialImg, 37, 21, 9, 15, -55, -86, 106, 166);
    ctx.strokeStyle = 'rgba(15,23,42,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-52, -82, 100, 100);

    // Optional sticker mood overlays on top of real Bloxd head
    const mood = options?.moodEffect;
    if (mood === 'crying-rip') {
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(-34, -18, 12, 42);
      ctx.fillRect(16, -18, 12, 42);
    } else if (mood === 'rage-fire') {
      ctx.fillStyle = 'rgba(239,68,68,0.45)';
      ctx.fillRect(-46, -20, 18, 10);
      ctx.fillRect(24, -20, 18, 10);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, -72);
      ctx.lineTo(32, -62);
      ctx.moveTo(36, -74);
      ctx.lineTo(26, -64);
      ctx.stroke();
    } else if (mood === 'love-uwu') {
      ctx.fillStyle = 'rgba(244,114,182,0.55)';
      ctx.fillRect(-46, -20, 18, 10);
      ctx.fillRect(24, -20, 18, 10);
    }

    ctx.imageSmoothingEnabled = prevSmoothing;
    ctx.restore();
    return;
  }

  // Back gear behind body
  if (config.backGear === 'emerald-cape') {
    ctx.fillStyle = config.shirtColor;
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-48, 25);
    ctx.lineTo(48, 25);
    ctx.lineTo(62, 135);
    ctx.lineTo(-62, 135);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (config.backGear === 'void-wings') {
    ctx.fillStyle = config.accentColor;
    ctx.globalAlpha = 0.85;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(dir * 32, 35);
      ctx.lineTo(dir * 118, -12);
      ctx.lineTo(dir * 102, 72);
      ctx.lineTo(dir * 36, 75);
      ctx.closePath();
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  } else if (config.backGear === 'back-sword') {
    ctx.save();
    ctx.translate(38, 12);
    ctx.rotate(0.65);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, -75, 14, 95);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-20, 14, 40, 10);
    ctx.restore();
  }

  // Torso
  ctx.fillStyle = config.shirtColor;
  ctx.fillRect(-46, 26, 92, 92);
  ctx.fillStyle = config.accentColor;
  ctx.fillRect(-46, 104, 92, 14);
  ctx.fillRect(-16, 48, 32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, 58, 12, 12);

  // Arms based on pose
  const drawArm = (ax: number, ay: number, angle: number) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = config.shirtColor;
    ctx.fillRect(-14, 0, 28, 56);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-14, 46, 28, 10);
    ctx.fillStyle = config.skinTone;
    ctx.fillRect(-14, 56, 28, 28);
    ctx.restore();
  };

  if (pose === 'victory') {
    drawArm(-56, 36, -2.55);
    drawArm(56, 36, 2.55);
  } else if (pose === 'wave') {
    drawArm(-56, 36, 0.18);
    drawArm(56, 36, 2.35);
  } else if (pose === 'dab') {
    drawArm(-56, 36, -1.9);
    drawArm(56, 36, -1.35);
  } else if (pose === 'sword-slash') {
    drawArm(-56, 36, 0.35);
    drawArm(56, 36, 1.35);
  } else {
    drawArm(-56, 36, 0.14);
    drawArm(56, 36, -0.14);
  }

  // Held weapon overlay in right hand
  if (config.heldItem === 'diamond-sword') {
    ctx.save();
    const wx = pose === 'victory' ? 84 : pose === 'sword-slash' ? 112 : 68;
    const wy = pose === 'victory' ? -30 : pose === 'sword-slash' ? 28 : 82;
    ctx.translate(wx, wy);
    ctx.rotate(pose === 'sword-slash' ? 0.85 : -0.45);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-5, 0, 10, 26);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-18, -8, 36, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, -86, 14, 78);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(-7, -86, 5, 78);
    ctx.restore();
  } else if (config.heldItem === 'emerald-pickaxe') {
    ctx.save();
    ctx.translate(72, 74);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-4, -55, 8, 75);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-34, -64, 68, 12);
    ctx.restore();
  } else if (config.heldItem === 'void-orb') {
    ctx.save();
    ctx.translate(74, 64);
    const orbGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.5, config.accentColor);
    orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Neck shadow + Head Box
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-20, 22, 40, 10);

  // Side 3D bevel edge on head for depth
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(46, -78, 12, 98);
  ctx.fillStyle = config.skinTone;
  ctx.fillRect(-52, -82, 100, 100);
  // Subtle pixel border around head
  ctx.strokeStyle = 'rgba(15,23,42,0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-52, -82, 100, 100);

  // Hair on head
  ctx.fillStyle = config.hairColor;
  if (config.hairStyle === 'spiky') {
    ctx.fillRect(-54, -92, 104, 28);
    ctx.fillRect(-54, -64, 16, 22);
    ctx.fillRect(34, -64, 16, 22);
    ctx.fillRect(-24, -104, 24, 14);
    ctx.fillRect(10, -102, 22, 12);
  } else if (config.hairStyle === 'swoosh') {
    ctx.fillRect(-54, -90, 104, 26);
    ctx.fillRect(-54, -64, 36, 18);
    ctx.fillRect(-54, -46, 18, 14);
  } else if (config.hairStyle === 'hood') {
    ctx.fillStyle = config.shirtColor;
    ctx.fillRect(-58, -88, 114, 24);
    ctx.fillRect(-58, -88, 14, 108);
    ctx.fillRect(42, -88, 16, 108);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-44, -68, 86, 6);
  } else {
    ctx.fillRect(-52, -86, 100, 24);
  }

  // Eyes
  if (eyeStyle === 'neon-visor') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-44, -42, 84, 24);
    ctx.fillStyle = config.eyeColor;
    ctx.fillRect(-38, -36, 72, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-30, -34, 20, 4);
  } else if (eyeStyle === 'wink') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-38, -38, 22, 18);
    ctx.fillStyle = config.eyeColor;
    ctx.fillRect(-30, -38, 14, 18);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-25, -33, 7, 9);
    // wink
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(12, -31, 22, 6);
  } else if (eyeStyle === 'anime') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-38, -42, 24, 24);
    ctx.fillRect(10, -42, 24, 24);
    ctx.fillStyle = config.eyeColor;
    ctx.fillRect(-34, -39, 18, 20);
    ctx.fillRect(12, -39, 18, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-32, -37, 7, 7);
    ctx.fillRect(14, -37, 7, 7);
  } else if (eyeStyle === 'cyber-glow') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-38, -38, 24, 16);
    ctx.fillRect(10, -38, 24, 16);
    ctx.fillStyle = config.eyeColor;
    ctx.fillRect(-35, -35, 18, 10);
    ctx.fillRect(13, -35, 18, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-32, -33, 6, 4);
    ctx.fillRect(16, -33, 6, 4);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-38, -38, 22, 18);
    ctx.fillRect(12, -38, 22, 18);
    ctx.fillStyle = config.eyeColor;
    ctx.fillRect(-30, -38, 14, 18);
    ctx.fillRect(12, -38, 14, 18);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-26, -33, 7, 9);
    ctx.fillRect(16, -33, 7, 9);
    if (eyeStyle === 'determined') {
      ctx.fillStyle = config.hairColor;
      ctx.fillRect(-40, -45, 26, 6);
      ctx.fillRect(10, -45, 26, 6);
    }
  }

  // Mouth
  if (mouthStyle === 'hype' || mouthStyle === 'smile') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(-18, -6, 32, mouthStyle === 'hype' ? 16 : 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14, -6, 24, 5);
  } else if (mouthStyle === 'smirk') {
    ctx.fillStyle = '#5c2b1c';
    ctx.fillRect(-14, -2, 22, 6);
    ctx.fillRect(4, -7, 10, 6);
  } else if (mouthStyle === 'angry') {
    ctx.fillStyle = '#5c2b1c';
    ctx.fillRect(-18, -2, 32, 6);
    ctx.fillRect(-18, -6, 8, 5);
    ctx.fillRect(6, -6, 8, 5);
  } else if (mouthStyle === 'o-shock') {
    ctx.fillStyle = '#3b150e';
    ctx.fillRect(-12, -8, 20, 20);
  } else {
    ctx.fillStyle = '#5c2b1c';
    ctx.fillRect(-14, -2, 24, 6);
  }

  // Hats
  if (config.hat === 'emerald-crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-52, -108, 100, 18);
    ctx.fillRect(-52, -124, 18, 18);
    ctx.fillRect(-10, -130, 18, 24);
    ctx.fillRect(30, -124, 18, 18);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-8, -104, 14, 10);
  } else if (config.hat === 'neon-headphones') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-60, -96, 116, 12);
    ctx.fillRect(-68, -54, 18, 48);
    ctx.fillRect(46, -54, 18, 48);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-65, -44, 10, 28);
    ctx.fillRect(51, -44, 10, 28);
  } else if (config.hat === 'dragon-horns') {
    ctx.fillStyle = '#1e1b4b';
    [-1, 1].forEach((d) => {
      ctx.beginPath();
      ctx.moveTo(d * 26 - 10, -88);
      ctx.lineTo(d * 48, -134);
      ctx.lineTo(d * 38 + 12, -88);
      ctx.closePath();
      ctx.fill();
    });
  } else if (config.hat === 'wizard-hat') {
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-74, -92, 144, 12);
    ctx.fillStyle = config.shirtColor;
    ctx.beginPath();
    ctx.moveTo(-42, -92);
    ctx.lineTo(4, -158);
    ctx.lineTo(38, -92);
    ctx.closePath();
    ctx.fill();
  } else if (config.hat === 'cap') {
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-56, -104, 108, 22);
    ctx.fillStyle = config.shirtColor;
    ctx.fillRect(-54, -84, 130, 10);
  }

  // Sticker Mood Overlays (Tears, Blush, Anger Vein, Zzz, Hearts)
  const mood = options?.moodEffect;
  if (mood === 'crying-rip') {
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(-34, -18, 12, 42);
    ctx.fillRect(16, -18, 12, 42);
  } else if (mood === 'rage-fire') {
    // Anime anger mark + blush
    ctx.fillStyle = 'rgba(239,68,68,0.45)';
    ctx.fillRect(-46, -20, 18, 10);
    ctx.fillRect(24, -20, 18, 10);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(22, -72);
    ctx.lineTo(32, -62);
    ctx.moveTo(36, -74);
    ctx.lineTo(26, -64);
    ctx.stroke();
  } else if (mood === 'love-uwu') {
    ctx.fillStyle = 'rgba(244,114,182,0.55)';
    ctx.fillRect(-46, -20, 18, 10);
    ctx.fillRect(24, -20, 18, 10);
  }

  ctx.restore();
}

/**
 * Renders 512x512 HD PFP across 10 unique templates.
 */
export function renderPfpCanvas(
  canvas: HTMLCanvasElement,
  config: BloxdCharacterConfig,
  opts: PfpRenderOptions
) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  clipShape(ctx, size, opts.frameShape);

  const aura = opts.auraColor || '#10b981';

  // Unique Background Art per Template
  if (opts.template === 'cyber-glitch') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#090919');
    g.addColorStop(1, '#1e0b36');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Diagonal neon shards
    ctx.fillStyle = 'rgba(6,182,212,0.22)';
    for (let i = -2; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 90, 0);
      ctx.lineTo(i * 90 + 48, 0);
      ctx.lineTo(i * 90 - 110, size);
      ctx.lineTo(i * 90 - 158, size);
      ctx.closePath();
      ctx.fill();
    }
    // Glitch horizontal slices
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(24, 96, 110, 6);
    ctx.fillRect(size - 160, 180, 130, 5);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(40, 340, 140, 6);
  } else if (opts.template === 'emerald-sovereign') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    g.addColorStop(0, '#065f46');
    g.addColorStop(0.55, '#072226');
    g.addColorStop(1, '#040a0e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Pixel crystal grid
    ctx.strokeStyle = 'rgba(16,185,129,0.25)';
    ctx.lineWidth = 2;
    for (let s = 120; s <= 420; s += 80) {
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
  } else if (opts.template === 'nether-vortex') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.65);
    g.addColorStop(0, '#c084fc');
    g.addColorStop(0.35, '#6b21a8');
    g.addColorStop(0.75, '#1e0b2b');
    g.addColorStop(1, '#09030f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let r = 60; r <= 240; r += 36) {
      ctx.strokeStyle = r % 72 === 0 ? 'rgba(249,115,22,0.5)' : 'rgba(192,132,252,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (opts.template === 'anime-manga') {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(0, 0, size, size);
    // Radiating speed lines
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 36; i++) {
      const a = (Math.PI * 2 * i) / 36;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(a) * 105, size / 2 + Math.sin(a) * 105);
      ctx.lineTo(size / 2 + Math.cos(a - 0.04) * 380, size / 2 + Math.sin(a - 0.04) * 380);
      ctx.lineTo(size / 2 + Math.cos(a + 0.04) * 380, size / 2 + Math.sin(a + 0.04) * 380);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 145, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.template === 'pixel-card') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.5, '#1e1b4b');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Foil bands
    const holo = ctx.createLinearGradient(0, 0, size, size);
    holo.addColorStop(0, 'rgba(56,189,248,0.22)');
    holo.addColorStop(0.5, 'rgba(244,114,182,0.22)');
    holo.addColorStop(1, 'rgba(16,185,129,0.22)');
    ctx.fillStyle = holo;
    ctx.fillRect(28, 28, size - 56, size - 56);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, size - 56, size - 56);
    // Rating stars
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('★★★★★', 46, 62);
  } else if (opts.template === 'vapor-sunset') {
    const sky = ctx.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#1e0b36');
    sky.addColorStop(0.58, '#9d174d');
    sky.addColorStop(1, '#0f0720');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, size, size);
    // Striped Sun
    const sunGrad = ctx.createLinearGradient(0, 60, 0, 320);
    sunGrad.addColorStop(0, '#fde047');
    sunGrad.addColorStop(1, '#f43f5e');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(size / 2, 220, 145, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b0764';
    for (let y = 215; y < 365; y += 26) {
      ctx.fillRect(size / 2 - 150, y, 300, 9);
    }
    // Grid floor
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    for (let gx = -300; gx <= 800; gx += 75) {
      ctx.beginPath();
      ctx.moveTo(size / 2, 330);
      ctx.lineTo(gx, size);
      ctx.stroke();
    }
  } else if (opts.template === 'void-eclipse') {
    ctx.fillStyle = '#05050b';
    ctx.fillRect(0, 0, size, size);
    // Star dots
    ctx.fillStyle = '#e2e8f0';
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 97) % (size - 40)) + 20;
      const sy = ((i * 173) % (size - 40)) + 20;
      ctx.fillRect(sx, sy, (i % 3) + 1.5, (i % 3) + 1.5);
    }
    // Glowing eclipse ring
    ctx.save();
    ctx.shadowColor = aura;
    ctx.shadowBlur = 35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 12, 162, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (opts.template === 'frost-hex') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    g.addColorStop(0, '#0ea5e9');
    g.addColorStop(0.6, '#0c4a6e');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(186,230,253,0.45)';
    ctx.lineWidth = 3;
    for (let r = 80; r <= 230; r += 50) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = size / 2 + r * Math.cos(a);
        const py = size / 2 + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (opts.template === 'golden-crest') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.7);
    g.addColorStop(0, '#78350f');
    g.addColorStop(0.6, '#291507');
    g.addColorStop(1, '#0c0805');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 10, 178, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 10, 194, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // graffiti-pop
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(size * 0.28, size * 0.3, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(size * 0.74, size * 0.65, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(size * 0.72, size * 0.25, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  // Aura glow behind character
  const auraGrad = ctx.createRadialGradient(size / 2, size * 0.52, 10, size / 2, size * 0.52, 200);
  auraGrad.addColorStop(0, `${aura}88`);
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, size, size);

  // Character Subject: Either live captured 3D WebGL snapshot OR stylized 2.5D character
  const zoom = opts.zoom ?? 1;
  if (opts.snapshotImg) {
    const imgW = opts.snapshotImg.width || 1;
    const imgH = opts.snapshotImg.height || 1;
    const fit = Math.min((size * 0.94) / imgW, (size * 0.94) / imgH) * zoom;
    const drawW = imgW * fit;
    const drawH = imgH * fit;
    ctx.save();
    ctx.shadowColor = aura;
    ctx.shadowBlur = 18;
    ctx.drawImage(
      opts.snapshotImg,
      (size - drawW) / 2,
      size * 0.53 - drawH / 2,
      drawW,
      drawH
    );
    ctx.restore();
  } else {
    drawStylizedBloxdCharacter(ctx, config, size / 2, size * 0.58, 1.85 * zoom, {
      pose: opts.pose,
      outlineColor: aura,
      outlineWidth: 16,
      officialSkinImg: opts.officialSkinImg,
    });
  }

  // Top Pill Tag
  if (opts.topTag.trim()) {
    ctx.save();
    const label = opts.topTag.trim().toUpperCase().slice(0, 14);
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(9,14,18,0.86)';
    ctx.strokeStyle = aura;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(size / 2 - w / 2, 20, w, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, 35);
    ctx.restore();
  }

  // Bottom Nameplate
  if (opts.bottomName.trim()) {
    ctx.save();
    const nameStr = opts.bottomName.trim().slice(0, 18);
    const barH = 66;
    const grad = ctx.createLinearGradient(0, size - 100, 0, size);
    grad.addColorStop(0, 'rgba(5,9,13,0)');
    grad.addColorStop(0.55, 'rgba(5,9,13,0.88)');
    grad.addColorStop(1, 'rgba(5,9,13,0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, size - 105, size, 105);

    ctx.font = 'bold 28px "Silkscreen", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090e12';
    ctx.fillText(nameStr, size / 2 + 2, size - barH / 2 + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(nameStr, size / 2, size - barH / 2);
    ctx.restore();
  }

  ctx.restore();

  // Outer Frame Accent Border
  drawPolygonBorder(ctx, size, opts.frameShape, aura, 8);
}

/**
 * Renders authentic Bloxd.io floating pixel nametag scene or transparent PNG.
 */
export function renderNametagCanvas(
  canvas: HTMLCanvasElement,
  config: BloxdCharacterConfig,
  opts: NametagRenderOptions
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Backdrop scene
  if (opts.backdrop !== 'transparent') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (opts.backdrop === 'skywars') {
      bgGrad.addColorStop(0, '#0284c7');
      bgGrad.addColorStop(0.65, '#38bdf8');
      bgGrad.addColorStop(1, '#bae6fd');
    } else if (opts.backdrop === 'nether') {
      bgGrad.addColorStop(0, '#2a0808');
      bgGrad.addColorStop(0.6, '#7f1d1d');
      bgGrad.addColorStop(1, '#ea580c');
    } else if (opts.backdrop === 'lush') {
      bgGrad.addColorStop(0, '#052e16');
      bgGrad.addColorStop(0.6, '#065f46');
      bgGrad.addColorStop(1, '#064e3b');
    } else {
      bgGrad.addColorStop(0, '#05080f');
      bgGrad.addColorStop(1, '#111827');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Blocky ground strip at bottom
    ctx.fillStyle = opts.backdrop === 'nether' ? '#450a0a' : '#166534';
    ctx.fillRect(0, h - 54, w, 16);
    ctx.fillStyle = opts.backdrop === 'nether' ? '#292524' : '#78350f';
    ctx.fillRect(0, h - 38, w, 38);

    // Standing character below nametag
    drawStylizedBloxdCharacter(ctx, config, w / 2, h - 102, 0.85, {
      pose: 'idle',
      officialSkinImg: opts.officialSkinImg,
    });
  }

  // Nametag positioning
  const tagCenterY = opts.backdrop === 'transparent' ? h / 2 : h * 0.34;
  const scale = opts.fontScale || 1;
  ctx.save();
  ctx.translate(w / 2, tagCenterY);
  ctx.scale(scale, scale);

  const rank = NAMETAG_RANKS[opts.rankId];
  const clanText = opts.clanTag.trim() ? `[${opts.clanTag.trim().toUpperCase().slice(0, 8)}]` : '';
  const nameText = (opts.playerName.trim() || 'Player').slice(0, 20);

  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  const nameW = ctx.measureText(nameText).width;
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  const clanW = clanText ? ctx.measureText(clanText).width + 10 : 0;
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  const rankBadgeText = rank.label ? `${rank.icon} ${rank.label}` : '';
  const rankW = rankBadgeText ? ctx.measureText(rankBadgeText).width + 22 : 0;

  const padX = 18;
  const gap = 10;
  const totalW =
    padX * 2 +
    (rankW > 0 ? rankW + gap : 0) +
    (clanW > 0 ? clanW + 4 : 0) +
    nameW;
  const boxH = 48;

  if (opts.showShadowBox) {
    ctx.fillStyle = 'rgba(8, 12, 18, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-totalW / 2, -boxH / 2, totalW, boxH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  let curX = -totalW / 2 + padX;
  if (rankW > 0) {
    ctx.fillStyle = rank.bg;
    ctx.beginPath();
    ctx.roundRect(curX, -15, rankW, 30, 6);
    ctx.fill();
    ctx.strokeStyle = rank.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = rank.fg;
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankBadgeText, curX + rankW / 2, 0);
    curX += rankW + gap;
  }

  if (clanW > 0) {
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(clanText, curX, 0);
    curX += clanW + 4;
  }

  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // Pixel drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(nameText, curX + 2, 2);

  if (opts.nameColorMode === 'rainbow') {
    const rb = ctx.createLinearGradient(curX, 0, curX + nameW, 0);
    rb.addColorStop(0, '#f43f5e');
    rb.addColorStop(0.25, '#fbbf24');
    rb.addColorStop(0.5, '#10b981');
    rb.addColorStop(0.75, '#38bdf8');
    rb.addColorStop(1, '#c084fc');
    ctx.fillStyle = rb;
  } else {
    const colorMap: Record<string, string> = {
      white: '#f8fafc',
      emerald: '#34d399',
      aqua: '#38bdf8',
      gold: '#fbbf24',
      crimson: '#f87171',
      violet: '#c084fc',
    };
    ctx.fillStyle = colorMap[opts.nameColorMode] || '#f8fafc';
  }
  ctx.fillText(nameText, curX, 0);

  // Health Hearts bar below nametag
  if (opts.showHearts) {
    const count = Math.max(1, Math.min(10, opts.heartsCount));
    const heartGap = 18;
    const startX = -((count - 1) * heartGap) / 2;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = '#090e12';
      ctx.fillText('♥', startX + i * heartGap + 1, 38);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('♥', startX + i * heartGap, 37);
    }
  }

  ctx.restore();
}

/**
 * Renders an expressive die-cut Bloxd Chat Sticker (transparent PNG ready for Discord/YT).
 */
export function renderStickerCanvas(
  canvas: HTMLCanvasElement,
  config: BloxdCharacterConfig,
  sticker: StickerTemplateInfo,
  options?: {
    customCaption?: string;
    outlineStyle?: StickerOutlineStyle;
    snapshotImg?: HTMLImageElement | null;
    officialSkinImg?: HTMLImageElement | null;
  }
) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const outlineStyle = options?.outlineStyle || 'white';
  const caption = (options?.customCaption ?? sticker.defaultCaption).trim().toUpperCase().slice(0, 14);
  const strokeCol =
    outlineStyle === 'gold'
      ? '#fbbf24'
      : outlineStyle === 'neon'
        ? '#22d3ee'
        : outlineStyle === 'holo'
          ? '#c084fc'
          : '#ffffff';

  // Radial sticker base splash with crisp die-cut outline
  ctx.save();
  ctx.translate(size / 2, size * 0.48);

  // Outer die-cut stroke circle/burst
  ctx.beginPath();
  const points = 16;
  const outerR = size * 0.37;
  const innerR = size * 0.33;
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI * i) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const burstGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, outerR);
  burstGrad.addColorStop(0, sticker.badgeColor);
  burstGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = burstGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(6, size * 0.028);
  ctx.strokeStyle = strokeCol;
  ctx.stroke();
  ctx.restore();

  // Character subject inside sticker
  if (options?.snapshotImg) {
    const imgW = options.snapshotImg.width || 1;
    const imgH = options.snapshotImg.height || 1;
    const fit = Math.min((size * 0.72) / imgW, (size * 0.72) / imgH);
    const drawW = imgW * fit;
    const drawH = imgH * fit;
    ctx.drawImage(
      options.snapshotImg,
      (size - drawW) / 2,
      size * 0.47 - drawH / 2,
      drawW,
      drawH
    );
  } else {
    drawStylizedBloxdCharacter(ctx, config, size / 2, size * 0.5, size / 360, {
      pose: sticker.pose,
      overrideEye: sticker.overrideEye,
      overrideMouth: sticker.overrideMouth,
      moodEffect: sticker.id,
      outlineColor: strokeCol,
      outlineWidth: 10,
      officialSkinImg: options?.officialSkinImg,
    });
  }

  // Unique Sticker Props & Comic Icons around character
  ctx.save();
  ctx.font = `bold ${Math.round(size * 0.08)}px sans-serif`;
  ctx.textAlign = 'center';
  if (sticker.id === 'gg-ez') {
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('★', size * 0.2, size * 0.24);
    ctx.fillText('★', size * 0.8, size * 0.24);
  } else if (sticker.id === 'omg-shock') {
    ctx.fillStyle = '#facc15';
    ctx.fillText('⚡', size * 0.2, size * 0.25);
    ctx.fillText('?!', size * 0.8, size * 0.25);
  } else if (sticker.id === 'love-uwu') {
    ctx.fillStyle = '#f472b6';
    ctx.fillText('♥', size * 0.22, size * 0.26);
    ctx.fillText('♥', size * 0.78, size * 0.24);
  } else if (sticker.id === 'sleepy-afk') {
    ctx.fillStyle = '#a5b4fc';
    ctx.fillText('Zzz', size * 0.77, size * 0.24);
  } else if (sticker.id === 'rich-drip') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('◆', size * 0.2, size * 0.25);
    ctx.fillText('◆', size * 0.8, size * 0.25);
  }
  ctx.restore();

  // Tilted Comic Ribbon Caption at Bottom of Sticker
  if (caption) {
    ctx.save();
    ctx.translate(size / 2, size * 0.83);
    ctx.rotate(-0.04);
    const fontSize = Math.round(size * 0.095);
    ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    const tw = ctx.measureText(caption).width;
    const pillW = Math.min(size * 0.88, tw + size * 0.14);
    const pillH = fontSize * 1.48;

    ctx.fillStyle = sticker.badgeColor;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(4, size * 0.018);
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, pillH * 0.35);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#090e12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(caption, 0, 0);
    ctx.restore();
  }
}

/**
 * Generates a 4x3 Sticker Sheet PNG containing all 12 unique stickers of your Bloxd skin!
 */
export function renderStickerPackSheetCanvas(
  config: BloxdCharacterConfig,
  outlineStyle: StickerOutlineStyle,
  officialSkinImg?: HTMLImageElement | null
): HTMLCanvasElement {
  const cell = 320;
  const cols = 4;
  const rows = 3;
  const sheet = document.createElement('canvas');
  sheet.width = cell * cols;
  sheet.height = cell * rows;
  const ctx = sheet.getContext('2d')!;
  const tmp = document.createElement('canvas');
  tmp.width = cell;
  tmp.height = cell;

  UNIQUE_STICKER_DESIGNS.slice(0, cols * rows).forEach((stk, idx) => {
    renderStickerCanvas(tmp, config, stk, { outlineStyle, officialSkinImg });
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    ctx.drawImage(tmp, col * cell, row * cell);
  });

  return sheet;
}
