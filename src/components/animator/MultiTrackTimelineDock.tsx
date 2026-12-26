import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  Magnet,
  MessageSquareText,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ActorActionClip,
  CameraCue,
  CameraPresetMode,
  DialogueCue,
  formatTimecode,
  formatTimecodeMs,
  VfxCue,
  VfxKind,
} from '../../lib/animatorScriptParser';

export interface TimelineAudioClip {
  id: string;
  name: string;
  url: string;
  startSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
}

export type SelectedTimelineItem =
  | { trackType: 'action'; id: string }
  | { trackType: 'camera'; id: string }
  | { trackType: 'vfx'; id: string }
  | { trackType: 'audio'; id: string }
  | null;

type ClipboardItem =
  | { trackType: 'action'; clip: ActorActionClip }
  | { trackType: 'camera'; clip: CameraCue }
  | { trackType: 'vfx'; clip: VfxCue }
  | { trackType: 'audio'; clip: TimelineAudioClip }
  | null;

interface MultiTrackTimelineDockProps {
  actorNames: string[];
  hiddenActorNames?: string[];
  actionClips: ActorActionClip[];
  cameraCues: CameraCue[];
  vfxCues: VfxCue[];
  audioClips: TimelineAudioClip[];
  dialogues: DialogueCue[];
  currentTime: number;
  totalDurationSec: number;
  isPlaying: boolean;
  exportFps: 30 | 60;
  customMaxDuration: number | null;
  selectedItem: SelectedTimelineItem;
  onSelectItem: (item: SelectedTimelineItem) => void;
  onSeek: (sec: number) => void;
  onTogglePlay: () => void;
  onChangeMaxDuration: (sec: number | null) => void;
  onToggleActorVisible?: (actorName: string) => void;
  onQuickAddActionForActor?: (actorName: string) => void;
  onUpdateActionClips: (updater: (prev: ActorActionClip[]) => ActorActionClip[]) => void;
  onUpdateCameraCues: (updater: (prev: CameraCue[]) => CameraCue[]) => void;
  onUpdateVfxCues: (updater: (prev: VfxCue[]) => VfxCue[]) => void;
  onUpdateAudioClips: (updater: (prev: TimelineAudioClip[]) => TimelineAudioClip[]) => void;
  onPushUndo: () => void;
  onUndo: () => void;
  canUndo: boolean;
}

function chooseTickStep(totalSec: number, zoomMult: number): number {
  const effectiveSec = totalSec / Math.max(1, zoomMult);
  if (effectiveSec <= 12) return 1;
  if (effectiveSec <= 25) return 2;
  if (effectiveSec <= 70) return 5;
  if (effectiveSec <= 180) return 15;
  if (effectiveSec <= 360) return 30;
  if (effectiveSec <= 900) return 60;
  if (effectiveSec <= 1800) return 180;
  return 300;
}

export const MultiTrackTimelineDock: React.FC<MultiTrackTimelineDockProps> = ({
  actorNames,
  hiddenActorNames = [],
  actionClips,
  cameraCues,
  vfxCues,
  audioClips,
  dialogues,
  currentTime,
  totalDurationSec,
  exportFps,
  customMaxDuration,
  selectedItem,
  onSelectItem,
  onSeek,
  onTogglePlay,
  onChangeMaxDuration,
  onToggleActorVisible,
  onQuickAddActionForActor,
  onUpdateActionClips,
  onUpdateCameraCues,
  onUpdateVfxCues,
  onUpdateAudioClips,
  onPushUndo,
  onUndo,
  canUndo,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [magnetEnabled, setMagnetEnabled] = useState(true);
  const [snapSec, setSnapSec] = useState<number>(0.1);
  const [zoomMult, setZoomMult] = useState<number>(1);
  const [clipboard, setClipboard] = useState<ClipboardItem>(null);

  const trackViewportRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef<boolean>(false);

  const dragRef = useRef<{
    trackType: 'action' | 'camera' | 'vfx' | 'audio';
    id: string;
    mode: 'move' | 'trim-left' | 'trim-right';
    startClientX: number;
    origStart: number;
    origDuration: number;
    trackWidthPx: number;
  } | null>(null);

  const snapValue = (v: number): number => {
    const clamped = Math.max(0, Math.min(totalDurationSec, v));
    if (!magnetEnabled || snapSec <= 0) return Number(clamped.toFixed(3));
    return Number((Math.round(clamped / snapSec) * snapSec).toFixed(3));
  };

  // Pointer drag for clips AND Playhead ruler scrubbing
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (scrubbingRef.current && rulerRef.current) {
        const rect = rulerRef.current.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
        onSeek(snapValue(ratio * totalDurationSec));
        return;
      }

      const d = dragRef.current;
      if (!d) return;
      const dxPx = ev.clientX - d.startClientX;
      const dtSec = (dxPx / Math.max(120, d.trackWidthPx)) * totalDurationSec;

      if (d.trackType === 'action') {
        onUpdateActionClips((prev) =>
          prev.map((c) => {
            if (c.id !== d.id) return c;
            if (d.mode === 'move') {
              const ns = snapValue(d.origStart + dtSec);
              return { ...c, startSec: ns, endSec: Number((ns + c.durationSec).toFixed(3)) };
            }
            if (d.mode === 'trim-right') {
              const nd = Math.max(0.2, snapValue(d.origDuration + dtSec));
              return { ...c, durationSec: nd, endSec: Number((c.startSec + nd).toFixed(3)) };
            }
            const maxStart = d.origStart + d.origDuration - 0.2;
            const ns = Math.min(maxStart, snapValue(d.origStart + dtSec));
            const nd = Math.max(0.2, Number((d.origStart + d.origDuration - ns).toFixed(3)));
            return { ...c, startSec: ns, durationSec: nd, endSec: Number((ns + nd).toFixed(3)) };
          })
        );
      } else if (d.trackType === 'camera') {
        onUpdateCameraCues((prev) =>
          prev.map((c) => {
            if (c.id !== d.id) return c;
            if (d.mode === 'move') {
              const ns = snapValue(d.origStart + dtSec);
              return { ...c, startSec: ns, endSec: Number((ns + c.durationSec).toFixed(3)) };
            }
            if (d.mode === 'trim-right') {
              const nd = Math.max(0.25, snapValue(d.origDuration + dtSec));
              return { ...c, durationSec: nd, endSec: Number((c.startSec + nd).toFixed(3)) };
            }
            const maxStart = d.origStart + d.origDuration - 0.25;
            const ns = Math.min(maxStart, snapValue(d.origStart + dtSec));
            const nd = Math.max(0.25, Number((d.origStart + d.origDuration - ns).toFixed(3)));
            return { ...c, startSec: ns, durationSec: nd, endSec: Number((ns + nd).toFixed(3)) };
          })
        );
      } else if (d.trackType === 'vfx') {
        onUpdateVfxCues((prev) =>
          prev.map((c) => {
            if (c.id !== d.id) return c;
            if (d.mode === 'move') {
              const ns = snapValue(d.origStart + dtSec);
              return { ...c, startSec: ns, endSec: Number((ns + c.durationSec).toFixed(3)) };
            }
            if (d.mode === 'trim-right') {
              const nd = Math.max(0.2, snapValue(d.origDuration + dtSec));
              return { ...c, durationSec: nd, endSec: Number((c.startSec + nd).toFixed(3)) };
            }
            const maxStart = d.origStart + d.origDuration - 0.2;
            const ns = Math.min(maxStart, snapValue(d.origStart + dtSec));
            const nd = Math.max(0.2, Number((d.origStart + d.origDuration - ns).toFixed(3)));
            return { ...c, startSec: ns, durationSec: nd, endSec: Number((ns + nd).toFixed(3)) };
          })
        );
      } else if (d.trackType === 'audio') {
        onUpdateAudioClips((prev) =>
          prev.map((c) => {
            if (c.id !== d.id) return c;
            if (d.mode === 'move') {
              const ns = snapValue(d.origStart + dtSec);
              return { ...c, startSec: ns };
            }
            if (d.mode === 'trim-right') {
              return { ...c, durationSec: Math.max(0.2, snapValue(d.origDuration + dtSec)) };
            }
            const maxStart = d.origStart + d.origDuration - 0.2;
            const ns = Math.min(maxStart, snapValue(d.origStart + dtSec));
            const nd = Math.max(0.2, Number((d.origStart + d.origDuration - ns).toFixed(3)));
            return { ...c, startSec: ns, durationSec: nd };
          })
        );
      }
    };

    const onUp = () => {
      dragRef.current = null;
      scrubbingRef.current = false;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const beginDrag = (
    ev: React.PointerEvent,
    trackType: 'action' | 'camera' | 'vfx' | 'audio',
    id: string,
    mode: 'move' | 'trim-left' | 'trim-right',
    origStart: number,
    origDuration: number
  ) => {
    ev.stopPropagation();
    onPushUndo();
    onSelectItem({ trackType, id });
    const laneEl = ev.currentTarget.closest('[data-track-lane="true"]') as HTMLElement | null;
    const widthPx = laneEl?.clientWidth || trackViewportRef.current?.clientWidth || 700;
    dragRef.current = {
      trackType,
      id,
      mode,
      startClientX: ev.clientX,
      origStart,
      origDuration,
      trackWidthPx: widthPx,
    };
  };

  const handleCopySelected = () => {
    if (!selectedItem) return;
    if (selectedItem.trackType === 'action') {
      const found = actionClips.find((c) => c.id === selectedItem.id);
      if (found) setClipboard({ trackType: 'action', clip: { ...found } });
    } else if (selectedItem.trackType === 'camera') {
      const found = cameraCues.find((c) => c.id === selectedItem.id);
      if (found) setClipboard({ trackType: 'camera', clip: { ...found } });
    } else if (selectedItem.trackType === 'vfx') {
      const found = vfxCues.find((c) => c.id === selectedItem.id);
      if (found) setClipboard({ trackType: 'vfx', clip: { ...found } });
    } else if (selectedItem.trackType === 'audio') {
      const found = audioClips.find((c) => c.id === selectedItem.id);
      if (found) setClipboard({ trackType: 'audio', clip: { ...found } });
    }
  };

  const handlePasteAtPlayhead = () => {
    if (!clipboard) return;
    onPushUndo();
    const t = snapValue(currentTime);
    const uid = `${Date.now()}-${Math.floor(Math.random() * 999)}`;

    if (clipboard.trackType === 'action') {
      const clone: ActorActionClip = {
        ...clipboard.clip,
        id: `act-${uid}`,
        startSec: t,
        endSec: Number((t + clipboard.clip.durationSec).toFixed(3)),
      };
      onUpdateActionClips((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'action', id: clone.id });
    } else if (clipboard.trackType === 'camera') {
      const clone: CameraCue = {
        ...clipboard.clip,
        id: `cam-${uid}`,
        startSec: t,
        endSec: Number((t + clipboard.clip.durationSec).toFixed(3)),
      };
      onUpdateCameraCues((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'camera', id: clone.id });
    } else if (clipboard.trackType === 'vfx') {
      const clone: VfxCue = {
        ...clipboard.clip,
        id: `vfx-${uid}`,
        startSec: t,
        endSec: Number((t + clipboard.clip.durationSec).toFixed(3)),
      };
      onUpdateVfxCues((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'vfx', id: clone.id });
    } else if (clipboard.trackType === 'audio') {
      const clone: TimelineAudioClip = {
        ...clipboard.clip,
        id: `aud-${uid}`,
        startSec: t,
      };
      onUpdateAudioClips((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'audio', id: clone.id });
    }
  };

  const handleDuplicateSelected = () => {
    if (!selectedItem) return;
    onPushUndo();
    const uid = `${Date.now()}-${Math.floor(Math.random() * 999)}`;
    if (selectedItem.trackType === 'action') {
      const found = actionClips.find((c) => c.id === selectedItem.id);
      if (!found) return;
      const clone: ActorActionClip = {
        ...found,
        id: `act-${uid}`,
        startSec: found.endSec,
        endSec: Number((found.endSec + found.durationSec).toFixed(3)),
      };
      onUpdateActionClips((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'action', id: clone.id });
    } else if (selectedItem.trackType === 'camera') {
      const found = cameraCues.find((c) => c.id === selectedItem.id);
      if (!found) return;
      const clone: CameraCue = {
        ...found,
        id: `cam-${uid}`,
        startSec: found.endSec,
        endSec: Number((found.endSec + found.durationSec).toFixed(3)),
      };
      onUpdateCameraCues((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'camera', id: clone.id });
    } else if (selectedItem.trackType === 'vfx') {
      const found = vfxCues.find((c) => c.id === selectedItem.id);
      if (!found) return;
      const clone: VfxCue = {
        ...found,
        id: `vfx-${uid}`,
        startSec: found.endSec,
        endSec: Number((found.endSec + found.durationSec).toFixed(3)),
      };
      onUpdateVfxCues((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'vfx', id: clone.id });
    } else if (selectedItem.trackType === 'audio') {
      const found = audioClips.find((c) => c.id === selectedItem.id);
      if (!found) return;
      const clone: TimelineAudioClip = {
        ...found,
        id: `aud-${uid}`,
        startSec: Number((found.startSec + found.durationSec).toFixed(3)),
      };
      onUpdateAudioClips((prev) => [...prev, clone]);
      onSelectItem({ trackType: 'audio', id: clone.id });
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedItem) return;
    onPushUndo();
    if (selectedItem.trackType === 'action') {
      onUpdateActionClips((prev) => prev.filter((c) => c.id !== selectedItem.id));
    } else if (selectedItem.trackType === 'camera') {
      onUpdateCameraCues((prev) => prev.filter((c) => c.id !== selectedItem.id));
    } else if (selectedItem.trackType === 'vfx') {
      onUpdateVfxCues((prev) => prev.filter((c) => c.id !== selectedItem.id));
    } else if (selectedItem.trackType === 'audio') {
      onUpdateAudioClips((prev) => prev.filter((c) => c.id !== selectedItem.id));
    }
    onSelectItem(null);
  };

  const handleSplitSelectedAtPlayhead = () => {
    if (!selectedItem || selectedItem.trackType !== 'action') return;
    const target = actionClips.find((c) => c.id === selectedItem.id);
    if (!target) return;
    if (currentTime <= target.startSec + 0.1 || currentTime >= target.endSec - 0.1) return;
    onPushUndo();
    const firstDur = Number((currentTime - target.startSec).toFixed(2));
    const secondDur = Number((target.endSec - currentTime).toFixed(2));
    const firstHalf: ActorActionClip = {
      ...target,
      durationSec: firstDur,
      endSec: Number((target.startSec + firstDur).toFixed(3)),
      distance: Number((target.distance * (firstDur / target.durationSec)).toFixed(2)),
    };
    const secondHalf: ActorActionClip = {
      ...target,
      id: `${target.id}-split-${Date.now()}`,
      startSec: currentTime,
      durationSec: secondDur,
      endSec: Number((currentTime + secondDur).toFixed(3)),
      distance: Number((target.distance * (secondDur / target.durationSec)).toFixed(2)),
    };
    onUpdateActionClips((prev) =>
      prev.flatMap((c) => (c.id === target.id ? [firstHalf, secondHalf] : [c]))
    );
  };

  // CapCut Keyboard Shortcuts (when user is not typing inside input/textarea/select)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (ev.code === 'Space') {
        ev.preventDefault();
        onTogglePlay();
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        if (selectedItem) {
          ev.preventDefault();
          handleDeleteSelected();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        if (canUndo) {
          ev.preventDefault();
          onUndo();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'c') {
        if (selectedItem) {
          ev.preventDefault();
          handleCopySelected();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v') {
        if (clipboard) {
          ev.preventDefault();
          handlePasteAtPlayhead();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'd') {
        if (selectedItem) {
          ev.preventDefault();
          handleDuplicateSelected();
        }
      } else if (!ev.ctrlKey && !ev.metaKey && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        handleSplitSelectedAtPlayhead();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        onSeek(Math.max(0, currentTime - (ev.shiftKey ? 1 / exportFps : 0.1)));
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        onSeek(Math.min(totalDurationSec, currentTime + (ev.shiftKey ? 1 / exportFps : 0.1)));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const addCameraCueAtPlayhead = (preset: CameraPresetMode) => {
    onPushUndo();
    const startSec = snapValue(currentTime);
    const id = `cam-${Date.now()}`;
    onUpdateCameraCues((prev) => [
      ...prev,
      {
        id,
        startSec,
        endSec: startSec + 2.5,
        durationSec: 2.5,
        preset,
        shakeIntensity: preset === 'pan' ? 0 : 0.25,
        dofAmount: preset === 'depth-of-field' ? 0.8 : 0,
        panX: 2.4,
        panY: 0.4,
        zoomDistance: 4.5,
      },
    ]);
    onSelectItem({ trackType: 'camera', id });
  };

  const addVfxCueAtPlayhead = (kind: VfxKind) => {
    onPushUndo();
    const startSec = snapValue(currentTime);
    const dur = kind === 'portal-vortex' ? 4.0 : kind === 'smoke-explosion' ? 1.6 : 0.9;
    const id = `vfx-${Date.now()}`;
    onUpdateVfxCues((prev) => [
      ...prev,
      {
        id,
        kind,
        label: kind.replace('-', ' '),
        startSec,
        endSec: startSec + dur,
        durationSec: dur,
        actorName: actorNames[0],
        position: [0, 1.2, kind === 'portal-vortex' ? -5 : 0],
        color: kind === 'portal-vortex' ? '#a855f7' : kind === 'sword-trail' ? '#38bdf8' : '#f97316',
        intensity: 1,
      },
    ]);
    onSelectItem({ trackType: 'vfx', id });
  };

  const allTrackActors = useMemo(
    () =>
      Array.from(
        new Set([...actorNames, ...actionClips.map((c) => c.actorName).filter(Boolean)])
      ),
    [actorNames, actionClips]
  );

  const rulerTicks = useMemo(() => {
    const step = chooseTickStep(totalDurationSec, zoomMult);
    const ticks: number[] = [];
    for (let t = 0; t <= totalDurationSec + 0.001; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return ticks;
  }, [totalDurationSec, zoomMult]);

  const frameNumber = Math.floor(currentTime * exportFps);
  const playheadPct = Math.min(100, Math.max(0, (currentTime / totalDurationSec) * 100));
  const selectedAction =
    selectedItem?.trackType === 'action' ? actionClips.find((c) => c.id === selectedItem.id) : null;

  const startScrubRuler = (ev: React.PointerEvent<HTMLDivElement>) => {
    scrubbingRef.current = true;
    const rect = ev.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(snapValue(ratio * totalDurationSec));
  };

  const renderRulerClick = (ev: React.MouseEvent<HTMLDivElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(snapValue(ratio * totalDurationSec));
  };

  return (
    <div className="bg-[#111318] border-t border-white/[0.08] select-none shrink-0 flex flex-col">
      {/* CapCut Timeline Action Toolbar */}
      <div className="h-10 px-3 bg-[#151820] border-b border-white/[0.07] flex items-center justify-between gap-2 overflow-x-auto">
        {/* Left: CapCut NLE Edit Tools */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="h-7 px-2 rounded bg-[#1d212c] hover:bg-[#262b38] disabled:opacity-35 border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleSplitSelectedAtPlayhead}
            disabled={!selectedAction}
            title="Split Selected Clip at Playhead (S)"
            className="h-7 px-2.5 rounded bg-[#1d212c] hover:bg-[#262b38] disabled:opacity-35 border border-white/[0.07] text-[11px] text-amber-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            type="button"
            onClick={handleCopySelected}
            disabled={!selectedItem}
            title="Copy Selected Clip (Ctrl+C)"
            className="h-7 px-2 rounded bg-[#1d212c] hover:bg-[#262b38] disabled:opacity-35 border border-white/[0.07] text-[11px] text-cyan-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Copy</span>
          </button>

          <button
            type="button"
            onClick={handlePasteAtPlayhead}
            disabled={!clipboard}
            title="Paste at Playhead (Ctrl+V)"
            className="h-7 px-2 rounded bg-[#1d212c] hover:bg-[#262b38] disabled:opacity-35 border border-white/[0.07] text-[11px] text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Paste</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicateSelected}
            disabled={!selectedItem}
            title="Duplicate Clip (Ctrl+D)"
            className="h-7 px-2 rounded bg-[#1d212c] hover:bg-[#262b38] disabled:opacity-35 border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <CopyPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Duplicate</span>
          </button>

          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={!selectedItem}
            title="Delete Clip (Del)"
            className="h-7 px-2 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-35 border border-rose-500/35 text-[11px] text-rose-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          <div className="h-4 w-px bg-white/10 mx-1" />

          {/* Quick Keyframe Drop Buttons */}
          <button
            type="button"
            onClick={() => addCameraCueAtPlayhead('pan')}
            className="h-7 px-2 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-[11px] text-violet-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>Cam Pan</span>
          </button>
          <button
            type="button"
            onClick={() => addVfxCueAtPlayhead('portal-vortex')}
            className="h-7 px-2 rounded bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/35 text-[11px] text-fuchsia-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>Portal VFX</span>
          </button>
        </div>

        {/* Center Live Timecode Counter */}
        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded bg-[#0c0e12] border border-white/[0.06] font-mono text-[11px] tabular-nums shrink-0">
          <span className="text-[#00e5ff] font-bold">{formatTimecodeMs(currentTime)}</span>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">
            {formatTimecode(totalDurationSec, totalDurationSec >= 3600)}
          </span>
          <span className="text-slate-700">|</span>
          <span className="text-slate-300">F {frameNumber.toLocaleString()}</span>
        </div>

        {/* Right: Magnet Snap, Part Duration (ready for 5m / 1h scripts), Zoom Slider */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMagnetEnabled((m) => !m)}
            title="Toggle Magnetic Grid Snap"
            className={`h-7 px-2 rounded border text-[11px] inline-flex items-center gap-1 whitespace-nowrap ${
              magnetEnabled
                ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300'
                : 'bg-[#1d212c] border-white/[0.07] text-slate-400'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Snap</span>
          </button>

          {magnetEnabled && (
            <select
              value={snapSec}
              onChange={(e) => setSnapSec(Number(e.target.value))}
              className="h-7 px-1.5 rounded bg-[#0c0e12] border border-white/[0.08] text-[11px] font-mono text-slate-200"
              title="Snap Interval"
            >
              <option value={0.1}>0.1s</option>
              <option value={0.25}>0.25s</option>
              <option value={0.5}>0.5s</option>
              <option value={1}>1.0s</option>
            </select>
          )}

          <select
            value={customMaxDuration === null ? 'auto' : String(customMaxDuration)}
            onChange={(e) =>
              onChangeMaxDuration(e.target.value === 'auto' ? null : Number(e.target.value))
            }
            className="h-7 px-1.5 rounded bg-[#0c0e12] border border-white/[0.08] text-[11px] font-mono text-emerald-300"
            title="Timeline Duration Window (Up to 1 Hour)"
          >
            <option value="auto">Auto Len</option>
            <option value="60">01:00 Min</option>
            <option value="300">05:00 Min</option>
            <option value="900">15:00 Min</option>
            <option value="1800">30:00 Min</option>
            <option value="3600">60:00 (1 Hr)</option>
          </select>

          <div className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0c0e12] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.max(1, Number((z - 1).toFixed(1))))}
              className="p-0.5 text-slate-400 hover:text-white"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={1}
              max={12}
              step={0.5}
              value={zoomMult}
              onChange={(e) => setZoomMult(Number(e.target.value))}
              className="w-16 accent-[#00e5ff]"
              title={`Timeline Zoom: ${zoomMult}x`}
            />
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.min(12, Number((z + 1).toFixed(1))))}
              className="p-0.5 text-slate-400 hover:text-white"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-slate-400 w-7 text-right">
              {zoomMult}x
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="h-7 px-2 rounded bg-[#1d212c] hover:bg-[#262b38] border border-white/[0.07] text-slate-300"
            title={collapsed ? 'Expand Timeline' : 'Collapse Timeline'}
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multi-Track CapCut Lanes */}
      {!collapsed && (
        <div
          ref={trackViewportRef}
          className="px-3 py-2 overflow-x-auto overflow-y-auto max-h-[235px] bg-[#0e1015]"
        >
          <div style={{ width: `${Math.max(100, zoomMult * 100)}%` }} className="space-y-1 min-w-full">
            {/* Scrubber Ruler Row */}
            <div className="flex items-center gap-2 sticky top-0 z-30 bg-[#0e1015] pb-1">
              <div className="w-36 shrink-0 text-[10px] font-mono font-semibold text-slate-400 flex items-center justify-between pr-1">
                <span>TRACKS</span>
                <span className="text-[#00e5ff]">{formatTimecode(currentTime)}</span>
              </div>
              <div
                ref={rulerRef}
                onPointerDown={startScrubRuler}
                className="relative flex-1 h-6 rounded bg-[#161922] border border-white/[0.08] cursor-ew-resize overflow-hidden"
              >
                {rulerTicks.map((tickSec) => {
                  const pct = (tickSec / totalDurationSec) * 100;
                  if (pct > 99) return null;
                  return (
                    <div
                      key={tickSec}
                      style={{ left: `${pct}%` }}
                      className="absolute top-0 bottom-0 border-l border-white/15 pl-1 pointer-events-none"
                    >
                      <span className="text-[9px] font-mono text-slate-400 leading-none">
                        {formatTimecode(tickSec, totalDurationSec >= 3600)}
                      </span>
                    </div>
                  );
                })}
                {/* CapCut Playhead Diamond Cap */}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center z-40"
                >
                  <div className="w-2.5 h-2.5 bg-[#00e5ff] rotate-45 -mt-1 border border-slate-950" />
                  <div className="w-0.5 flex-1 bg-[#00e5ff]" />
                </div>
              </div>
            </div>

            {/* Separate Horizontal Track PER CHARACTER */}
            {allTrackActors.map((actorName) => {
              const clips = actionClips.filter(
                (c) => c.actorName.toLowerCase() === actorName.toLowerCase()
              );
              const isDemon = /demon|void|overlord/i.test(actorName);
              const isScientist = /dr|lab|sci/i.test(actorName);
              const isHidden = hiddenActorNames.some(
                (n) => n.toLowerCase() === actorName.toLowerCase()
              );

              return (
                <div key={actorName} className="flex items-center gap-2">
                  <div className="w-36 shrink-0 px-2 h-8 rounded bg-[#161922] border border-white/[0.06] flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-xs shrink-0 ${
                          isDemon ? 'bg-rose-400' : isScientist ? 'bg-sky-400' : 'bg-[#00e5ff]'
                        }`}
                      />
                      <span className="text-[11px] font-mono font-semibold text-slate-200 truncate">
                        {actorName}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {onQuickAddActionForActor && (
                        <button
                          type="button"
                          onClick={() => onQuickAddActionForActor(actorName)}
                          title={`Add action clip for @${actorName} at Playhead`}
                          className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-cyan-300"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      )}
                      {onToggleActorVisible && (
                        <button
                          type="button"
                          onClick={() => onToggleActorVisible(actorName)}
                          title={isHidden ? 'Show Actor' : 'Hide Actor'}
                          className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                        >
                          {isHidden ? <EyeOff className="w-3 h-3 text-slate-500" /> : <Eye className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    data-track-lane="true"
                    onClick={renderRulerClick}
                    className={`relative flex-1 h-8 rounded bg-[#14171f] border border-white/[0.06] overflow-hidden ${
                      isHidden ? 'opacity-45' : ''
                    }`}
                  >
                    {clips.map((clip) => {
                      const leftPct = (clip.startSec / totalDurationSec) * 100;
                      const widthPct = Math.max(1.4, (clip.durationSec / totalDurationSec) * 100);
                      const isSel =
                        selectedItem?.trackType === 'action' && selectedItem.id === clip.id;

                      return (
                        <div
                          key={clip.id}
                          onPointerDown={(ev) =>
                            beginDrag(ev, 'action', clip.id, 'move', clip.startSec, clip.durationSec)
                          }
                          style={{
                            left: `${leftPct}%`,
                            width: `${Math.min(100 - leftPct, widthPct)}%`,
                          }}
                          title={`${clip.actorName}: ${clip.kind} (${clip.durationSec}s · ${clip.easing})`}
                          className={`group absolute top-0.5 bottom-0.5 rounded-md px-2 flex items-center justify-between text-[10px] font-mono cursor-grab active:cursor-grabbing truncate border transition-colors ${
                            isSel
                              ? 'bg-[#00e5ff]/30 border-white text-white z-20 ring-1 ring-[#00e5ff]'
                              : isDemon
                                ? 'bg-rose-600/30 border-rose-400/55 text-rose-100 hover:bg-rose-600/40'
                                : isScientist
                                  ? 'bg-sky-600/30 border-sky-400/55 text-sky-100 hover:bg-sky-600/40'
                                  : 'bg-cyan-600/30 border-cyan-400/55 text-cyan-50 hover:bg-cyan-600/40'
                          }`}
                        >
                          <div
                            onPointerDown={(ev) =>
                              beginDrag(
                                ev,
                                'action',
                                clip.id,
                                'trim-left',
                                clip.startSec,
                                clip.durationSec
                              )
                            }
                            className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/0 group-hover:bg-white/40"
                          />
                          <span className="truncate pointer-events-none font-semibold">
                            {clip.kind}
                          </span>
                          <div
                            onPointerDown={(ev) =>
                              beginDrag(
                                ev,
                                'action',
                                clip.id,
                                'trim-right',
                                clip.startSec,
                                clip.durationSec
                              )
                            }
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/0 group-hover:bg-white/40"
                          />
                        </div>
                      );
                    })}
                    <div
                      style={{ left: `${playheadPct}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#00e5ff] z-30"
                    />
                  </div>
                </div>
              );
            })}

            {/* Camera Keyframes Track */}
            <div className="flex items-center gap-2">
              <div className="w-36 shrink-0 px-2 h-7 rounded bg-[#161922] border border-white/[0.06] flex items-center gap-1.5 text-[11px] font-mono font-semibold text-violet-300">
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Camera Keys</span>
              </div>
              <div
                data-track-lane="true"
                onClick={renderRulerClick}
                className="relative flex-1 h-7 rounded bg-[#14171f] border border-white/[0.06] overflow-hidden"
              >
                {cameraCues.map((c) => {
                  const leftPct = (c.startSec / totalDurationSec) * 100;
                  const widthPct = Math.max(1.4, (c.durationSec / totalDurationSec) * 100);
                  const isSel = selectedItem?.trackType === 'camera' && selectedItem.id === c.id;
                  return (
                    <div
                      key={c.id}
                      onPointerDown={(ev) =>
                        beginDrag(ev, 'camera', c.id, 'move', c.startSec, c.durationSec)
                      }
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                      }}
                      className={`group absolute top-0.5 bottom-0.5 rounded-md px-2 flex items-center text-[10px] font-mono cursor-grab border truncate ${
                        isSel
                          ? 'bg-violet-500/55 border-white text-white z-20 ring-1 ring-[#00e5ff]'
                          : 'bg-violet-500/25 border-violet-400/50 text-violet-100 hover:bg-violet-500/35'
                      }`}
                    >
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'camera', c.id, 'trim-left', c.startSec, c.durationSec)
                        }
                        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                      <span className="truncate pointer-events-none">
                        {c.preset}
                        {c.shakeIntensity > 0 ? ' · shake' : ''}
                      </span>
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'camera', c.id, 'trim-right', c.startSec, c.durationSec)
                        }
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                    </div>
                  );
                })}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#00e5ff] z-30"
                />
              </div>
            </div>

            {/* VFX Track */}
            <div className="flex items-center gap-2">
              <div className="w-36 shrink-0 px-2 h-7 rounded bg-[#161922] border border-white/[0.06] flex items-center gap-1.5 text-[11px] font-mono font-semibold text-orange-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">VFX Effects</span>
              </div>
              <div
                data-track-lane="true"
                onClick={renderRulerClick}
                className="relative flex-1 h-7 rounded bg-[#14171f] border border-white/[0.06] overflow-hidden"
              >
                {vfxCues.map((v) => {
                  const leftPct = (v.startSec / totalDurationSec) * 100;
                  const widthPct = Math.max(1.4, (v.durationSec / totalDurationSec) * 100);
                  const isSel = selectedItem?.trackType === 'vfx' && selectedItem.id === v.id;
                  return (
                    <div
                      key={v.id}
                      onPointerDown={(ev) =>
                        beginDrag(ev, 'vfx', v.id, 'move', v.startSec, v.durationSec)
                      }
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                      }}
                      className={`group absolute top-0.5 bottom-0.5 rounded-md px-2 flex items-center text-[10px] font-mono cursor-grab border truncate ${
                        isSel
                          ? 'bg-orange-500/55 border-white text-white z-20 ring-1 ring-[#00e5ff]'
                          : 'bg-orange-500/25 border-orange-400/50 text-orange-100 hover:bg-orange-500/35'
                      }`}
                    >
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'vfx', v.id, 'trim-left', v.startSec, v.durationSec)
                        }
                        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                      <span className="truncate pointer-events-none">{v.kind}</span>
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'vfx', v.id, 'trim-right', v.startSec, v.durationSec)
                        }
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                    </div>
                  );
                })}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#00e5ff] z-30"
                />
              </div>
            </div>

            {/* Audio & SFX Track with Waveform Strips */}
            <div className="flex items-center gap-2">
              <div className="w-36 shrink-0 px-2 h-7 rounded bg-[#161922] border border-white/[0.06] flex items-center gap-1.5 text-[11px] font-mono font-semibold text-emerald-300">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Audio / SFX</span>
              </div>
              <div
                data-track-lane="true"
                onClick={renderRulerClick}
                className="relative flex-1 h-7 rounded bg-[#14171f] border border-white/[0.06] overflow-hidden"
              >
                {audioClips.map((tr) => {
                  const leftPct = (tr.startSec / totalDurationSec) * 100;
                  const widthPct = Math.max(1.4, (tr.durationSec / totalDurationSec) * 100);
                  const isSel = selectedItem?.trackType === 'audio' && selectedItem.id === tr.id;
                  return (
                    <div
                      key={tr.id}
                      onPointerDown={(ev) =>
                        beginDrag(ev, 'audio', tr.id, 'move', tr.startSec, tr.durationSec)
                      }
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                      }}
                      className={`group absolute top-0.5 bottom-0.5 rounded-md px-2 flex items-center text-[10px] font-mono cursor-grab border truncate ${
                        isSel
                          ? 'bg-emerald-500/50 border-white text-white z-20 ring-1 ring-[#00e5ff]'
                          : 'bg-emerald-600/30 border-emerald-400/50 text-emerald-100 hover:bg-emerald-600/40'
                      } ${tr.muted ? 'opacity-45' : ''}`}
                    >
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'audio', tr.id, 'trim-left', tr.startSec, tr.durationSec)
                        }
                        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                      {/* Subtle CapCut waveform strip */}
                      <div
                        className="pointer-events-none absolute inset-x-1 bottom-0.5 h-2 opacity-35"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, #34d399 0px, #34d399 2px, transparent 2px, transparent 5px)',
                        }}
                      />
                      <span className="truncate pointer-events-none relative z-10">{tr.name}</span>
                      <div
                        onPointerDown={(ev) =>
                          beginDrag(ev, 'audio', tr.id, 'trim-right', tr.startSec, tr.durationSec)
                        }
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize group-hover:bg-white/40"
                      />
                    </div>
                  );
                })}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#00e5ff] z-30"
                />
              </div>
            </div>

            {/* Dialogue / Text Subtitles Track */}
            <div className="flex items-center gap-2">
              <div className="w-36 shrink-0 px-2 h-6 rounded bg-[#161922] border border-white/[0.06] flex items-center gap-1.5 text-[11px] font-mono font-semibold text-amber-300">
                <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Text / Subtitles</span>
              </div>
              <div
                onClick={renderRulerClick}
                className="relative flex-1 h-6 rounded bg-[#14171f] border border-white/[0.06] overflow-hidden"
              >
                {dialogues.map((d) => {
                  const leftPct = (d.startSec / totalDurationSec) * 100;
                  const widthPct = Math.max(
                    1.2,
                    ((d.endSec - d.startSec) / totalDurationSec) * 100
                  );
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSeek(d.startSec);
                      }}
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                      }}
                      className="absolute top-0.5 bottom-0.5 px-1.5 rounded bg-amber-500/20 border border-amber-400/45 text-[9px] font-mono text-amber-200 truncate text-left hover:bg-amber-500/30"
                    >
                      {d.speaker}: {d.text}
                    </button>
                  );
                })}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#00e5ff] z-30"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
