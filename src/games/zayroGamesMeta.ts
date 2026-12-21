export type ZayroGameCategory = 'Action' | '3D' | 'Rhythm' | 'Strategy' | '.io';

export type ZayroGameId =
  | 'pro-reflex'
  | 'neon-cube-dash'
  | 'galactic-defender'
  | 'skyblock-obby'
  | 'top-down-tactical'
  | 'cyber-runner-3d'
  | 'neon-cell-io'
  | 'turbo-climb'
  | 'cyber-brick'
  | 'blade-slicer'
  | 'neon-grid-defense'
  | 'neon-beat-tiles';

export interface ZayroGameMeta {
  id: ZayroGameId;
  title: string;
  subtitle: string;
  category: ZayroGameCategory;
  rating: number;
  accent: string;
  accentSecondary: string;
  controls: string;
  description: string;
}

export const ZAYRO_GAMES: ZayroGameMeta[] = [
  {
    id: 'pro-reflex',
    title: 'Pro Reflex Aim Trainer',
    subtitle: '3D FPS Arena',
    category: '3D',
    rating: 4.9,
    accent: '#22d3ee',
    accentSecondary: '#10b981',
    controls: 'Mouse Aim · Left Click Shoot · Sensitivity Slider',
    description: '3D neon-grid aim trainer with Gridshot, Tracking, and Flick Shot modes, Pointer Lock, and live accuracy stats.',
  },
  {
    id: 'neon-cube-dash',
    title: 'Neon Cube Dash',
    subtitle: 'Rhythm Runner',
    category: 'Rhythm',
    rating: 4.8,
    accent: '#ec4899',
    accentSecondary: '#22d3ee',
    controls: 'Space / Up Arrow / Click to Jump (Hold to Chain)',
    description: 'High-speed synthwave cube platformer with spikes, jump pads, gravity flip portals, Normal & Hard levels.',
  },
  {
    id: 'galactic-defender',
    title: 'Galactic Defender',
    subtitle: 'Space Shooter',
    category: 'Action',
    rating: 4.8,
    accent: '#38bdf8',
    accentSecondary: '#f59e0b',
    controls: 'WASD / Arrows / Mouse · Space Auto-Fire',
    description: 'Battle scout drones, zigzag interceptors, shielded cruisers, and massive Boss ships every 5 waves.',
  },
  {
    id: 'skyblock-obby',
    title: 'Skyblock 3D Obby',
    subtitle: 'Voxel Parkour',
    category: '3D',
    rating: 4.9,
    accent: '#34d399',
    accentSecondary: '#60a5fa',
    controls: 'WASD Move · Space Jump · Shift Sprint · Mouse Look',
    description: '30-platform 3D sky parkour with grass, slippery ice, bouncy slime, moving blocks, and checkpoint pads.',
  },
  {
    id: 'top-down-tactical',
    title: 'Top-Down Tactical',
    subtitle: 'Arena Shooter',
    category: 'Action',
    rating: 4.7,
    accent: '#f97316',
    accentSecondary: '#ef4444',
    controls: 'WASD Move · Mouse Aim/Shoot · 1/2/3 Weapons · R Reload',
    description: 'Fast top-down combat with Pistol, Assault Rifle, and Shotgun against smart cover-using AI bots.',
  },
  {
    id: 'cyber-runner-3d',
    title: 'Cyber Runner 3D',
    subtitle: 'Endless Highway',
    category: '3D',
    rating: 4.8,
    accent: '#a855f7',
    accentSecondary: '#22d3ee',
    controls: 'A/D or Left/Right Switch Lanes · W Jump · S Slide',
    description: 'Sprint down a glowing 3-lane neon city tunnel collecting coins, Magnet, and 2x Score Multiplier power-ups.',
  },
  {
    id: 'neon-cell-io',
    title: 'Neon Cell.io',
    subtitle: 'Arena Growth',
    category: '.io',
    rating: 4.7,
    accent: '#10b981',
    accentSecondary: '#818cf8',
    controls: 'Mouse Guide · Space Split · W Eject Mass',
    description: 'Eat glowing pellets and outsmart 25 AI bots with smooth zoom, Top 5 leaderboard, and live minimap.',
  },
  {
    id: 'turbo-climb',
    title: 'Turbo Climb',
    subtitle: 'Hill Racer',
    category: 'Action',
    rating: 4.6,
    accent: '#fbbf24',
    accentSecondary: '#fb7185',
    controls: 'D / Right Gas · A / Left Brake & Tilt',
    description: 'Suspension buggy hill-climbing over procedural ramps. Pull air flips for bonuses and grab fuel canisters.',
  },
  {
    id: 'cyber-brick',
    title: 'Cyber Brick',
    subtitle: 'Brick Breaker',
    category: 'Action',
    rating: 4.7,
    accent: '#38bdf8',
    accentSecondary: '#f43f5e',
    controls: 'Mouse / Left-Right Arrows · Click Laser',
    description: 'Smash 5 progressive neon levels with Multi-Ball, Wide Paddle, Laser Paddle, and Fireball capsules.',
  },
  {
    id: 'blade-slicer',
    title: 'Blade Slicer',
    subtitle: 'Katana Arcade',
    category: 'Action',
    rating: 4.8,
    accent: '#fb7185',
    accentSecondary: '#facc15',
    controls: 'Hold & Swipe Mouse / Touch to Slice',
    description: 'Slice flying fruits into halves for huge combos, trigger Freeze Banana slow-mo, and dodge spiky bombs.',
  },
  {
    id: 'neon-grid-defense',
    title: 'Neon Grid Defense',
    subtitle: 'Tower Defense',
    category: 'Strategy',
    rating: 4.9,
    accent: '#22d3ee',
    accentSecondary: '#eab308',
    controls: 'Click Grid to Build/Upgrade · 1x/2x Speed',
    description: 'Defend 15 waves with Blaster, Frost, Cannon, and Sniper Laser towers with upgrades, selling, and range rings.',
  },
  {
    id: 'neon-beat-tiles',
    title: 'Neon Beat Tiles',
    subtitle: 'Piano Rhythm',
    category: 'Rhythm',
    rating: 4.8,
    accent: '#c084fc',
    accentSecondary: '#22d3ee',
    controls: 'Keys D / F / J / K or Click/Tap Lanes',
    description: 'Play real synthesized melodies hitting tap & hold tiles with 1x–4x multipliers and accelerating tempo.',
  },
];

export const ZAYRO_HIGH_SCORE_KEY = 'zayro_arcade_high_scores_v1';

export function getZayroHighScore(gameId: ZayroGameId): number {
  try {
    const raw = localStorage.getItem(ZAYRO_HIGH_SCORE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[gameId] === 'number' ? map[gameId] : 0;
  } catch {
    return 0;
  }
}

export function saveZayroHighScore(gameId: ZayroGameId, score: number): number {
  const safeScore = Math.max(0, Math.round(score));
  try {
    const raw = localStorage.getItem(ZAYRO_HIGH_SCORE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const prev = typeof map[gameId] === 'number' ? map[gameId] : 0;
    const best = Math.max(prev, safeScore);
    map[gameId] = best;
    localStorage.setItem(ZAYRO_HIGH_SCORE_KEY, JSON.stringify(map));
    return best;
  } catch {
    return safeScore;
  }
}

// Procedural Canvas thumbnail artwork generator — distinct artwork per game
export function drawGameThumbnail(canvas: HTMLCanvasElement, game: ZayroGameMeta): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Base dark gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#050a12');
  bg.addColorStop(1, '#0d1624');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 8, w * 0.5, h * 0.45, w * 0.62);
  glow.addColorStop(0, `${game.accent}44`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  switch (game.id) {
    case 'pro-reflex': {
      // Perspective neon grid + glowing target spheres + crosshair
      ctx.strokeStyle = 'rgba(34,211,238,0.22)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const y = h * 0.55 + (i / 8) * h * 0.45;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.45); ctx.lineTo((i / 8) * w, h); ctx.stroke();
      }
      [[w * 0.34, h * 0.42, 18], [w * 0.64, h * 0.36, 14], [w * 0.52, h * 0.52, 22]].forEach(([x, y, r]) => {
        const g = ctx.createRadialGradient(x, y, 2, x, y, r * 1.4);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.35, game.accent);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r * 1.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 12, h * 0.52); ctx.lineTo(w * 0.5 - 4, h * 0.52);
      ctx.moveTo(w * 0.5 + 4, h * 0.52); ctx.lineTo(w * 0.5 + 12, h * 0.52);
      ctx.moveTo(w * 0.5, h * 0.52 - 12); ctx.lineTo(w * 0.5, h * 0.52 - 4);
      ctx.moveTo(w * 0.5, h * 0.52 + 4); ctx.lineTo(w * 0.5, h * 0.52 + 12);
      ctx.stroke();
      break;
    }
    case 'neon-cube-dash': {
      ctx.fillStyle = '#1e1033';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, h * 0.72); ctx.lineTo(w, h * 0.72); ctx.stroke();
      // Spikes
      ctx.fillStyle = '#ec4899';
      [w * 0.55, w * 0.64, w * 0.73].forEach((sx) => {
        ctx.beginPath(); ctx.moveTo(sx, h * 0.72); ctx.lineTo(sx + 13, h * 0.52); ctx.lineTo(sx + 26, h * 0.72); ctx.closePath(); ctx.fill();
      });
      // Trail
      const tr = ctx.createLinearGradient(w * 0.08, 0, w * 0.36, 0);
      tr.addColorStop(0, 'transparent');
      tr.addColorStop(1, 'rgba(34,211,238,0.65)');
      ctx.fillStyle = tr;
      ctx.fillRect(w * 0.08, h * 0.42, w * 0.28, 12);
      // Jumping cube
      ctx.translate(w * 0.36, h * 0.44);
      ctx.rotate(-0.35);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-17, -17, 34, 34);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, -13, 26, 26);
      break;
    }
    case 'galactic-defender': {
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + (i % 5) * 0.14})`;
        ctx.fillRect((i * 73) % w, (i * 41) % h, 2, 2);
      }
      // Lasers
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(w * 0.46, h * 0.35, 3, 24);
      ctx.fillRect(w * 0.54, h * 0.28, 3, 24);
      // Enemy ship
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.16); ctx.lineTo(w * 0.65, h * 0.28); ctx.lineTo(w * 0.5, h * 0.33); ctx.lineTo(w * 0.35, h * 0.28); ctx.closePath(); ctx.fill();
      // Player fighter
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.66); ctx.lineTo(w * 0.58, h * 0.84); ctx.lineTo(w * 0.5, h * 0.79); ctx.lineTo(w * 0.42, h * 0.84); ctx.closePath(); ctx.fill();
      break;
    }
    case 'skyblock-obby': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0ea5e9');
      sky.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(28, 22, 60, 14);
      ctx.fillRect(210, 34, 70, 14);
      // Floating voxel platforms
      const plats = [
        [w * 0.14, h * 0.68, 54, '#22c55e', '#78350f'],
        [w * 0.38, h * 0.56, 54, '#38bdf8', '#0284c7'],
        [w * 0.62, h * 0.44, 54, '#84cc16', '#3f6212'],
        [w * 0.8, h * 0.3, 44, '#facc15', '#a16207'],
      ] as const;
      plats.forEach(([x, y, s, top, side]) => {
        ctx.fillStyle = side;
        ctx.fillRect(x, y + 7, s, 16);
        ctx.fillStyle = top;
        ctx.fillRect(x, y, s, 9);
      });
      break;
    }
    case 'top-down-tactical': {
      ctx.strokeStyle = 'rgba(249,115,22,0.14)';
      for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      // Cover blocks
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.38, h * 0.32, 46, 22);
      ctx.fillRect(w * 0.58, h * 0.58, 36, 36);
      // Bullet tracer
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(w * 0.25, h * 0.68); ctx.lineTo(w * 0.72, h * 0.34); ctx.stroke();
      // Player & bot
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(w * 0.24, h * 0.68, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(w * 0.76, h * 0.3, 12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cyber-runner-3d': {
      // 3-lane glowing highway vanishing point
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w * 0.1, h); ctx.lineTo(w * 0.44, h * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.9, h); ctx.lineTo(w * 0.56, h * 0.3); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,211,238,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w * 0.36, h); ctx.lineTo(w * 0.48, h * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.64, h); ctx.lineTo(w * 0.52, h * 0.3); ctx.stroke();
      // Coins
      [0.52, 0.64, 0.78].forEach((t, i) => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(w * 0.5, h * t, 6 + i * 2, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'neon-cell-io': {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < w; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      [[w * 0.44, h * 0.52, 34, '#10b981'], [w * 0.74, h * 0.36, 18, '#818cf8'], [w * 0.24, h * 0.32, 12, '#f43f5e'], [w * 0.72, h * 0.74, 9, '#facc15']].forEach(([x, y, r, c]) => {
        ctx.fillStyle = c as string;
        ctx.beginPath(); ctx.arc(x as number, y as number, r as number, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2; ctx.stroke();
      });
      break;
    }
    case 'turbo-climb': {
      const sun = ctx.createLinearGradient(0, 0, 0, h);
      sun.addColorStop(0, '#7c2d12');
      sun.addColorStop(0.6, '#db2777');
      sun.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(w * 0.72, h * 0.3, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * 0.72 - Math.sin(x * 0.025) * 18 - x * 0.08);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      // Buggy
      ctx.translate(w * 0.42, h * 0.58);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#fb7185'; ctx.fillRect(-24, -14, 48, 16);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-16, 6, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 6, 10, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cyber-brick': {
      const colors = ['#f43f5e', '#f59e0b', '#22d3ee', '#a855f7'];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          ctx.fillStyle = colors[r];
          ctx.fillRect(24 + c * 42, 22 + r * 16, 36, 11);
        }
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(w * 0.55, h * 0.64, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(w * 0.36, h * 0.84, w * 0.28, 9);
      break;
    }
    case 'blade-slicer': {
      // Fruits + glowing katana slash
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(w * 0.36, h * 0.46, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.56, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(w * 0.52, h * 0.3, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.78); ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.88, h * 0.18); ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      break;
    }
    case 'neon-grid-defense': {
      ctx.strokeStyle = 'rgba(34,211,238,0.16)';
      for (let x = 0; x < w; x += 26) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 22;
      ctx.beginPath(); ctx.moveTo(0, h * 0.35); ctx.lineTo(w * 0.42, h * 0.35); ctx.lineTo(w * 0.42, h * 0.7); ctx.lineTo(w, h * 0.7); ctx.stroke();
      // Towers & laser
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(w * 0.25, h * 0.5, 22, 22);
      ctx.fillStyle = '#eab308'; ctx.fillRect(w * 0.62, h * 0.38, 22, 22);
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(w * 0.29, h * 0.56); ctx.lineTo(w * 0.42, h * 0.35); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(w * 0.42, h * 0.35, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'neon-beat-tiles': {
      const lw = w / 4;
      for (let i = 1; i < 4; i++) {
        ctx.strokeStyle = 'rgba(192,132,252,0.35)';
        ctx.beginPath(); ctx.moveTo(i * lw, 0); ctx.lineTo(i * lw, h); ctx.stroke();
      }
      ctx.fillStyle = '#c084fc'; ctx.fillRect(lw * 0 + 6, 12, lw - 12, 46);
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(lw * 2 + 6, 36, lw - 12, 58);
      ctx.fillStyle = '#ec4899'; ctx.fillRect(lw * 1 + 6, 86, lw - 12, 44);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(lw * 3 + 6, 108, lw - 12, 34);
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, h * 0.82); ctx.lineTo(w, h * 0.82); ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
