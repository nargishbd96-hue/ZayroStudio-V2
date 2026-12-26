import { ZAYRO_URL_DIRECTORY } from './zayroProtocol';

export type TutorialModeKey = 'Offline Mode' | 'Online Mode' | 'Desktop App';
export type TutorialHubKey =
  | 'Startup & Top Bar'
  | 'BloxdCut 3D Suite'
  | 'Bloxd Studio'
  | 'Zayro Studio'
  | 'Games Hub'
  | 'Windows Desktop Package';

export interface TutorialRouteCombination {
  id: string;
  mode: TutorialModeKey;
  hub: TutorialHubKey;
  path: string;
  summary: string;
  statusTag: '100% Offline' | 'Online Sync' | 'Offline + Online' | 'Online Required' | 'Owner / Admin';
}

export const TUTORIAL_PATH_COMBINATIONS: TutorialRouteCombination[] = [
  // =========================================================================
  // STARTUP & TOP BAR (OFFLINE + ONLINE)
  // =========================================================================
  {
    id: 'top-startup-offline',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Startup Screen > Offline Mode',
    summary: 'Opens immediately with zero internet or login; activates all offline studios and 17+ local games.',
    statusTag: '100% Offline',
  },
  {
    id: 'top-startup-online',
    mode: 'Online Mode',
    hub: 'Startup & Top Bar',
    path: 'Startup Screen > Online Mode > Login / Sign Up / Zayro Setup',
    summary: 'Sign in with username/password to sync chat, calls, live streams, packs, ranks, and multiplayer servers.',
    statusTag: 'Online Sync',
  },
  {
    id: 'top-search-offline',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Offline Mode > Top Bar > Global Search Box',
    summary: 'Type any keyword (glb, skin, thumbnail, ludo, codm, texture) to jump directly to any studio or game.',
    statusTag: '100% Offline',
  },
  {
    id: 'top-mode-switch',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Offline Mode > Top Bar > Switch Mode / Hubs Selector',
    summary: 'Switch between Offline Mode and Online Mode or open the 4-Hub Portal Selector anytime.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'top-appearance',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Offline Mode > Top Bar > Biome Background / Music / 16:9 Fit / FaceCam',
    summary: 'Customize Minecraft biome wallpapers, local background music, 16:9 studio layout, and camera overlay.',
    statusTag: '100% Offline',
  },
  {
    id: 'top-tutorial-download',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Offline Mode > Top Bar > Tutorial Box > Download Complete Tutorial (.TXT)',
    summary: 'Browse every route combination on-screen or download ZayroStudio_Complete_Tutorial.txt.',
    statusTag: '100% Offline',
  },
  {
    id: 'top-app-download',
    mode: 'Offline Mode',
    hub: 'Startup & Top Bar',
    path: 'Offline Mode > Top Bar > Download App > Install PWA / Windows .ZIP (.EXE Builder)',
    summary: 'Install as a standalone offline+online desktop/mobile app or download Windows launcher & .EXE builder.',
    statusTag: 'Offline + Online',
  },

  // =========================================================================
  // OFFLINE MODE > BLOXDCUT 3D SUITE (STANDALONE)
  // =========================================================================
  {
    id: 'off-bc-anim-main',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio',
    summary: 'Blank multi-track 3D voxel animator workspace — build scenes cleanly from scratch.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-anim-cast',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio > Cast / Skins / Clone / Swap Skin',
    summary: 'Add voxel actors, upload 64x64 .PNG skins or .GLB models, clone actors, and hot-swap skins anytime.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-anim-props',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio > Props, Weapons & 3D Maps',
    summary: 'Import .GLB weapons, attach items to RightHand/LeftHand bones, and load 3D maps/skyboxes.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-anim-actions',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio > Combat Actions, Camera, VFX & Script',
    summary: 'Insert Dash, Dodge, Combo Slash, Shoot, Slow-Mo, camera cuts, VFX bursts, and movie script directives.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-anim-timeline',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio > Multi-Track Timeline & Audio SFX',
    summary: 'Drag/trim keyframes with easing, import MP3/WAV SFX, save/load .JSON projects, and export .WebM/.MP4 video.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-ai-anim',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > AI Video Animator > Local 3D Story Stage & Fallback Choreography',
    summary: 'Stage custom skins/textures into multi-scene 3D choreography and export .WebM locally (AI Gemini needs Online).',
    statusTag: 'Offline + Online',
  },
  {
    id: 'off-bc-2d3d-single',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > 2D to 3D (.GLB) > Single 2D -> 3D & Skin Rig',
    summary: 'Convert any 2D PNG item sprite or 64x64 skin into a quantized 3D voxel .GLB or 6-part humanoid rig.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-2d3d-blockbench',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > 2D to 3D (.GLB) > Blockbench 3D Editor',
    summary: 'Full 3D voxel modeling: Move (G), Rotate (R), Resize (S), Add/Erase, Paint, Mirror X, Subdivide 2x2x2, .GLB Export.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-2d3d-batch',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > 2D to 3D (.GLB) > Batch PNG -> models.zip (Bloxd.io)',
    summary: 'Bulk convert PNGs/folders/.ZIP packs with exact 424-item Bloxd allowlist, <=7 PBR mats & live 3D inspection.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-skin-img',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > Skin Converter > Left Panel (Screenshot / .GLB Eyedropper & Smart Auto-Map)',
    summary: 'Upload character screenshot or .GLB model, pick colors via Eyedropper, or auto-fill 64x64 template with Smart Auto-Map.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-skin-uv',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > Skin Converter > Right Panel (64x64 UV Canvas, Brush/Shading, 3D Preview & Export)',
    summary: 'Fine-tune Head/Body/Arms/Legs guides with Brush Size, Shading Noise, Mirror, Undo/Redo, then download 64x64 .PNG or .GLB.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bc-autogen',
    mode: 'Offline Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Offline Mode > BloxdCut 3D Suite > Auto Texture Gen',
    summary: 'Generate 1x1 Bloxd.io texture packs with grayscale bases, fruity leaves, recoloring, 3D preview & .ZIP export.',
    statusTag: '100% Offline',
  },

  // =========================================================================
  // OFFLINE MODE > BLOXD STUDIO
  // =========================================================================
  {
    id: 'off-bloxd-wardrobe-skin',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Bloxd Studio > 3D Skin & Custom Wardrobe',
    summary: 'Upload custom 64x64 .PNG skins or style hair, eyes, armor, cape, wings & held items in live 3D.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-wardrobe-nametag',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Bloxd Studio > Nametag Maker',
    summary: 'Design custom Bloxd rank tags, clan tags, rainbow names, hearts bar, and transparent PNG overlays.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-wardrobe-pfp',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Bloxd Studio > PFP Maker',
    summary: 'Generate 10 themed Bloxd profile pictures with 3D snapshot capture and aura frames.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-wardrobe-stickers',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Bloxd Studio > Stickers & 12-Sticker Sheet',
    summary: 'Create die-cut gaming stickers with custom captions and download single PNGs or a 12-sticker pack sheet.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-tex-pixel',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Texture Maker > Pixel Editor (16/32/64/128px)',
    summary: 'Draw sprites with Brush, Shading Noise, Flood Fill, Eyedropper, Tile Wrap Shift, Mirror, Rotate & PNG Export.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-tex-bulk',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Texture Maker > Bulk 16/32/64px Converter',
    summary: 'Batch resize or convert PNG texture packs between 16x, 32x, and 64x cleanly offline.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-thumb',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Thumbnail & Banner',
    summary: 'Compose 16:9 YouTube Thumbnails & 2560x1440 Channel Banners with dual 3D skins, text strokes, arrows & props.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-code',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Code Studio',
    summary: 'Visual Bloxd WorldCode node graph builder & live JavaScript generator with Events, Shop, Mobs, DB & UI nodes.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-rec',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Creator Studio > Screen Recorder',
    summary: 'Record screen/window/tab gameplay with Mic + System Audio locally and download WebM/MP4 clips.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-strategy',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Strategy Board > Strategy Maps',
    summary: 'Draw BedWars/SkyWars bridges, rush arrows, bed defenses & tactical stamps, then export PNG or code offline.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-special-tex',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Special Features > Auto Texture Gen',
    summary: 'Direct shortcut to the Auto Texture Pack Generator workspace (unlocked offline).',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-special-anim',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Special Features > 3D Animation Studio',
    summary: 'Direct shortcut to BloxdCut 3D Animation Studio.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-special-ai',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Special Features > AI Video Animator',
    summary: 'Open AI Video Animator inside BloxdCut 3D Suite.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'off-bloxd-special-2d3d',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Special Features > 2D to 3D (.GLB)',
    summary: 'Open Single 2D-to-3D, Blockbench 3D Editor & Batch models.zip Converter.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-special-skin',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Special Features > Skin Converter',
    summary: 'Open Zayro Studio Skin Converter (64x64 .PNG & .GLB Rig).',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-wiki',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Community > Wiki',
    summary: 'Read offline workflows, BedWars guides & write local Wiki notes without internet.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-bloxd-chat-guard',
    mode: 'Offline Mode',
    hub: 'Bloxd Studio',
    path: 'Offline Mode > Bloxd Studio > Community > Chat Media & Meet/Calls',
    summary: 'Shows an Online Mode switch prompt because live messaging & WebRTC calls require internet.',
    statusTag: 'Online Required',
  },

  // =========================================================================
  // OFFLINE MODE > ZAYRO STUDIO
  // =========================================================================
  {
    id: 'off-zayro-guard',
    mode: 'Offline Mode',
    hub: 'Zayro Studio',
    path: 'Offline Mode > Zayro Studio > Announcements / Packs / Live / Videos / Giveaway / Profiles',
    summary: 'Displays a quick "Switch to Online Mode" or "Open Hub Selector" screen since community feeds sync live.',
    statusTag: 'Online Required',
  },

  // =========================================================================
  // OFFLINE MODE > GAMES HUB
  // =========================================================================
  {
    id: 'off-games-survival',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Bloxd Survival 3D',
    summary: '3D voxel sandbox with Shaders, Weather, Day/Night torch glow, 3x3 Crafting [E], Texture Pack loader & Parkour checkpoints.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-ludo',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > Ludo King Offline (1-4P)',
    summary: 'Classic Ludo with 8 safe stars, bonus rolls on 6/capture/home, and 1–4 Human Pass-and-Play or Bot AI seats.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-carrom',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > Carrom Board Pro',
    summary: '60fps physics striker Carrom with Red Queen cover rules — play 2P Pass & Play or vs Bot AI.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-chess',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > Chess Pro (Offline)',
    summary: 'Chess.com-style 8x8 tactical Chess with castling, en passant, promotion, auto-flip 2P, and Minimax Bot AI.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-laser',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > Laser Pointer Aim Tracker',
    summary: 'Keep your mouse/touch laser centered inside the continuously moving target circle to build 1x–8x streak multipliers.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-party',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > 1-2-3-4 Player Party Hub',
    summary: '4-Player Reflex Duel (Keys Q/P/Z/M or Touch + Bot AI), Connect 4 & Party Championship Cup on one screen.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-12arcade',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > Offline & Zayro Games > 12 Zayro Arcade Originals',
    summary: 'Pro Reflex 3D, Neon Cube Dash, Galactic Defender, Skyblock 3D Obby, Top-Down Tactical, Cyber Runner 3D, Neon Cell.io, Turbo Climb, Cyber Brick, Blade Slicer, Neon Grid Defense & Neon Beat Tiles.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-minis',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Games Hub > More Arcade & Web Games > Voxel Dash / Melon Slices / Diamond Snake',
    summary: 'Studio offline mini-games with local high scores saved to your device.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-codm',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > CODM 3D Ops > Play vs Bots (Team 4v4 / Solo FFA / Gun Game / Target Range)',
    summary: 'Full 3D FPS arena with Gunsmith attachments, Slide [Shift+C], Frag/Smoke/Flash [G], Killstreaks [5/6/7] & Rank XP offline.',
    statusTag: '100% Offline',
  },
  {
    id: 'off-games-base-guard',
    mode: 'Offline Mode',
    hub: 'Games Hub',
    path: 'Offline Mode > Games Hub > Play > Base Game (Live Bloxd.io Servers)',
    summary: 'Prompts to switch to Online Mode since official Bloxd.io live lobbies need internet.',
    statusTag: 'Online Required',
  },

  // =========================================================================
  // ONLINE MODE > BLOXDCUT 3D SUITE (STANDALONE)
  // =========================================================================
  {
    id: 'on-bc-anim',
    mode: 'Online Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Online Mode > BloxdCut 3D Suite > BloxdCut 3D Animation Studio (+ Save to Admin Panel)',
    summary: 'All offline animation features plus saving projects directly to your live Zayro Studio Admin library.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bc-ai',
    mode: 'Online Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Online Mode > BloxdCut 3D Suite > AI Video Animator (Gemini Flash AI Director + TTS Voiceover)',
    summary: 'Upload resource PNGs & skins, enter any story prompt, generate Gemini Flash 3D scenes & narrator voiceover, export .WebM.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bc-2d3d',
    mode: 'Online Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Online Mode > BloxdCut 3D Suite > 2D to 3D (.GLB) > Single / Blockbench 3D Editor / Batch models.zip',
    summary: 'Full voxel 3D conversion, sculpting, subdividing, and Bloxd.io 424-item models.zip generation.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-bc-skin',
    mode: 'Online Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Online Mode > BloxdCut 3D Suite > Skin Converter (Image/.GLB -> 64x64 .PNG & .GLB Rig)',
    summary: 'Screenshot/model color eyedropper, Smart Auto-Map, 64x64 pixel editor & rotating 3D blocky preview.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-bc-autogen',
    mode: 'Online Mode',
    hub: 'BloxdCut 3D Suite',
    path: 'Online Mode > BloxdCut 3D Suite > Auto Texture Gen',
    summary: 'Rank-unlocked 1x1 Auto Texture Pack Generator with full 387-file official Bloxd export.',
    statusTag: 'Offline + Online',
  },

  // =========================================================================
  // ONLINE MODE > BLOXD STUDIO
  // =========================================================================
  {
    id: 'on-bloxd-wardrobe',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Creator Studio > Bloxd Studio > Live Player Lookup & Cosmetics Wardrobe',
    summary: 'Paste any bloxd.io/player/Name link to load official skins & cosmetics, then make Nametags, PFPs & Stickers.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-tex',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Creator Studio > Texture Maker (Pixel Editor & Bulk Converter)',
    summary: 'Create textures pixel-by-pixel with brush size & shading noise or convert packs between 16x/32x/64x.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-bloxd-thumb',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Creator Studio > Thumbnail & Banner (Live Player Lookup)',
    summary: 'Fetch real Player 1 vs Player 2 Bloxd skins, pose them in 3D, add YouTube impact titles & export PNG.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-code',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Creator Studio > Code Studio',
    summary: 'Build Bloxd WorldCode node graphs & inspect Events/API JavaScript.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-bloxd-rec',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Creator Studio > Screen Recorder > Capture & Publish to Community Posts',
    summary: 'Record gameplay clips with audio/mic and publish straight to Zayro Studio Community Posts feed.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-strategy',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Strategy Board > Strategy Maps > Draw & Share to Community Feed',
    summary: 'Sketch BedWars/SkyWars plans and post the exported strategy card directly to Community Feed.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-special',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Special Features > Auto Texture Gen (or Gems Application)',
    summary: 'Access Auto Texture Pack Generator directly or submit 1,000+ Gems proof for Texture Generator rank.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-special-anim',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Special Features > 3D Animation Studio / AI Video / 2D to 3D / Skin Converter',
    summary: 'Jump straight into any of the 5 BloxdCut 3D Suite standalone studios.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-bloxd-chat',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Community > Chat Media',
    summary: 'Official Zayro Lounge, custom group rooms, DMs, image/file sharing, emoji reactions & Call Ringing.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-meet',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Community > Meet & Calls',
    summary: 'Real-time WebRTC audio & video squad rooms with incoming call rings.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-bloxd-wiki',
    mode: 'Online Mode',
    hub: 'Bloxd Studio',
    path: 'Online Mode > Bloxd Studio > Community > Wiki',
    summary: 'Read community Bloxd guides and submit new Wiki articles for live publication.',
    statusTag: 'Online Sync',
  },

  // =========================================================================
  // ONLINE MODE > ZAYRO STUDIO
  // =========================================================================
  {
    id: 'on-zayro-posts',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Zayro Official > Announcements (Posts Feed)',
    summary: 'Read official Zayro announcements, showcase clips & screenshots, or publish new community posts.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-resources',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Official Resources > Mods & Packs',
    summary: 'Upload & download verified Bloxd texture packs and schematics.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-live',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Watch & Events > Live',
    summary: 'Broadcast live screen/FaceCam streams or watch streams with floating live chat pop-ups.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-videos',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Watch & Events > YouTube Vids',
    summary: 'Watch curated YouTube showcase videos & apply for YouTuber rank.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-giveaway',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Watch & Events > Giveaway Spin',
    summary: 'Join live studio prize wheels and win featured texture packs.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-social',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Zayro Official > Social',
    summary: 'Explore official Discord, YouTube channels & featured creator links.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-profiles',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Zayro Official > Profiles',
    summary: 'Browse member profiles, XP scores, unlocked trophies, ranks & follow creators.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-zayro-admin',
    mode: 'Online Mode',
    hub: 'Zayro Studio',
    path: 'Online Mode > Zayro Studio > Admin > Admin Panel',
    summary: 'Approve packs/videos/wiki/rank requests, manage ranks & saved animations, and export backups.',
    statusTag: 'Owner / Admin',
  },

  // =========================================================================
  // ONLINE MODE > GAMES HUB
  // =========================================================================
  {
    id: 'on-games-survival',
    mode: 'Online Mode',
    hub: 'Games Hub',
    path: 'Online Mode > Games Hub > Play > Bloxd Survival 3D',
    summary: 'Full 3D voxel survival sandbox with shaders, crafting, parkour & texture pack loader.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-games-base',
    mode: 'Online Mode',
    hub: 'Games Hub',
    path: 'Online Mode > Games Hub > Play > Base Game',
    summary: 'Play official live Bloxd.io servers in 16:9 mode right inside Zayro Studio.',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-games-arcade',
    mode: 'Online Mode',
    hub: 'Games Hub',
    path: 'Online Mode > Games Hub > Play > Games Hub > Offline & Zayro Games (17 Games)',
    summary: 'Ludo King, Carrom Pro, Chess Pro, Laser Aim Tracker, 4P Party Hub & 12 Zayro Arcade Originals.',
    statusTag: 'Offline + Online',
  },
  {
    id: 'on-games-web',
    mode: 'Online Mode',
    hub: 'Games Hub',
    path: 'Online Mode > Games Hub > Play > Games Hub > More Arcade & Web Games',
    summary: 'Voxel Dash (Live Leaderboard), Melon Slices, Diamond Snake & embedded web arena games (Krunker, 1v1.lol, etc.).',
    statusTag: 'Online Sync',
  },
  {
    id: 'on-games-codm',
    mode: 'Online Mode',
    hub: 'Games Hub',
    path: 'Online Mode > Games Hub > Play > CODM 3D Ops (Live Multiplayer Rooms + Bots)',
    summary: 'Create/join multiplayer 6-Zone Reactor Ops rooms, 5s Team vs Solo vote, Gunsmith & live kill feed.',
    statusTag: 'Online Sync',
  },

  // =========================================================================
  // WINDOWS DESKTOP PACKAGE (.ZIP & .EXE)
  // =========================================================================
  {
    id: 'win-launcher',
    mode: 'Desktop App',
    hub: 'Windows Desktop Package',
    path: 'Windows Package (.ZIP) > Launch_Zayro_Studio.bat (Opens Zayro_Studio.html Offline)',
    summary: 'Runs borderless offline Skin Painter, Laser Aim Tracker & 2P Reflex Duel or connects to Online Studio.',
    statusTag: '100% Offline',
  },
  {
    id: 'win-exe',
    mode: 'Desktop App',
    hub: 'Windows Desktop Package',
    path: 'Windows Package (.ZIP) > electron-desktop-exe > BUILD_WINDOWS_EXE.bat',
    summary: 'Compiles a standalone Windows portable/installer .EXE with Node.js + Electron.',
    statusTag: '100% Offline',
  },
];

export function buildCompleteTutorialTxt(appOrigin: string): string {
  const originLine = appOrigin || 'https://zayro.studio';
  const generatedAt = new Date().toISOString().split('T')[0];

  const formatGroup = (title: string, filterFn: (item: TutorialRouteCombination) => boolean): string[] => {
    const items = TUTORIAL_PATH_COMBINATIONS.filter(filterFn);
    const lines: string[] = [
      '--------------------------------------------------------------------------------',
      `${title} (${items.length} ROUTES)`,
      '--------------------------------------------------------------------------------',
    ];
    for (const item of items) {
      lines.push(`  • [${item.statusTag}] ${item.path}`);
      lines.push(`      -> ${item.summary}`);
    }
    lines.push('');
    return lines;
  };

  return [
    '================================================================================',
    '  ZAYRO STUDIO — COMPLETE NAVIGATION MAP & USER TUTORIAL (.TXT GUIDE)',
    `  Official App Link: ${originLine}`,
    `  Total Documented Route Combinations: ${TUTORIAL_PATH_COMBINATIONS.length}`,
    `  Updated: ${generatedAt}`,
    '================================================================================',
    '',
    'Every Mode > Hub > Category > Tool > Sub-Feature path inside Zayro Studio is',
    'listed below so you know exactly where every feature lives in Offline Mode and',
    'Online Mode.',
    '',
    ...formatGroup('A. STARTUP & TOP BAR CONTROLS', (i) => i.hub === 'Startup & Top Bar'),
    ...formatGroup('B. OFFLINE MODE > BLOXDCUT 3D SUITE', (i) => i.mode === 'Offline Mode' && i.hub === 'BloxdCut 3D Suite'),
    ...formatGroup('C. OFFLINE MODE > BLOXD STUDIO', (i) => i.mode === 'Offline Mode' && i.hub === 'Bloxd Studio'),
    ...formatGroup('D. OFFLINE MODE > ZAYRO STUDIO', (i) => i.mode === 'Offline Mode' && i.hub === 'Zayro Studio'),
    ...formatGroup('E. OFFLINE MODE > GAMES HUB', (i) => i.mode === 'Offline Mode' && i.hub === 'Games Hub'),
    ...formatGroup('F. ONLINE MODE > BLOXDCUT 3D SUITE', (i) => i.mode === 'Online Mode' && i.hub === 'BloxdCut 3D Suite'),
    ...formatGroup('G. ONLINE MODE > BLOXD STUDIO', (i) => i.mode === 'Online Mode' && i.hub === 'Bloxd Studio'),
    ...formatGroup('H. ONLINE MODE > ZAYRO STUDIO', (i) => i.mode === 'Online Mode' && i.hub === 'Zayro Studio'),
    ...formatGroup('I. ONLINE MODE > GAMES HUB', (i) => i.mode === 'Online Mode' && i.hub === 'Games Hub'),
    ...formatGroup('J. WINDOWS DESKTOP PACKAGE (.ZIP & .EXE)', (i) => i.mode === 'Desktop App'),
    '--------------------------------------------------------------------------------',
    `K. ZAYRO:// DIRECT URL SHORTCUTS (${ZAYRO_URL_DIRECTORY.length} URLS — TYPE IN TOP URL BAR)`,
    '--------------------------------------------------------------------------------',
    ...ZAYRO_URL_DIRECTORY.flatMap((entry) => [
      `  • [${entry.category}] ${entry.url}`,
      `      -> ${entry.label}: ${entry.description}`,
    ]),
    '',
    '--------------------------------------------------------------------------------',
    'KEY SHORTCUTS & PRO TIPS',
    '--------------------------------------------------------------------------------',
    '  - zayro:// URL Bar  : Directly above Search; type e.g. zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    '  - Global Search Box : Press/click in top bar or Hub Selector to jump anywhere.',
    '  - Blockbench 3D     : G (Move), R (Rotate), S (Scale), A (Add), B (Paint), M (Mirror).',
    '  - Skin Converter UV : Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo).',
    '  - CODM 3D FPS       : WASD, Shift+C (Slide), G (Grenade), Q (ADS), 1-4 Weapons, 5-7 Streaks.',
    '  - Survival 3D       : WASD, Space, E (Crafting Grid), 1-9 Hotbar, F (Torch Glow).',
    '',
    '================================================================================',
    '  Built for @bloxd-ZayroYT · Offline PWA + Online Live Community Hub',
    '================================================================================',
    '',
  ].join('\r\n');
}

export function downloadTutorialTxt(): void {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const content = buildCompleteTutorialTxt(origin);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ZayroStudio_Complete_Tutorial.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ===========================================================================
// DEDICATED MOBILE TUTORIAL (9:16 FULLSCREEN TOUCH GUIDE)
// ===========================================================================
export interface MobileTutorialSection {
  id: string;
  badge: string;
  title: string;
  steps: string[];
  tip: string;
}

export const MOBILE_TUTORIAL_SECTIONS: MobileTutorialSection[] = [
  {
    id: 'mob-layout',
    badge: '9:16 Screen',
    title: 'Mobile Fullscreen Layout & Navigation',
    steps: [
      'Mobile Portrait uses an automatic 9:16 screen-fitted shell — everything stays inside your phone screen with zero horizontal overflow.',
      'Use the Bottom Navigation Bar (Index + Hub Categories) with your thumb to switch sections in one tap.',
      'Swipe left/right on the Top Utility Bar to reach Search, Hubs, Background, Music, Live, Record, Cam, Notifications, Online/Offline, Tutorial & App Download.',
      'Rotate your phone sideways (landscape) whenever you want the 16:9 widescreen studio layout for editing or gaming.',
    ],
    tip: 'Tap the magnifying glass icon in the top bar anytime to jump straight to any tool or game without scrolling.',
  },
  {
    id: 'mob-pwa',
    badge: 'Offline App',
    title: 'Install Zayro Studio on Android & iPhone (PWA)',
    steps: [
      'Android (Chrome / Edge / Brave): Open the menu (⋮) > "Add to Home Screen" or "Install app". It opens fullscreen without the browser bar.',
      'iPhone / iPad (Safari): Tap the Share icon > "Add to Home Screen" > tap Add.',
      'After opening once, Offline Mode tools and all 17 Games Hub games stay ready to launch quickly even with mobile data turned off.',
    ],
    tip: 'Use the Download button in the top-right corner on mobile for instant PWA install instructions and offline check.',
  },
  {
    id: 'mob-modes',
    badge: 'Mode Switch',
    title: 'Offline Mode vs Online Mode on Mobile',
    steps: [
      'At startup, tap "Offline Mode" for zero-data local play & creation (Ludo, Carrom, Chess, Laser Aim, 3D Converter, Texture Maker, Wiki).',
      'Tap "Online Mode" when connected to Wi-Fi/4G/5G for Live Chat, Voice/Video Calls, Live Streams, Mod Packs, Giveaway Spin & CODM multiplayer rooms.',
      'You can toggle between Offline and Online anytime from the top bar icon or Hub Selector.',
    ],
    tip: 'Local edits, skin saves, Wiki drafts, and arcade high scores are preserved directly on your phone.',
  },
  {
    id: 'mob-3d',
    badge: 'Touch 3D',
    title: 'BloxdCut 3D, Blockbench & Skin Converter on Touch',
    steps: [
      '1-Finger Drag on the 3D viewport orbits the camera around your voxel character or converted .GLB model.',
      '2-Finger Pinch zooms in and out smoothly; tap the reset camera button if you zoom too far.',
      'In Blockbench 2D-to-3D Editor, tap any cube/part to select it, then use the touch Move / Rotate / Scale / Paint / Mirror buttons.',
      'In Skin Converter, tap pixels directly with one finger to paint; use the Undo/Redo icons at the top instead of keyboard shortcuts.',
    ],
    tip: 'For longer 3D timeline edits in BloxdCut 3D, rotating your phone to landscape gives you the 16:9 multi-panel timeline.',
  },
  {
    id: 'mob-creators',
    badge: 'Create',
    title: 'Creator Tools on Mobile (Textures, Thumbnails & Code)',
    steps: [
      'Texture Maker: Tap or drag across the pixel grid to paint textures; pinch or toggle zoom buttons for fine block details.',
      'Thumbnail Maker: Edit headline text, drag stickers/layers with touch, and tap Export PNG to save straight to your phone gallery.',
      'Strategy Board: Draw play arrows with your finger and save boards offline.',
      'Code Studio & Wiki: Both scroll cleanly inside the 9:16 mobile frame with one-tap copy and local save.',
    ],
    tip: 'Use Auto Texture Gen inside BloxdCut 3D Suite to generate an entire Bloxd pack and open any block directly in Texture Maker.',
  },
  {
    id: 'mob-games',
    badge: '17 Games',
    title: 'Games Hub Touch Controls (Board, Aim & Arcade)',
    steps: [
      'Ludo King (1–4P): Tap the dice to roll, then tap a glowing token. Pass the phone around for 2–4P local play or enable Bots.',
      'Carrom Board: Slide the striker left/right with one thumb, drag backward to aim & set shot power, then release to strike.',
      'Chess Pro: Tap your piece to see valid move highlights, then tap the target square. Play 2P Pass & Play or vs AI Bot.',
      'Laser Aim Tracker: Hold and slide your finger smoothly to keep the laser pointer locked onto the moving target circle.',
      'Party Duel 4P & Arcade Games: Every button and lane is touch-ready with fullscreen theater mode ("Fullscreen" button in top right).',
    ],
    tip: 'Tap "Fullscreen" inside the Games Hub theater bar to play edge-to-edge on your screen with sound toggle & instant restart.',
  },
  {
    id: 'mob-fps',
    badge: '3D Action',
    title: '3D Survival & CODM Ops Tips for Mobile',
    steps: [
      'In Games Hub > Bloxd Survival 3D & CODM 3D Ops, use the on-screen touch look/move area and action buttons designed for phones.',
      'Rotate your phone to landscape (16:9) for the best field of view while aiming or parkouring.',
      'Play CODM vs Bots anytime in Offline Mode, or switch to Online Mode to join live multiplayer rooms.',
    ],
    tip: 'Lower background video/music tabs on older phones to keep gameplay locked at smooth frame rates.',
  },
  {
    id: 'mob-smooth',
    badge: 'Smoothness',
    title: 'Keeping Mobile Ultra-Smooth & Fast',
    steps: [
      'Use "Offline Mode" when traveling or on slow data so zero network waits interrupt your studios or games.',
      'Close unused live popups/FaceCam when editing heavy 3D GLB models or recording video.',
      'All scrollable panels use native touch momentum and safe-area margins so buttons stay clear of notches and gesture bars.',
    ],
    tip: 'If the screen ever feels tight during a big edit, simply turn your phone sideways to switch instantaneously between 9:16 and 16:9.',
  },
];

export function buildMobileTutorialTxt(appOrigin: string): string {
  const originLine = appOrigin || 'https://zayro.studio';
  const generatedAt = new Date().toISOString().split('T')[0];

  const lines: string[] = [
    '================================================================================',
    '  ZAYRO STUDIO — DEDICATED MOBILE TUTORIAL (9:16 TOUCH GUIDE)',
    `  Official App Link: ${originLine}`,
    `  Updated: ${generatedAt}`,
    '================================================================================',
    '',
    'Everything you need to use Zayro Studio smoothly on Android & iPhone:',
    '9:16 Portrait layout, 16:9 Landscape layout, PWA Offline install, touch',
    'controls for every 3D studio, and mobile gameplay tips for all 17+ games.',
    '',
  ];

  MOBILE_TUTORIAL_SECTIONS.forEach((sec, idx) => {
    lines.push('--------------------------------------------------------------------------------');
    lines.push(`${idx + 1}. [${sec.badge.toUpperCase()}] ${sec.title}`);
    lines.push('--------------------------------------------------------------------------------');
    sec.steps.forEach((s, si) => {
      lines.push(`  ${si + 1}) ${s}`);
    });
    lines.push(`  TIP: ${sec.tip}`);
    lines.push('');
  });

  lines.push('================================================================================');
  lines.push('  Built for @bloxd-ZayroYT · Smooth 9:16 Mobile + 16:9 Desktop Experience');
  lines.push('================================================================================');
  lines.push('');
  return lines.join('\r\n');
}

export function downloadMobileTutorialTxt(): void {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const content = buildMobileTutorialTxt(origin);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ZayroStudio_Mobile_Tutorial.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
