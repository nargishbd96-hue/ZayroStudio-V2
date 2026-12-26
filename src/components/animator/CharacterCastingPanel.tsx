import React, { useMemo } from 'react';
import { Download, Sparkles, Upload, UserPlus, CheckCircle2 } from 'lucide-react';
import {
  BLOXD_STORY_CAST_ROSTER,
  exportCastingSheetHtml,
  renderBloxdPortraitDataUrl,
  StoryCharacterCastSlot,
} from '../../lib/bloxdCastingRoster';

interface CharacterCastingPanelProps {
  activeActorNames: string[];
  uploadedGlbByActor: Record<string, string>;
  onSpawnCastActor: (slot: StoryCharacterCastSlot) => void;
  onUploadGlbForCastActor: (slot: StoryCharacterCastSlot, file: File) => void;
}

export const CharacterCastingPanel: React.FC<CharacterCastingPanelProps> = ({
  activeActorNames,
  uploadedGlbByActor,
  onSpawnCastActor,
  onUploadGlbForCastActor,
}) => {
  const portraits = useMemo(() => {
    const map: Record<string, string> = {};
    for (const slot of BLOXD_STORY_CAST_ROSTER) {
      map[slot.slotId] = renderBloxdPortraitDataUrl(slot.config);
    }
    return map;
  }, []);

  const handleDownloadCastingSheet = () => {
    const html = exportCastingSheetHtml(uploadedGlbByActor);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Bloxd_Portal_Crisis_Character_Casting_GLB_Sheet.html';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="font-bold text-slate-100 text-xs">
            Story Character Cast &amp; .GLB Upload Sheet
          </h4>
          <p className="text-[11px] text-slate-400">
            Spawn authentic Bloxd geometry rigs OR upload your custom .GLB per character
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCastingSheet}
          className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 shrink-0"
          title="Download printable Character Look + Name + .GLB upload checklist file"
        >
          <Download className="w-3 h-3" />
          <span>Export Roster Sheet</span>
        </button>
      </div>

      <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
        {BLOXD_STORY_CAST_ROSTER.map((slot) => {
          const isInScene = activeActorNames.some(
            (n) => n.toLowerCase() === slot.actorName.toLowerCase()
          );
          const customGlb = uploadedGlbByActor[slot.actorName];
          const factionBadgeColor =
            slot.faction === 'SWAT Defense'
              ? 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10'
              : slot.faction === 'Portal Science'
                ? 'text-sky-300 border-sky-500/40 bg-sky-500/10'
                : slot.faction === 'Abyss Demons'
                  ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
                  : 'text-amber-300 border-amber-500/40 bg-amber-500/10';

          return (
            <div
              key={slot.slotId}
              className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 flex gap-2.5 items-start"
            >
              {/* Character Look Portrait */}
              <div className="shrink-0 flex flex-col items-center gap-1">
                {portraits[slot.slotId] ? (
                  <img
                    src={portraits[slot.slotId]}
                    alt={slot.actorName}
                    className="w-12 h-14 rounded border border-slate-700 object-cover"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : (
                  <div className="w-12 h-14 rounded bg-slate-900 border border-slate-700" />
                )}
                <span className="text-[9px] font-mono text-emerald-300 font-bold">
                  @{slot.actorName}
                </span>
              </div>

              {/* Character Name, Look Info & Direct .GLB Upload */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="font-bold text-xs text-slate-100 truncate">
                    {slot.displayTitle}
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-mono shrink-0 ${factionBadgeColor}`}
                  >
                    {slot.faction}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">{slot.roleSummary}</p>

                <div className="text-[10px] font-mono text-slate-500 truncate">
                  GLB Rec: <span className="text-slate-300">{slot.recommendedGlbHint}</span>
                </div>

                {customGlb && (
                  <div className="text-[10px] font-mono text-cyan-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">Custom GLB: {customGlb}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onSpawnCastActor(slot)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 border ${
                      isInScene
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    {isInScene ? <Sparkles className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                    <span>{isInScene ? 'In Scene (+ Clone)' : 'Spawn Official Bloxd Rig'}</span>
                  </button>

                  <label className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[10px] font-semibold text-cyan-200 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload .GLB</span>
                    <input
                      type="file"
                      accept=".glb,.gltf"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) onUploadGlbForCastActor(slot, f);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
