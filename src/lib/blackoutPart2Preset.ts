import {
  parseAnimationScript,
} from './animatorScriptParser';
import {
  buildLalmonirhatBunkerMap,
  ParsedSchematicMap,
} from './bloxdSchemParser';
import type { SavedAnimationProject } from '../types';

export const BLACKOUT_PART2_ACTION_SCRIPT = `====================================================================
MOVIE: BLACKOUT: A BLOXD MOVIE — PART 2 (06:00 - 10:00 MINUTES)
DIRECTOR: ZayroBangladeshYT (@bloxd-ZayroYT)
====================================================================

[ON-SCREEN LOCATION TAG]:
- 06:02 | "CLASSIFIED BUNKER — LALMONIRHAT, RANGPUR, BANGLADESH"
- 08:12 | "RUINED CITY STREETS — GLOBAL FRONT"

[SCENE 6: THE WAR ROOM IN LALMONIRHAT, RANGPUR]
06:00 - 06:20 | BD_Commander: stand tall, look around | Camera: pan | Lighting: blue hologram glow
06:00 - 06:20 | RUS_General: hold pose 10s, walk forward 1 step | Camera: pan
06:20 - 06:40 | China_General: step forward 1 step, wave 2.5s | Camera: zoom
06:20 - 06:40 | Turkey_General: look camera, walk backward 1 step | Camera: zoom
06:40 - 07:05 | PK_General: point forward 3s, hold pose 8s | Camera: over-shoulder
06:40 - 07:05 | KSA_General: step forward 1 step, nod look camera | Camera: over-shoulder
07:05 - 07:15 | BD_Commander: turn around, walk forward 2 steps | Camera: low-hero

[SCENE 7: ACTIVATING THE BLACK TRACER PROTOCOL]
07:15 - 07:35 | BD_Commander: aim weapon 2s, kneel 1.5s, wave 2.5s | Lighting: cyan alert pulse | Camera: cinematic-zoom
07:15 - 07:35 | RUS_General: step back 2 steps | PK_General: step back 2 steps
07:35 - 08:10 | BD_Commander: hold pose 12s, point forward 3s | VFX: blue_energy 455s 6s | Camera: orbit 15s

[SCENE 8: NIGHTFALL — THE CITY BATTLEFIELD]
08:10 - 08:30 | Demon_Lord: roar pose 4s, step forward 2 steps, swing 2s | Shadow_Demon: walk forward 3 steps, look around | Camera: low-hero shake 0.4 | Lighting: city storm night
08:30 - 09:00 | Black_Tracer_Lead: jump 1.5s, point forward 2s, dash forward 4 steps | Camera: close_up heroic_angle | VFX: weapon_glow_blue 510s 10s

[SCENE 9: FIRST CLASH & CLIFFHANGER]
09:00 - 09:15 | Drop_Pod: hold pose 2s | VFX: massive_explosion 540s 3.5s, blue_energy 541s 5s | Camera: shake 0.85 3.5s
09:15 - 09:40 | Black_Tracer_Lead: dash forward 3 steps, combo slash 3, spin attack 1.5s | Shadow_Demon: take hit, knockback, fall down | VFX: hit-sparks 556s 2.5s | Camera: orbit 18s
09:15 - 09:40 | Tracer_Sniper: aim weapon 3s, shoot projectile 2s, shoot projectile 2s | Tracer_Heavy: run forward 3 steps, shoot projectile 2s | Lighting: fire clash
09:40 - 10:00 | Demon_Lord: roar 4s, cast portal 3s, walk forward 2 steps | Black_Tracer_Lead: swing 1.5s, hold pose 10s | Camera: wide zoom | Screen: fade to black

[ON-SCREEN END TEXT]:
- 09:55 | "TO BE CONTINUED IN PART 3 (10:00 - 15:00)..."`;

export const BLACKOUT_PART2_DIALOGUE_SCRIPT = `[DIALOGUE - RUS_General (grim voice)]:
06:16 - 06:24 | RUS_General: "Our armored divisions are wiped out. Conventional missiles bounce right off those monsters."

[DIALOGUE - China_General & Turkey_General]:
06:25 - 06:33 | China_General: "Eastern defenses have collapsed. Nothing we have can pierce their armor."
06:34 - 06:42 | Turkey_General: "Even our air superiority is useless against the Demon Lord."

[DIALOGUE - PK_General & KSA_General]:
06:44 - 06:52 | PK_General: "Then why summon us all the way to Lalmonirhat, Commander? What is left?"
06:53 - 07:01 | KSA_General: "Speak, brother. We are out of time."

[DIALOGUE - BD_Commander]:
07:03 - 07:14 | BD_Commander: "Generals... our conventional armies failed. So now we activate Protocol Zero."
07:18 - 07:32 | BD_Commander: "Behold — The Black Tracer Special Force! Deploying globally right now."

[VOICEOVER - NARRATOR]:
07:40 - 08:06 | NARRATOR: "From the secret depths of Lalmonirhat, the elite Bloxd cyber-troopers launch into Earth's darkest hour."
08:14 - 08:28 | NARRATOR: "Across burning cities overrun by Shadow Demons, Earth's last line of defense falls from the sky."

[DIALOGUE - Black_Tracer_Lead & Demon_Lord]:
08:42 - 08:56 | Black_Tracer_Lead: "Squad, lock energy blades! Zero mercy for the Abyss!"
09:18 - 09:34 | Tracer_Sniper: "Targets locked! Clearing the perimeter for Black Tracer Lead!"
09:42 - 09:54 | Demon_Lord: "Mortal insects... You dare challenge the Abyssal Throne?!"`;

export function buildBlackoutPart2ProjectPayload(): {
  version: 2;
  episodePart: string;
  savedAt: string;
  startOffsetSec: number;
  sceneSwitchSec: number;
  secondarySchematicMapName: string;
  assets: Array<{
    id: string;
    name: string;
    kind: 'bloxd-character' | 'glb-character' | 'glb-prop' | 'builtin-prop';
    propKind?: string;
    visible: boolean;
    position: [number, number, number];
    rotationDeg: [number, number, number];
    scale: number;
    castSlotId?: string;
    activeTimeRange?: [number, number];
    attachToActorId?: string | null;
    attachBone?: 'RightHand' | 'LeftHand';
  }>;
  actionScript: string;
  dialogueScript: string;
  timelineActions: ReturnType<typeof parseAnimationScript>['actions'];
  timelineCameras: ReturnType<typeof parseAnimationScript>['cameraCues'];
  timelineVfx: ReturnType<typeof parseAnimationScript>['vfxCues'];
  screenOverlays: ReturnType<typeof parseAnimationScript>['screenOverlays'];
  lightingCues: ReturnType<typeof parseAnimationScript>['lightingCues'];
  schematicMap: ParsedSchematicMap;
  skyTheme: 'night';
  timeOfDay: number;
  sunIntensity: number;
  ambientIntensity: number;
  fogDensity: number;
  cinemaBars: boolean;
  dofBlurStrength: number;
} {
  const parsed = parseAnimationScript(
    BLACKOUT_PART2_ACTION_SCRIPT,
    BLACKOUT_PART2_DIALOGUE_SCRIPT,
    'Black_Tracer_Lead'
  );

  // Scene 6-7: 06:00 - 08:10 (0 - 490s) in Lalmonirhat_Bunker
  // Scene 8-9: 08:10 - 10:00 (490 - 600s) in City_Battlefield
  const bunkerRange: [number, number] = [0, 489.9];
  const cityRange: [number, number] = [490, 605];

  const assets = [
    // Scene 6-7 War Room Cast (semi-circle around Hologram_War_Table at [0,1,0])
    {
      id: 'p2-bd-commander',
      name: 'BD_Commander',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [0, 1, -2.2] as [number, number, number],
      rotationDeg: [0, 0, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-bd-commander',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-rus-general',
      name: 'RUS_General',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [-2.4, 1, -1.2] as [number, number, number],
      rotationDeg: [0, 52, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-rus-general',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-china-general',
      name: 'China_General',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [2.4, 1, -1.2] as [number, number, number],
      rotationDeg: [0, -52, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-china-general',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-turkey-general',
      name: 'Turkey_General',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [2.5, 1, 1.3] as [number, number, number],
      rotationDeg: [0, -125, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-turkey-general',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-pk-general',
      name: 'PK_General',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [-2.5, 1, 1.3] as [number, number, number],
      rotationDeg: [0, 125, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-pk-general',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-ksa-general',
      name: 'KSA_General',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [-0.9, 1, 2.5] as [number, number, number],
      rotationDeg: [0, 165, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-ksa-general',
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-holo-table',
      name: 'Hologram_War_Table',
      kind: 'builtin-prop' as const,
      propKind: 'hologram-table',
      visible: true,
      position: [0, 1, 0] as [number, number, number],
      rotationDeg: [0, 0, 0] as [number, number, number],
      scale: 1,
      activeTimeRange: bunkerRange,
    },
    {
      id: 'p2-red-button',
      name: 'Red_Protocol_Button',
      kind: 'builtin-prop' as const,
      propKind: 'red-protocol-button',
      visible: true,
      position: [0, 1, -3.7] as [number, number, number],
      rotationDeg: [0, 0, 0] as [number, number, number],
      scale: 1,
      activeTimeRange: bunkerRange,
    },

    // Scene 8-9 City Battlefield Cast
    {
      id: 'p2-black-tracer-lead',
      name: 'Black_Tracer_Lead',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [0, 1, 4.4] as [number, number, number],
      rotationDeg: [0, 180, 0] as [number, number, number],
      scale: 1.04,
      castSlotId: 'cast-black-tracer-lead',
      activeTimeRange: cityRange,
    },
    {
      id: 'p2-tracer-sniper',
      name: 'Tracer_Sniper',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [-3.4, 1, 5.2] as [number, number, number],
      rotationDeg: [0, 162, 0] as [number, number, number],
      scale: 1,
      castSlotId: 'cast-tracer-sniper',
      activeTimeRange: cityRange,
    },
    {
      id: 'p2-tracer-heavy',
      name: 'Tracer_Heavy',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [3.2, 1, 5.0] as [number, number, number],
      rotationDeg: [0, -160, 0] as [number, number, number],
      scale: 1.06,
      castSlotId: 'cast-tracer-heavy',
      activeTimeRange: cityRange,
    },
    {
      id: 'p2-demon-lord',
      name: 'Demon_Lord',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [0, 1, -5.8] as [number, number, number],
      rotationDeg: [0, 0, 0] as [number, number, number],
      scale: 1.48,
      castSlotId: 'cast-demon-lord',
      activeTimeRange: cityRange,
    },
    {
      id: 'p2-shadow-demon',
      name: 'Shadow_Demon',
      kind: 'bloxd-character' as const,
      visible: true,
      position: [-1.4, 1, -1.8] as [number, number, number],
      rotationDeg: [0, 10, 0] as [number, number, number],
      scale: 1.02,
      castSlotId: 'cast-shadow-demon',
      activeTimeRange: cityRange,
    },
    {
      id: 'p2-drop-pod',
      name: 'Drop_Pod',
      kind: 'builtin-prop' as const,
      propKind: 'drop-pod',
      visible: true,
      position: [1.8, 1, 3.8] as [number, number, number],
      rotationDeg: [0, 25, 0] as [number, number, number],
      scale: 1,
      activeTimeRange: cityRange,
    },
  ];

  return {
    version: 2,
    episodePart: 'BLACKOUT Part 2 (06:00 - 10:00)',
    savedAt: new Date().toISOString(),
    startOffsetSec: 360,
    sceneSwitchSec: 490,
    secondarySchematicMapName: 'City_Battlefield',
    assets,
    actionScript: BLACKOUT_PART2_ACTION_SCRIPT,
    dialogueScript: BLACKOUT_PART2_DIALOGUE_SCRIPT,
    timelineActions: parsed.actions,
    timelineCameras: parsed.cameraCues,
    timelineVfx: parsed.vfxCues,
    screenOverlays: parsed.screenOverlays,
    lightingCues: parsed.lightingCues,
    schematicMap: buildLalmonirhatBunkerMap(),
    skyTheme: 'night',
    timeOfDay: 22.0,
    sunIntensity: 1.25,
    ambientIntensity: 0.45,
    fogDensity: 0.015,
    cinemaBars: true,
    dofBlurStrength: 0.35,
  };
}

export function createBuiltinBlackoutPart2SavedAnimation(): SavedAnimationProject {
  const payload = buildBlackoutPart2ProjectPayload();
  const now = '2026-12-24T19:30:00.000Z';
  return {
    id: 'anim-blackout-part-2',
    title: 'BLACKOUT: A BLOXD MOVIE — PART 2 (06:00 - 10:00)',
    episodePart: payload.episodePart,
    description:
      'Scenes 6–9: Lalmonirhat Classified Bunker global commanders briefing, Protocol Zero activation, Drop Pod deployment & first clash with Demon Lord.',
    durationSec: 600,
    startOffsetSec: 360,
    actorCount: 11,
    projectJson: JSON.stringify(payload),
    createdBy: 'ZayroBangladeshYT',
    createdAt: now,
    updatedAt: now,
    isBuiltin: true,
  };
}
