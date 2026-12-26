import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Link2, X } from 'lucide-react';
import {
  ZAYRO_URL_DIRECTORY,
  ZayroUrlEntry,
  parseZayroUrl,
} from '../lib/zayroProtocol';

interface ZayroUrlBarProps {
  currentUrl: string;
  onNavigate: (entry: ZayroUrlEntry) => void;
  variant?: 'hero' | 'compact';
  includeAdmin?: boolean;
}

export const ZayroUrlBar: React.FC<ZayroUrlBarProps> = ({
  currentUrl,
  onNavigate,
  variant = 'hero',
  includeAdmin = false,
}) => {
  const [value, setValue] = useState(currentUrl);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focused) {
      setValue(currentUrl);
    }
  }, [currentUrl, focused]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const pool = includeAdmin
      ? ZAYRO_URL_DIRECTORY
      : ZAYRO_URL_DIRECTORY.filter((e) => e.id !== 'url-zayro-admin');
    const q = value.trim().toLowerCase();
    if (!q || q === currentUrl.toLowerCase()) {
      return pool.slice(0, 12);
    }
    return pool
      .filter(
        (e) =>
          e.url.toLowerCase().includes(q) ||
          e.label.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.aliases || []).some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [value, includeAdmin, currentUrl]);

  const navigateWith = (raw: string) => {
    const parsed = parseZayroUrl(raw);
    if (!parsed) {
      setErrorMsg('Unknown zayro:// URL — open Tutorial Box for all valid URLs.');
      window.setTimeout(() => setErrorMsg(null), 3200);
      return;
    }
    setErrorMsg(null);
    setOpen(false);
    setFocused(false);
    setValue(parsed.url);
    inputRef.current?.blur();
    onNavigate(parsed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWith(value);
  };

  const copyCurrent = async () => {
    try {
      await navigator.clipboard.writeText(value || currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const isHero = variant === 'hero';

  return (
    <div
      ref={containerRef}
      className={`relative ${isHero ? 'w-full max-w-2xl mx-auto' : 'w-full'}`}
    >
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-1.5 rounded-xl border transition-all ${
          errorMsg
            ? 'border-rose-500/75 bg-[#120d14]'
            : focused
              ? 'border-emerald-400/75 bg-[#08151b] shadow-[0_0_20px_rgba(16,185,129,0.2)]'
              : 'border-emerald-500/30 bg-[#071119]/95 hover:border-emerald-400/55'
        } ${isHero ? 'h-10 px-2.5 shadow-lg' : 'h-8 px-2'}`}
      >
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono font-bold text-emerald-300 shrink-0 select-none">
          <Link2 className="w-3 h-3" />
          <span className="hidden sm:inline">URL</span>
        </span>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onChange={(e) => {
            setValue(e.target.value);
            setErrorMsg(null);
            setOpen(true);
          }}
          placeholder="zayro://offline_mode/bloxd_studio/creator_studio/texture_maker"
          aria-label="Zayro URL Address Bar"
          className={`flex-1 min-w-0 bg-transparent font-mono text-emerald-200 placeholder:text-slate-500 focus:outline-none ${
            isHero ? 'text-[11px] sm:text-xs' : 'text-[10px] sm:text-[11px]'
          }`}
        />
        {value && focused && (
          <button
            type="button"
            onClick={() => {
              setValue('zayro://');
              inputRef.current?.focus();
            }}
            className="text-slate-400 hover:text-white p-0.5 shrink-0"
            aria-label="Clear URL"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => void copyCurrent()}
          className="text-slate-400 hover:text-cyan-300 p-1 shrink-0 transition-colors"
          title="Copy current zayro:// URL"
          aria-label="Copy current zayro URL"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          type="submit"
          className={`tap-smooth inline-flex items-center gap-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold shrink-0 whitespace-nowrap ${
            isHero ? 'h-7 px-2.5 text-[11px]' : 'h-6 px-2 text-[10px]'
          }`}
        >
          <span>Go</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </form>

      {errorMsg && (
        <div className="mt-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-[10px] sm:text-[11px] text-rose-200 text-left">
          {errorMsg}
        </div>
      )}

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 z-[80] rounded-xl bg-[#09121a] border border-emerald-500/35 shadow-2xl overflow-hidden text-left">
          <div className="px-3 py-1.5 border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center justify-between">
            <span>zayro:// Quick Navigation</span>
            <span className="font-mono text-slate-400">Press Enter or Click</span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-white/[0.05]">
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  navigateWith(item.url);
                }}
                className="w-full text-left px-3 py-2 hover:bg-emerald-500/12 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] font-semibold text-emerald-300 truncate">
                    {item.url}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.label} — {item.description}
                  </div>
                </div>
                <span className="text-[9px] font-mono text-slate-500 shrink-0 hidden sm:inline">
                  {item.category}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
