import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';

export interface StudioSearchEntry {
  id: string;
  title: string;
  category: string;
  description: string;
  keywords: string[];
  target:
    | { kind: 'portal'; portal: 'bloxd' | 'zayro' | 'games' | 'special' }
    | {
        kind: 'standalone';
        tool: 'animator' | 'ai-animator' | 'texture-gen' | '2d-to-3d' | 'skin-converter';
      }
    | { kind: 'tab'; portal: 'bloxd' | 'zayro' | 'games'; tab: string };
}

export const GLOBAL_STUDIO_SEARCH_INDEX: StudioSearchEntry[] = [
  {
    id: 'ai-animator',
    title: 'AI Video Animator (Gemini Flash)',
    category: 'Special Features',
    description: 'Upload Minecraft resource PNGs & skins to direct AI 3D animated videos',
    keywords: ['ai', 'video', 'animator', 'gemini', 'flash', 'movie', 'resource', 'pack', 'tts', 'voice', '3d'],
    target: { kind: 'standalone', tool: 'ai-animator' },
  },
  {
    id: 'skin-converter',
    title: 'Zayro Studio Skin Converter',
    category: 'Special Features',
    description: 'GLB / Screenshot to 64×64 Minecraft & Mine-imator .PNG skin editor (HV)',
    keywords: ['skin', 'converter', 'hv', '64x64', 'glb', 'png', 'minecraft', 'mine-imator', 'uv', 'eyedropper', 'auto-map', 'character', 'bloxd', '3d', '2d', 'brush'],
    target: { kind: 'standalone', tool: 'skin-converter' },
  },
  {
    id: '2d-to-3d',
    title: '2D to 3D (.GLB) & Batch Converter',
    category: 'Special Features',
    description: 'PNG/Folder/ZIP to Bloxd.io 3D voxel .GLB (424 allowlist & ≤7 PBR)',
    keywords: ['2d', '3d', 'glb', 'converter', 'batch', 'zip', 'models.zip', 'png', 'voxel', 'minecraft', 'bloxd', 'allowlist', 'extrude', 'pack', 'torch', 'gun', 'sword'],
    target: { kind: 'standalone', tool: '2d-to-3d' },
  },
  {
    id: 'bloxdcut-animator',
    title: 'BloxdCut 3D Animation Studio',
    category: 'Special Features',
    description: 'Blank multi-track 3D voxel animator (.glb, .bloxdschem, video export)',
    keywords: ['animator', 'animation', 'bloxdcut', '3d', 'video', 'movie', 'timeline', 'capcut', 'schem', 'bloxdschem', 'glb', 'script', 'sfx', 'export', 'mp4'],
    target: { kind: 'standalone', tool: 'animator' },
  },
  {
    id: 'auto-texture-gen',
    title: 'Auto Texture Generator',
    category: 'Special Features',
    description: 'Automated 1×1 Bloxd.io texture pack builder & 3D preview',
    keywords: ['auto', 'texture', 'generator', 'pack', 'zip', 'rank', 'gems', 'bloxd', 'recolor'],
    target: { kind: 'standalone', tool: 'texture-gen' },
  },
  {
    id: 'bloxd-studio',
    title: 'Bloxd Studio (3D Wardrobe)',
    category: 'Bloxd Studio',
    description: '3D Skin & cosmetics wardrobe, .GLB & custom .PNG skin upload',
    keywords: ['bloxd', 'studio', 'skin', 'wardrobe', 'cosmetics', '3d', 'glb', 'avatar', 'character'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'bloxd-studio' },
  },
  {
    id: 'texture-maker',
    title: 'Texture Maker',
    category: 'Bloxd Studio',
    description: 'Pixel-art texture editor for Bloxd.io blocks and items',
    keywords: ['texture', 'maker', 'pixel', 'editor', 'draw', 'png', 'bloxd', 'pack', 'item'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'texture-maker' },
  },
  {
    id: 'thumbnail-maker',
    title: 'Thumbnail Maker',
    category: 'Bloxd Studio',
    description: 'Create YouTube thumbnails with layers, text & Bloxd renders',
    keywords: ['thumbnail', 'youtube', 'maker', 'design', 'banner', 'image', 'poster'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'thumbnail-maker' },
  },
  {
    id: 'code-studio',
    title: 'Code Studio',
    category: 'Bloxd Studio',
    description: 'Write, test & save Bloxd.io World Code & scripts',
    keywords: ['code', 'studio', 'script', 'javascript', 'world code', 'bloxd', 'dev'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'code-studio' },
  },
  {
    id: 'strategy-board',
    title: 'Strategy Board',
    category: 'Bloxd Studio',
    description: 'Plan BedWars & SkyWars team maps and tactics',
    keywords: ['strategy', 'board', 'map', 'bedwars', 'skywars', 'plan', 'tactics'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'strategy-board' },
  },
  {
    id: 'screen-recorder',
    title: 'Screen Recorder',
    category: 'Bloxd Studio',
    description: 'Record gameplay and tutorials right from your browser',
    keywords: ['screen', 'recorder', 'record', 'video', 'capture', 'gameplay'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'screen-recorder' },
  },
  {
    id: 'wiki',
    title: 'Bloxd Wiki',
    category: 'Bloxd Studio',
    description: 'Crafting guides, BedWars tips & Bloxd.io wiki',
    keywords: ['wiki', 'guide', 'help', 'crafting', 'bloxd', 'bedwars'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'wiki' },
  },
  {
    id: 'chat',
    title: 'Chat Media',
    category: 'Community',
    description: 'Official lounge, group chats & direct messages',
    keywords: ['chat', 'message', 'dm', 'group', 'media', 'talk', 'friends'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'chat' },
  },
  {
    id: 'meetings',
    title: 'Meet & Calls',
    category: 'Community',
    description: 'Voice and video calls for squads & creators',
    keywords: ['meet', 'call', 'voice', 'video', 'squad', 'room'],
    target: { kind: 'tab', portal: 'bloxd', tab: 'meetings' },
  },
  {
    id: 'codm',
    title: 'CODM 4 Tactical Shooter',
    category: 'Games Hub',
    description: 'Multiplayer team/solo 3D shooter with Reactor & Metro map',
    keywords: ['codm', 'shooter', 'gun', 'multiplayer', 'team', 'solo', 'game', 'war', 'fps', 'reactor'],
    target: { kind: 'tab', portal: 'games', tab: 'codm' },
  },
  {
    id: 'bloxd-survival',
    title: 'Bloxd Survival 3D',
    category: 'Games Hub',
    description: 'Browser 3D voxel survival game with shaders & weather',
    keywords: ['survival', 'bloxd', '3d', 'voxel', 'game', 'mine', 'craft', 'play'],
    target: { kind: 'tab', portal: 'games', tab: 'bloxd-survival' },
  },
  {
    id: 'games',
    title: 'Offline Games: Ludo, Carrom, Chess & Arcade',
    category: 'Games Hub',
    description: '17 offline games: Ludo King (1-4P), Carrom, Chess, Laser Aim Tracker & 1–4P Party',
    keywords: ['games', 'hub', 'ludo', 'carrom', 'chess', 'laser', 'aim', 'pointer', 'circle', 'party', 'pass', 'play', 'bot', 'offline', 'arcade', '1', '2', '3', '4'],
    target: { kind: 'tab', portal: 'games', tab: 'games' },
  },
  {
    id: 'base-game',
    title: 'Base Game Servers',
    category: 'Games Hub',
    description: 'Official server info and direct play links',
    keywords: ['base', 'game', 'server', 'lobby', 'play'],
    target: { kind: 'tab', portal: 'games', tab: 'base-game' },
  },
  {
    id: 'resources',
    title: 'Official Texture Packs & Resources',
    category: 'Zayro Studio',
    description: 'Download official Zayro texture packs & community resources',
    keywords: ['resources', 'packs', 'download', 'texture', 'official', 'zayro'],
    target: { kind: 'tab', portal: 'zayro', tab: 'resources' },
  },
  {
    id: 'posts',
    title: 'Announcements & Posts',
    category: 'Zayro Studio',
    description: 'Official updates, news & clips from Zayro',
    keywords: ['posts', 'announcements', 'news', 'updates', 'feed', 'zayro'],
    target: { kind: 'tab', portal: 'zayro', tab: 'posts' },
  },
  {
    id: 'videos',
    title: 'YouTube Videos',
    category: 'Zayro Studio',
    description: 'Featured showcase videos & tutorials',
    keywords: ['youtube', 'videos', 'tutorial', 'watch', 'clips'],
    target: { kind: 'tab', portal: 'zayro', tab: 'videos' },
  },
  {
    id: 'live',
    title: 'Live Streams',
    category: 'Zayro Studio',
    description: 'Watch live gameplay streams and chat live',
    keywords: ['live', 'stream', 'broadcast', 'watch'],
    target: { kind: 'tab', portal: 'zayro', tab: 'live' },
  },
  {
    id: 'giveaway',
    title: 'Giveaway Spin',
    category: 'Zayro Studio',
    description: 'Spin the wheel to win featured texture packs & rewards',
    keywords: ['giveaway', 'spin', 'wheel', 'prize', 'win', 'reward'],
    target: { kind: 'tab', portal: 'zayro', tab: 'giveaway' },
  },
  {
    id: 'profiles',
    title: 'Member Profiles',
    category: 'Zayro Studio',
    description: 'Browse studio members, XP, ranks & trophies',
    keywords: ['profile', 'members', 'users', 'rank', 'xp', 'trophy'],
    target: { kind: 'tab', portal: 'zayro', tab: 'profiles' },
  },
  {
    id: 'social',
    title: 'Social Links',
    category: 'Zayro Studio',
    description: 'Creator channels, Discord & official social pages',
    keywords: ['social', 'discord', 'channel', 'links', 'youtube'],
    target: { kind: 'tab', portal: 'zayro', tab: 'social' },
  },
  {
    id: 'admin',
    title: 'Admin Panel',
    category: 'Admin',
    description: 'Manage ranks, animations, packs & studio moderation',
    keywords: ['admin', 'panel', 'manage', 'ranks', 'animations', 'owner', 'approve'],
    target: { kind: 'tab', portal: 'zayro', tab: 'admin' },
  },
];

interface GlobalStudioSearchProps {
  onSelectEntry: (entry: StudioSearchEntry) => void;
  variant?: 'hero' | 'header';
  includeAdmin?: boolean;
}

export const GlobalStudioSearch: React.FC<GlobalStudioSearchProps> = ({
  onSelectEntry,
  variant = 'hero',
  includeAdmin = false,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const matches = useMemo(() => {
    const pool = includeAdmin
      ? GLOBAL_STUDIO_SEARCH_INDEX
      : GLOBAL_STUDIO_SEARCH_INDEX.filter((e) => e.id !== 'admin');
    const q = query.trim().toLowerCase();
    if (!q) return pool;
    const terms = q.split(/\s+/).filter(Boolean);
    return pool
      .map((entry) => {
        const hayTitle = entry.title.toLowerCase();
        const hayCat = entry.category.toLowerCase();
        const hayDesc = entry.description.toLowerCase();
        const hayKw = entry.keywords.join(' ').toLowerCase();
        let score = 0;
        for (const t of terms) {
          if (hayTitle.startsWith(t)) score += 10;
          else if (hayTitle.includes(t)) score += 6;
          if (hayKw.includes(t)) score += 4;
          if (hayDesc.includes(t)) score += 2;
          if (hayCat.includes(t)) score += 1;
        }
        return { entry, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.entry);
  }, [query, includeAdmin]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pick = (entry: StudioSearchEntry) => {
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
    onSelectEntry(entry);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => Math.min(Math.max(0, matches.length - 1), idx + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => Math.max(0, idx - 1));
    } else if (e.key === 'Enter' && matches[activeIndex]) {
      e.preventDefault();
      pick(matches[activeIndex]);
    }
  };

  const isHero = variant === 'hero';

  return (
    <div
      ref={containerRef}
      className={`relative ${isHero ? 'w-full max-w-2xl mx-auto' : 'w-44 sm:w-64 lg:w-72'}`}
    >
      <div
        className={`flex items-center gap-2 rounded-xl border transition-colors ${
          open
            ? 'border-[#00e5ff]/70 bg-[#0b131c]'
            : 'border-white/[0.12] bg-[#0a1219]/90 hover:border-white/25'
        } ${isHero ? 'h-12 px-4 shadow-xl' : 'h-9 px-3'}`}
      >
        <Search className={`${isHero ? 'w-4 h-4' : 'w-3.5 h-3.5'} text-[#00e5ff] shrink-0`} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isHero
              ? 'Search apps & studios... (e.g. skin, glb, 3d, animator, codm, texture)'
              : 'Search apps & tools...'
          }
          aria-label="Search apps and studios"
          className={`flex-1 min-w-0 bg-transparent text-slate-100 placeholder:text-slate-400 focus:outline-none ${
            isHero ? 'text-sm' : 'text-xs'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="text-slate-400 hover:text-white p-0.5"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          className={`absolute left-0 right-0 mt-2 z-[70] rounded-xl bg-[#0a1118] border border-white/[0.14] shadow-2xl overflow-hidden ${
            isHero ? '' : 'min-w-[300px] sm:min-w-[360px] left-auto right-0 sm:left-0 sm:right-auto'
          }`}
        >
          <div className="px-3 py-2 border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span>{query.trim() ? `${matches.length} Matching Results` : 'Quick Jump to Apps & Studios'}</span>
            <span className="font-mono text-slate-500">Click to open</span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.05]">
            {matches.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                No app or studio found for "{query}". Try skin, glb, 2d, animator, texture, or codm.
              </div>
            ) : (
              matches.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => pick(entry)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    idx === activeIndex ? 'bg-[#00e5ff]/12' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {entry.title}
                      </span>
                      <span className="text-[10px] text-[#00e5ff]/80 font-medium shrink-0">
                        {entry.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {entry.description}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
