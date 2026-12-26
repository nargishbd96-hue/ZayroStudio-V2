import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Camera, Clapperboard, Lock, User as UserIcon, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { SafeImage } from './SafeImage';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';

interface EntryAuthGateProps {
  onOpenSpecialStandalone?: () => void;
}

export const EntryAuthGate: React.FC<EntryAuthGateProps> = ({ onOpenSpecialStandalone }) => {
  const { loginWithGoogle, loginStudio, registerStudio, enterOfflineMode, returnToConnectionGate } = useAuth();
  const [tab, setTab] = useState<'login' | 'signup'>('login');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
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

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
    <div className="min-h-screen bg-[#070b0e]/35 text-slate-100 flex flex-col">
      <div className="w-full px-4 sm:px-8 h-14 flex items-center justify-between gap-3 bg-[#080e14]/90 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={returnToConnectionGate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={enterOfflineMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 whitespace-nowrap"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>Switch to Offline Mode</span>
          </button>
        </div>
        <TopCornerUtilityActions compact />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-[#0c1419]/92 backdrop-blur-md border-2 border-slate-700/80 rounded-xl overflow-hidden shadow-2xl">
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
                Sign in with Google or your Studio account to access Zayro’s Official Group, Live Streams, Community Posts, Mod Packs, Giveaway Wheel, and Multiplayer Games.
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
                Powered directly by Firebase Serverless — works 100% seamlessly on Vercel with real-time live sync.
              </p>
            </div>
          </div>

          {/* Right Auth Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
            {/* Primary Serverless Google Login */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleBusy || busy}
              className="w-full px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm flex items-center justify-center gap-2.5 disabled:opacity-60 transition-colors shadow-sm"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{googleBusy ? 'Signing in with Google...' : 'Continue with Google'}</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-slate-800" />
              <span>or use email / password</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#080d11] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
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
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'signup' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'login' && (
                <div className="p-3 rounded-lg bg-[#080d11] border border-slate-800 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="min-w-0">
                    Owner (<strong className="text-amber-300">ZayroBangladeshYT</strong>) signs in with Google (<strong className="text-emerald-300">zayrobangladeshyt@gmail.com</strong>).
                  </span>
                </div>
              )}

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
                  {tab === 'signup' ? 'Email or Username' : 'Email or Username'}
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
                    placeholder="you@example.com or your_handle"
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

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || googleBusy}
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
  );
};
