import React from 'react';
import { ArrowLeft, Box, Clapperboard, Layers, UserRound, Wand2 } from 'lucide-react';
import { VoxelAnimationStudio } from './animator/VoxelAnimationStudio';
import { AiVideoAnimatorStudio } from './animator/AiVideoAnimatorStudio';
import { BloxdPackGeneratorPanel } from './BloxdPackGeneratorPanel';
import { ImageTo3DConverter } from './ImageTo3DConverter';
import { SkinConverterStudio } from './SkinConverterStudio';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';

export type StandaloneSpecialTool =
  | 'animator'
  | 'ai-animator'
  | 'texture-gen'
  | '2d-to-3d'
  | 'skin-converter';

interface StandaloneSpecialStudioProps {
  mode: StandaloneSpecialTool;
  onChangeMode: (next: StandaloneSpecialTool) => void;
  onReturnToZayro: () => void;
}

export const StandaloneSpecialStudio: React.FC<StandaloneSpecialStudioProps> = ({
  mode,
  onChangeMode,
  onReturnToZayro,
}) => {
  if (mode === 'animator') {
    return (
      <div className="fixed inset-0 z-50 bg-[#050a10] app-stage">
        <div className="app-aspect-frame bg-[#0b0d12]">
          <VoxelAnimationStudio
            standalone
            onBackToZayro={onReturnToZayro}
            onSwitchToAiAnimator={() => onChangeMode('ai-animator')}
            onSwitchTo2dTo3d={() => onChangeMode('2d-to-3d')}
            onSwitchToSkinConverter={() => onChangeMode('skin-converter')}
            onSwitchToTextureGen={() => onChangeMode('texture-gen')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#050a10] text-slate-100 app-stage">
      <div className="app-aspect-frame bg-[#0b0d12]">
      <header className="h-12 px-3 sm:px-4 bg-[#14171f] border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReturnToZayro}
            className="tap-smooth h-8 px-2.5 rounded-lg bg-[#1c202b] hover:bg-[#252a38] border border-white/[0.08] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">Zayro Studio</span>
          </button>

          <div className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-slate-950 ${
                mode === '2d-to-3d' || mode === 'skin-converter' || mode === 'ai-animator'
                  ? 'bg-[#00e5ff]'
                  : 'bg-emerald-400'
              }`}
            >
              {mode === '2d-to-3d' ? (
                <Box className="w-4 h-4" />
              ) : mode === 'skin-converter' ? (
                <UserRound className="w-4 h-4" />
              ) : mode === 'ai-animator' ? (
                <Wand2 className="w-4 h-4" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
            </div>
            <span className="font-display text-sm font-bold text-white whitespace-nowrap hidden md:inline">
              {mode === '2d-to-3d'
                ? '2D to 3D (.GLB) Converter'
                : mode === 'skin-converter'
                  ? 'Zayro Studio Skin Converter'
                  : mode === 'ai-animator'
                    ? 'AI Video Animator'
                    : 'Special Features Studio'}
            </span>
          </div>
        </div>

        <div className="inline-flex rounded-lg bg-[#0c0e13] p-0.5 border border-white/[0.08] shrink-0">
          <button
            type="button"
            onClick={() => onChangeMode('animator')}
            className="tap-smooth px-2.5 py-1 rounded-md text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Clapperboard className="w-3.5 h-3.5 text-[#00e5ff]" />
            <span>BloxdCut 3D</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('ai-animator')}
            className={`tap-smooth px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'ai-animator'
                ? 'bg-[#00e5ff] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>AI Video</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('2d-to-3d')}
            className={`tap-smooth px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              mode === '2d-to-3d'
                ? 'bg-[#00e5ff] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>2D to 3D</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('skin-converter')}
            className={`tap-smooth px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'skin-converter'
                ? 'bg-[#00e5ff] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserRound className="w-3.5 h-3.5" />
            <span>Skin Converter</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('texture-gen')}
            className={`tap-smooth px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'texture-gen'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Auto Texture Gen</span>
          </button>
        </div>

        <TopCornerUtilityActions compact />
      </header>

      <main className="flex-1 min-h-0 smooth-scroll p-3 sm:p-5">
        <div className="max-w-7xl mx-auto h-full">
          {mode === '2d-to-3d' ? (
            <ImageTo3DConverter
              fullHeight
              onOpenAnimator={() => onChangeMode('animator')}
            />
          ) : mode === 'skin-converter' ? (
            <SkinConverterStudio fullHeight />
          ) : mode === 'ai-animator' ? (
            <AiVideoAnimatorStudio />
          ) : (
            <BloxdPackGeneratorPanel />
          )}
        </div>
      </main>
      </div>
    </div>
  );
};
