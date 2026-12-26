import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RotateCcw, Search, Shuffle, Sparkles } from 'lucide-react';
import {
  BloxdCosmeticItem,
  BloxdCosmeticsCatalogResponse,
  BloxdCosmeticsResolveResponse,
} from '../lib/bloxdCharacter';
import { useAuth } from '../context/AuthContext';

interface BloxdCosmeticsWardrobeProps {
  equippedCosmetics: Record<string, string>;
  equippedLabels: Record<string, string>;
  onApplyResolved: (resolved: BloxdCosmeticsResolveResponse) => void;
  onError: (msg: string) => void;
  onOpenLegacyCustomizer?: () => void;
}

const CATEGORY_ORDER: { id: string; label: string }[] = [
  { id: 'head', label: 'Head' },
  { id: 'skin', label: 'Skin' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'eyebrows', label: 'Eyebrows' },
  { id: 'body', label: 'Body' },
  { id: 'legs', label: 'Legs' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'hat', label: 'Hat' },
  { id: 'back', label: 'Back' },
];

// Atlas tile preview region per category (64x64 UV skin tile inside the 32-col atlas)
const PREVIEW_CROP: Record<string, { sx: number; sy: number; size: number }> = {
  head: { sx: 8, sy: 8, size: 8 },
  skin: { sx: 8, sy: 8, size: 8 },
  eyes: { sx: 8, sy: 8, size: 8 },
  eyebrows: { sx: 8, sy: 8, size: 8 },
  body: { sx: 20, sy: 20, size: 12 },
  legs: { sx: 4, sy: 20, size: 12 },
  shoes: { sx: 4, sy: 26, size: 8 },
};

const AtlasTileSwatch: React.FC<{
  tileIndex: number;
  category: string;
  atlasUrl: string;
  columns: number;
  tileSize: number;
}> = ({ tileIndex, category, atlasUrl, columns, tileSize }) => {
  const col = tileIndex % columns;
  const row = Math.floor(tileIndex / columns);
  const crop = PREVIEW_CROP[category] ?? { sx: 8, sy: 8, size: 8 };
  const displayPx = 44;
  const scale = displayPx / crop.size;
  const bgW = columns * tileSize * scale;
  const bgX = -((col * tileSize + crop.sx) * scale);
  const bgY = -((row * tileSize + crop.sy) * scale);

  return (
    <div
      className="w-11 h-11 rounded-md border border-slate-700/80 bg-[#0b1318] shrink-0 overflow-hidden"
      style={{
        backgroundImage: `url(${atlasUrl})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${bgW}px auto`,
        backgroundPosition: `${bgX}px ${bgY}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
};

export const BloxdCosmeticsWardrobe: React.FC<BloxdCosmeticsWardrobeProps> = ({
  equippedCosmetics,
  equippedLabels,
  onApplyResolved,
  onError,
  onOpenLegacyCustomizer,
}) => {
  const { isOfflineMode } = useAuth();
  const [catalog, setCatalog] = useState<BloxdCosmeticsCatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('head');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'browse' | 'equipped'>('browse');

  useEffect(() => {
    if (isOfflineMode) {
      setLoadingCatalog(false);
      return;
    }
    let active = true;
    setLoadingCatalog(true);
    fetch('/api/bloxd/cosmetics')
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as BloxdCosmeticsCatalogResponse & {
          error?: string;
        };
        if (!r.ok || !data.items) {
          throw new Error(data.error || 'Could not load Bloxd cosmetics catalog.');
        }
        if (active) setCatalog(data);
      })
      .catch((err) => {
        if (active) {
          onError(err instanceof Error ? err.message : 'Failed to load cosmetics catalog.');
        }
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [isOfflineMode, onError]);

  const applyCosmetics = useCallback(
    async (nextMap: Record<string, string>) => {
      setResolving(true);
      try {
        const resp = await fetch('/api/bloxd/cosmetics/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cosmetics: nextMap }),
        });
        const data = (await resp.json().catch(() => ({}))) as BloxdCosmeticsResolveResponse & {
          error?: string;
        };
        if (!resp.ok || !Array.isArray(data.tiles)) {
          throw new Error(data.error || 'Could not apply selected cosmetic.');
        }
        onApplyResolved(data);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Failed to apply cosmetic.');
      } finally {
        setResolving(false);
      }
    },
    [onApplyResolved, onError]
  );

  const handleEquipItem = (category: string, item: BloxdCosmeticItem) => {
    const base = catalog?.defaults ? { ...catalog.defaults, ...equippedCosmetics } : { ...equippedCosmetics };
    const nextMap: Record<string, string> =
      category === 'head' && item.preset
        ? { ...base, ...item.preset, head: item.id }
        : { ...base, [category]: item.id };
    void applyCosmetics(nextMap);
  };

  const handleRandomizeAll = () => {
    if (!catalog) return;
    const nextMap: Record<string, string> = { ...catalog.defaults };
    for (const cat of CATEGORY_ORDER.map((c) => c.id)) {
      const list = (catalog.items[cat] || []).filter((it) => it.id !== `${cat}_none`);
      if (list.length === 0) continue;
      if ((cat === 'hat' || cat === 'back') && Math.random() < 0.35) {
        nextMap[cat] = `${cat}_none`;
      } else {
        nextMap[cat] = list[Math.floor(Math.random() * list.length)].id;
      }
    }
    void applyCosmetics(nextMap);
  };

  const handleResetDefaults = () => {
    if (!catalog?.defaults) return;
    void applyCosmetics({ ...catalog.defaults });
  };

  const filteredItems = useMemo(() => {
    if (!catalog) return [];
    const list = catalog.items[activeCategory] || [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (it) => it.label.toLowerCase().includes(q) || it.id.toLowerCase().includes(q)
    );
  }, [catalog, activeCategory, searchTerm]);

  const equippedList = useMemo(() => {
    return CATEGORY_ORDER.map(({ id, label }) => {
      const rawId = equippedCosmetics[id] || catalog?.defaults?.[id] || `${id}_none`;
      const catalogItem = catalog?.items?.[id]?.find((it) => it.id === rawId);
      const displayName = equippedLabels[id] || catalogItem?.label || rawId;
      return {
        category: id,
        categoryLabel: label,
        rawId,
        displayName,
        tileIndex: catalogItem?.a,
        tintHex: catalogItem?.tintHex,
        hasMesh: catalogItem?.hasMesh,
      };
    });
  }, [catalog, equippedCosmetics, equippedLabels]);

  return (
    <div className="space-y-3">
      {/* Top Bar: Mode Switch + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center p-0.5 rounded-lg bg-[#080e12] border border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('browse')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'browse'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            All Cosmetics {catalog ? `(${catalog.total})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('equipped')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'equipped'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Equipped Names
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {resolving && <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />}
          <button
            type="button"
            onClick={handleRandomizeAll}
            disabled={!catalog || resolving}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-emerald-500/40 disabled:opacity-50 text-[11px] font-semibold text-slate-200 whitespace-nowrap"
          >
            <Shuffle className="w-3 h-3 text-emerald-400" />
            <span>Random</span>
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={!catalog || resolving}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-slate-700 disabled:opacity-50 text-[11px] font-semibold text-slate-300 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Compact Equipped Summary Strip (Always Visible) */}
      {viewMode === 'browse' && (
        <div className="rounded-lg bg-[#080e12] border border-slate-800/90 p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Currently Wearing
            </span>
            <button
              type="button"
              onClick={() => setViewMode('equipped')}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium whitespace-nowrap"
            >
              View Full List
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {equippedList.map((eq) => (
              <button
                key={eq.category}
                type="button"
                onClick={() => setActiveCategory(eq.category)}
                className={`text-left px-2 py-1 rounded border transition-colors min-w-0 ${
                  activeCategory === eq.category
                    ? 'bg-emerald-500/10 border-emerald-500/45 text-emerald-200'
                    : 'bg-[#0c1419] border-slate-800/80 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {eq.categoryLabel}
                </div>
                <div className="text-[11px] font-medium truncate text-slate-100">
                  {eq.displayName}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'equipped' ? (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {equippedList.map((eq) => (
            <div
              key={eq.category}
              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#080e12] border border-slate-800"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {catalog && typeof eq.tileIndex === 'number' ? (
                  <AtlasTileSwatch
                    tileIndex={eq.tileIndex}
                    category={eq.category}
                    atlasUrl={catalog.atlasUrl}
                    columns={catalog.columns}
                    tileSize={catalog.tileSize}
                  />
                ) : (
                  <div
                    className="w-11 h-11 rounded-md border border-slate-700/80 flex items-center justify-center shrink-0"
                    style={{ backgroundColor: eq.tintHex ? `${eq.tintHex}33` : '#0d161c' }}
                  >
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {eq.categoryLabel}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {eq.displayName}
                  </div>
                  <div className="text-[10px] font-mono text-emerald-400/90 truncate">
                    {eq.rawId}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveCategory(eq.category);
                  setViewMode('browse');
                }}
                className="px-2.5 py-1 rounded-md bg-[#0c1419] border border-slate-700 hover:border-emerald-500/50 text-[11px] font-semibold text-slate-200 whitespace-nowrap shrink-0"
              >
                Change
              </button>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Category Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_ORDER.map((cat) => {
              const count = catalog?.items?.[cat.id]?.length ?? 0;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setSearchTerm('');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-[#080e12] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {cat.label}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {/* Search Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${activeCategory} items by name or ID...`}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Items Grid */}
          {isOfflineMode ? (
            <div className="py-8 px-4 rounded-xl bg-[#080e12] border border-amber-500/30 text-center space-y-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                Live Bloxd.io Store Cosmetics require <strong className="text-emerald-300">Online Mode</strong>. In Offline Mode you can freely use the full Custom Color Studio or upload any local 64×64 .PNG skin!
              </p>
              {onOpenLegacyCustomizer && (
                <button
                  type="button"
                  onClick={onOpenLegacyCustomizer}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors"
                >
                  Open Custom Color Studio
                </button>
              )}
            </div>
          ) : loadingCatalog ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
              <span>Loading all Bloxd.io cosmetics...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredItems.map((item) => {
                const isEquipped = equippedCosmetics[activeCategory] === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={resolving}
                    onClick={() => handleEquipItem(activeCategory, item)}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors min-w-0 ${
                      isEquipped
                        ? 'bg-emerald-500/15 border-emerald-500/70'
                        : 'bg-[#080e12] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    {catalog && typeof item.a === 'number' ? (
                      <AtlasTileSwatch
                        tileIndex={item.a}
                        category={activeCategory}
                        atlasUrl={catalog.atlasUrl}
                        columns={catalog.columns}
                        tileSize={catalog.tileSize}
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-md border border-slate-700/80 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: item.tintHex ? `${item.tintHex}40` : '#0f172a' }}
                      >
                        {item.id.endsWith('_none') ? (
                          <span className="text-[10px] font-mono text-slate-500">OFF</span>
                        ) : (
                          <Sparkles className="w-4 h-4 text-emerald-300" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[11px] font-semibold truncate ${
                          isEquipped ? 'text-emerald-200' : 'text-slate-100'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">
                        {item.id}
                      </div>
                    </div>
                  </button>
                );
              })}
              {filteredItems.length === 0 && (
                <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                  No matching cosmetics found.
                </div>
              )}
            </div>
          )}
        </>
      )}

      {onOpenLegacyCustomizer && (
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            Want custom colors, cape, or wings instead?
          </span>
          <button
            type="button"
            onClick={onOpenLegacyCustomizer}
            className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            Custom Color Studio
          </button>
        </div>
      )}
    </div>
  );
};
