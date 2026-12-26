import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Camera, Clapperboard, Crown, Lock, User as UserIcon, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { SafeImage } from './SafeImage';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';

interface EntryAuthGateProps {
  onOpenSpecialStandalone?: () => void;
}

export const EntryAuthGate: React.FC<EntryAuthGateProps> = ({ onOpenSpecialStandalone }) => {
  const {
    loginStudio,
    registerStudio,
    enterOfflineMode,
    returnToConnectionGate,
    authError,
    clearAuthError,
  } = useAuth();
  const [tab, setTab] = useState<'login' | 'signup'>('signup');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 256, 0.84);
      setAvatarPreview(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid profile image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthError();
    setBusy(true);
    try {
      if (tab === 'signup') {
        await registerStudio(name, username, password, avatarPreview || undefined);
      } else {
        await loginStudio(username, password, name.trim() || undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-stage bg-[#050a10]/55 text-slate-100">
      <div className="app-aspect-frame bg-[#070b0e]/90">
      <div className="w-full px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-2 bg-[#080e14]/95 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={returnToConnectionGate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={enterOfflineMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Switch to Offline Mode</span>
            <span className="sm:hidden">Offline</span>
          </button>
        </div>
        <TopCornerUtilityActions compact />
      </div>

      <div className="flex-1 min-h-0 smooth-scroll flex items-start sm:items-center justify-center p-3 sm:p-5">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-[#0c1419]/92 backdrop-blur-md border-2 border-slate-700/80 rounded-xl overflow-hidden shadow-2xl my-auto">
          {/* Left Studio Visual Column */}
          <div className="lg:col-span-5 relative bg-[#080e12]/90 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-emerald-950/80">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <SafeImage
                  src="/assets/aistudio/zayro_main_avatar_e15aed66.png"
                  alt="Zayro Studio Mascot"
                  className="w-11 h-11 rounded-lg object-cover border-2 border-emerald-500/50"
                />
                <div>
                  <h1 className="font-display text-lg font-bold text-slate-50">Zayro Studio</h1>
                  <p className="text-xs text-emerald-400">@bloxd-ZayroYT · Minecraft Hub</p>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                Create an account or sign in instantly to unlock Zayro’s Official Lounge, Community Posts, YouTube Showcase, Resource Packs, Wiki Guides, Giveaway Wheel, and Games Hub.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="aspect-video rounded-lg overflow-hidden border-2 border-emerald-900/60 shadow-lg">
                <SafeImage
                  src="/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg"
                  alt="Zayro Studio Minecraft Stronghold"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-[11px] text-emerald-300/80 leading-relaxed">
                100% standalone &amp; instant — runs completely in your browser with saved local storage and IndexedDB on Vercel or offline.
              </p>
            </div>
          </div>

          {/* Right Auth Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
            <div className="flex items-center gap-1 p-1 bg-[#080d11] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                  clearAuthError();
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'login' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError(null);
                  clearAuthError();
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'signup' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#080d11] border border-slate-800 text-xs text-slate-300 flex items-center gap-2.5">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="min-w-0">
                  Use username <strong className="text-amber-300">ZayroBangladeshYT</strong> to unlock the Golden Crown Owner badge &amp; full Admin Panel.
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {tab === 'login' ? 'Display Name (optional on sign in)' : 'Display Name'}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    required={tab === 'signup'}
                    minLength={2}
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. ZayroYT or Arif"
                    className="w-full pl-9 pr-3 py-2.5 bg-[#080d11] border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Username or Email
                </label>
                <div className="relative">
                  <span className="text-slate-500 text-sm absolute left-3 top-1/2 -translate-y-1/2">@</span>
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={80}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ZayroBangladeshYT or your_handle"
                    className="w-full pl-8 pr-3 py-2.5 bg-[#080d11] border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    name="password"
                    autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-9 pr-3 py-2.5 bg-[#080d11] border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {tab === 'signup' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-[#080d11] border border-slate-800 overflow-hidden">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 leading-snug">Profile Picture (optional)</div>
                      <div className="text-[11px] text-slate-500">JPG, PNG, or WebP</div>
                    </div>
                  </div>
                  <label className="w-full sm:w-auto text-center px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0">
                    Choose Photo
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarPick} className="sr-only" />
                  </label>
                </div>
              )}

              {(error || authError) && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error || authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors"
              >
                {busy
                  ? 'Entering Studio...'
                  : tab === 'signup'
                    ? 'Create Account & Enter'
                    : 'Sign In to Zayro Studio'}
              </button>
            </form>

            {onOpenSpecialStandalone && (
              <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Standalone Creator Suite (No Login Required)</span>
                  <span className="text-[#00e5ff] font-medium">BloxdCut 3D</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenSpecialStandalone}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#0d1821] hover:bg-[#112230] border border-[#00e5ff]/45 hover:border-[#00e5ff] text-[#00e5ff] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Clapperboard className="w-4 h-4 shrink-0" />
                  <span>Open BloxdCut 3D &amp; Auto Texture Gen (Standalone)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
