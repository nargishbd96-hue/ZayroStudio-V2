import type { ZayroGameId } from '../games/zayroGamesMeta';

export type ZayroStandaloneTool = 'animator' | 'ai-animator' | 'texture-gen' | '2d-to-3d' | 'skin-converter';
export type ZayroPortalKey = 'bloxd' | 'zayro' | 'games' | 'special';
export type ZayroModeKey = 'offline_mode' | 'online_mode';

export type ZayroRouteTarget =
  | { kind: 'mode'; mode: 'offline' | 'online' }
  | { kind: 'hubs' }
  | { kind: 'portal'; mode?: 'offline' | 'online'; portal: ZayroPortalKey }
  | { kind: 'standalone'; mode?: 'offline' | 'online'; tool: ZayroStandaloneTool }
  | { kind: 'tab'; mode?: 'offline' | 'online'; portal: 'bloxd' | 'zayro' | 'games'; tab: string }
  | { kind: 'game'; mode?: 'offline' | 'online'; gameId: ZayroGameId; roomCode?: string }
  | { kind: 'showcase'; mode?: 'offline' | 'online'; section: 'trailer' | 'analytics' | 'tutorial' };

export interface ZayroUrlEntry {
  id: string;
  url: string;
  category:
    | 'Mode & Hubs'
    | 'BloxdCut 3D Suite'
    | 'Bloxd Studio'
    | 'Zayro Studio'
    | 'Games Hub'
    | 'Individual Games';
  label: string;
  description: string;
  aliases?: string[];
  target: ZayroRouteTarget;
}

export const ZAYRO_URL_DIRECTORY: ZayroUrlEntry[] = [
  // Mode & Hubs
  {
    id: 'url-offline-mode',
    url: 'zayro://offline_mode',
    category: 'Mode & Hubs',
    label: 'Offline Mode Home',
    description: 'Enter Offline Mode hub selector (zero internet required)',
    aliases: ['offline', 'offline_mode/hubs'],
    target: { kind: 'mode', mode: 'offline' },
  },
  {
    id: 'url-online-mode',
    url: 'zayro://online_mode',
    category: 'Mode & Hubs',
    label: 'Online Mode Home',
    description: 'Enter Online Mode hub selector (live sync & multiplayer)',
    aliases: ['online', 'online_mode/hubs'],
    target: { kind: 'mode', mode: 'online' },
  },
  {
    id: 'url-hubs',
    url: 'zayro://hubs',
    category: 'Mode & Hubs',
    label: 'Hub Selector Portal',
    description: 'Open the 4-hub workspace selector overlay',
    aliases: ['home', 'portal', 'select'],
    target: { kind: 'hubs' },
  },
  {
    id: 'url-offline-bloxd-studio',
    url: 'zayro://offline_mode/bloxd_studio',
    category: 'Mode & Hubs',
    label: 'Bloxd Studio (Offline)',
    description: 'Open Bloxd Studio creator workspace in Offline Mode',
    aliases: ['bloxd_studio', 'bloxd'],
    target: { kind: 'portal', mode: 'offline', portal: 'bloxd' },
  },
  {
    id: 'url-online-bloxd-studio',
    url: 'zayro://online_mode/bloxd_studio',
    category: 'Mode & Hubs',
    label: 'Bloxd Studio (Online)',
    description: 'Open Bloxd Studio creator workspace in Online Mode',
    target: { kind: 'portal', mode: 'online', portal: 'bloxd' },
  },
  {
    id: 'url-online-zayro-studio',
    url: 'zayro://online_mode/zayro_studio',
    category: 'Mode & Hubs',
    label: 'Zayro Studio (Online)',
    description: 'Open official Zayro announcements, packs, live & giveaways',
    aliases: ['zayro_studio', 'zayro'],
    target: { kind: 'portal', mode: 'online', portal: 'zayro' },
  },
  {
    id: 'url-offline-games-hub',
    url: 'zayro://offline_mode/games_hub',
    category: 'Mode & Hubs',
    label: 'Games Hub (Offline)',
    description: 'Open 17 HD offline & P2P multiplayer games',
    aliases: ['games_hub', 'games'],
    target: { kind: 'portal', mode: 'offline', portal: 'games' },
  },
  {
    id: 'url-online-games-hub',
    url: 'zayro://online_mode/games_hub',
    category: 'Mode & Hubs',
    label: 'Games Hub (Online)',
    description: 'Open Games Hub with online multiplayer rooms ready',
    target: { kind: 'portal', mode: 'online', portal: 'games' },
  },
  {
    id: 'url-showcase-hub',
    url: 'zayro://offline_mode/showcase',
    category: 'Mode & Hubs',
    label: 'Trailer, Analytics & Tutorial Hub (5th Option)',
    description: 'Watch the pro-edited Studio Trailer, view live analytics & read tutorials',
    aliases: ['showcase', 'hub5'],
    target: { kind: 'showcase', section: 'trailer' },
  },
  {
    id: 'url-showcase-trailer',
    url: 'zayro://offline_mode/showcase/trailer',
    category: 'Mode & Hubs',
    label: 'Official Studio Trailer v2.0',
    description: 'Interactive cinematic trailer with mouse click FX, techno blur & zoom out',
    aliases: ['trailer', 'showcase/trailer'],
    target: { kind: 'showcase', section: 'trailer' },
  },
  {
    id: 'url-showcase-analytics',
    url: 'zayro://offline_mode/showcase/analytics',
    category: 'Mode & Hubs',
    label: 'Live App Views & Analytics',
    description: 'See total views, daily chart, hub popularity, trailer plays & activity log',
    aliases: ['analytics', 'views', 'stats', 'showcase/analytics'],
    target: { kind: 'showcase', section: 'analytics' },
  },
  {
    id: 'url-showcase-tutorial',
    url: 'zayro://offline_mode/showcase/tutorial',
    category: 'Mode & Hubs',
    label: 'Complete Tutorial & .TXT Guides',
    description: 'Open full studio tutorials, zayro:// URL directory & mobile guide',
    aliases: ['tutorial', 'guide', 'showcase/tutorial'],
    target: { kind: 'showcase', section: 'tutorial' },
  },

  // BloxdCut 3D Suite
  {
    id: 'url-bc-anim',
    url: 'zayro://offline_mode/bloxd_cut/animation_studio',
    category: 'BloxdCut 3D Suite',
    label: 'BloxdCut 3D Animation Studio',
    description: 'Multi-track 3D voxel animator (.glb, .bloxdschem, video export)',
    aliases: ['bloxd_cut', 'animator', 'bloxdcut', 'online_mode/bloxd_cut/animation_studio'],
    target: { kind: 'standalone', mode: 'offline', tool: 'animator' },
  },
  {
    id: 'url-bc-ai',
    url: 'zayro://offline_mode/bloxd_cut/ai_video_animator',
    category: 'BloxdCut 3D Suite',
    label: 'AI Video Animator',
    description: 'Direct 3D animated stories from uploaded skins & resource PNGs',
    aliases: ['ai_animator', 'online_mode/bloxd_cut/ai_video_animator'],
    target: { kind: 'standalone', mode: 'online', tool: 'ai-animator' },
  },
  {
    id: 'url-bc-auto-tex',
    url: 'zayro://offline_mode/bloxd_cut/auto_texture_gen',
    category: 'BloxdCut 3D Suite',
    label: 'Auto Texture Generator',
    description: 'Automated 1×1 Bloxd.io texture pack builder & 3D preview',
    aliases: ['auto_texture_gen', 'texture_gen', 'online_mode/bloxd_cut/auto_texture_gen'],
    target: { kind: 'standalone', mode: 'offline', tool: 'texture-gen' },
  },
  {
    id: 'url-bc-2d3d',
    url: 'zayro://offline_mode/bloxd_cut/2d_to_3d',
    category: 'BloxdCut 3D Suite',
    label: '2D to 3D (.GLB) Converter',
    description: 'Convert PNG/ZIP packs to 3D voxel .GLB & Blockbench editor',
    aliases: ['2d_to_3d', 'glb', 'blockbench', 'online_mode/bloxd_cut/2d_to_3d'],
    target: { kind: 'standalone', mode: 'offline', tool: '2d-to-3d' },
  },
  {
    id: 'url-bc-skin',
    url: 'zayro://offline_mode/bloxd_cut/skin_converter',
    category: 'BloxdCut 3D Suite',
    label: 'Skin Converter (64×64 .PNG)',
    description: 'GLB / Screenshot to 64×64 Minecraft & Bloxd skin editor',
    aliases: ['skin_converter', 'online_mode/bloxd_cut/skin_converter'],
    target: { kind: 'standalone', mode: 'offline', tool: 'skin-converter' },
  },

  // Bloxd Studio > Creator Studio / Strategy / Community
  {
    id: 'url-bloxd-wardrobe',
    url: 'zayro://offline_mode/bloxd_studio/creator_studio/wardrobe',
    category: 'Bloxd Studio',
    label: '3D Skin & Cosmetics Wardrobe',
    description: '3D avatar styling, Nametag Maker, PFP Maker & Sticker Sheet',
    aliases: ['bloxd_studio/wardrobe', 'wardrobe', 'bloxd_studio/creator_studio/bloxd_studio'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'bloxd-studio' },
  },
  {
    id: 'url-bloxd-texture-maker',
    url: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    category: 'Bloxd Studio',
    label: 'Texture Maker',
    description: 'Pixel-art texture editor (16/32/64/128px) & bulk pack converter',
    aliases: ['texture_maker', 'bloxd_studio/texture_maker', 'online_mode/bloxd_studio/creator_studio/texture_maker'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'texture-maker' },
  },
  {
    id: 'url-bloxd-thumbnail-maker',
    url: 'zayro://offline_mode/bloxd_studio/creator_studio/thumbnail_maker',
    category: 'Bloxd Studio',
    label: 'Thumbnail & Banner Maker',
    description: 'Create 16:9 YouTube thumbnails & 2560×1440 channel banners',
    aliases: ['thumbnail_maker', 'thumbnail', 'bloxd_studio/thumbnail_maker'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'thumbnail-maker' },
  },
  {
    id: 'url-bloxd-code-studio',
    url: 'zayro://offline_mode/bloxd_studio/creator_studio/code_studio',
    category: 'Bloxd Studio',
    label: 'Code Studio',
    description: 'Visual Bloxd WorldCode node graph & JavaScript generator',
    aliases: ['code_studio', 'code', 'bloxd_studio/code_studio'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'code-studio' },
  },
  {
    id: 'url-bloxd-screen-recorder',
    url: 'zayro://offline_mode/bloxd_studio/creator_studio/screen_recorder',
    category: 'Bloxd Studio',
    label: 'Screen Recorder',
    description: 'Capture gameplay clips with mic/audio and export locally',
    aliases: ['screen_recorder', 'recorder', 'bloxd_studio/screen_recorder'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'screen-recorder' },
  },
  {
    id: 'url-bloxd-strategy',
    url: 'zayro://offline_mode/bloxd_studio/strategy_board',
    category: 'Bloxd Studio',
    label: 'Strategy Board',
    description: 'Plan BedWars & SkyWars maps, rush arrows & team tactics',
    aliases: ['strategy_board', 'strategy'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'strategy-board' },
  },
  {
    id: 'url-bloxd-wiki',
    url: 'zayro://offline_mode/bloxd_studio/community/wiki',
    category: 'Bloxd Studio',
    label: 'Bloxd Wiki',
    description: 'Crafting guides, BedWars tips & studio documentation',
    aliases: ['wiki', 'bloxd_studio/wiki', 'online_mode/bloxd_studio/community/wiki'],
    target: { kind: 'tab', mode: 'offline', portal: 'bloxd', tab: 'wiki' },
  },
  {
    id: 'url-bloxd-chat',
    url: 'zayro://online_mode/bloxd_studio/community/chat',
    category: 'Bloxd Studio',
    label: 'Chat Media',
    description: 'Official Zayro Lounge, custom group chats & direct messages',
    aliases: ['chat', 'online_mode/zayro_studio/chat', 'bloxd_studio/chat'],
    target: { kind: 'tab', mode: 'online', portal: 'bloxd', tab: 'chat' },
  },
  {
    id: 'url-bloxd-meetings',
    url: 'zayro://online_mode/bloxd_studio/community/meetings',
    category: 'Bloxd Studio',
    label: 'Meet & Calls',
    description: 'Audio and video squad rooms & voice calls',
    aliases: ['meetings', 'calls', 'meet'],
    target: { kind: 'tab', mode: 'online', portal: 'bloxd', tab: 'meetings' },
  },

  // Zayro Studio
  {
    id: 'url-zayro-posts',
    url: 'zayro://online_mode/zayro_studio/announcements',
    category: 'Zayro Studio',
    label: 'Announcements & Posts',
    description: 'Official updates, news & community posts from Zayro',
    aliases: ['posts', 'announcements', 'online_mode/zayro_studio/posts'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'posts' },
  },
  {
    id: 'url-zayro-resources',
    url: 'zayro://online_mode/zayro_studio/resources',
    category: 'Zayro Studio',
    label: 'Official Packs & Resources',
    description: 'Download verified texture packs, mods & schematics',
    aliases: ['resources', 'packs'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'resources' },
  },
  {
    id: 'url-zayro-videos',
    url: 'zayro://online_mode/zayro_studio/videos',
    category: 'Zayro Studio',
    label: 'YouTube Videos',
    description: 'Curated showcase & tutorial videos',
    aliases: ['videos', 'youtube'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'videos' },
  },
  {
    id: 'url-zayro-live',
    url: 'zayro://online_mode/zayro_studio/live',
    category: 'Zayro Studio',
    label: 'Live Streams',
    description: 'Watch live streams & broadcast gameplay',
    aliases: ['live', 'streams'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'live' },
  },
  {
    id: 'url-zayro-giveaway',
    url: 'zayro://online_mode/zayro_studio/giveaway',
    category: 'Zayro Studio',
    label: 'Giveaway Spin Wheel',
    description: 'Join prize wheels and win featured texture packs',
    aliases: ['giveaway', 'spin'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'giveaway' },
  },
  {
    id: 'url-zayro-social',
    url: 'zayro://online_mode/zayro_studio/social',
    category: 'Zayro Studio',
    label: 'Social Links',
    description: 'Creator channels, Discord & official links',
    aliases: ['social', 'discord'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'social' },
  },
  {
    id: 'url-zayro-profiles',
    url: 'zayro://online_mode/zayro_studio/profiles',
    category: 'Zayro Studio',
    label: 'Member Profiles',
    description: 'Browse studio members, XP, ranks & trophies',
    aliases: ['profiles', 'members'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'profiles' },
  },
  {
    id: 'url-zayro-admin',
    url: 'zayro://online_mode/zayro_studio/admin',
    category: 'Zayro Studio',
    label: 'Admin Panel (Owner/Admin)',
    description: 'Manage ranks, approvals, animations & studio settings',
    aliases: ['admin', 'admin_panel'],
    target: { kind: 'tab', mode: 'online', portal: 'zayro', tab: 'admin' },
  },

  // Games Hub Sections
  {
    id: 'url-games-portal',
    url: 'zayro://offline_mode/games_hub/games',
    category: 'Games Hub',
    label: 'Games Hub (All 17 Games)',
    description: 'Browse all 17 HD offline & online multiplayer games',
    aliases: ['games_hub/games', 'online_mode/games_hub/games'],
    target: { kind: 'tab', mode: 'offline', portal: 'games', tab: 'games' },
  },
  {
    id: 'url-games-survival',
    url: 'zayro://offline_mode/games_hub/bloxd_survival',
    category: 'Games Hub',
    label: 'Bloxd Survival 3D',
    description: '3D voxel survival sandbox with shaders & crafting',
    aliases: ['bloxd_survival', 'survival'],
    target: { kind: 'tab', mode: 'offline', portal: 'games', tab: 'bloxd-survival' },
  },
  {
    id: 'url-games-codm',
    url: 'zayro://offline_mode/games_hub/codm',
    category: 'Games Hub',
    label: 'CODM 3D Tactical Shooter',
    description: '3D FPS arena vs Bots or multiplayer rooms',
    aliases: ['codm', 'online_mode/games_hub/codm'],
    target: { kind: 'tab', mode: 'offline', portal: 'games', tab: 'codm' },
  },
  {
    id: 'url-games-base',
    url: 'zayro://online_mode/games_hub/base_game',
    category: 'Games Hub',
    label: 'Base Game (Live Bloxd.io)',
    description: 'Play official live Bloxd.io servers inside Zayro Studio',
    aliases: ['base_game'],
    target: { kind: 'tab', mode: 'online', portal: 'games', tab: 'base-game' },
  },

  // Individual Games (Deep-link right into fullscreen theater!)
  {
    id: 'url-game-ludo',
    url: 'zayro://online_mode/games_hub/games/ludo_king',
    category: 'Individual Games',
    label: 'Ludo King Arena (1–4P Online)',
    description: 'Launch Ludo King directly with 2–4P online room lobby',
    aliases: ['ludo_king', 'ludo', 'offline_mode/games_hub/games/ludo_king'],
    target: { kind: 'game', gameId: 'ludo-king' },
  },
  {
    id: 'url-game-carrom',
    url: 'zayro://online_mode/games_hub/games/carrom_board',
    category: 'Individual Games',
    label: 'Carrom Board Pro (2P Online)',
    description: 'Launch Carrom Board Pro directly with 2P online room lobby',
    aliases: ['carrom_board', 'carrom', 'offline_mode/games_hub/games/carrom_board'],
    target: { kind: 'game', gameId: 'carrom-board' },
  },
  {
    id: 'url-game-chess',
    url: 'zayro://online_mode/games_hub/games/chess_pro',
    category: 'Individual Games',
    label: 'Chess Pro Arena (2P Online)',
    description: 'Launch Chess Pro directly with 2P online room lobby',
    aliases: ['chess_pro', 'chess', 'offline_mode/games_hub/games/chess_pro'],
    target: { kind: 'game', gameId: 'chess-pro' },
  },
  {
    id: 'url-game-party',
    url: 'zayro://online_mode/games_hub/games/party_duel_4p',
    category: 'Individual Games',
    label: '1–4P Party Hub (Online MP)',
    description: 'Launch 4P Reflex Duel, Connect 4 & Fake Artist directly',
    aliases: ['party_duel_4p', 'party_duel', 'party', 'offline_mode/games_hub/games/party_duel_4p'],
    target: { kind: 'game', gameId: 'party-duel-4p' },
  },
  {
    id: 'url-game-laser',
    url: 'zayro://offline_mode/games_hub/games/laser_aim',
    category: 'Individual Games',
    label: 'Laser Aim Tracker',
    description: 'Launch Laser Pointer continuous tracking trainer',
    aliases: ['laser_aim', 'laser'],
    target: { kind: 'game', gameId: 'laser-aim' },
  },
  {
    id: 'url-game-reflex',
    url: 'zayro://offline_mode/games_hub/games/pro_reflex',
    category: 'Individual Games',
    label: 'Pro Reflex Aim Trainer',
    description: 'Launch 3D FPS aim trainer directly',
    aliases: ['pro_reflex'],
    target: { kind: 'game', gameId: 'pro-reflex' },
  },
  {
    id: 'url-game-cube',
    url: 'zayro://offline_mode/games_hub/games/neon_cube_dash',
    category: 'Individual Games',
    label: 'Neon Cube Dash',
    description: 'Launch synthwave rhythm cube runner',
    aliases: ['neon_cube_dash'],
    target: { kind: 'game', gameId: 'neon-cube-dash' },
  },
  {
    id: 'url-game-galactic',
    url: 'zayro://offline_mode/games_hub/games/galactic_defender',
    category: 'Individual Games',
    label: 'Galactic Defender',
    description: 'Launch space boss shooter arcade game',
    aliases: ['galactic_defender'],
    target: { kind: 'game', gameId: 'galactic-defender' },
  },
  {
    id: 'url-game-obby',
    url: 'zayro://offline_mode/games_hub/games/skyblock_obby',
    category: 'Individual Games',
    label: 'Skyblock 3D Obby',
    description: 'Launch 3D voxel parkour course',
    aliases: ['skyblock_obby'],
    target: { kind: 'game', gameId: 'skyblock-obby' },
  },
  {
    id: 'url-game-tactical',
    url: 'zayro://offline_mode/games_hub/games/top_down_tactical',
    category: 'Individual Games',
    label: 'Top-Down Tactical',
    description: 'Launch arena shooter against AI bots',
    aliases: ['top_down_tactical'],
    target: { kind: 'game', gameId: 'top-down-tactical' },
  },
  {
    id: 'url-game-runner',
    url: 'zayro://offline_mode/games_hub/games/cyber_runner_3d',
    category: 'Individual Games',
    label: 'Cyber Runner 3D',
    description: 'Launch endless 3-lane highway runner',
    aliases: ['cyber_runner_3d'],
    target: { kind: 'game', gameId: 'cyber-runner-3d' },
  },
  {
    id: 'url-game-cell',
    url: 'zayro://offline_mode/games_hub/games/neon_cell_io',
    category: 'Individual Games',
    label: 'Neon Cell.io',
    description: 'Launch arena growth game',
    aliases: ['neon_cell_io'],
    target: { kind: 'game', gameId: 'neon-cell-io' },
  },
  {
    id: 'url-game-climb',
    url: 'zayro://offline_mode/games_hub/games/turbo_climb',
    category: 'Individual Games',
    label: 'Turbo Climb',
    description: 'Launch buggy hill climber game',
    aliases: ['turbo_climb'],
    target: { kind: 'game', gameId: 'turbo-climb' },
  },
  {
    id: 'url-game-brick',
    url: 'zayro://offline_mode/games_hub/games/cyber_brick',
    category: 'Individual Games',
    label: 'Cyber Brick',
    description: 'Launch neon brick breaker game',
    aliases: ['cyber_brick'],
    target: { kind: 'game', gameId: 'cyber-brick' },
  },
  {
    id: 'url-game-blade',
    url: 'zayro://offline_mode/games_hub/games/blade_slicer',
    category: 'Individual Games',
    label: 'Blade Slicer',
    description: 'Launch katana fruit slicer arcade',
    aliases: ['blade_slicer'],
    target: { kind: 'game', gameId: 'blade-slicer' },
  },
  {
    id: 'url-game-td',
    url: 'zayro://offline_mode/games_hub/games/neon_grid_defense',
    category: 'Individual Games',
    label: 'Neon Grid Defense',
    description: 'Launch 15-wave tower defense strategy game',
    aliases: ['neon_grid_defense'],
    target: { kind: 'game', gameId: 'neon-grid-defense' },
  },
  {
    id: 'url-game-beat',
    url: 'zayro://offline_mode/games_hub/games/neon_beat_tiles',
    category: 'Individual Games',
    label: 'Neon Beat Tiles',
    description: 'Launch piano rhythm tiles game',
    aliases: ['neon_beat_tiles'],
    target: { kind: 'game', gameId: 'neon-beat-tiles' },
  },
];

function normalizePath(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^zayro:\/\//i, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/-/g, '_');
}

export function parseZayroUrl(rawInput: string): ZayroUrlEntry | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const [pathOnly] = trimmed.split('?');
  const norm = normalizePath(pathOnly);
  if (!norm) return null;

  // Direct exact URL or alias match
  for (const entry of ZAYRO_URL_DIRECTORY) {
    if (normalizePath(entry.url) === norm) return entry;
    if (entry.aliases?.some((a) => normalizePath(a) === norm)) return entry;
  }

  // Allow swapping offline_mode <-> online_mode prefix on any valid route
  const withoutMode = norm.replace(/^(offline_mode|online_mode)\//, '');
  const requestedMode: 'offline' | 'online' | undefined = norm.startsWith('online_mode')
    ? 'online'
    : norm.startsWith('offline_mode')
      ? 'offline'
      : undefined;

  for (const entry of ZAYRO_URL_DIRECTORY) {
    const entryWithoutMode = normalizePath(entry.url).replace(/^(offline_mode|online_mode)\//, '');
    if (entryWithoutMode === withoutMode) {
      if (requestedMode && entry.target.kind !== 'hubs' && entry.target.kind !== 'mode') {
        return {
          ...entry,
          url: `zayro://${requestedMode === 'online' ? 'online_mode' : 'offline_mode'}/${entryWithoutMode}`,
          target: { ...entry.target, mode: requestedMode },
        };
      }
      return entry;
    }
  }

  // Final match by trailing segment (e.g. "texture_maker" or "ludo_king")
  const parts = withoutMode.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  if (last) {
    for (const entry of ZAYRO_URL_DIRECTORY) {
      const entryParts = normalizePath(entry.url).split('/').filter(Boolean);
      if (entryParts[entryParts.length - 1] === last) {
        return entry;
      }
    }
  }

  return null;
}

export function buildCurrentZayroUrl(opts: {
  isOfflineMode: boolean;
  portalMode: 'select' | 'bloxd' | 'zayro' | 'games';
  activeTab: string;
}): string {
  const modePrefix = opts.isOfflineMode ? 'offline_mode' : 'online_mode';
  if (opts.portalMode === 'select') return `zayro://${modePrefix}`;
  if (opts.activeTab === 'hub') {
    const hubSlug =
      opts.portalMode === 'bloxd'
        ? 'bloxd_studio'
        : opts.portalMode === 'zayro'
          ? 'zayro_studio'
          : 'games_hub';
    return `zayro://${modePrefix}/${hubSlug}`;
  }

  const found = ZAYRO_URL_DIRECTORY.find(
    (e) => e.target.kind === 'tab' && e.target.tab === opts.activeTab
  );
  if (found) {
    const stripped = normalizePath(found.url).replace(/^(offline_mode|online_mode)\//, '');
    return `zayro://${modePrefix}/${stripped}`;
  }

  return `zayro://${modePrefix}/${opts.activeTab.replace(/-/g, '_')}`;
}
