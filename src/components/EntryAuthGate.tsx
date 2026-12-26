import React, { useEffect, useState } from 'react';
import { AlertCircle, Camera, Clapperboard, KeyRound, Lock, Shield, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { SafeImage } from './SafeImage';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';
import { ArrowLeft, WifiOff } from 'lucide-react';

interface EntryAuthGateProps {
  onOpenSpecialStandalone?: () => void;
}

export const EntryAuthGate: React.FC<EntryAuthGateProps> = ({ onOpenSpecialStandalone }) => {
  const { loginStudio, registerStudio, claimZayroPassword, enterOfflineMode, returnToConnectionGate } = useAuth();
  const [tab, setTab] = useState<'login' | 'signup' | 'zayro-setup'>('login');
  const [zayroNeedsSetup, setZayroNeedsSetup] = useState(false);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [persistenceMode, setPersistenceMode] = useState<'redis+disk' | 'disk-only' | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          if (active) setServerWaking(true);
          return;
        }
        if (!res.ok || !contentType.includes('application/json')) {
          if (active) setBackendOffline(true);
          return;
        }
        const data = (await res.json()) as {
          zayroNeedsSetup?: boolean;
          persistenceMode?: 'redis+disk' | 'disk-only';
        };
        if (active) {
          setBackendOffline(false);
          setServerWaking(false);
          if (data.persistenceMode) setPersistenceMode(data.persistenceMode);
          if (data.zayroNeedsSetup) {
            setZayroNeedsSetup(true);
          }
        }
      })
      .catch(() => {
        if (active) setServerWaking(true);
      });
    return () => {
      active = false;
    };
  }, []);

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
    setBusy(true);
    try {
      if (tab === 'zayro-setup') {
        await claimZayroPassword(name.trim() || 'ZayroYT', password);
      } else if (tab === 'signup') {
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
              Enter your Name, Username, and Password to access Zayro’s Official Group, Live Streams, Community Posts, Mod Packs, Giveaway Wheel, and Multiplayer Games.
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

            {zayroNeedsSetup && (
              <button
                type="button"
                onClick={() => {
                  setTab('zayro-setup');
                  setName('ZayroYT');
                  setUsername('ZayroBangladeshYT');
                  setPassword('');
                  setError(null);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                ZayroBangladeshYT: Set Built-In Owner Password
              </button>
            )}
          </div>
        </div>

        {/* Right Auth Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-6">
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
            {zayroNeedsSetup && (
              <button
                type="button"
                onClick={() => {
                  setTab('zayro-setup');
                  setName('ZayroYT');
                  setUsername('ZayroBangladeshYT');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'zayro-setup' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-amber-300 hover:text-amber-200'
                }`}
              >
                Zayro Setup
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {serverWaking && !backendOffline && (
              <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-700/60 text-xs text-amber-200 leading-relaxed flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  The server is waking up (this can take a few seconds on free hosting). Try submitting again shortly.
                </span>
              </div>
            )}

            {backendOffline && (
              <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-700/60 text-xs text-rose-200 leading-relaxed flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Node.js backend server (<code>/api</code>) is not running on this domain. Static hosts like Vercel or Netlify only serve frontend files—deploy this project on a Node.js host like <strong>Render</strong> or <strong>Railway</strong> with build command <code>npm install && npm run build</code> and start command <code>NODE_ENV=production npm start</code>.
                </span>
              </div>
            )}

            {persistenceMode === 'disk-only' && !backendOffline && (
              <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-700/50 text-[11px] text-sky-200 leading-relaxed">
                <strong>Temporary Storage Notice:</strong> Connect <code>UPSTASH_REDIS_REST_URL</code> + <code>UPSTASH_REDIS_REST_TOKEN</code> (free tier) or set <code>ZAYRO_ADMIN_PASSWORD</code> in Render/host environment variables so accounts and passwords never reset when the server restarts.
              </div>
            )}

            {tab === 'zayro-setup' && (
              <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200 leading-relaxed flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  First-run owner setup for reserved username <strong>ZayroBangladeshYT</strong>. Choose a built-in password below to claim your Admin Panel and approval controls.
                </span>
              </div>
            )}

            {tab === 'login' && (
              <div className="p-3 rounded-lg bg-[#080d11] border border-slate-800 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="min-w-0">
                  Owner / Admin login uses Username <strong className="text-amber-300">ZayroBangladeshYT</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => setUsername('ZayroBangladeshYT')}
                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Use Owner Username
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {tab === 'login' ? 'Display Name (optional on sign in)' : 'Display Name (unique)'}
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
                {tab === 'signup' ? 'Username (unique)' : 'Username'}
              </label>
              <div className="relative">
                <span className="text-slate-500 text-sm absolute left-3 top-1/2 -translate-y-1/2">@</span>
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  required
                  readOnly={tab === 'zayro-setup'}
                  minLength={3}
                  maxLength={24}
                  value={tab === 'zayro-setup' ? 'ZayroBangladeshYT' : username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ZayroBangladeshYT or your_handle"
                  className="w-full pl-8 pr-3 py-2.5 bg-[#080d11] border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 read-only:opacity-80"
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
              disabled={busy}
              className="w-full px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors"
            >
              {busy
                ? 'Entering Studio...'
                : tab === 'zayro-setup'
                  ? 'Save Zayro Password & Enter'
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
