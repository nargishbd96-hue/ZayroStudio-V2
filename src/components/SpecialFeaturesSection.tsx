import React, { useEffect, useState } from 'react';
import { Box, CheckCircle2, Clapperboard, Clock, Gem, Layers, Lock, Maximize2, Upload, UserRound, Wand2 } from 'lucide-react';
import { RankDefinition, TextureGenApplication } from '../types';
import { useAuth } from '../context/AuthContext';
import { canAccessTextureGenerator } from './AdminBadgeIcon';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { BloxdPackGeneratorPanel } from './BloxdPackGeneratorPanel';
import { VoxelAnimationStudio } from './animator/VoxelAnimationStudio';
import { AiVideoAnimatorStudio } from './animator/AiVideoAnimatorStudio';
import { ImageTo3DConverter } from './ImageTo3DConverter';
import { SkinConverterStudio } from './SkinConverterStudio';

export type SpecialFeatureMode = 'texture-gen' | 'animator' | 'ai-animator' | '2d-to-3d' | 'skin-converter';

interface SpecialFeaturesSectionProps {
  ranks: RankDefinition[];
  textureGenApplications: TextureGenApplication[];
  onTextureGenApplied: (app: TextureGenApplication) => void;
  getEditorCanvasDataUrl?: () => string | null;
  onOpenInTextureMaker?: (dataUrl: string, fileName: string) => void;
  initialMode?: SpecialFeatureMode;
  onOpenStandalone?: (mode: SpecialFeatureMode) => void;
}

export const SpecialFeaturesSection: React.FC<SpecialFeaturesSectionProps> = ({
  ranks,
  textureGenApplications,
  onTextureGenApplied,
  getEditorCanvasDataUrl,
  onOpenInTextureMaker,
  initialMode = 'texture-gen',
  onOpenStandalone,
}) => {
  const { studioUser, authFetch } = useAuth();
  const [featureMode, setFeatureMode] = useState<SpecialFeatureMode>(initialMode);

  useEffect(() => {
    setFeatureMode(initialMode);
  }, [initialMode]);

  const [bloxdUsername, setBloxdUsername] = useState('');
  const [gemsAmount, setGemsAmount] = useState('1000');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [applyNote, setApplyNote] = useState('');
  const [applyingTexGen, setApplyingTexGen] = useState(false);
  const [texGenError, setTexGenError] = useState<string | null>(null);
  const [texGenNotice, setTexGenNotice] = useState<string | null>(null);

  const hasPackBuilderAccess = canAccessTextureGenerator(studioUser, ranks);
  const myPendingTexApp = studioUser
    ? textureGenApplications.find((a) => a.userId === studioUser.id && a.status === 'pending')
    : undefined;
  const myRejectedTexApp = studioUser
    ? textureGenApplications.find((a) => a.userId === studioUser.id && a.status === 'rejected')
    : undefined;

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTexGenError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 720, 0.8);
      setProofImageUrl(compressed);
      setProofFileName(file.name);
    } catch (err) {
      setTexGenError(err instanceof Error ? err.message : 'Invalid proof screenshot.');
    }
  };

  const handleApplyTexGen = async (e: React.FormEvent) => {
    e.preventDefault();
    setTexGenError(null);
    setTexGenNotice(null);
    setApplyingTexGen(true);
    try {
      const res = await authFetch('/api/ranks/texture-gen-apply', {
        method: 'POST',
        body: JSON.stringify({
          bloxdUsername: bloxdUsername.trim(),
          gemsAmount: Number(gemsAmount),
          proofImageUrl: proofImageUrl || undefined,
          note: applyNote.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string } & Partial<TextureGenApplication>;
      if (!res.ok) {
        setTexGenError(data.error || 'Could not submit Texture Generator rank request.');
        return;
      }
      onTextureGenApplied(data as TextureGenApplication);
      setBloxdUsername('');
      setProofImageUrl('');
      setProofFileName('');
      setApplyNote('');
      setTexGenNotice('Request sent to ZayroBangladeshYT for Gems verification!');
    } catch {
      setTexGenError('Network error while submitting application.');
    } finally {
      setApplyingTexGen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0c1419]/92 backdrop-blur-md border border-emerald-900/60 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            {featureMode === 'animator' ? (
              <Clapperboard className="w-5 h-5 text-emerald-400" />
            ) : featureMode === 'ai-animator' ? (
              <Wand2 className="w-5 h-5 text-[#00e5ff]" />
            ) : featureMode === '2d-to-3d' ? (
              <Box className="w-5 h-5 text-[#00e5ff]" />
            ) : featureMode === 'skin-converter' ? (
              <UserRound className="w-5 h-5 text-[#00e5ff]" />
            ) : (
              <Layers className="w-5 h-5 text-emerald-400" />
            )}
            Special Features ·{' '}
            {featureMode === 'animator'
              ? '3D Voxel Animation Studio'
              : featureMode === 'ai-animator'
                ? 'AI Video Animator (Gemini Flash)'
                : featureMode === '2d-to-3d'
                  ? '2D to 3D (.GLB) Converter'
                  : featureMode === 'skin-converter'
                    ? 'Zayro Studio Skin Converter'
                    : 'Auto Texture Generator'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {featureMode === 'animator'
              ? 'Blank multi-track 3D Voxel & Bloxd.io Animator — upload characters, maps & audio to animate'
              : featureMode === 'ai-animator'
                ? 'Upload Minecraft textures & skins, describe a story, and direct an AI 3D movie with Gemini Flash'
                : featureMode === '2d-to-3d'
                  ? 'Convert PNGs, folders & texture-pack ZIPs into Bloxd.io 3D voxel .GLB models'
                  : featureMode === 'skin-converter'
                    ? 'Convert any character screenshot or .GLB 3D model into a 64×64 Minecraft/Bloxd.io skin for Mine-imator'
                    : 'Exclusive Bloxd.io 1×1 Auto Texture Pack Generator for Owner, Admin, YouTuber & Texture Generator ranks'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex flex-wrap rounded-lg bg-slate-950 p-1 border border-slate-800 gap-0.5">
            <button
              type="button"
              onClick={() => setFeatureMode('texture-gen')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                featureMode === 'texture-gen'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Auto Texture Gen</span>
            </button>
            <button
              type="button"
              onClick={() => setFeatureMode('animator')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                featureMode === 'animator'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>3D Animation Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setFeatureMode('ai-animator')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                featureMode === 'ai-animator'
                  ? 'bg-[#00e5ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>AI Video Animator</span>
            </button>
            <button
              type="button"
              onClick={() => setFeatureMode('2d-to-3d')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                featureMode === '2d-to-3d'
                  ? 'bg-[#00e5ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>2D to 3D (.GLB)</span>
            </button>
            <button
              type="button"
              onClick={() => setFeatureMode('skin-converter')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                featureMode === 'skin-converter'
                  ? 'bg-[#00e5ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>Skin Converter</span>
            </button>
          </div>

          {onOpenStandalone && (
            <button
              type="button"
              onClick={() => onOpenStandalone(featureMode)}
              className="px-3 py-1.5 rounded-lg bg-[#0d1821] hover:bg-[#112230] border border-[#00e5ff]/45 text-[#00e5ff] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Standalone Mode</span>
            </button>
          )}

          {featureMode === 'texture-gen' && (
            <div className="text-xs font-medium text-slate-300 flex items-center gap-2 shrink-0">
              {hasPackBuilderAccess ? (
                <>
                  <Gem className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Rank Access Unlocked</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span className="text-amber-300">Locked · 1,000+ Bloxd Gems Required</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {featureMode === 'animator' ? (
        <VoxelAnimationStudio />
      ) : featureMode === 'ai-animator' ? (
        <AiVideoAnimatorStudio />
      ) : featureMode === '2d-to-3d' ? (
        <ImageTo3DConverter onOpenAnimator={() => setFeatureMode('animator')} />
      ) : featureMode === 'skin-converter' ? (
        <SkinConverterStudio />
      ) : hasPackBuilderAccess ? (
        <BloxdPackGeneratorPanel
          getEditorCanvasDataUrl={getEditorCanvasDataUrl}
          onOpenInEditor={onOpenInTextureMaker}
        />
      ) : (
        <div className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <Lock className="w-4 h-4" />
                <span>Rank-Locked Special Feature</span>
              </div>
              <h3 className="text-xl font-bold text-slate-50">
                Unlock Bloxd.io Auto Texture Generator
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Only members with <strong className="text-slate-100">Owner</strong>,{' '}
                <strong className="text-slate-100">Admin</strong>,{' '}
                <strong className="text-slate-100">YouTuber</strong>, or{' '}
                <strong className="text-emerald-400">Texture Generator</strong> rank can access
                and test the Auto Texture Generator.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-900/50 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
                <Gem className="w-4 h-4" />
                <span>How to Get Texture Generator Rank</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <li>
                  1. Open <strong className="text-slate-100">Bloxd.io</strong> and gift at least{' '}
                  <strong className="text-emerald-300 font-mono">1,000 Gems</strong> to{' '}
                  <strong className="text-amber-300 font-mono">ZayroBangladeshYT</strong>.
                </li>
                <li>
                  2. Enter your Bloxd.io in-game username, total Gems gifted, and an optional
                  screenshot proof in the form.
                </li>
                <li>
                  3. Once <strong className="text-slate-100">ZayroBangladeshYT</strong> or an Admin
                  approves your gift, this entire Auto Texture Generator unlocks automatically.
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-cyan-900/50 space-y-2">
              <div className="text-xs font-semibold text-cyan-300">
                Included Inside: Full 5-Step Plan Sheet &amp; Live 3D Preview
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                1. Load neutral grayscale bases or Bloxd Default2 · 2. Attach optional fallback .zip · 3. Freely recolor any block (including Unified Fruity Leaves &amp; Food Barrels) · 4. Inspect in live 3D · 5. Export ready-to-upload .zip with 387 verified official Bloxd filenames.
              </p>
            </div>

            {myPendingTexApp && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-100 space-y-1">
                  <div className="font-semibold">Application Pending Verification</div>
                  <p className="text-amber-200/80 font-mono tabular-nums">
                    IGN: {myPendingTexApp.bloxdUsername} ·{' '}
                    {myPendingTexApp.gemsAmount.toLocaleString()} Gems gifted
                  </p>
                </div>
              </div>
            )}

            {!myPendingTexApp && myRejectedTexApp && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                Previous verification for <strong>{myRejectedTexApp.bloxdUsername}</strong> was
                declined. Ensure 1,000+ Gems were gifted to ZayroBangladeshYT inside Bloxd.io
                before reapplying.
              </div>
            )}

            {texGenNotice && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{texGenNotice}</span>
              </div>
            )}
          </div>

          <form
            onSubmit={handleApplyTexGen}
            className="lg:col-span-6 p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4"
          >
            <div className="pb-3 border-b border-slate-800">
              <h4 className="text-sm font-bold text-slate-100">
                Apply for Texture Generator Rank
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Requires minimum 1,000 Gems gifted to ZayroBangladeshYT in Bloxd.io
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Your Bloxd.io In-Game Username
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={bloxdUsername}
                onChange={(e) => setBloxdUsername(e.target.value)}
                placeholder="Enter your Bloxd.io IGN"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Gems Gifted to ZayroBangladeshYT (1,000+ required)
              </label>
              <input
                type="number"
                required
                min={1000}
                value={gemsAmount}
                onChange={(e) => setGemsAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Gift Proof Screenshot (Optional)
              </label>
              <label className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-emerald-500/60 flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Upload className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {proofFileName || 'Upload Bloxd.io gift screenshot (PNG/JPG)'}
                  </span>
                </span>
                {proofImageUrl && (
                  <img
                    src={proofImageUrl}
                    alt="Proof preview"
                    className="w-8 h-8 rounded object-cover border border-slate-700 shrink-0"
                  />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleProofUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Note (Optional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={applyNote}
                onChange={(e) => setApplyNote(e.target.value)}
                placeholder="Lobby name or time when you gifted the Gems"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {texGenError && <p className="text-xs text-rose-400">{texGenError}</p>}

            <button
              type="submit"
              disabled={applyingTexGen || Boolean(myPendingTexApp)}
              className="w-full px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
            >
              {myPendingTexApp
                ? 'Application Pending Approval'
                : applyingTexGen
                  ? 'Submitting Request...'
                  : 'Submit 1,000+ Gems Gift Verification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
