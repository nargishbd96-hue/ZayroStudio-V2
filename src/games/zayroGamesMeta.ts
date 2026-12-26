export type ZayroGameCategory = 'Action' | '3D' | 'Rhythm' | 'Strategy' | 'Board' | 'Aim' | '.io';

export type ZayroGameId =
  | 'ludo-king'
  | 'carrom-board'
  | 'chess-pro'
  | 'laser-aim'
  | 'party-duel-4p'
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
  supportsOnlineMp?: boolean;
  playerBadge?: string;
}

export const ZAYRO_GAMES: ZayroGameMeta[] = [
  {
    id: 'ludo-king',
    title: 'Ludo King Arena (1-4P)',
    subtitle: 'Online P2P · Pass & Play / Bot',
    category: 'Board',
    rating: 4.9,
    accent: '#facc15',
    accentSecondary: '#ef4444',
    controls: 'Create/Join Room Code · Roll Dice · Tap Highlighted Token',
    description: 'Classic Ludo King board with 8 safe stars, bonus rolls, live 2–4P Online Multiplayer rooms, Pass & Play friends, or smart Bot AI.',
    supportsOnlineMp: true,
    playerBadge: '1–4P ONLINE',
  },
  {
    id: 'carrom-board',
    title: 'Carrom Board Pro',
    subtitle: 'Online P2P · 2P & Bot',
    category: 'Board',
    rating: 4.9,
    accent: '#fbbf24',
    accentSecondary: '#ef4444',
    controls: 'Create/Join Room · Slide Striker · Drag Back to Shoot',
    description: 'Smooth 60fps physics Carrom board with White/Black coins, Red Queen cover rule, live 2P Online P2P rooms, vs Bot AI, or Pass & Play.',
    supportsOnlineMp: true,
    playerBadge: '2P ONLINE',
  },
  {
    id: 'chess-pro',
    title: 'Chess Pro Arena',
    subtitle: 'Online P2P · 2P & Bot AI',
    category: 'Strategy',
    rating: 4.9,
    accent: '#34d399',
    accentSecondary: '#ebecd0',
    controls: 'Create/Join Room · Click Piece · Legal Highlights · Auto-Flip',
    description: 'Tactical 8×8 Chess with castling, en passant, pawn promotion, live 2P Online rooms, minimax Bot AI & Pass & Play.',
    supportsOnlineMp: true,
    playerBadge: '2P ONLINE',
  },
  {
    id: 'laser-aim',
    title: 'Laser Pointer Aim Tracker',
    subtitle: 'Continuous Laser Tracking',
    category: 'Aim',
    rating: 4.9,
    accent: '#00e5ff',
    accentSecondary: '#10b981',
    controls: 'Keep Mouse / Touch Laser Locked on the Moving Circle',
    description: 'Follow the gliding circle continuously with your mouse/touch laser to build 1x–8x streak multipliers. Customize pattern, size & speed.',
  },
  {
    id: 'party-duel-4p',
    title: '1-2-3-4 Player Party Hub',
    subtitle: 'Online P2P · Pass & Play + Bots',
    category: 'Board',
    rating: 4.8,
    accent: '#f43f5e',
    accentSecondary: '#22d3ee',
    controls: 'Create/Join Room · Corner Pads / Q-P-Z-M · Connect 4 Drop',
    description: 'Play 4-Player Reflex Duel & Connect 4 online with friends using room codes, or mix Human Pass & Play, Fake Artist & Bot AI locally!',
    supportsOnlineMp: true,
    playerBadge: '2–4P ONLINE',
  },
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

// Procedural High-DPI Canvas thumbnail artwork generator — rich distinct art per game
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.85
) {
  const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r * 1.9);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.28, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGameThumbnail(canvas: HTMLCanvasElement, game: ZayroGameMeta): void {
  const cw = canvas.width;
  const ch = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Normalize drawing space to crisp 640×360 regardless of target resolution
  const w = 640;
  const h = 360;
  ctx.save();
  ctx.scale(cw / w, ch / h);

  // 1. Rich multi-stop backdrop + dual atmospheric lighting
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#040912');
  bg.addColorStop(0.52, '#0a1424');
  bg.addColorStop(1, '#060c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glowMain = ctx.createRadialGradient(w * 0.5, h * 0.44, 14, w * 0.5, h * 0.44, w * 0.58);
  glowMain.addColorStop(0, `${game.accent}52`);
  glowMain.addColorStop(0.55, `${game.accent}18`);
  glowMain.addColorStop(1, 'transparent');
  ctx.fillStyle = glowMain;
  ctx.fillRect(0, 0, w, h);

  const glowRim = ctx.createRadialGradient(w * 0.85, h * 0.14, 10, w * 0.85, h * 0.14, w * 0.42);
  glowRim.addColorStop(0, 'rgba(56,189,248,0.16)');
  glowRim.addColorStop(1, 'transparent');
  ctx.fillStyle = glowRim;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient diagonal speed texture
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1.5;
  for (let x = -h; x < w + h; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.7, h);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  switch (game.id) {
    case 'ludo-king': {
      // Elevated board with drop shadow
      const s = 264;
      const ox = (w - s) / 2 - 22;
      const oy = (h - s) / 2;
      const hs = s * 0.395;

      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 14;
      roundRectPath(ctx, ox - 10, oy - 10, s + 20, s + 20, 22);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      roundRectPath(ctx, ox, oy, s, s, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      // Home quadrants with glossy inner wells
      const pads: Array<[number, number, string, string]> = [
        [ox + 4, oy + 4, '#ef4444', '#fca5a5'],
        [ox + s - hs - 4, oy + 4, '#16a34a', '#86efac'],
        [ox + 4, oy + s - hs - 4, '#2563eb', '#93c5fd'],
        [ox + s - hs - 4, oy + s - hs - 4, '#eab308', '#fef08a'],
      ];
      pads.forEach(([px, py, c, light]) => {
        roundRectPath(ctx, px, py, hs, hs, 10);
        const pg = ctx.createLinearGradient(px, py, px + hs, py + hs);
        pg.addColorStop(0, light);
        pg.addColorStop(0.18, c);
        pg.addColorStop(1, c);
        ctx.fillStyle = pg;
        ctx.fill();

        roundRectPath(ctx, px + 14, py + 14, hs - 28, hs - 28, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fill();

        // 4 pawn sockets
        [[0.33, 0.33], [0.67, 0.33], [0.33, 0.67], [0.67, 0.67]].forEach(([fx, fy]) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(px + 14 + (hs - 28) * fx, py + 14 + (hs - 28) * fy, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(px + 14 + (hs - 28) * fx - 3, py + 14 + (hs - 28) * fy - 3, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      });

      // Center crown triangles
      const cx = ox + s / 2;
      const cy = oy + s / 2;
      const cr = s * 0.11;
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(cx - cr, cy - cr); ctx.lineTo(cx, cy); ctx.lineTo(cx - cr, cy + cr); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.moveTo(cx - cr, cy - cr); ctx.lineTo(cx + cr, cy - cr); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.moveTo(cx + cr, cy - cr); ctx.lineTo(cx + cr, cy + cr); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.moveTo(cx - cr, cy + cr); ctx.lineTo(cx, cy); ctx.lineTo(cx + cr, cy + cr); ctx.closePath(); ctx.fill();

      // Floating 3D Die showing 6
      ctx.save();
      ctx.translate(ox + s + 64, cy + 8);
      ctx.rotate(-0.18);
      ctx.shadowColor = 'rgba(250,204,21,0.45)';
      ctx.shadowBlur = 24;
      roundRectPath(ctx, -40, -40, 80, 80, 16);
      const dg = ctx.createLinearGradient(-40, -40, 40, 40);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = dg;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      [[-18, -20], [18, -20], [-18, 0], [18, 0], [-18, 20], [18, 20]].forEach(([dx, dy]) => {
        ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
      break;
    }

    case 'carrom-board': {
      const bx = 160, by = 22, bs = 316;
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 32;
      roundRectPath(ctx, bx, by, bs, bs, 24);
      const wood = ctx.createLinearGradient(bx, by, bx + bs, by + bs);
      wood.addColorStop(0, '#92400e');
      wood.addColorStop(0.5, '#78350f');
      wood.addColorStop(1, '#451a03');
      ctx.fillStyle = wood;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Polished birch playfield
      roundRectPath(ctx, bx + 24, by + 24, bs - 48, bs - 48, 12);
      const ply = ctx.createRadialGradient(bx + bs / 2, by + bs / 2, 12, bx + bs / 2, by + bs / 2, bs * 0.52);
      ply.addColorStop(0, '#fef3c7');
      ply.addColorStop(0.65, '#f5deb3');
      ply.addColorStop(1, '#deb887');
      ctx.fillStyle = ply;
      ctx.fill();

      // Corner pockets
      [[bx + 36, by + 36], [bx + bs - 36, by + 36], [bx + 36, by + bs - 36], [bx + bs - 36, by + bs - 36]].forEach(([px, py]) => {
        ctx.fillStyle = '#0c0a09';
        ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
      });

      // Center compass rings
      const cx = bx + bs / 2;
      const cy = by + bs / 2;
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, 55, 0, Math.PI * 2); ctx.stroke();

      // Coins cluster with glossy bevel
      const coins: Array<[number, number, string]> = [
        [cx, cy, '#e11d48'],
        [cx - 24, cy, '#f8fafc'], [cx + 24, cy, '#1e293b'],
        [cx - 12, cy - 21, '#1e293b'], [cx + 12, cy - 21, '#f8fafc'],
        [cx - 12, cy + 21, '#f8fafc'], [cx + 12, cy + 21, '#1e293b'],
      ];
      coins.forEach(([x, y, c]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.arc(x + 2, y + 3, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
      });

      // Aim trajectory line + Golden Striker
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, by + bs - 58); ctx.lineTo(cx, cy + 16); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(6,182,212,0.25)';
      ctx.beginPath(); ctx.arc(cx, by + bs - 58, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(cx, by + bs - 58, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      break;
    }

    case 'chess-pro': {
      const size = 304;
      const cell = size / 8;
      const sx = (w - size) / 2;
      const sy = (h - size) / 2;

      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 36;
      roundRectPath(ctx, sx - 12, sy - 12, size + 24, size + 24, 16);
      ctx.fillStyle = '#1f2937';
      ctx.fill();
      ctx.shadowBlur = 0;

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isLight = (r + c) % 2 === 0;
          ctx.fillStyle = isLight ? '#ebecd0' : '#739552';
          ctx.fillRect(sx + c * cell, sy + r * cell, cell, cell);
        }
      }

      // Highlighted tactical move squares
      ctx.fillStyle = 'rgba(250,204,21,0.48)';
      ctx.fillRect(sx + 3 * cell, sy + 4 * cell, cell, cell);
      ctx.fillRect(sx + 4 * cell, sy + 2 * cell, cell, cell);

      // Legal move indicator dots
      [[4, 3], [5, 3], [5, 5]].forEach(([c, r]) => {
        ctx.fillStyle = 'rgba(15,23,42,0.35)';
        ctx.beginPath();
        ctx.arc(sx + c * cell + cell / 2, sy + r * cell + cell / 2, 7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Dramatic chess pieces with soft shadows
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 78px serif';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#0f172a';
      ctx.fillText('♞', sx + 2.6 * cell, sy + 4.3 * cell);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('♕', sx + 5.1 * cell, sy + 3.2 * cell);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 54px serif';
      ctx.fillText('♔', sx + 3.8 * cell, sy + 1.6 * cell);
      ctx.shadowBlur = 0;
      break;
    }

    case 'laser-aim': {
      // Tactical radar grid
      ctx.strokeStyle = 'rgba(34,211,238,0.16)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Curved target velocity path
      const trail = ctx.createLinearGradient(90, 260, 420, 145);
      trail.addColorStop(0, 'transparent');
      trail.addColorStop(1, 'rgba(52,211,153,0.9)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(80, 260);
      ctx.bezierCurveTo(200, 75, 310, 240, 425, 148);
      ctx.stroke();

      // Ghost trail circles
      [[190, 178, 12, 0.16], [280, 186, 16, 0.25], [358, 168, 22, 0.4]].forEach(([x, y, r, a]) => {
        ctx.strokeStyle = `rgba(52,211,153,${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      });

      // Target sphere with concentric ring
      drawGlowOrb(ctx, 425, 148, 36, 'rgba(16,185,129,0.85)', 0.9);
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(425, 148, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(425, 148, 60, -0.5, 1.8); ctx.stroke();

      // Ruby laser beam + lens flare
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 24;
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(72, 326); ctx.lineTo(425, 148); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(72, 326); ctx.lineTo(425, 148); ctx.stroke();
      ctx.shadowBlur = 0;

      // Crosshair lock dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(425, 148, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'party-duel-4p': {
      const hw = w / 2;
      const hh = h / 2;
      const quads: Array<[number, number, string, string]> = [
        [24, 22, '#06b6d4', 'P1'],
        [hw + 12, 22, '#f59e0b', 'P2'],
        [24, hh + 12, '#10b981', 'P3'],
        [hw + 12, hh + 12, '#f43f5e', 'P4'],
      ];
      quads.forEach(([x, y, c, label]) => {
        roundRectPath(ctx, x, y, hw - 36, hh - 34, 24);
        const qg = ctx.createLinearGradient(x, y, x + hw - 36, y + hh - 34);
        qg.addColorStop(0, `${c}88`);
        qg.addColorStop(1, `${c}28`);
        ctx.fillStyle = qg;
        ctx.fill();
        ctx.strokeStyle = `${c}dd`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = 'bold 34px "Silkscreen", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + (hw - 36) / 2, y + (hh - 34) / 2);
      });

      // Center crown badge
      drawGlowOrb(ctx, hw, hh, 40, 'rgba(250,204,21,0.75)', 0.6);
      ctx.fillStyle = '#090f1a';
      ctx.beginPath(); ctx.arc(hw, hh, 48, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1-4P', hw, hh + 1);
      break;
    }

    case 'pro-reflex': {
      // Volumetric perspective floor grid
      const hg = ctx.createLinearGradient(0, h * 0.42, 0, h);
      hg.addColorStop(0, 'rgba(6,182,212,0.22)');
      hg.addColorStop(1, 'rgba(2,6,23,0.92)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, h * 0.48, w, h * 0.52);

      ctx.strokeStyle = 'rgba(34,211,238,0.28)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 10; i++) {
        const y = h * 0.5 + Math.pow(i / 10, 1.5) * h * 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.42); ctx.lineTo((i / 10) * w * 1.4 - w * 0.2, h); ctx.stroke();
      }

      // Luminous target spheres
      drawGlowOrb(ctx, 210, 146, 30, '#22d3ee', 0.95);
      drawGlowOrb(ctx, 430, 128, 24, '#38bdf8', 0.9);
      drawGlowOrb(ctx, 325, 194, 42, '#10b981', 0.95);

      // Precision FPS reticle
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(295, 194); ctx.lineTo(314, 194);
      ctx.moveTo(336, 194); ctx.lineTo(355, 194);
      ctx.moveTo(325, 164); ctx.lineTo(325, 183);
      ctx.moveTo(325, 205); ctx.lineTo(325, 224);
      ctx.stroke();
      break;
    }

    case 'neon-cube-dash': {
      // Synthwave twilight sky + sun disc
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sky.addColorStop(0, '#0f0728');
      sky.addColorStop(1, '#3b0764');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.72);

      drawGlowOrb(ctx, 500, 110, 62, 'rgba(236,72,153,0.75)', 0.5);
      // Obsidian floor
      ctx.fillStyle = '#090717';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, h * 0.72); ctx.lineTo(w, h * 0.72); ctx.stroke();
      ctx.shadowBlur = 0;

      // Triple neon crystal spikes
      [355, 415, 475].forEach((sx) => {
        const sg = ctx.createLinearGradient(sx, h * 0.5, sx, h * 0.72);
        sg.addColorStop(0, '#f9a8d4');
        sg.addColorStop(1, '#be185d');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(sx, h * 0.72); ctx.lineTo(sx + 26, h * 0.5); ctx.lineTo(sx + 52, h * 0.72); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fbcfe8';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Glowing trail behind cube
      const tr = ctx.createLinearGradient(25, 0, 232, 0);
      tr.addColorStop(0, 'transparent');
      tr.addColorStop(1, 'rgba(34,211,238,0.85)');
      ctx.fillStyle = tr;
      ctx.fillRect(25, 148, 207, 24);

      // Jumping hero cube
      ctx.translate(232, 160);
      ctx.rotate(-0.32);
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 28;
      roundRectPath(ctx, -36, -36, 72, 72, 10);
      ctx.fillStyle = '#06b6d4';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      roundRectPath(ctx, -26, -26, 52, 52, 6);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-14, -10, 10, 10);
      ctx.fillRect(6, -10, 10, 10);
      break;
    }

    case 'galactic-defender': {
      // Nebula & twinkling stars
      for (let i = 0; i < 65; i++) {
        const sx = (i * 113) % w;
        const sy = (i * 67) % h;
        ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 6) * 0.13})`;
        ctx.beginPath(); ctx.arc(sx, sy, i % 9 === 0 ? 2.8 : 1.5, 0, Math.PI * 2); ctx.fill();
      }
      drawGlowOrb(ctx, 180, 120, 90, 'rgba(139,92,246,0.35)', 0.12);
      drawGlowOrb(ctx, 470, 210, 80, 'rgba(56,189,248,0.35)', 0.14);

      // Twin plasma bolts
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#e0f2fe';
      roundRectPath(ctx, 294, 124, 6, 46, 3); ctx.fill();
      roundRectPath(ctx, 340, 102, 6, 46, 3); ctx.fill();
      ctx.shadowBlur = 0;

      // Crimson boss cruiser
      const boss = ctx.createLinearGradient(200, 48, 440, 128);
      boss.addColorStop(0, '#fb7185');
      boss.addColorStop(0.5, '#e11d48');
      boss.addColorStop(1, '#881337');
      ctx.fillStyle = boss;
      ctx.beginPath();
      ctx.moveTo(320, 46); ctx.lineTo(438, 92); ctx.lineTo(395, 118);
      ctx.lineTo(320, 102); ctx.lineTo(245, 118); ctx.lineTo(202, 92);
      ctx.closePath();
      ctx.fill();
      drawGlowOrb(ctx, 320, 86, 12, '#fda4af', 0.9);

      // Player interceptor + exhaust flame
      drawGlowOrb(ctx, 320, 312, 18, '#38bdf8', 0.85);
      const ship = ctx.createLinearGradient(260, 224, 380, 304);
      ship.addColorStop(0, '#7dd3fc');
      ship.addColorStop(1, '#0284c7');
      ctx.fillStyle = ship;
      ctx.beginPath();
      ctx.moveTo(320, 222); ctx.lineTo(376, 302); ctx.lineTo(320, 282); ctx.lineTo(264, 302);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(320, 240); ctx.lineTo(334, 272); ctx.lineTo(306, 272); ctx.closePath(); ctx.fill();
      break;
    }

    case 'skyblock-obby': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0284c7');
      sky.addColorStop(0.58, '#38bdf8');
      sky.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawGlowOrb(ctx, 515, 76, 46, 'rgba(254,240,138,0.85)', 0.9);

      // Layered clouds
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      roundRectPath(ctx, 48, 42, 130, 30, 14); ctx.fill();
      roundRectPath(ctx, 84, 26, 70, 24, 12); ctx.fill();
      roundRectPath(ctx, 370, 58, 140, 28, 14); ctx.fill();

      // Isometric 3D voxel floating islands
      const drawIsland = (x: number, y: number, iw: number, ih: number, top: string, side: string, deep: string) => {
        ctx.fillStyle = deep;
        ctx.beginPath(); ctx.moveTo(x + iw, y + 18); ctx.lineTo(x + iw + 16, y + 6); ctx.lineTo(x + iw + 16, y + ih + 6); ctx.lineTo(x + iw, y + ih + 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = side;
        ctx.fillRect(x, y + 16, iw, ih);
        ctx.fillStyle = top;
        ctx.fillRect(x, y, iw, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y - 12); ctx.lineTo(x + iw + 16, y - 12); ctx.lineTo(x + iw, y); ctx.closePath(); ctx.fill();
      };
      drawIsland(68, 250, 114, 34, '#22c55e', '#78350f', '#451a03');
      drawIsland(216, 206, 112, 30, '#38bdf8', '#0284c7', '#0c4a6e');
      drawIsland(366, 160, 110, 30, '#84cc16', '#3f6212', '#1a2e05');
      drawIsland(506, 114, 92, 28, '#facc15', '#b45309', '#78350f');
      // Summit star trophy
      drawGlowOrb(ctx, 552, 82, 16, '#fef08a', 0.95);
      break;
    }

    case 'top-down-tactical': {
      ctx.strokeStyle = 'rgba(249,115,22,0.16)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Player sight cone
      const cone = ctx.createRadialGradient(148, 246, 12, 148, 246, 360);
      cone.addColorStop(0, 'rgba(34,211,238,0.28)');
      cone.addColorStop(1, 'transparent');
      ctx.fillStyle = cone;
      ctx.beginPath(); ctx.moveTo(148, 246); ctx.lineTo(540, 20); ctx.lineTo(610, 220); ctx.closePath(); ctx.fill();

      // Tactical bunker cover with cast shadows
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(244, 124, 96, 48);
      ctx.fillRect(386, 212, 76, 76);
      ctx.fillStyle = '#334155';
      ctx.fillRect(236, 116, 96, 48);
      ctx.fillRect(378, 204, 76, 76);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(236, 116, 96, 48);
      ctx.strokeRect(378, 204, 76, 76);

      // Live bullet tracer + muzzle spark
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(164, 238); ctx.lineTo(476, 114); ctx.stroke();
      ctx.shadowBlur = 0;
      drawGlowOrb(ctx, 184, 230, 12, '#f97316', 0.95);

      // Operators
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(148, 246, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(492, 108, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 3; ctx.stroke();
      break;
    }

    case 'cyber-runner-3d': {
      // Neon skyline silhouettes + horizon glow
      const hsky = ctx.createLinearGradient(0, 0, 0, h * 0.44);
      hsky.addColorStop(0, '#090418');
      hsky.addColorStop(1, '#581c87');
      ctx.fillStyle = hsky;
      ctx.fillRect(0, 0, w, h * 0.44);

      drawGlowOrb(ctx, w * 0.5, h * 0.34, 58, 'rgba(232,121,249,0.8)', 0.65);

      // City buildings
      ctx.fillStyle = '#0f0722';
      [[20, 88, 48], [82, 54, 42], [140, 102, 56], [440, 74, 50], [506, 46, 44], [568, 92, 52]].forEach(([bx, bh, bw]) => {
        ctx.fillRect(bx, h * 0.36 - bh, bw, bh + 30);
      });

      // 3-lane highway deck
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.moveTo(46, h); ctx.lineTo(276, h * 0.36); ctx.lineTo(364, h * 0.36); ctx.lineTo(594, h); ctx.closePath(); ctx.fill();

      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(46, h); ctx.lineTo(276, h * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(594, h); ctx.lineTo(364, h * 0.36); ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(34,211,238,0.68)';
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 14]);
      ctx.beginPath(); ctx.moveTo(228, h); ctx.lineTo(306, h * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(412, h); ctx.lineTo(334, h * 0.36); ctx.stroke();
      ctx.setLineDash([]);

      // Floating gleaming coins
      [[320, 190, 12], [320, 238, 17], [320, 296, 23]].forEach(([cx, cy, cr]) => {
        drawGlowOrb(ctx, cx, cy, cr, '#facc15', 0.85);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(cx, cy, cr * 0.72, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }

    case 'neon-cell-io': {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Tiny glowing nutrient pellets
      [[100, 240, '#facc15'], [200, 72, '#38bdf8'], [380, 296, '#fb7185'], [540, 200, '#a78bfa'], [420, 68, '#34d399']].forEach(([x, y, c]) => {
        drawGlowOrb(ctx, x as number, y as number, 7, c as string, 0.9);
      });

      const cells: Array<[number, number, number, string]> = [
        [274, 186, 68, '#10b981'],
        [466, 126, 38, '#818cf8'],
        [136, 110, 26, '#f43f5e'],
        [456, 264, 22, '#facc15'],
      ];
      cells.forEach(([x, y, r, c]) => {
        const cg = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
        cg.addColorStop(0, '#ffffffaa');
        cg.addColorStop(0.28, c);
        cg.addColorStop(1, `${c}cc`);
        ctx.shadowColor = c;
        ctx.shadowBlur = 24;
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      });
      break;
    }

    case 'turbo-climb': {
      const sun = ctx.createLinearGradient(0, 0, 0, h);
      sun.addColorStop(0, '#7c2d12');
      sun.addColorStop(0.55, '#db2777');
      sun.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      drawGlowOrb(ctx, 470, 108, 56, 'rgba(254,240,138,0.9)', 0.95);

      // Distant canyon ridge
      ctx.fillStyle = 'rgba(30,27,75,0.65)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 200); ctx.lineTo(130, 140); ctx.lineTo(250, 195);
      ctx.lineTo(390, 128); ctx.lineTo(540, 178); ctx.lineTo(w, 150); ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Asphalt hill track
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) {
        ctx.lineTo(x, h * 0.74 - Math.sin(x * 0.012) * 32 - x * 0.08);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y = h * 0.74 - Math.sin(x * 0.012) * 32 - x * 0.08;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Buggy with headlights & dust sparks
      ctx.translate(274, 210);
      ctx.rotate(-0.2);
      roundRectPath(ctx, -56, -32, 112, 34, 12);
      ctx.fillStyle = '#fb7185';
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath(); ctx.moveTo(-24, -32); ctx.lineTo(16, -32); ctx.lineTo(28, -50); ctx.lineTo(-14, -50); ctx.closePath(); ctx.fill();
      [[-36, 10], [36, 10]].forEach(([wx, wy]) => {
        ctx.fillStyle = '#020617';
        ctx.beginPath(); ctx.arc(wx, wy, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(wx, wy, 9, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }

    case 'cyber-brick': {
      const rows = [
        ['#f43f5e', '#fb7185'],
        ['#f59e0b', '#fcd34d'],
        ['#06b6d4', '#67e8f9'],
        ['#a855f7', '#d8b4fe'],
      ];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const x = 44 + c * 92;
          const y = 38 + r * 34;
          const bgBrick = ctx.createLinearGradient(x, y, x, y + 24);
          bgBrick.addColorStop(0, rows[r][1]);
          bgBrick.addColorStop(1, rows[r][0]);
          roundRectPath(ctx, x, y, 82, 24, 6);
          ctx.fillStyle = bgBrick;
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x + 4, y + 3, 74, 4);
        }
      }

      // Comet plasma trail
      const tr = ctx.createLinearGradient(255, 290, 355, 212);
      tr.addColorStop(0, 'transparent');
      tr.addColorStop(1, 'rgba(56,189,248,0.8)');
      ctx.strokeStyle = tr;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(255, 290); ctx.lineTo(355, 212); ctx.stroke();

      drawGlowOrb(ctx, 355, 212, 16, '#ffffff', 1);

      // Chrome glowing paddle
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 24;
      roundRectPath(ctx, 224, 302, 192, 20, 10);
      const pg = ctx.createLinearGradient(224, 302, 416, 322);
      pg.addColorStop(0, '#0284c7');
      pg.addColorStop(0.5, '#e0f2fe');
      pg.addColorStop(1, '#0284c7');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }

    case 'blade-slicer': {
      const fruits: Array<[number, number, number, string, string]> = [
        [226, 174, 44, '#ef4444', '#fca5a5'],
        [412, 204, 38, '#eab308', '#fef08a'],
        [332, 106, 30, '#22c55e', '#86efac'],
      ];
      fruits.forEach(([x, y, r, c, hi]) => {
        const fg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
        fg.addColorStop(0, hi);
        fg.addColorStop(0.55, c);
        fg.addColorStop(1, '#09090b');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Double-layered katana energy slash
      ctx.lineCap = 'round';
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 26;
      ctx.strokeStyle = 'rgba(251,113,133,0.75)';
      ctx.lineWidth = 18;
      ctx.beginPath(); ctx.moveTo(64, 290); ctx.quadraticCurveTo(320, 148, 578, 54); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(64, 290); ctx.quadraticCurveTo(320, 148, 578, 54); ctx.stroke();
      ctx.shadowBlur = 0;
      break;
    }

    case 'neon-grid-defense': {
      ctx.strokeStyle = 'rgba(34,211,238,0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Glowing cyber path
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 48;
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(0, 124); ctx.lineTo(270, 124); ctx.lineTo(270, 250); ctx.lineTo(w, 250); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,211,238,0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 12]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Turret bases
      [[156, 192, '#22d3ee'], [404, 146, '#facc15']].forEach(([x, y, c]) => {
        ctx.fillStyle = '#0f172a';
        roundRectPath(ctx, x as number, y as number, 48, 48, 12); ctx.fill();
        ctx.strokeStyle = c as string; ctx.lineWidth = 3.5; ctx.stroke();
        drawGlowOrb(ctx, (x as number) + 24, (y as number) + 24, 12, c as string, 0.9);
      });

      // Live turret beam zapping enemy drone
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(180, 216); ctx.lineTo(270, 124); ctx.stroke();
      ctx.shadowBlur = 0;
      drawGlowOrb(ctx, 270, 124, 16, '#f43f5e', 0.95);
      break;
    }

    case 'neon-beat-tiles': {
      const lw = w / 4;
      for (let i = 1; i < 4; i++) {
        ctx.strokeStyle = 'rgba(192,132,252,0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(i * lw, 0); ctx.lineTo(i * lw, h); ctx.stroke();
      }
      const notes: Array<[number, number, number, string]> = [
        [0, 24, 86, '#c084fc'],
        [2, 62, 114, '#22d3ee'],
        [1, 152, 88, '#ec4899'],
        [3, 196, 82, '#38bdf8'],
      ];
      notes.forEach(([lane, y, nh, c]) => {
        ctx.shadowColor = c;
        ctx.shadowBlur = 20;
        roundRectPath(ctx, lane * lw + 16, y, lw - 32, nh, 12);
        const ng = ctx.createLinearGradient(0, y, 0, y + nh);
        ng.addColorStop(0, '#ffffffcc');
        ng.addColorStop(0.25, c);
        ng.addColorStop(1, c);
        ctx.fillStyle = ng;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      // Hit bar burst
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, h * 0.82); ctx.lineTo(w, h * 0.82); ctx.stroke();
      ctx.shadowBlur = 0;
      drawGlowOrb(ctx, lw * 2.5, h * 0.82, 24, '#22d3ee', 0.85);
      break;
    }
  }
  ctx.restore();

  // Subtle bottom & edge vignette for crisp foreground contrast
  const vig = ctx.createLinearGradient(0, h * 0.55, 0, h);
  vig.addColorStop(0, 'transparent');
  vig.addColorStop(1, 'rgba(3,7,14,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  ctx.restore();
}
