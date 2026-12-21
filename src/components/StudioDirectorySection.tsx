import React from 'react';
import { ArrowRight, Compass, Lock, Mountain } from 'lucide-react';
import { NavTab } from '../types';

export interface DirectoryItemMeta {
  id: NavTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  locked?: boolean;
}

export interface DirectoryCategoryMeta {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: DirectoryItemMeta[];
}

interface StudioDirectorySectionProps {
  username: string;
  displayName: string;
  xp: number;
  categories: DirectoryCategoryMeta[];
  onSelectTab: (tab: NavTab) => void;
}

export const StudioDirectorySection: React.FC<StudioDirectorySectionProps> = ({
  username,
  displayName,
  xp,
  categories,
  onSelectTab,
}) => {
  return (
    <div className="space-y-5">
      {/* Studio Index Hero + Featured Bloxd.io Survival Launch */}
      <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <Compass className="w-3.5 h-3.5" />
            <span>Studio Index &amp; Navigation</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-300">@{username}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-emerald-300">{xp.toLocaleString()} XP</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-50">
            Welcome to Zayro Studio, {displayName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pick any section, tool, or game from the index below or the left sidebar menu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('bloxd-survival')}
          className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
        >
          <Mountain className="w-4 h-4 shrink-0" />
          <span>Play Bloxd.io Survival (3D Shaders)</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </section>

      {/* Categorized Sucipotro Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const CatIcon = cat.icon;
          return (
            <section
              key={cat.id}
              className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  <CatIcon className="w-4 h-4 shrink-0" />
                  <span>{cat.label}</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {cat.items.length} {cat.items.length === 1 ? 'section' : 'sections'}
                </span>
              </div>

              <div className="space-y-1.5">
                {cat.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-950/75 hover:bg-slate-900 border border-slate-800/80 hover:border-emerald-500/45 text-left transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#0d161c] border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                          {item.locked ? <Lock className="w-4 h-4 text-amber-400" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 group-hover:text-emerald-300 truncate transition-colors">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span className="text-[11px] font-mono tabular-nums font-bold text-amber-400">
                            {item.badge}
                          </span>
                        )}
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-300 transition-colors" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
