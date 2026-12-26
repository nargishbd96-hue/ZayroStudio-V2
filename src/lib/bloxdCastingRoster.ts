import { BloxdCharacterConfig, buildPartPixelTextures } from './bloxdCharacter';

export interface StoryCharacterCastSlot {
  slotId: string;
  actorName: string;
  displayTitle: string;
  faction: 'SWAT Defense' | 'Global Command' | 'Portal Science' | 'Abyss Demons' | 'Earth Civilians';
  roleSummary: string;
  recommendedGlbHint: string;
  config: BloxdCharacterConfig;
}

export const BLOXD_STORY_CAST_ROSTER: StoryCharacterCastSlot[] = [
  {
    slotId: 'cast-blacktracer',
    actorName: 'BlackTracer',
    displayTitle: 'Commander BlackTracer (Special SWAT)',
    faction: 'SWAT Defense',
    roleSummary: 'Elite Earth SWAT Commander protecting humanity from the dimensional portal invasion.',
    recommendedGlbHint: 'BlackTracer_SWAT.glb + Blue Energy Sword',
    config: {
      playerName: 'BlackTracer',
      presetId: 'zayro-emerald',
      skinTone: '#e8bea0',
      hairStyle: 'spiky',
      hairColor: '#090d16',
      eyeStyle: 'cyber-glow',
      eyeColor: '#22d3ee',
      mouthStyle: 'serious',
      shirtColor: '#0b1220',
      accentColor: '#06b6d4',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b',
      hat: 'neon-headphones',
      backGear: 'back-sword',
      heldItem: 'diamond-sword',
    },
  },
  {
    slotId: 'cast-black-tracer-lead',
    actorName: 'Black_Tracer_Lead',
    displayTitle: 'Black Tracer Lead (Zayro Hero Skin)',
    faction: 'SWAT Defense',
    roleSummary: 'Squad leader deploying via Drop Pod with custom Zayro skin & Blue Energy Sword.',
    recommendedGlbHint: 'ZayroBangladeshYT_Skin.png or Black_Tracer_Lead.glb',
    config: {
      playerName: 'Black_Tracer_Lead',
      presetId: 'zayro-emerald',
      skinTone: '#f1c29b',
      hairStyle: 'spiky',
      hairColor: '#0b1120',
      eyeStyle: 'cyber-glow',
      eyeColor: '#00e5ff',
      mouthStyle: 'determined' as never,
      shirtColor: '#070b14',
      accentColor: '#00e5ff',
      pantsColor: '#0f172a',
      shoeColor: '#0284c7',
      hat: 'neon-headphones',
      backGear: 'emerald-cape',
      heldItem: 'diamond-sword',
    },
  },
  {
    slotId: 'cast-tracer-sniper',
    actorName: 'Tracer_Sniper',
    displayTitle: 'Tracer Sniper (Plasma Overwatch)',
    faction: 'SWAT Defense',
    roleSummary: 'Long-range Bloxd SWAT marksman covering city rooftops with Plasma Sniper.',
    recommendedGlbHint: 'Tracer_Sniper.glb + Plasma_Sniper',
    config: {
      playerName: 'Tracer_Sniper',
      presetId: 'cyber-creeper',
      skinTone: '#e8bea0',
      hairStyle: 'hood',
      hairColor: '#0f172a',
      eyeStyle: 'neon-visor',
      eyeColor: '#38bdf8',
      mouthStyle: 'serious',
      shirtColor: '#0f172a',
      accentColor: '#38bdf8',
      pantsColor: '#1e293b',
      shoeColor: '#0ea5e9',
      hat: 'none',
      backGear: 'none',
      heldItem: 'emerald-pickaxe',
    },
  },
  {
    slotId: 'cast-tracer-heavy',
    actorName: 'Tracer_Heavy',
    displayTitle: 'Tracer Heavy (Breacher Tank)',
    faction: 'SWAT Defense',
    roleSummary: 'Armored Black Tracer heavy trooper laying down suppressing energy fire.',
    recommendedGlbHint: 'Tracer_Heavy.glb + Heavy Rifle / Shield',
    config: {
      playerName: 'Tracer_Heavy',
      presetId: 'cyber-creeper',
      skinTone: '#d49a6a',
      hairStyle: 'buzz',
      hairColor: '#1e293b',
      eyeStyle: 'neon-visor',
      eyeColor: '#10b981',
      mouthStyle: 'serious',
      shirtColor: '#111827',
      accentColor: '#10b981',
      pantsColor: '#1e293b',
      shoeColor: '#334155',
      hat: 'cap',
      backGear: 'jetpack',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-bd-commander',
    actorName: 'BD_Commander',
    displayTitle: 'BD Commander (Lalmonirhat War Room)',
    faction: 'Global Command',
    roleSummary: 'Supreme Bangladesh military commander triggering the Red Protocol & Black Tracer activation.',
    recommendedGlbHint: 'BD_Commander.glb',
    config: {
      playerName: 'BD_Commander',
      presetId: 'zayro-emerald',
      skinTone: '#d49a6a',
      hairStyle: 'buzz',
      hairColor: '#0f172a',
      eyeStyle: 'determined',
      eyeColor: '#10b981',
      mouthStyle: 'serious',
      shirtColor: '#064e3b',
      accentColor: '#ef4444',
      pantsColor: '#065f46',
      shoeColor: '#1c1917',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-rus-general',
    actorName: 'RUS_General',
    displayTitle: 'Russian General',
    faction: 'Global Command',
    roleSummary: 'Commander of Eastern European armored divisions briefing Lalmonirhat HQ.',
    recommendedGlbHint: 'RUS_General.glb',
    config: {
      playerName: 'RUS_General',
      presetId: 'cyber-creeper',
      skinTone: '#fde0cc',
      hairStyle: 'buzz',
      hairColor: '#94a3b8',
      eyeStyle: 'determined',
      eyeColor: '#38bdf8',
      mouthStyle: 'serious',
      shirtColor: '#334155',
      accentColor: '#f59e0b',
      pantsColor: '#1e293b',
      shoeColor: '#0f172a',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-pk-general',
    actorName: 'PK_General',
    displayTitle: 'Pakistan General',
    faction: 'Global Command',
    roleSummary: 'Coalition general demanding answers inside the Lalmonirhat underground bunker.',
    recommendedGlbHint: 'PK_General.glb',
    config: {
      playerName: 'PK_General',
      presetId: 'zayro-emerald',
      skinTone: '#eab994',
      hairStyle: 'crown-fade',
      hairColor: '#18181b',
      eyeStyle: 'determined',
      eyeColor: '#10b981',
      mouthStyle: 'serious',
      shirtColor: '#14532d',
      accentColor: '#fbbf24',
      pantsColor: '#1c1917',
      shoeColor: '#090d16',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-ksa-general',
    actorName: 'KSA_General',
    displayTitle: 'Saudi Arabia General',
    faction: 'Global Command',
    roleSummary: 'Allied Desert Command general urging immediate counter-measures.',
    recommendedGlbHint: 'KSA_General.glb',
    config: {
      playerName: 'KSA_General',
      presetId: 'skywars-royale',
      skinTone: '#d49a6a',
      hairStyle: 'buzz',
      hairColor: '#1c1917',
      eyeStyle: 'hero',
      eyeColor: '#10b981',
      mouthStyle: 'serious',
      shirtColor: '#78350f',
      accentColor: '#facc15',
      pantsColor: '#451a03',
      shoeColor: '#1c1917',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-turkey-general',
    actorName: 'Turkey_General',
    displayTitle: 'Turkey Air Command General',
    faction: 'Global Command',
    roleSummary: 'Coalition air-wing commander warning about Demon Lord immunity.',
    recommendedGlbHint: 'Turkey_General.glb',
    config: {
      playerName: 'Turkey_General',
      presetId: 'crimson-nether',
      skinTone: '#f1c29b',
      hairStyle: 'crown-fade',
      hairColor: '#1e293b',
      eyeStyle: 'determined',
      eyeColor: '#f43f5e',
      mouthStyle: 'serious',
      shirtColor: '#1e293b',
      accentColor: '#ef4444',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-china-general',
    actorName: 'China_General',
    displayTitle: 'China General (Eastern Command)',
    faction: 'Global Command',
    roleSummary: 'Eastern front defense general reporting collapsed perimeters.',
    recommendedGlbHint: 'China_General.glb',
    config: {
      playerName: 'China_General',
      presetId: 'skywars-royale',
      skinTone: '#f4cbb0',
      hairStyle: 'buzz',
      hairColor: '#0f172a',
      eyeStyle: 'determined',
      eyeColor: '#f59e0b',
      mouthStyle: 'serious',
      shirtColor: '#1e3a8a',
      accentColor: '#f59e0b',
      pantsColor: '#172554',
      shoeColor: '#0f172a',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-blacktracer-unit2',
    actorName: 'SWAT_Vanguard',
    displayTitle: 'SWAT Vanguard (Heavy Breacher)',
    faction: 'SWAT Defense',
    roleSummary: 'BlackTracer squad heavy unit holding the portal choke point with shield & rifle.',
    recommendedGlbHint: 'SWAT_Heavy.glb + Riot Shield / Pulse Rifle',
    config: {
      playerName: 'SWAT_Vanguard',
      presetId: 'cyber-creeper',
      skinTone: '#d49a6a',
      hairStyle: 'buzz',
      hairColor: '#1e293b',
      eyeStyle: 'neon-visor',
      eyeColor: '#10b981',
      mouthStyle: 'serious',
      shirtColor: '#111827',
      accentColor: '#10b981',
      pantsColor: '#1e293b',
      shoeColor: '#334155',
      hat: 'cap',
      backGear: 'jetpack',
      heldItem: 'emerald-pickaxe',
    },
  },
  {
    slotId: 'cast-dr-vex',
    actorName: 'Dr_Vex',
    displayTitle: 'Dr. Vex (Lead Portal Scientist)',
    faction: 'Portal Science',
    roleSummary: 'Chief Bloxd physicist who engineered the unstable Rift Generator that endangered Earth.',
    recommendedGlbHint: 'Scientist_LabCoat.glb + Portal Core Tablet',
    config: {
      playerName: 'Dr_Vex',
      presetId: 'cherry-builder',
      skinTone: '#f4cbb0',
      hairStyle: 'swoosh',
      hairColor: '#e2e8f0',
      eyeStyle: 'neon-visor',
      eyeColor: '#38bdf8',
      mouthStyle: 'o-shock',
      shirtColor: '#f8fafc',
      accentColor: '#38bdf8',
      pantsColor: '#334155',
      shoeColor: '#0f172a',
      hat: 'none',
      backGear: 'none',
      heldItem: 'void-orb',
    },
  },
  {
    slotId: 'cast-lab-tech',
    actorName: 'Lab_Tech',
    displayTitle: 'Researcher Nova (Lab Technician)',
    faction: 'Portal Science',
    roleSummary: 'Monitors containment power cells and sounds the emergency evacuation alarm.',
    recommendedGlbHint: 'Lab_Researcher.glb',
    config: {
      playerName: 'Lab_Tech',
      presetId: 'skywars-royale',
      skinTone: '#fde0cc',
      hairStyle: 'crown-fade',
      hairColor: '#7c2d12',
      eyeStyle: 'hero',
      eyeColor: '#0ea5e9',
      mouthStyle: 'serious',
      shirtColor: '#e2e8f0',
      accentColor: '#10b981',
      pantsColor: '#1e293b',
      shoeColor: '#475569',
      hat: 'none',
      backGear: 'none',
      heldItem: 'none',
    },
  },
  {
    slotId: 'cast-demon-lord',
    actorName: 'Demon_Lord',
    displayTitle: 'Demon Lord (Giant Abyss Colossus)',
    faction: 'Abyss Demons',
    roleSummary: 'Colossal horned ruler of the Abyss leading the city siege until Black Tracer arrives.',
    recommendedGlbHint: 'Demon_Lord.glb',
    config: {
      playerName: 'Demon_Lord',
      presetId: 'crimson-nether',
      skinTone: '#6b1111',
      hairStyle: 'spiky',
      hairColor: '#0f0505',
      eyeStyle: 'cyber-glow',
      eyeColor: '#ff3b3b',
      mouthStyle: 'angry',
      shirtColor: '#2d0606',
      accentColor: '#ff4d00',
      pantsColor: '#140505',
      shoeColor: '#991b1b',
      hat: 'dragon-horns',
      backGear: 'void-wings',
      heldItem: 'diamond-sword',
    },
  },
  {
    slotId: 'cast-shadow-demon',
    actorName: 'Shadow_Demon',
    displayTitle: 'Shadow Demon (Night Stalker Horde)',
    faction: 'Abyss Demons',
    roleSummary: 'Fast dark-energy demon roaming ruined streets before being sliced by Black Tracer.',
    recommendedGlbHint: 'Shadow_Demon.glb',
    config: {
      playerName: 'Shadow_Demon',
      presetId: 'void-assassin',
      skinTone: '#2e1065',
      hairStyle: 'hood',
      hairColor: '#090512',
      eyeStyle: 'cyber-glow',
      eyeColor: '#ef4444',
      mouthStyle: 'angry',
      shirtColor: '#120824',
      accentColor: '#dc2626',
      pantsColor: '#07040d',
      shoeColor: '#7f1d1d',
      hat: 'dragon-horns',
      backGear: 'none',
      heldItem: 'void-orb',
    },
  },
  {
    slotId: 'cast-demon-overlord',
    actorName: 'Demon_Overlord',
    displayTitle: 'Demon Overlord Malakor',
    faction: 'Abyss Demons',
    roleSummary: 'Supreme horned demon commanding the invasion army pouring out of the lab portal.',
    recommendedGlbHint: 'Demon_Overlord.glb + Abyss Greatsword',
    config: {
      playerName: 'Demon_Overlord',
      presetId: 'crimson-nether',
      skinTone: '#7f1d1d',
      hairStyle: 'spiky',
      hairColor: '#1c0707',
      eyeStyle: 'cyber-glow',
      eyeColor: '#f97316',
      mouthStyle: 'angry',
      shirtColor: '#450a0a',
      accentColor: '#f97316',
      pantsColor: '#18181b',
      shoeColor: '#991b1b',
      hat: 'dragon-horns',
      backGear: 'void-wings',
      heldItem: 'diamond-sword',
    },
  },
  {
    slotId: 'cast-demon1',
    actorName: 'Demon1',
    displayTitle: 'Demon1 (Portal Shock Bruiser)',
    faction: 'Abyss Demons',
    roleSummary: 'Fast frontline demon warrior rushing through the dimensional gate.',
    recommendedGlbHint: 'Demon_Bruiser.glb + Crimson Blade',
    config: {
      playerName: 'Demon1',
      presetId: 'void-assassin',
      skinTone: '#991b1b',
      hairStyle: 'hood',
      hairColor: '#290909',
      eyeStyle: 'determined',
      eyeColor: '#ef4444',
      mouthStyle: 'angry',
      shirtColor: '#290d0d',
      accentColor: '#ef4444',
      pantsColor: '#111827',
      shoeColor: '#dc2626',
      hat: 'dragon-horns',
      backGear: 'none',
      heldItem: 'diamond-sword',
    },
  },
  {
    slotId: 'cast-void-stalker',
    actorName: 'Void_Stalker',
    displayTitle: 'Void Stalker (Portal Assassin)',
    faction: 'Abyss Demons',
    roleSummary: 'Stealth shadow demon flanking BlackTracer squads across dark corridors.',
    recommendedGlbHint: 'Void_Stalker.glb',
    config: {
      playerName: 'Void_Stalker',
      presetId: 'void-assassin',
      skinTone: '#3b0764',
      hairStyle: 'hood',
      hairColor: '#1e1035',
      eyeStyle: 'cyber-glow',
      eyeColor: '#c084fc',
      mouthStyle: 'serious',
      shirtColor: '#1e1035',
      accentColor: '#a855f7',
      pantsColor: '#090d16',
      shoeColor: '#7e22ce',
      hat: 'none',
      backGear: 'void-wings',
      heldItem: 'void-orb',
    },
  },
  {
    slotId: 'cast-earth-guard',
    actorName: 'Earth_Guard',
    displayTitle: 'Earth Defense Trooper',
    faction: 'Earth Civilians',
    roleSummary: 'Base security guard defending civilians until BlackTracer SWAT arrives.',
    recommendedGlbHint: 'Earth_Trooper.glb',
    config: {
      playerName: 'Earth_Guard',
      presetId: 'skywars-royale',
      skinTone: '#f1c29b',
      hairStyle: 'buzz',
      hairColor: '#451a03',
      eyeStyle: 'hero',
      eyeColor: '#3b82f6',
      mouthStyle: 'smirk',
      shirtColor: '#1e3a8a',
      accentColor: '#f59e0b',
      pantsColor: '#1e293b',
      shoeColor: '#334155',
      hat: 'cap',
      backGear: 'none',
      heldItem: 'none',
    },
  },
];

/**
 * Renders a crisp pixel-art character bust preview (Face + Upper Torso Look) for the Casting Sheet.
 */
export function renderBloxdPortraitDataUrl(config: BloxdCharacterConfig): string {
  if (typeof document === 'undefined') return '';
  const safeMouth = (config.mouthStyle as string) === 'determined' ? 'serious' : config.mouthStyle;
  const parts = buildPartPixelTextures({
    ...config,
    mouthStyle: safeMouth,
  });
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 88;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 72, 88);

  // Subtle accent aura ring
  ctx.strokeStyle = config.accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 68, 84);

  // Torso shoulders
  ctx.drawImage(parts.torsoFront, 12, 50, 48, 36);
  // Head face
  ctx.drawImage(parts.face, 14, 8, 44, 42);
  return canvas.toDataURL('image/png');
}

/**
 * Exports a complete standalone HTML Casting & .GLB Model Upload Sheet showing every character's visual look, name, role, and recommended actions.
 */
export function exportCastingSheetHtml(
  uploadedGlbNames: Record<string, string>
): string {
  const rows = BLOXD_STORY_CAST_ROSTER.map((slot) => {
    const thumb = renderBloxdPortraitDataUrl(slot.config);
    const glbFile = uploadedGlbNames[slot.actorName] || 'Not uploaded yet (Using Official Bloxd Rig)';
    return `
      <div style="display:flex;gap:16px;align-items:center;padding:14px;border:1px solid #1e293b;border-radius:10px;background:#0f172a;margin-bottom:12px;">
        <img src="${thumb}" alt="${slot.actorName}" style="width:72px;height:88px;border-radius:8px;image-rendering:pixelated;border:1px solid #334155;" />
        <div style="flex:1;">
          <div style="font-size:17px;font-weight:700;color:#f8fafc;">@${slot.actorName} — ${slot.displayTitle}</div>
          <div style="font-size:12px;color:#34d399;font-family:monospace;margin:3px 0;">Faction: ${slot.faction} | Recommended Model: ${slot.recommendedGlbHint}</div>
          <div style="font-size:13px;color:#cbd5e1;">${slot.roleSummary}</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:6px;">Uploaded GLB: <strong style="color:#38bdf8;">${glbFile}</strong></div>
        </div>
      </div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Bloxd World Portal Crisis — Character Casting & .GLB Sheet</title>
</head>
<body style="background:#060a0f;color:#e2e8f0;font-family:Inter,system-ui,sans-serif;max-width:920px;margin:0 auto;padding:28px;">
  <h1 style="margin:0 0 6px;color:#34d399;">Bloxd World Portal Crisis — Official Character Casting &amp; .GLB Sheet</h1>
  <p style="margin:0 0 22px;color:#94a3b8;">Use this casting sheet inside Zayro Studio → Special Features → 3D Animation Studio. Match every character's exact script tag (e.g. <code>@BlackTracer:</code>, <code>@Demon1:</code>, <code>@Dr_Vex:</code>).</p>
  ${rows}
</body>
</html>`;
}
