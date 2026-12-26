import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Gift,
  Image as ImageIcon,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  RankDefinition,
  ResourcePack,
  SpinWheelItem,
  StudioUserPublic,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';
import { MINECRAFT_BACKGROUNDS } from '../lib/backgrounds';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { createSpinWheelFirestore, updateSpinWheelDoc } from '../lib/firestoreOnline';

interface GiveawaySectionProps {
  spinWheels: SpinWheelItem[];
  packs: ResourcePack[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  onSpinWheelsChange: (next: SpinWheelItem[]) => void;
}

const WHEEL_COLORS = [
  '#10b981', // Emerald
  '#38bdf8', // Diamond
  '#f59e0b', // Gold Ingot
  '#ef4444', // Redstone
  '#a855f7', // Amethyst
  '#3b82f6', // Lapis
  '#ea580c', // Copper
  '#84cc16', // Slime
];

const WHEEL_BG_COLOR_PRESETS = [
  { id: 'obsidian', label: 'Obsidian', hex: '#090e12' },
  { id: 'emerald', label: 'Emerald', hex: '#06281e' },
  { id: 'indigo', label: 'Deep Sky', hex: '#172554' },
  { id: 'amethyst', label: 'Amethyst', hex: '#2e1065' },
  { id: 'crimson', label: 'Crimson', hex: '#3b0a14' },
  { id: 'gold', label: 'Amber', hex: '#291d06' },
];

function playTickSound(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.03);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // ignore audio failure
  }
}

function playWinChime(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.09;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // ignore audio failure
  }
}

export const GiveawaySection: React.FC<GiveawaySectionProps> = ({
  spinWheels,
  packs,
  members,
  ranks,
  onSpinWheelsChange,
}) => {
  const { studioUser, permissions } = useAuth();
  const isAdminOrOwner = Boolean(studioUser?.isOwner || permissions.isAdmin);

  // Two primary options: Join Spin vs Create Spin
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [selectedWheelId, setSelectedWheelId] = useState<string | null>(
    spinWheels[0]?.id ?? null
  );

  // Keep selectedWheelId synced when wheels list updates
  useEffect(() => {
    if (spinWheels.length === 0) {
      if (selectedWheelId !== null) setSelectedWheelId(null);
      return;
    }
    if (!selectedWheelId || !spinWheels.some((w) => w.id === selectedWheelId)) {
      setSelectedWheelId(spinWheels[0].id);
    }
  }, [spinWheels, selectedWheelId]);

  const activeWheel = useMemo(
    () => spinWheels.find((w) => w.id === selectedWheelId) ?? spinWheels[0] ?? null,
    [spinWheels, selectedWheelId]
  );

  const canControlWheel = Boolean(
    activeWheel &&
      (isAdminOrOwner || (studioUser && activeWheel.hostUserId === studioUser.id))
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hubImgRef = useRef<HTMLImageElement | null>(null);
  const wheelBgImgRef = useRef<HTMLImageElement | null>(null);
  const rotationRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const seenSpinSeqByWheelRef = useRef<Map<string, number>>(new Map());
  const lastRenderedWheelIdRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [hubImgLoaded, setHubImgLoaded] = useState(false);
  const [wheelBgImgLoaded, setWheelBgImgLoaded] = useState(false);

  const [isSpinning, setIsSpinning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [revealWinnerSeq, setRevealWinnerSeq] = useState<number>(
    activeWheel?.spinSeq ?? 0
  );

  // Create Spin form state
  const approvedPackTitles = useMemo(
    () =>
      Array.from(
        new Set(
          packs
            .filter((p) => p.status === 'approved')
            .map((p) => p.title.trim())
            .filter(Boolean)
        )
      ),
    [packs]
  );

  const [createTitle, setCreateTitle] = useState('Zayro Pack Giveaway');
  const [createPacks, setCreatePacks] = useState<string[]>([]);
  const [customPackInput, setCustomPackInput] = useState('');
  const [createInitialNames, setCreateInitialNames] = useState('');
  const [draftBgUrl, setDraftBgUrl] = useState('');
  const [draftBgColor, setDraftBgColor] = useState('#090e12');
  const createPacksInitializedRef = useRef(false);

  useEffect(() => {
    if (!createPacksInitializedRef.current && approvedPackTitles.length > 0) {
      setCreatePacks(approvedPackTitles.slice(0, 3));
      createPacksInitializedRef.current = true;
    }
  }, [approvedPackTitles]);

  // Edit active Wheel Background modal
  const [bgModalVisible, setBgModalVisible] = useState(false);
  const [editBgUrl, setEditBgUrl] = useState('');
  const [editBgColor, setEditBgColor] = useState('#090e12');

  const createBgFileRef = useRef<HTMLInputElement | null>(null);
  const editBgFileRef = useRef<HTMLInputElement | null>(null);

  // Join Spin Wheel form (any member)
  const [joinUsername, setJoinUsername] = useState(studioUser?.username ?? '');
  const [desiredPack, setDesiredPack] = useState('');

  // Host/Admin Add Any Name(s) form
  const [adminAddMode, setAdminAddMode] = useState<'custom' | 'member'>('custom');
  const [adminTargetUserId, setAdminTargetUserId] = useState('');
  const [adminCustomUsername, setAdminCustomUsername] = useState('');
  const [adminCustomPrize, setAdminCustomPrize] = useState('');
  const [adminPackName, setAdminPackName] = useState('');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const img = new Image();
    img.src = '/assets/aistudio/image_9ce3aedd.png';
    img.onload = () => {
      hubImgRef.current = img;
      setHubImgLoaded(true);
    };
  }, []);

  useEffect(() => {
    const bgUrl = activeWheel?.wheelBackgroundUrl?.trim();
    if (!bgUrl) {
      wheelBgImgRef.current = null;
      setWheelBgImgLoaded(false);
      return;
    }
    let cancelled = false;
    setWheelBgImgLoaded(false);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled) return;
      wheelBgImgRef.current = img;
      setWheelBgImgLoaded(true);
    };
    img.onerror = () => {
      if (cancelled) return;
      wheelBgImgRef.current = null;
      setWheelBgImgLoaded(false);
    };
    img.src = bgUrl;
    return () => {
      cancelled = true;
    };
  }, [activeWheel?.wheelBackgroundUrl]);

  useEffect(() => {
    if (studioUser?.username && !joinUsername) {
      setJoinUsername(studioUser.username);
    }
  }, [studioUser?.username, joinUsername]);

  useEffect(() => {
    if (!activeWheel) {
      setDesiredPack('');
      setAdminPackName('');
      return;
    }
    if (activeWheel.packs.length > 0) {
      if (!activeWheel.packs.includes(desiredPack)) {
        setDesiredPack(activeWheel.packs[0]);
      }
      if (!activeWheel.packs.includes(adminPackName)) {
        setAdminPackName(activeWheel.packs[0]);
      }
    } else {
      setDesiredPack('');
      setAdminPackName('');
    }
  }, [activeWheel, desiredPack, adminPackName]);

  // Keep non-selected wheels' spinSeq synced so selecting another wheel never replays old spins
  useEffect(() => {
    for (const w of spinWheels) {
      if (w.id !== activeWheel?.id) {
        seenSpinSeqByWheelRef.current.set(w.id, w.spinSeq);
      }
    }
  }, [spinWheels, activeWheel?.id]);

  const ensureAudioContext = () => {
    if (muted) return null;
    if (!audioCtxRef.current && typeof window !== 'undefined') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtxRef.current = new AudioCtor();
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  // Draw active wheel on canvas
  const drawWheel = (rotation: number, wheel: SpinWheelItem | null) => {
    const canvas = canvasRef.current;
    if (!canvas || !wheel) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 400;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 14;
    const baseBgColor = wheel.wheelBackgroundColor || '#090e12';
    const bgImg = wheelBgImgRef.current;
    const hasBgImg = Boolean(bgImg && bgImg.complete && bgImg.naturalWidth > 0);

    // Outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = baseBgColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1f3a34';
    ctx.stroke();

    const drawClippedBgImage = () => {
      if (!hasBgImg || !bgImg) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      const iw = bgImg.naturalWidth || 1;
      const ih = bgImg.naturalHeight || 1;
      const box = radius * 2;
      const scale = Math.max(box / iw, box / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(bgImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    };

    const entries = wheel.entries;
    if (entries.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = wheel.wheelBackgroundColor || '#111c21';
      ctx.fill();

      if (hasBgImg) {
        drawClippedBgImage();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(9, 14, 18, 0.5)';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1f3a34';
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Waiting for Players to Join', cx, cy);
      ctx.restore();
      return;
    }

    if (hasBgImg) {
      drawClippedBgImage();
    }

    const sliceAngle = (Math.PI * 2) / entries.length;
    for (let i = 0; i < entries.length; i++) {
      const startAngle = rotation + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      const color = WHEEL_COLORS[i % WHEEL_COLORS.length];

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.globalAlpha = hasBgImg ? 0.52 : 1;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#020617';
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const fontSize = entries.length > 24 ? 10 : entries.length > 14 ? 11 : 13;
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const rawName = entries[i].username;
      const displayText = rawName.length > 14 ? `${rawName.slice(0, 12)}..` : rawName;
      if (hasBgImg) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
        ctx.strokeText(displayText, radius - 18, 0);
        ctx.fillStyle = '#f8fafc';
      } else {
        ctx.fillStyle = '#020617';
      }
      ctx.fillText(displayText, radius - 18, 0);
      ctx.restore();
    }

    // Center hub with Spin Gem Emblem
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#090e12';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    const hubImg = hubImgRef.current;
    if (hubImg && hubImg.complete && hubImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(hubImg, cx - 26, cy - 26, 52, 52);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    }

    ctx.restore();
  };

  // Redraw when idle
  useEffect(() => {
    if (mode === 'join' && activeWheel && !isSpinning) {
      drawWheel(rotationRef.current, activeWheel);
    }
  }, [
    mode,
    activeWheel,
    isSpinning,
    hubImgLoaded,
    wheelBgImgLoaded,
  ]);

  // Handle wheel switch & live spin animation
  useEffect(() => {
    if (!activeWheel) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      setIsSpinning(false);
      lastRenderedWheelIdRef.current = null;
      return;
    }

    // Switched to a different wheel -> reset angle cleanly without spinning
    if (lastRenderedWheelIdRef.current !== activeWheel.id) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setIsSpinning(false);
      rotationRef.current = 0;
      lastRenderedWheelIdRef.current = activeWheel.id;
      seenSpinSeqByWheelRef.current.set(activeWheel.id, activeWheel.spinSeq);
      setRevealWinnerSeq(activeWheel.spinSeq);
      if (mode === 'join') {
        drawWheel(0, activeWheel);
      }
      return;
    }

    const prevSeen = seenSpinSeqByWheelRef.current.get(activeWheel.id) ?? activeWheel.spinSeq;
    if (activeWheel.spinSeq <= prevSeen) {
      if (activeWheel.spinSeq < prevSeen) {
        seenSpinSeqByWheelRef.current.set(activeWheel.id, activeWheel.spinSeq);
      }
      return;
    }

    seenSpinSeqByWheelRef.current.set(activeWheel.id, activeWheel.spinSeq);
    const total = activeWheel.entries.length;
    const winnerIdx = activeWheel.winnerIndex;
    if (total === 0 || winnerIdx === null || winnerIdx < 0 || winnerIdx >= total) {
      setRevealWinnerSeq(activeWheel.spinSeq);
      return;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    setIsSpinning(true);
    const sliceAngle = (Math.PI * 2) / total;
    const jitterSeed = ((activeWheel.spinSeq * 37) % 100) / 100 - 0.5;
    const sliceOffset = jitterSeed * sliceAngle * 0.45;
    const rawTargetMod = -Math.PI / 2 - (winnerIdx + 0.5) * sliceAngle + sliceOffset;
    const targetMod = ((rawTargetMod % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    const startAngle = rotationRef.current;
    const currentMod = ((startAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const deltaMod = (targetMod - currentMod + Math.PI * 2) % (Math.PI * 2);
    const finalAngle = startAngle + 6 * Math.PI * 2 + deltaMod;

    const duration = 4500;
    const startTime = performance.now();
    let lastSliceUnderPointer = -1;
    const audioCtx = ensureAudioContext();
    const targetWheel = activeWheel;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const currentAngle = startAngle + (finalAngle - startAngle) * eased;
      rotationRef.current = currentAngle;
      drawWheel(currentAngle, targetWheel);

      const normalized =
        (((-Math.PI / 2 - currentAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const sliceUnderPointer = Math.floor(normalized / sliceAngle) % total;
      if (sliceUnderPointer !== lastSliceUnderPointer) {
        if (lastSliceUnderPointer !== -1 && !muted) {
          playTickSound(audioCtx);
        }
        lastSliceUnderPointer = sliceUnderPointer;
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        setRevealWinnerSeq(targetWheel.spinSeq);
        if (!muted) {
          playWinChime(audioCtx);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [activeWheel, mode, muted]);

  const handleBgImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await fileToCompressedJpegBase64(file, 900, 0.82);
      setter(encoded);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load wheel background image.');
    }
    e.target.value = '';
  };

  const togglePackChoice = (packTitle: string) => {
    setCreatePacks((prev) =>
      prev.includes(packTitle)
        ? prev.filter((p) => p !== packTitle)
        : [...prev, packTitle]
    );
  };

  const handleAddCustomPack = () => {
    const clean = customPackInput.trim().slice(0, 64);
    if (!clean) return;
    if (!createPacks.includes(clean)) {
      setCreatePacks((prev) => [...prev, clean]);
    }
    setCustomPackInput('');
  };

  const handleCreateSpinWheel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioUser) return;
    setError(null);
    setNotice(null);
    setBusyAction('create');
    try {
      const initialNamesList = createInitialNames
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const created = await createSpinWheelFirestore(studioUser, {
        title: createTitle,
        packs: createPacks.length > 0 ? createPacks : ['Winner Prize'],
        initialNames: initialNamesList,
        wheelBackgroundUrl: draftBgUrl.trim() || undefined,
        wheelBackgroundColor: draftBgColor !== '#090e12' ? draftBgColor : undefined,
      });
      onSpinWheelsChange([created, ...spinWheels.filter((w) => w.id !== created.id)]);
      setSelectedWheelId(created.id);
      setMode('join');
      setCreateInitialNames('');
      setCustomPackInput('');
      setNotice(`"${created.title}" created! Now live in Join Spin.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create spin wheel.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenBgModal = () => {
    if (!activeWheel) return;
    setError(null);
    setEditBgUrl(activeWheel.wheelBackgroundUrl || '');
    setEditBgColor(activeWheel.wheelBackgroundColor || '#090e12');
    setBgModalVisible(true);
  };

  const handleSaveWheelBackground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWheel || !canControlWheel) return;
    setError(null);
    setBusyAction('bg');
    try {
      const nextUrl = editBgUrl.trim();
      const nextColor = editBgColor !== '#090e12' ? editBgColor : '#090e12';
      await updateSpinWheelDoc(activeWheel.id, {
        wheelBackgroundUrl: nextUrl,
        wheelBackgroundColor: nextColor,
      });
      onSpinWheelsChange(
        spinWheels.map((w) =>
          w.id === activeWheel.id
            ? { ...w, wheelBackgroundUrl: nextUrl || undefined, wheelBackgroundColor: nextColor }
            : w
        )
      );
      setBgModalVisible(false);
      setNotice('Spin Wheel background updated!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update wheel background.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePause = async () => {
    if (!activeWheel || !canControlWheel) return;
    setError(null);
    setNotice(null);
    setBusyAction('pause');
    try {
      const nextStatus = activeWheel.status === 'paused' ? 'open' : 'paused';
      await updateSpinWheelDoc(activeWheel.id, { status: nextStatus });
      onSpinWheelsChange(
        spinWheels.map((w) => (w.id === activeWheel.id ? { ...w, status: nextStatus } : w))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not toggle spin wheel pause.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSpinWheel = async () => {
    if (!activeWheel || !canControlWheel || isSpinning || activeWheel.entries.length === 0) return;
    setError(null);
    setNotice(null);
    ensureAudioContext();
    setBusyAction('spin');
    try {
      const winnerIndex = Math.floor(Math.random() * activeWheel.entries.length);
      const picked = activeWheel.entries[winnerIndex];
      const nextSeq = activeWheel.spinSeq + 1;
      const lastWinner = {
        username: picked.username,
        packName: picked.packName,
        wonAt: new Date().toISOString(),
      };
      await updateSpinWheelDoc(activeWheel.id, {
        winnerIndex,
        spinSeq: nextSeq,
        lastWinner,
      });
      onSpinWheelsChange(
        spinWheels.map((w) =>
          w.id === activeWheel.id
            ? { ...w, winnerIndex, spinSeq: nextSeq, lastWinner }
            : w
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not spin wheel.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleEndWheel = async () => {
    if (!activeWheel || !canControlWheel || isSpinning) return;
    setError(null);
    setNotice(null);
    setBusyAction('end');
    try {
      await updateSpinWheelDoc(activeWheel.id, { status: 'closed' });
      rotationRef.current = 0;
      onSpinWheelsChange(spinWheels.filter((w) => w.id !== activeWheel.id));
      setNotice(`Ended "${activeWheel.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not end this spin wheel.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    if (!activeWheel || !canControlWheel || isSpinning) return;
    const nextEntries = activeWheel.entries.filter((e) => e.id !== entryId);
    try {
      await updateSpinWheelDoc(activeWheel.id, { entries: nextEntries });
      onSpinWheelsChange(
        spinWheels.map((w) => (w.id === activeWheel.id ? { ...w, entries: nextEntries } : w))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove entry.');
    }
  };

  const handleJoinWheel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWheel || !studioUser) return;
    setError(null);
    setNotice(null);
    setBusyAction('join');
    try {
      const cleanName = joinUsername.trim() || studioUser.username;
      const entry = {
        id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: studioUser.id,
        username: cleanName.slice(0, 40),
        packName: desiredPack || activeWheel.packs[0] || 'Winner Prize',
        createdAt: new Date().toISOString(),
      };
      const nextEntries = [...activeWheel.entries.filter((x) => x.userId !== studioUser.id), entry].slice(0, 200);
      await updateSpinWheelDoc(activeWheel.id, { entries: nextEntries });
      onSpinWheelsChange(
        spinWheels.map((w) => (w.id === activeWheel.id ? { ...w, entries: nextEntries } : w))
      );
      setNotice(`Joined "${activeWheel.title}"!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join this spin wheel.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdminAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWheel || !canControlWheel) return;
    setError(null);
    setNotice(null);
    setBusyAction('admin-add');
    try {
      const resolvedPrize =
        adminCustomPrize.trim() || adminPackName || activeWheel.packs[0] || 'Winner Prize';
      const nowIso = new Date().toISOString();
      const added =
        adminAddMode === 'member'
          ? (() => {
              const target = members.find((m) => m.id === adminTargetUserId);
              if (!target) return [];
              return [
                {
                  id: `e-${Date.now()}-m`,
                  userId: target.id,
                  username: target.username.slice(0, 40),
                  packName: resolvedPrize,
                  addedByAdmin: true,
                  createdAt: nowIso,
                },
              ];
            })()
          : adminCustomUsername
              .split(/[\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
              .map((nm, idx) => ({
                id: `e-${Date.now()}-${idx}`,
                username: nm.slice(0, 40),
                packName: resolvedPrize,
                addedByAdmin: true,
                createdAt: nowIso,
              }));

      if (added.length === 0) {
        setError('Please enter or select at least one valid player name.');
        return;
      }

      const nextEntries = [...activeWheel.entries, ...added].slice(0, 200);
      await updateSpinWheelDoc(activeWheel.id, { entries: nextEntries });
      onSpinWheelsChange(
        spinWheels.map((w) => (w.id === activeWheel.id ? { ...w, entries: nextEntries } : w))
      );
      setAdminCustomUsername('');
      setAdminTargetUserId('');
      setNotice('Added to the Spin Wheel!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add name to wheel.');
    } finally {
      setBusyAction(null);
    }
  };

  const myEntry =
    activeWheel && studioUser
      ? activeWheel.entries.find((e) => e.userId === studioUser.id)
      : undefined;

  const showWinnerCard =
    activeWheel &&
    activeWheel.lastWinner &&
    !isSpinning &&
    revealWinnerSeq >= activeWheel.spinSeq;

  return (
    <div className="space-y-6">
      {/* Top Bar + Primary 2-Option Switcher: Join Spin vs Create Spin */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_9ce3aedd.png"
              alt="Giveaway Spin Token"
              className="w-7 h-7 rounded-md object-cover border border-amber-500/50 shrink-0"
            />
            <span>Spin Wheel Hub</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Join an active Spin Wheel or create your own custom wheel with prizes and a background.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'join'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Join Spin</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums ${
                  mode === 'join'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {spinWheels.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'create'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Create Spin</span>
            </button>
          </div>

          {mode === 'join' && activeWheel && (
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
              title={muted ? 'Unmute wheel sound' : 'Mute wheel sound'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              )}
              <span>{muted ? 'Muted' : 'Sound On'}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* MODE 1: CREATE SPIN */}
      {mode === 'create' && (
        <div className="max-w-3xl bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-semibold text-slate-100">Create a Spin Wheel</h3>
                <p className="text-xs text-slate-400">
                  Once created, your Spin Wheel appears in Join Spin for everyone.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleCreateSpinWheel} className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Spin Wheel Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="e.g. Friday Pack Giveaway"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Initial Names on Wheel (optional)
                </label>
                <input
                  type="text"
                  value={createInitialNames}
                  onChange={(e) => setCreateInitialNames(e.target.value)}
                  placeholder="Comma separated: Steve, Alex, ZayroFan"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Wheel Background Picker */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Wheel Background (Image or Color)</span>
                </label>
                {(draftBgUrl || draftBgColor !== '#090e12') && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftBgUrl('');
                      setDraftBgColor('#090e12');
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={createBgFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleBgImageUpload(e, setDraftBgUrl)}
                />
                <button
                  type="button"
                  onClick={() => createBgFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  Upload From PC
                </button>
                <input
                  type="url"
                  value={draftBgUrl.startsWith('data:') ? '' : draftBgUrl}
                  onChange={(e) => setDraftBgUrl(e.target.value)}
                  placeholder="Or paste image URL (https://...)"
                  className="flex-1 min-w-[180px] px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {MINECRAFT_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setDraftBgUrl(bg.url)}
                    className={`relative shrink-0 w-16 h-10 rounded-md overflow-hidden border transition-colors ${
                      draftBgUrl === bg.url
                        ? 'border-emerald-400 ring-1 ring-emerald-400'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    title={bg.label}
                  >
                    <img
                      src={bg.url}
                      alt={bg.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
                  <Palette className="w-3 h-3" />
                  Color:
                </span>
                {WHEEL_BG_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDraftBgColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-md border ${
                      draftBgColor === c.hex
                        ? 'border-emerald-400 ring-1 ring-emerald-400'
                        : 'border-slate-700'
                    }`}
                    title={c.label}
                  />
                ))}
                <input
                  type="color"
                  value={draftBgColor}
                  onChange={(e) => setDraftBgColor(e.target.value)}
                  className="w-7 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                  title="Pick any color"
                />
              </div>

              {(draftBgUrl || draftBgColor !== '#090e12') && (
                <div
                  style={{ backgroundColor: draftBgColor }}
                  className="relative h-20 rounded-lg border border-slate-800 overflow-hidden flex items-center justify-center"
                >
                  {draftBgUrl && (
                    <img
                      src={draftBgUrl}
                      alt="Wheel background preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-75"
                    />
                  )}
                  <span className="absolute px-2.5 py-1 rounded bg-slate-950/75 text-[11px] font-medium text-slate-200">
                    Wheel Background Preview
                  </span>
                </div>
              )}
            </div>

            {/* Hosted Prizes / Packs */}
            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-300">
                Prizes / Packs ({createPacks.length} selected — defaults to Winner Prize if none)
              </label>

              {approvedPackTitles.length > 0 && (
                <div className="max-h-36 overflow-y-auto bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-wrap gap-1.5">
                  {approvedPackTitles.map((title) => {
                    const active = createPacks.includes(title);
                    return (
                      <button
                        key={title}
                        type="button"
                        onClick={() => togglePackChoice(title)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {title}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={64}
                  value={customPackInput}
                  onChange={(e) => setCustomPackInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomPack();
                    }
                  }}
                  placeholder="Add custom prize (e.g. Custom Rank, 10k Coins)"
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddCustomPack}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                >
                  Add Prize
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setMode('join')}
                className="px-4 py-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                Back to Join Spin
              </button>
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 disabled:opacity-50 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {busyAction === 'create' ? 'Creating Spin...' : 'Create Spin Wheel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODE 2: JOIN SPIN */}
      {mode === 'join' && (
        <>
          {spinWheels.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-100">
                  No Active Spin Wheels Yet
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Switch to Create Spin to launch the first Spin Wheel with your own title, prizes, names, and background.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('create')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Spin
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* All Existing Spin Wheels Chooser */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Available Spin Wheels ({spinWheels.length}) — Choose one to view & join
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {spinWheels.map((wheel) => {
                    const isSelected = activeWheel?.id === wheel.id;
                    const alreadyJoined = Boolean(
                      studioUser && wheel.entries.some((e) => e.userId === studioUser.id)
                    );
                    return (
                      <button
                        key={wheel.id}
                        type="button"
                        onClick={() => {
                          setSelectedWheelId(wheel.id);
                          setError(null);
                          setNotice(null);
                        }}
                        className={`text-left rounded-xl border p-3.5 flex items-center gap-3 transition-colors ${
                          isSelected
                            ? 'bg-slate-900 border-cyan-500 ring-1 ring-cyan-500/40'
                            : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                        }`}
                      >
                        <div
                          style={{ backgroundColor: wheel.wheelBackgroundColor || '#0f172a' }}
                          className="w-12 h-12 rounded-lg border border-slate-700 overflow-hidden flex items-center justify-center shrink-0"
                        >
                          {wheel.wheelBackgroundUrl ? (
                            <img
                              src={wheel.wheelBackgroundUrl}
                              alt={wheel.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src="/assets/aistudio/image_9ce3aedd.png"
                              alt="Wheel"
                              className="w-7 h-7 object-cover rounded"
                            />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-100 truncate">
                              {wheel.title}
                            </span>
                            {alreadyJoined && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 shrink-0">
                                Joined
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            Host: @{wheel.hostUsername || 'Studio'} ·{' '}
                            <span
                              className={
                                wheel.status === 'paused' ? 'text-amber-400' : 'text-emerald-400'
                              }
                            >
                              {wheel.status === 'paused' ? 'Paused' : 'Open'}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                            {wheel.entries.length}{' '}
                            {wheel.entries.length === 1 ? 'player' : 'players'} · {wheel.packs.length}{' '}
                            {wheel.packs.length === 1 ? 'prize' : 'prizes'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Spin Wheel Stage */}
              {activeWheel && (
                <div className="space-y-4">
                  {/* Selected Wheel Toolbar */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-base font-bold text-slate-50 truncate">
                        {activeWheel.title}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                        <span
                          className={
                            activeWheel.status === 'paused'
                              ? 'font-semibold text-amber-400'
                              : 'font-semibold text-emerald-400'
                          }
                        >
                          {activeWheel.status === 'paused'
                            ? `Paused by @${activeWheel.hostUsername || 'Host'}`
                            : 'Open for Joining'}
                        </span>
                        {activeWheel.hostUsername && (
                          <>
                            <span>·</span>
                            <span>
                              Hosted by{' '}
                              <span className="text-cyan-300 font-medium">
                                @{activeWheel.hostUsername}
                              </span>
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {activeWheel.entries.length}{' '}
                          {activeWheel.entries.length === 1 ? 'player' : 'players'} on wheel
                        </span>
                      </div>
                    </div>

                    {canControlWheel && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleOpenBgModal}
                          disabled={busyAction !== null || isSpinning}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300 font-medium text-xs hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Wheel Background
                        </button>

                        <button
                          type="button"
                          onClick={handleTogglePause}
                          disabled={busyAction !== null || isSpinning}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 font-medium text-xs hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          {activeWheel.status === 'paused' ? (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Resume
                            </>
                          ) : (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Pause
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleSpinWheel}
                          disabled={
                            busyAction !== null || isSpinning || activeWheel.entries.length === 0
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {isSpinning ? 'Spinning...' : 'Spin Wheel'}
                        </button>

                        <button
                          type="button"
                          onClick={handleEndWheel}
                          disabled={busyAction !== null || isSpinning}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-medium text-xs hover:bg-rose-500/25 disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          End Wheel
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Main Split Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: Canvas + Backdrop + Winner Banner */}
                    <div
                      style={{
                        backgroundColor: activeWheel.wheelBackgroundColor || undefined,
                      }}
                      className="relative overflow-hidden lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center space-y-5"
                    >
                      {activeWheel.wheelBackgroundUrl && (
                        <>
                          <img
                            src={activeWheel.wheelBackgroundUrl}
                            alt="Spin wheel background"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                          />
                          <div
                            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/75 pointer-events-none"
                            aria-hidden="true"
                          />
                        </>
                      )}

                      <div className="relative z-10 flex flex-col items-center justify-center">
                        <div
                          className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-amber-400 drop-shadow-md z-10 -mb-2"
                          aria-hidden="true"
                        />
                        <canvas
                          ref={canvasRef}
                          className="w-[300px] h-[300px] sm:w-[380px] sm:h-[380px] max-w-full"
                        />
                      </div>

                      {showWinnerCard && activeWheel.lastWinner && (
                        <div className="relative z-10 w-full bg-slate-950/90 backdrop-blur-xs border border-amber-500/50 rounded-xl p-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                              <Trophy className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-amber-400">
                                Spin Wheel Winner
                              </div>
                              <div className="text-base font-bold text-slate-50 truncate">
                                @{activeWheel.lastWinner.username}
                              </div>
                              <div className="text-xs text-slate-300 truncate">
                                Prize:{' '}
                                <span className="text-cyan-300 font-medium">
                                  <LinkifyText text={activeWheel.lastWinner.packName} />
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                            Spin #{activeWheel.spinSeq}
                          </span>
                        </div>
                      )}

                      {activeWheel.packs.length > 0 && (
                        <div className="relative z-10 w-full pt-4 border-t border-slate-800/80 space-y-2">
                          <div className="text-xs font-medium text-slate-400">
                            Wheel Prizes ({activeWheel.packs.length})
                          </div>
                          <div className="text-xs text-slate-200 leading-relaxed">
                            <LinkifyText text={activeWheel.packs.join(' · ')} />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: Join Form + Host Add Names + Participants */}
                    <div className="lg:col-span-5 space-y-5">
                      {/* Join This Spin Wheel Card */}
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                            <Gift className="w-4 h-4 text-emerald-400" />
                            <span>Join This Spin Wheel</span>
                          </h3>
                          {activeWheel.hostUsername && (
                            <span className="text-[11px] text-slate-400 truncate">
                              Host: @{activeWheel.hostUsername}
                            </span>
                          )}
                        </div>

                        {activeWheel.status === 'paused' ? (
                          <div className="text-xs text-amber-300 leading-relaxed">
                            Entries are paused by @{activeWheel.hostUsername || 'Host'}. Existing entries stay on the wheel until resumed or spun.
                          </div>
                        ) : myEntry ? (
                          <div className="bg-slate-950 border border-emerald-500/30 rounded-lg p-3.5 space-y-1">
                            <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                              <Check className="w-4 h-4" />
                              You joined this Spin Wheel
                            </div>
                            <div className="text-xs text-slate-300">
                              Username:{' '}
                              <span className="font-semibold text-slate-100">
                                @{myEntry.username}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400">
                              Selected Prize:{' '}
                              <span className="text-cyan-300">{myEntry.packName}</span>
                            </div>
                          </div>
                        ) : (
                          <form onSubmit={handleJoinWheel} className="space-y-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                                Your Username
                              </label>
                              <input
                                type="text"
                                required
                                minLength={2}
                                maxLength={32}
                                value={joinUsername}
                                onChange={(e) => setJoinUsername(e.target.value)}
                                placeholder="Enter your username"
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                                Choose Prize
                              </label>
                              <select
                                required
                                value={desiredPack}
                                onChange={(e) => setDesiredPack(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                              >
                                {activeWheel.packs.map((packName) => (
                                  <option key={packName} value={packName}>
                                    {packName}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <button
                              type="submit"
                              disabled={busyAction !== null}
                              className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors"
                            >
                              {busyAction === 'join' ? 'Joining...' : 'Join Spin Wheel'}
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Host / Admin: Add Any Name(s) */}
                      {canControlWheel && (
                        <div className="bg-slate-900 border border-amber-500/35 rounded-xl p-5 space-y-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                              <UserPlus className="w-4 h-4 text-amber-400" />
                              <span>
                                {isAdminOrOwner
                                  ? 'Admin: Add Any Name to Spin'
                                  : 'Host: Add Any Name to Spin'}
                              </span>
                            </h3>
                            <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-md">
                              <button
                                type="button"
                                onClick={() => setAdminAddMode('custom')}
                                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                                  adminAddMode === 'custom'
                                    ? 'bg-amber-500 text-slate-950 font-semibold'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                Any Name
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdminAddMode('member')}
                                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                                  adminAddMode === 'member'
                                    ? 'bg-amber-500 text-slate-950 font-semibold'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                Member
                              </button>
                            </div>
                          </div>

                          <form onSubmit={handleAdminAddPlayer} className="space-y-3">
                            {adminAddMode === 'member' ? (
                              <div>
                                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                                  Select Studio Member
                                </label>
                                <select
                                  required
                                  value={adminTargetUserId}
                                  onChange={(e) => setAdminTargetUserId(e.target.value)}
                                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                                >
                                  <option value="">Choose a member...</option>
                                  {members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      @{m.username} ({m.name})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <div>
                                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                                  Any Name or Multiple Names (comma / new line)
                                </label>
                                <textarea
                                  rows={2}
                                  required
                                  value={adminCustomUsername}
                                  onChange={(e) => setAdminCustomUsername(e.target.value)}
                                  placeholder="e.g. Steve, Alex, ZayroFan"
                                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                                />
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {activeWheel.packs.length > 0 && (
                                <div>
                                  <label className="block text-xs font-medium text-slate-300 mb-1">
                                    Active Prize
                                  </label>
                                  <select
                                    value={adminPackName}
                                    onChange={(e) => setAdminPackName(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                                  >
                                    {activeWheel.packs.map((packName) => (
                                      <option key={packName} value={packName}>
                                        {packName}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              <div
                                className={
                                  activeWheel.packs.length > 0 ? '' : 'sm:col-span-2'
                                }
                              >
                                <label className="block text-xs font-medium text-slate-300 mb-1">
                                  Custom Prize (optional)
                                </label>
                                <input
                                  type="text"
                                  maxLength={64}
                                  value={adminCustomPrize}
                                  onChange={(e) => setAdminCustomPrize(e.target.value)}
                                  placeholder="Winner Prize / Rank / Item"
                                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                                />
                              </div>
                            </div>

                            <button
                              type="submit"
                              disabled={busyAction !== null || isSpinning}
                              className="w-full px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 disabled:opacity-60 transition-colors"
                            >
                              {busyAction === 'admin-add'
                                ? 'Adding to Wheel...'
                                : 'Add Name(s) to Wheel'}
                            </button>
                          </form>
                        </div>
                      )}

                      {/* Participants List */}
                      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                            <Users className="w-4 h-4 text-cyan-400" />
                            <span>Wheel Participants</span>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-400">
                            {activeWheel.entries.length}
                          </span>
                        </div>

                        {activeWheel.entries.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-500">
                            No participants yet. Be the first to join!
                          </div>
                        ) : (
                          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                            {activeWheel.entries.map((entry, idx) => {
                              const member = members.find((m) => m.id === entry.userId);
                              return (
                                <div
                                  key={entry.id}
                                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                                      style={{
                                        backgroundColor:
                                          WHEEL_COLORS[idx % WHEEL_COLORS.length],
                                      }}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1 text-xs font-semibold text-slate-100 truncate">
                                        <span className="truncate">@{entry.username}</span>
                                        <AdminBadgeIcon
                                          username={entry.username}
                                          member={member}
                                          ranks={ranks}
                                        />
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate">
                                        Prize: {entry.packName}
                                      </div>
                                    </div>
                                  </div>

                                  {canControlWheel && !isSpinning && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveEntry(entry.id)}
                                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0"
                                      aria-label={`Remove ${entry.username}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modal: Edit Wheel Background for Selected Wheel */}
      {bgModalVisible && activeWheel && canControlWheel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-semibold text-slate-100">
                  Update Wheel Background
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBgModalVisible(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveWheelBackground}
              className="p-5 space-y-4 overflow-y-auto"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={editBgFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleBgImageUpload(e, setEditBgUrl)}
                />
                <button
                  type="button"
                  onClick={() => editBgFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  Upload From PC
                </button>
                <input
                  type="url"
                  value={editBgUrl.startsWith('data:') ? '' : editBgUrl}
                  onChange={(e) => setEditBgUrl(e.target.value)}
                  placeholder="Or paste image URL (https://...)"
                  className="flex-1 min-w-[160px] px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {MINECRAFT_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setEditBgUrl(bg.url)}
                    className={`relative shrink-0 w-16 h-10 rounded-md overflow-hidden border transition-colors ${
                      editBgUrl === bg.url
                        ? 'border-emerald-400 ring-1 ring-emerald-400'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    title={bg.label}
                  >
                    <img
                      src={bg.url}
                      alt={bg.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
                  <Palette className="w-3 h-3" />
                  Color:
                </span>
                {WHEEL_BG_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setEditBgColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-md border ${
                      editBgColor === c.hex
                        ? 'border-emerald-400 ring-1 ring-emerald-400'
                        : 'border-slate-700'
                    }`}
                    title={c.label}
                  />
                ))}
                <input
                  type="color"
                  value={editBgColor}
                  onChange={(e) => setEditBgColor(e.target.value)}
                  className="w-7 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                  title="Pick any color"
                />
              </div>

              {(editBgUrl || editBgColor !== '#090e12') && (
                <div
                  style={{ backgroundColor: editBgColor }}
                  className="relative h-24 rounded-lg border border-slate-800 overflow-hidden flex items-center justify-center"
                >
                  {editBgUrl && (
                    <img
                      src={editBgUrl}
                      alt="Wheel background preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-75"
                    />
                  )}
                  <span className="absolute px-2.5 py-1 rounded bg-slate-950/75 text-[11px] font-medium text-slate-200">
                    Wheel Background Preview
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditBgUrl('');
                    setEditBgColor('#090e12');
                  }}
                  className="px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200"
                >
                  Clear Background
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBgModalVisible(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {busyAction === 'bg' ? 'Saving...' : 'Save Background'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
