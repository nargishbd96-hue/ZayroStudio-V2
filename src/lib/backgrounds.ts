export interface MinecraftBackgroundOption {
  id: string;
  label: string;
  biome: string;
  url: string;
}

export const MINECRAFT_BACKGROUNDS: MinecraftBackgroundOption[] = [
  {
    id: 'twilight',
    label: 'Twilight Forest',
    biome: 'Overworld Sunset',
    url: '/assets/aistudio/minecraft_world_bg_1796812389576_1a4ae159.jpg',
  },
  {
    id: 'cherry',
    label: 'Cherry Grove',
    biome: 'Sakura Peaks',
    url: '/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg',
  },
  {
    id: 'lush',
    label: 'Lush Caves',
    biome: 'Amethyst Geode',
    url: '/assets/aistudio/minecraft_lush_bg_1796812977137_7ae1333d.jpg',
  },
  {
    id: 'nether',
    label: 'Crimson Nether',
    biome: 'Magma Fortress',
    url: '/assets/aistudio/minecraft_nether_bg_1796812976101_0db1e171.jpg',
  },
  {
    id: 'end',
    label: 'The End Void',
    biome: 'Obsidian Towers',
    url: '/assets/aistudio/minecraft_end_bg_1796812976681_e5f0bcca.jpg',
  },
  {
    id: 'stronghold',
    label: 'Stronghold',
    biome: 'End Portal Hall',
    url: '/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg',
  },
];

const BG_STORAGE_KEY = 'zayro_mc_bg_v1';
const AUTO_CYCLE_KEY = 'zayro_mc_bg_auto_v1';

export function getSavedBackgroundId(): string {
  if (typeof window === 'undefined') return MINECRAFT_BACKGROUNDS[0].id;
  try {
    const saved = localStorage.getItem(BG_STORAGE_KEY);
    if (saved && MINECRAFT_BACKGROUNDS.some((b) => b.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return MINECRAFT_BACKGROUNDS[0].id;
}

export function getSavedAutoCycle(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(AUTO_CYCLE_KEY) === '1';
  } catch {
    return false;
  }
}

export function applyStudioBackground(bgId: string, persist = true): MinecraftBackgroundOption {
  const found =
    MINECRAFT_BACKGROUNDS.find((b) => b.id === bgId) ?? MINECRAFT_BACKGROUNDS[0];
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--studio-bg-image', `url('${found.url}')`);
  }
  if (persist && typeof window !== 'undefined') {
    try {
      localStorage.setItem(BG_STORAGE_KEY, found.id);
    } catch {
      // ignore storage errors
    }
  }
  return found;
}

export function saveAutoCycle(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTO_CYCLE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
