import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Compass,
  Copy,
  Download,
  Eraser,
  FolderOpen,
  Grid,
  Layers,
  Map as MapIcon,
  MoveRight,
  Pencil,
  Redo2,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CommunityPost } from '../types';
import {
  BLOXD_TACTICAL_MAPS,
  BloxdGameMode,
  BloxdTacticalMap,
  TEAM_PALETTE,
  renderBloxdTacticalMap,
} from '../lib/bloxdMaps';

type DrawTool =
  | 'arrow'
  | 'dashed-arrow'
  | 'bridge'
  | 'pen'
  | 'defense'
  | 'stamp'
  | 'label'
  | 'eraser';

type StampId =
  | 'rush'
  | 'defend'
  | 'target'
  | 'diamond'
  | 'moonstone'
  | 'tnt'
  | 'pearl'
  | 'trap';

type DefenseMaterial = 'wool' | 'planks' | 'moonstone' | 'obsidian';

type DrawingAction =
  | {
      id: string;
      kind: 'arrow' | 'dashed-arrow' | 'bridge';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      width: number;
    }
  | {
      id: string;
      kind: 'pen';
      points: Array<{ x: number; y: number }>;
      color: string;
      width: number;
    }
  | {
      id: string;
      kind: 'defense';
      x: number;
      y: number;
      color: string;
      material: DefenseMaterial;
      radius: number;
    }
  | {
      id: string;
      kind: 'stamp';
      x: number;
      y: number;
      stamp: StampId;
      color: string;
    }
  | {
      id: string;
      kind: 'label';
      x: number;
      y: number;
      text: string;
      color: string;
    };

interface SavedStrategyPlan {
  id: string;
  title: string;
  mapId: string;
  notes: string;
  actions: DrawingAction[];
  updatedAt: string;
}

const STAMP_OPTIONS: Array<{ id: StampId; label: string; short: string; color: string }> = [
  { id: 'rush', label: 'Rush', short: 'RUSH', color: '#ef4444' },
  { id: 'defend', label: 'Defend', short: 'DEF', color: '#3b82f6' },
  { id: 'target', label: 'Bed Target', short: 'BED', color: '#f97316' },
  { id: 'diamond', label: 'Diamond', short: 'DIA', color: '#38bdf8' },
  { id: 'moonstone', label: 'Moonstone', short: 'MOON', color: '#c084fc' },
  { id: 'tnt', label: 'TNT Drop', short: 'TNT', color: '#fb7185' },
  { id: 'pearl', label: 'Pearl Play', short: 'PRL', color: '#2dd4bf' },
  { id: 'trap', label: 'Alarm Trap', short: 'TRAP', color: '#facc15' },
];

const DEFENSE_MATERIALS: Array<{
  id: DefenseMaterial;
  label: string;
  ringColor: string;
  dash: number[];
}> = [
  { id: 'wool', label: 'Wool Shell', ringColor: '#f8fafc', dash: [] },
  { id: 'planks', label: 'Wood Planks', ringColor: '#d97706', dash: [8, 4] },
  { id: 'moonstone', label: 'Moonstone', ringColor: '#c084fc', dash: [4, 4] },
  { id: 'obsidian', label: 'Obsidian', ringColor: '#312e81', dash: [] },
];

const STORAGE_KEY = 'zayro_bloxd_strategy_playbook_v1';

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function estimateBlocksForSegment(
  map: BloxdTacticalMap,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  // Typical island-to-island norm span is ~275px on Solos/Duos or ~378px on Squads
  const ratio = map.mode === 'bedwars-trios-squads' ? map.midBlocks / 360 : map.rushBlocks / 255;
  return Math.max(4, Math.round(dist * ratio));
}

function drawActionOnCanvas(
  ctx: CanvasRenderingContext2D,
  action: DrawingAction,
  map: BloxdTacticalMap,
  showBlockDistances: boolean
) {
  ctx.save();

  if (action.kind === 'pen') {
    if (action.points.length < 2) {
      ctx.restore();
      return;
    }
    ctx.strokeStyle = action.color;
    ctx.lineWidth = action.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(action.points[0].x, action.points[0].y);
    for (let i = 1; i < action.points.length; i++) {
      ctx.lineTo(action.points[i].x, action.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (action.kind === 'arrow' || action.kind === 'dashed-arrow' || action.kind === 'bridge') {
    const dx = action.x2 - action.x1;
    const dy = action.y2 - action.y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) {
      ctx.restore();
      return;
    }
    const angle = Math.atan2(dy, dx);

    if (action.kind === 'bridge') {
      // Draw chunky voxel bridge strip
      ctx.strokeStyle = 'rgba(9, 13, 18, 0.85)';
      ctx.lineWidth = action.width + 8;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(action.x1, action.y1);
      ctx.lineTo(action.x2, action.y2);
      ctx.stroke();

      ctx.strokeStyle = action.color;
      ctx.lineWidth = action.width + 2;
      ctx.setLineDash([12, 5]);
      ctx.beginPath();
      ctx.moveTo(action.x1, action.y1);
      ctx.lineTo(action.x2, action.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 6;
      ctx.strokeStyle = action.color;
      ctx.fillStyle = action.color;
      ctx.lineWidth = action.width;
      ctx.lineCap = 'round';
      if (action.kind === 'dashed-arrow') {
        ctx.setLineDash([14, 10]);
      }
      ctx.beginPath();
      ctx.moveTo(action.x1, action.y1);
      ctx.lineTo(action.x2, action.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      const headLen = 14 + action.width * 1.4;
      ctx.beginPath();
      ctx.moveTo(action.x2, action.y2);
      ctx.lineTo(
        action.x2 - headLen * Math.cos(angle - Math.PI / 6),
        action.y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        action.x2 - headLen * Math.cos(angle + Math.PI / 6),
        action.y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    }

    if (showBlockDistances && len > 45) {
      const mx = (action.x1 + action.x2) / 2;
      const my = (action.y1 + action.y2) / 2;
      const est = estimateBlocksForSegment(map, action.x1, action.y1, action.x2, action.y2);
      const label = `~${est} blocks`;
      ctx.shadowColor = 'transparent';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(7, 11, 16, 0.92)';
      ctx.strokeStyle = action.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(mx - w / 2, my - 11, w, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mx, my);
    }

    ctx.restore();
    return;
  }

  if (action.kind === 'defense') {
    const mat = DEFENSE_MATERIALS.find((m) => m.id === action.material) ?? DEFENSE_MATERIALS[0];
    ctx.translate(action.x, action.y);
    ctx.strokeStyle = mat.ringColor;
    ctx.lineWidth = 5;
    if (mat.dash.length > 0) ctx.setLineDash(mat.dash);
    ctx.beginPath();
    ctx.arc(0, 0, action.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = `${mat.ringColor}22`;
    ctx.fill();

    // Inner bed shell badge
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#070b10';
    ctx.lineWidth = 3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = mat.label.split(' ')[0].toUpperCase();
    ctx.strokeText(text, 0, action.radius + 12);
    ctx.fillText(text, 0, action.radius + 12);

    ctx.restore();
    return;
  }

  if (action.kind === 'stamp') {
    const meta = STAMP_OPTIONS.find((s) => s.id === action.stamp) ?? STAMP_OPTIONS[0];
    const badgeColor = action.color || meta.color;
    ctx.translate(action.x, action.y);
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10;

    ctx.fillStyle = '#090f14';
    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -14, 48, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = badgeColor;
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.short, 0, 1);

    ctx.restore();
    return;
  }

  if (action.kind === 'label') {
    ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(action.text).width + 20;
    ctx.fillStyle = 'rgba(7, 11, 16, 0.9)';
    ctx.strokeStyle = action.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(action.x - w / 2, action.y - 15, w, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(action.text, action.x, action.y);
    ctx.restore();
  }
}

function hitTestAction(action: DrawingAction, px: number, py: number): boolean {
  const threshold = 24;
  if (action.kind === 'defense') {
    return Math.hypot(px - action.x, py - action.y) <= action.radius + 14;
  }
  if (action.kind === 'stamp' || action.kind === 'label') {
    return Math.hypot(px - action.x, py - action.y) <= 32;
  }
  if (action.kind === 'pen') {
    return action.points.some((pt) => Math.hypot(px - pt.x, py - pt.y) <= threshold);
  }
  // Point-to-segment distance for arrows/bridges
  const dx = action.x2 - action.x1;
  const dy = action.y2 - action.y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - action.x1, py - action.y1) <= threshold;
  let t = ((px - action.x1) * dx + (py - action.y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const projX = action.x1 + t * dx;
  const projY = action.y1 + t * dy;
  return Math.hypot(px - projX, py - projY) <= threshold;
}

interface StrategyBoardSectionProps {
  onPostCreated?: (post: CommunityPost, lastPostAt: string) => void;
  onOpenPostsTab?: () => void;
}

export const StrategyBoardSection: React.FC<StrategyBoardSectionProps> = ({
  onPostCreated,
  onOpenPostsTab,
}) => {
  const { authFetch, studioUser, isOfflineMode } = useAuth();

  const [modeFilter, setModeFilter] = useState<'all' | BloxdGameMode>('all');
  const [mapQuery, setMapQuery] = useState('');
  const [selectedMapId, setSelectedMapId] = useState<string>(BLOXD_TACTICAL_MAPS[0].id);

  const [tool, setTool] = useState<DrawTool>('arrow');
  const [activeColor, setActiveColor] = useState<string>('#ef4444');
  const [strokeWidth, setStrokeWidth] = useState<number>(6);
  const [activeStamp, setActiveStamp] = useState<StampId>('rush');
  const [defenseMat, setDefenseMat] = useState<DefenseMaterial>('wool');
  const [labelText, setLabelText] = useState<string>('2-Player Rush');

  const [showGrid, setShowGrid] = useState(true);
  const [showGenerators, setShowGenerators] = useState(true);
  const [showBlockDistances, setShowBlockDistances] = useState(true);

  const [actions, setActions] = useState<DrawingAction[]>([]);
  const [redoStack, setRedoStack] = useState<DrawingAction[]>([]);
  const [draftAction, setDraftAction] = useState<DrawingAction | null>(null);

  const [planTitle, setPlanTitle] = useState('Fast Side Rush Plan');
  const [planNotes, setPlanNotes] = useState(
    '1 player rushes neighbor bed with 32 wool while teammate locks nearby Diamonds.'
  );

  const [savedPlans, setSavedPlans] = useState<SavedStrategyPlan[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedStrategyPlan[]) : [];
    } catch {
      return [];
    }
  });

  const [customMapBg, setCustomMapBg] = useState<HTMLImageElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [importCodeOpen, setImportCodeOpen] = useState(false);
  const [importCodeText, setImportCodeText] = useState('');
  const [sharingPost, setSharingPost] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const selectedMap = useMemo(
    () => BLOXD_TACTICAL_MAPS.find((m) => m.id === selectedMapId) ?? BLOXD_TACTICAL_MAPS[0],
    [selectedMapId]
  );

  const filteredMaps = useMemo(() => {
    const q = mapQuery.trim().toLowerCase();
    return BLOXD_TACTICAL_MAPS.filter((m) => {
      if (modeFilter !== 'all' && m.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.biome.toLowerCase().includes(q) ||
        m.modeLabel.toLowerCase().includes(q)
      );
    });
  }, [modeFilter, mapQuery]);

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Render map + all actions + draft preview to 1000x1000 canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderBloxdTacticalMap(ctx, selectedMap, 1000, {
      showGrid,
      showGenerators,
      showBlockDistances,
      customBgImage: customMapBg,
    });

    actions.forEach((act) => drawActionOnCanvas(ctx, act, selectedMap, showBlockDistances));
    if (draftAction) {
      drawActionOnCanvas(ctx, draftAction, selectedMap, showBlockDistances);
    }
  }, [
    selectedMap,
    showGrid,
    showGenerators,
    showBlockDistances,
    customMapBg,
    actions,
    draftAction,
  ]);

  const getLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(Math.max(0, Math.min(1000, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000))),
      y: Math.round(Math.max(0, Math.min(1000, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 1000))),
    };
  };

  const commitAction = (act: DrawingAction) => {
    setActions((prev) => [...prev, act]);
    setRedoStack([]);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLogicalPoint(e);

    if (tool === 'eraser') {
      const idx = [...actions].reverse().findIndex((a) => hitTestAction(a, pt.x, pt.y));
      if (idx !== -1) {
        const realIdx = actions.length - 1 - idx;
        setActions((prev) => prev.filter((_, i) => i !== realIdx));
      }
      isDrawingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (tool === 'defense') {
      commitAction({
        id: uid('def'),
        kind: 'defense',
        x: pt.x,
        y: pt.y,
        color: activeColor,
        material: defenseMat,
        radius: selectedMap.mode === 'bedwars-trios-squads' ? 42 : 34,
      });
      return;
    }

    if (tool === 'stamp') {
      commitAction({
        id: uid('st'),
        kind: 'stamp',
        x: pt.x,
        y: pt.y,
        stamp: activeStamp,
        color: activeColor,
      });
      return;
    }

    if (tool === 'label') {
      const text = labelText.trim().slice(0, 28);
      if (!text) return;
      commitAction({
        id: uid('lbl'),
        kind: 'label',
        x: pt.x,
        y: pt.y,
        text,
        color: activeColor,
      });
      return;
    }

    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'pen') {
      setDraftAction({
        id: uid('pen'),
        kind: 'pen',
        points: [pt],
        color: activeColor,
        width: strokeWidth,
      });
    } else {
      setDraftAction({
        id: uid('vec'),
        kind: tool,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        color: activeColor,
        width: strokeWidth,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getLogicalPoint(e);

    if (tool === 'eraser') {
      setActions((prev) => prev.filter((a) => !hitTestAction(a, pt.x, pt.y)));
      return;
    }

    setDraftAction((prev) => {
      if (!prev) return null;
      if (prev.kind === 'pen') {
        const last = prev.points[prev.points.length - 1];
        if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 4) return prev;
        return { ...prev, points: [...prev.points, pt] };
      }
      if (prev.kind === 'arrow' || prev.kind === 'dashed-arrow' || prev.kind === 'bridge') {
        return { ...prev, x2: pt.x, y2: pt.y };
      }
      return prev;
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    if (draftAction) {
      const valid =
        draftAction.kind === 'pen'
          ? draftAction.points.length >= 2
          : draftAction.kind === 'arrow' ||
              draftAction.kind === 'dashed-arrow' ||
              draftAction.kind === 'bridge'
            ? Math.hypot(draftAction.x2 - draftAction.x1, draftAction.y2 - draftAction.y1) >= 12
            : true;
      if (valid) {
        commitAction(draftAction);
      }
      setDraftAction(null);
    }
  };

  const handleUndo = () => {
    setActions((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActions((a) => [...a, last]);
      return prev.slice(0, -1);
    });
  };

  const applyTacticalPreset = (preset: 'side-rush' | 'mid-moonstone' | 'bed-defense') => {
    const teamIslands = selectedMap.islands.filter((i) => i.teamColor || i.id.startsWith('spawn-'));
    const home = teamIslands[0];
    const neighbor = teamIslands[1] ?? teamIslands[0];
    const mid = selectedMap.islands.find((i) => i.isMid);
    const dia = selectedMap.islands.find((i) => i.isDiamondGen && !i.isMid);
    if (!home || !mid) return;

    const next: DrawingAction[] = [];

    if (preset === 'side-rush') {
      setPlanTitle(`${selectedMap.name} · Fast Side Rush`);
      setPlanNotes(`Rush ${neighbor?.label || 'Mid'} with ${selectedMap.rushBlocks}+ blocks immediately while teammate controls Diamond/Defense.`);
      next.push({
        id: uid('pre'),
        kind: 'bridge',
        x1: home.x,
        y1: home.y,
        x2: neighbor.x,
        y2: neighbor.y,
        color: '#ef4444',
        width: 7,
      });
      next.push({
        id: uid('pre'),
        kind: 'stamp',
        x: neighbor.x,
        y: neighbor.y + 30,
        stamp: 'target',
        color: '#f97316',
      });
      if (dia) {
        next.push({
          id: uid('pre'),
          kind: 'dashed-arrow',
          x1: home.x,
          y1: home.y,
          x2: dia.x,
          y2: dia.y,
          color: '#38bdf8',
          width: 5,
        });
      }
      next.push({
        id: uid('pre'),
        kind: 'defense',
        x: home.x,
        y: home.y,
        color: '#f8fafc',
        material: 'wool',
        radius: 36,
      });
    } else if (preset === 'mid-moonstone') {
      setPlanTitle(`${selectedMap.name} · Mid Moonstone Control`);
      setPlanNotes(`Double-bridge mid (${selectedMap.midBlocks} blocks) to secure Moonstone & Diamond generators before enemies stack.`);
      next.push({
        id: uid('pre'),
        kind: 'arrow',
        x1: home.x,
        y1: home.y,
        x2: mid.x,
        y2: mid.y,
        color: '#c084fc',
        width: 7,
      });
      next.push({
        id: uid('pre'),
        kind: 'stamp',
        x: mid.x,
        y: mid.y - 45,
        stamp: 'moonstone',
        color: '#c084fc',
      });
      if (dia) {
        next.push({
          id: uid('pre'),
          kind: 'arrow',
          x1: home.x,
          y1: home.y,
          x2: dia.x,
          y2: dia.y,
          color: '#38bdf8',
          width: 5,
        });
      }
      next.push({
        id: uid('pre'),
        kind: 'label',
        x: (home.x + mid.x) / 2,
        y: (home.y + mid.y) / 2 - 28,
        text: 'Lock Mid Moonstone',
        color: '#c084fc',
      });
    } else {
      setPlanTitle(`${selectedMap.name} · 2-Layer Bed Shell`);
      setPlanNotes('Place inner Wood/Moonstone layer + outer Wool shell + Alarm Trap against TNT & Pearls.');
      next.push({
        id: uid('pre'),
        kind: 'defense',
        x: home.x,
        y: home.y,
        color: '#d97706',
        material: 'planks',
        radius: 26,
      });
      next.push({
        id: uid('pre'),
        kind: 'defense',
        x: home.x,
        y: home.y,
        color: '#f8fafc',
        material: 'wool',
        radius: 42,
      });
      next.push({
        id: uid('pre'),
        kind: 'stamp',
        x: home.x,
        y: home.y - 42,
        stamp: 'trap',
        color: '#facc15',
      });
      next.push({
        id: uid('pre'),
        kind: 'stamp',
        x: home.x + 48,
        y: home.y,
        stamp: 'defend',
        color: '#3b82f6',
      });
    }

    setActions(next);
    setRedoStack([]);
  };

  const renderExportCardCanvas = (): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 1220;
    const ctx = out.getContext('2d')!;

    ctx.fillStyle = '#070b0f';
    ctx.fillRect(0, 0, 1200, 1220);

    // Header Bar
    ctx.fillStyle = '#0c141a';
    ctx.fillRect(0, 0, 1200, 118);
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(1200, 118);
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`ZAYRO STUDIO · ${selectedMap.modeLabel.toUpperCase()} · ${selectedMap.teamFormat.toUpperCase()}`, 36, 36);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${selectedMap.name} — ${planTitle || 'Tactical Plan'}`, 36, 76);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(planNotes.slice(0, 108), 36, 102);

    // Tactical Map Canvas
    if (canvasRef.current) {
      ctx.drawImage(canvasRef.current, 100, 134, 1000, 1000);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(100, 134, 1000, 1000);
    }

    // Footer Legend
    ctx.fillStyle = '#0c141a';
    ctx.fillRect(0, 1148, 1200, 72);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(
      `Side Rush: ~${selectedMap.rushBlocks} blocks  |  Mid Bridge: ~${selectedMap.midBlocks} blocks  |  Biome: ${selectedMap.biome}`,
      36,
      1190
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`Created by @${studioUser?.username || 'zayro'}`, 1164, 1190);

    return out;
  };

  const handleDownloadPng = () => {
    const out = renderExportCardCanvas();
    const url = out.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `zayro-strategy-${selectedMap.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${selectedMap.name} tactical PNG!`);
  };

  const handleSaveToPlaybook = () => {
    const entry: SavedStrategyPlan = {
      id: uid('plan'),
      title: planTitle.trim() || `${selectedMap.name} Strategy`,
      mapId: selectedMap.id,
      notes: planNotes.trim(),
      actions,
      updatedAt: new Date().toISOString(),
    };
    const next = [entry, ...savedPlans].slice(0, 24);
    setSavedPlans(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    showToast(`Saved "${entry.title}" to your Playbook`);
  };

  const handleLoadPlan = (plan: SavedStrategyPlan) => {
    setSelectedMapId(plan.mapId);
    setPlanTitle(plan.title);
    setPlanNotes(plan.notes);
    setActions(plan.actions);
    setRedoStack([]);
    showToast(`Loaded "${plan.title}"`);
  };

  const handleDeletePlan = (id: string) => {
    const next = savedPlans.filter((p) => p.id !== id);
    setSavedPlans(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCopyShareCode = async () => {
    const payload = {
      v: 1,
      mapId: selectedMap.id,
      title: planTitle,
      notes: planNotes,
      actions,
    };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    try {
      await navigator.clipboard.writeText(`ZAYRO_STRAT:${encoded}`);
      setCopiedCode(true);
      showToast('Strategy code copied — teammates can paste & load it!');
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      showToast('Clipboard permission blocked.');
    }
  };

  const handleImportShareCode = () => {
    const raw = importCodeText.trim().replace(/^ZAYRO_STRAT:/, '');
    if (!raw) return;
    try {
      const json = decodeURIComponent(escape(atob(raw)));
      const parsed = JSON.parse(json) as {
        mapId?: string;
        title?: string;
        notes?: string;
        actions?: DrawingAction[];
      };
      if (parsed.mapId && BLOXD_TACTICAL_MAPS.some((m) => m.id === parsed.mapId)) {
        setSelectedMapId(parsed.mapId);
      }
      if (parsed.title) setPlanTitle(parsed.title);
      if (typeof parsed.notes === 'string') setPlanNotes(parsed.notes);
      if (Array.isArray(parsed.actions)) setActions(parsed.actions);
      setRedoStack([]);
      setImportCodeOpen(false);
      setImportCodeText('');
      showToast('Imported team strategy onto board!');
    } catch {
      showToast('Invalid strategy code.');
    }
  };

  const handleShareToCommunityFeed = async () => {
    if (sharingPost) return;
    if (isOfflineMode) {
      showToast('Community Feed uploads need Online Mode — use Export PNG instead!');
      return;
    }
    setSharingPost(true);
    try {
      const card = renderExportCardCanvas();
      // Downscale slightly for fast feed upload under size caps
      const small = document.createElement('canvas');
      small.width = 900;
      small.height = 915;
      const sCtx = small.getContext('2d')!;
      sCtx.drawImage(card, 0, 0, 900, 915);
      const imageBase64 = small.toDataURL('image/jpeg', 0.88);
      const text = `[BedWars Strategy] ${selectedMap.name} (${selectedMap.modeLabel}) — ${planTitle}\n${planNotes}`;

      const res = await authFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({ text, imageBase64 }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        post?: CommunityPost;
        lastPostAt?: string;
        error?: string;
      };
      if (!res.ok || !data.post) {
        throw new Error(data.error || 'Could not post strategy.');
      }
      onPostCreated?.(data.post, data.lastPostAt || new Date().toISOString());
      showToast('Posted strategy card to Community Feed!');
      if (onOpenPostsTab) {
        window.setTimeout(() => onOpenPostsTab(), 900);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post strategy.');
    } finally {
      setSharingPost(false);
    }
  };

  const handleCustomBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      setCustomMapBg(img);
      showToast(`Loaded custom map screenshot: ${file.name}`);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50 flex items-center gap-2.5">
              <MapIcon className="w-6 h-6 text-emerald-400 shrink-0" />
              <span>Bloxd.io BedWars & SkyWars Strategy Board</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Plan rush routes, wool bridges & bed defense across all 32 official Bloxd.io maps — save, share code, or export PNG
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveToPlaybook}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
              Save Plan
            </button>

            <button
              type="button"
              onClick={handleCopyShareCode}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
              {copiedCode ? 'Copied Code' : 'Share Code'}
            </button>

            <button
              type="button"
              onClick={() => void handleShareToCommunityFeed()}
              disabled={sharingPost}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-emerald-300 whitespace-nowrap disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
              {sharingPost ? 'Posting...' : 'Post to Feed'}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download PNG
            </button>
          </div>
        </div>

        {/* Mode Filters & Map Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {(
              [
                { id: 'all', label: 'All Maps (32)' },
                { id: 'bedwars-solos-duos', label: 'BW Solos/Duos (12)' },
                { id: 'bedwars-trios-squads', label: 'BW Trios/Squads (12)' },
                { id: 'skywars', label: 'SkyWars (8)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  modeFilter === tab.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mapQuery}
                onChange={(e) => setMapQuery(e.target.value)}
                placeholder="Search Bloxd.io maps..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setImportCodeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-300 whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
              Import Code
            </button>
          </div>
        </div>

        {/* Horizontal Map Picker Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredMaps.map((m) => {
            const active = m.id === selectedMap.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMapId(m.id);
                  setCustomMapBg(null);
                }}
                className={`px-3 py-2 rounded-lg border text-left transition-colors shrink-0 ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400 text-slate-50'
                    : 'bg-slate-950/90 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">{m.name}</div>
                <div className="text-[11px] text-slate-400 whitespace-nowrap">
                  {m.mode === 'skywars'
                    ? 'SkyWars · 12P'
                    : m.mode === 'bedwars-solos-duos'
                      ? 'BW Solos/Duos'
                      : 'BW Squads'}{' '}
                  · {m.biome}
                </div>
              </button>
            );
          })}
        </div>

        {importCodeOpen && (
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800/70">
            <input
              type="text"
              value={importCodeText}
              onChange={(e) => setImportCodeText(e.target.value)}
              placeholder="Paste ZAYRO_STRAT:... code shared by your teammate"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleImportShareCode}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              Load Shared Strategy
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="text-xs font-medium text-emerald-300">{statusMessage}</div>
        )}
      </section>

      {/* Main Split Board */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Tactical Board Canvas */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold text-slate-100">{selectedMap.name}</span>
                <span className="text-slate-600">·</span>
                <span>{selectedMap.teamFormat}</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono tabular-nums text-emerald-400">
                  Side ~{selectedMap.rushBlocks}b / Mid ~{selectedMap.midBlocks}b
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                    showGrid
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setShowGenerators((v) => !v)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                    showGenerators
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Gens
                </button>
                <button
                  type="button"
                  onClick={() => setShowBlockDistances((v) => !v)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                    showBlockDistances
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Blocks
                </button>
              </div>
            </div>

            <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-[#070b0f] select-none">
              <canvas
                ref={canvasRef}
                width={1000}
                height={1000}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full aspect-square block cursor-crosshair touch-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>{selectedMap.tacticalTip}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={actions.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-200 hover:border-slate-600 disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-200 hover:border-slate-600 disabled:opacity-40"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  Redo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActions([]);
                    setRedoStack([]);
                  }}
                  disabled={actions.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-rose-300 hover:border-rose-500/40 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Drawing Tools, Presets, Team Colors & Playbook */}
        <div className="xl:col-span-5 space-y-5">
          {/* Quick Presets */}
          <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                One-Click Map Strategies
              </span>
              <label className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 cursor-pointer hover:underline">
                <Upload className="w-3 h-3" />
                Custom Map Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomBgUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => applyTacticalPreset('side-rush')}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-rose-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                Fast Side Rush
              </button>
              <button
                type="button"
                onClick={() => applyTacticalPreset('mid-moonstone')}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-purple-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                Mid Moonstone
              </button>
              <button
                type="button"
                onClick={() => applyTacticalPreset('bed-defense')}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                Bed Defense
              </button>
            </div>
          </section>

          {/* Tactical Drawing Palette */}
          <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 space-y-4 text-xs">
            <div className="font-semibold text-slate-200">Tactical Drawing Tools</div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'arrow', label: 'Rush Arrow', icon: ArrowUpRight },
                  { id: 'dashed-arrow', label: 'Flank Route', icon: MoveRight },
                  { id: 'bridge', label: 'Wool Bridge', icon: Layers },
                  { id: 'pen', label: 'Freehand', icon: Pencil },
                  { id: 'defense', label: 'Bed Shell', icon: Shield },
                  { id: 'stamp', label: 'Pin Marker', icon: Swords },
                  { id: 'label', label: 'Text Note', icon: Type },
                  { id: 'eraser', label: 'Eraser', icon: Eraser },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? item.id === 'eraser'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sub-options depending on active tool */}
            {tool === 'defense' && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-slate-400 font-medium">Bed Defense Material (Click over any bed)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEFENSE_MATERIALS.map((mat) => (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setDefenseMat(mat.id)}
                      className={`px-2.5 py-1.5 rounded border text-left font-medium ${
                        defenseMat === mat.id
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-800 text-slate-300'
                      }`}
                    >
                      {mat.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool === 'stamp' && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-slate-400 font-medium">Select Marker Pin (Click map to place)</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {STAMP_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStamp(st.id)}
                      className={`px-2 py-1.5 rounded border text-center font-mono font-bold ${
                        activeStamp === st.id
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {st.short}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool === 'label' && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <label className="block text-slate-400 font-medium">Callout Text (Click map to drop)</label>
                <input
                  type="text"
                  value={labelText}
                  onChange={(e) => setLabelText(e.target.value)}
                  maxLength={28}
                  placeholder="e.g. Pearl High Ground"
                  className="w-full px-3 py-1.5 rounded bg-[#0c1419] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* Team Colors & Stroke Size */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Team Color</span>
                <span className="font-mono text-slate-400">Width: {strokeWidth}px</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TEAM_PALETTE.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setActiveColor(col.hex)}
                      title={col.label}
                      className={`w-6 h-6 rounded-md border-2 transition-transform ${
                        activeColor === col.hex ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  ))}
                </div>
                <input
                  type="range"
                  min={3}
                  max={14}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-24 accent-emerald-500"
                />
              </div>
            </div>

            {/* Strategy Title & Team Notes */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <input
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder="Strategy Title (e.g. Squads Mid Split)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <textarea
                rows={2}
                value={planNotes}
                onChange={(e) => setPlanNotes(e.target.value)}
                placeholder="Write teammate roles & callouts..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </section>

          {/* Saved Team Playbook */}
          <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Grid className="w-3.5 h-3.5 text-emerald-400" />
                Saved Playbook ({savedPlans.length})
              </span>
              <span className="text-slate-500">{selectedMap.summary.split('.')[0]}</span>
            </div>

            {savedPlans.length === 0 ? (
              <p className="text-slate-400">
                Draw a rush or defense plan on any map and click Save Plan to keep your team playbook here.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {savedPlans.map((plan) => {
                  const mapMeta = BLOXD_TACTICAL_MAPS.find((m) => m.id === plan.mapId);
                  return (
                    <div
                      key={plan.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadPlan(plan)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="font-semibold text-slate-100 truncate">{plan.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {mapMeta?.name ?? plan.mapId} · {plan.actions.length} markers
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(plan.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 shrink-0"
                        title="Delete saved plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
