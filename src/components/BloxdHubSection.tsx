import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Palette,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sticker,
  Tag,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Bloxd3DViewer, Bloxd3DViewerHandle, StudioLightingTheme } from './Bloxd3DViewer';
import { BloxdCosmeticsWardrobe } from './BloxdCosmeticsWardrobe';
import {
  BLOXD_OUTFIT_PRESETS,
  BloxdBackGear,
  BloxdCharacterConfig,
  BloxdCosmeticsResolveResponse,
  BloxdEyeStyle,
  BloxdHairStyle,
  BloxdHatType,
  BloxdHeldItem,
  BloxdMouthStyle,
  BloxdPose,
  OfficialBloxdLookResponse,
  PfpTemplateId,
  StickerMoodId,
  StickerTemplateInfo,
  UNIQUE_PFP_TEMPLATES,
  UNIQUE_STICKER_DESIGNS,
  buildDownloadable64SkinSheet,
  composeOfficialBloxdSkin,
  createCharacterFromPlayerName,
  mapBloxdRanksToNametagRank,
} from '../lib/bloxdCharacter';
import { fetchBloxdPlayerLook } from '../lib/bloxdCosmeticsClient';
import { BLOXD_STORY_CAST_ROSTER } from '../lib/bloxdCastingRoster';
import {
  NAMETAG_RANKS,
  NametagRenderOptions,
  PfpFrameShape,
  StickerOutlineStyle,
  renderNametagCanvas,
  renderPfpCanvas,
  renderStickerCanvas,
  renderStickerPackSheetCanvas,
} from '../lib/bloxdArtRenderer';

type BloxdSubTool = 'skin' | 'nametag' | 'pfp' | 'stickers';

const POSES: { id: BloxdPose; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'wave', label: 'Wave' },
  { id: 'sword-slash', label: 'Sword Slash' },
  { id: 'victory', label: 'Victory' },
  { id: 'dab', label: 'Dab' },
];

const LIGHTING_THEMES: { id: StudioLightingTheme; label: string; dot: string }[] = [
  { id: 'emerald-void', label: 'Emerald Void', dot: '#10b981' },
  { id: 'nether-lava', label: 'Nether Lava', dot: '#f97316' },
  { id: 'skywars-day', label: 'Skywars Day', dot: '#38bdf8' },
  { id: 'cyber-neon', label: 'Cyber Neon', dot: '#ec4899' },
];

const HAIR_OPTIONS: { id: BloxdHairStyle; label: string }[] = [
  { id: 'spiky', label: 'Spiky' },
  { id: 'swoosh', label: 'Swoosh' },
  { id: 'hood', label: 'Hoodie' },
  { id: 'crown-fade', label: 'Fade' },
  { id: 'buzz', label: 'Buzz' },
];

const EYE_OPTIONS: { id: BloxdEyeStyle; label: string }[] = [
  { id: 'hero', label: 'Hero' },
  { id: 'cyber-glow', label: 'Cyber Glow' },
  { id: 'neon-visor', label: 'Neon Visor' },
  { id: 'anime', label: 'Anime' },
  { id: 'determined', label: 'Determined' },
  { id: 'wink', label: 'Wink' },
];

const MOUTH_OPTIONS: { id: BloxdMouthStyle; label: string }[] = [
  { id: 'smirk', label: 'Smirk' },
  { id: 'smile', label: 'Smile' },
  { id: 'hype', label: 'Hype' },
  { id: 'serious', label: 'Serious' },
  { id: 'angry', label: 'Angry' },
  { id: 'o-shock', label: 'Shock' },
];

const HAT_OPTIONS: { id: BloxdHatType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'neon-headphones', label: 'Neon Headphones' },
  { id: 'emerald-crown', label: 'Emerald Crown' },
  { id: 'dragon-horns', label: 'Dragon Horns' },
  { id: 'wizard-hat', label: 'Wizard Hat' },
  { id: 'cap', label: 'Street Cap' },
];

const BACK_GEAR_OPTIONS: { id: BloxdBackGear; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'emerald-cape', label: 'Hero Cape' },
  { id: 'void-wings', label: 'Void Wings' },
  { id: 'back-sword', label: 'Back Katana' },
  { id: 'jetpack', label: 'Jetpack' },
];

const HELD_ITEM_OPTIONS: { id: BloxdHeldItem; label: string }[] = [
  { id: 'none', label: 'Empty' },
  { id: 'diamond-sword', label: 'Diamond Sword' },
  { id: 'emerald-pickaxe', label: 'Emerald Pickaxe' },
  { id: 'void-orb', label: 'Void Orb' },
  { id: 'golden-apple', label: 'Golden Apple' },
];

const QUICK_LOOKUPS = [
  { label: 'ZayroBangladeshYT', value: 'bloxd.io/player/ZayroBangladeshYT' },
  { label: 'ZayroYT', value: 'bloxd.io/player/ZayroYT' },
  { label: 'Arthur', value: 'bloxd.io/player/Arthur' },
  { label: 'Bloxd', value: 'Bloxd' },
];

const AURA_SWATCHES = ['#10b981', '#06b6d4', '#a855f7', '#f59e0b', '#f43f5e', '#3b82f6'];

const NAMETAG_COLORS: { id: NametagRenderOptions['nameColorMode']; label: string; color: string }[] = [
  { id: 'white', label: 'White', color: '#f8fafc' },
  { id: 'emerald', label: 'Emerald', color: '#34d399' },
  { id: 'aqua', label: 'Aqua', color: '#38bdf8' },
  { id: 'gold', label: 'Gold', color: '#fbbf24' },
  { id: 'crimson', label: 'Crimson', color: '#f87171' },
  { id: 'violet', label: 'Violet', color: '#c084fc' },
  { id: 'rainbow', label: 'Rainbow', color: 'linear-gradient(90deg,#f43f5e,#fbbf24,#10b981,#38bdf8,#c084fc)' },
];

const NAMETAG_SCENES: { id: NametagRenderOptions['backdrop']; label: string }[] = [
  { id: 'skywars', label: 'Skywars Sky' },
  { id: 'nether', label: 'Nether Blaze' },
  { id: 'lush', label: 'Lush Cave' },
  { id: 'void', label: 'Night Void' },
  { id: 'transparent', label: 'Transparent PNG' },
];

const CHECKER_BG_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.05) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.05) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.05) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function buildCompactAvatarDataUrl(sourceCanvas: HTMLCanvasElement): string {
  const direct = sourceCanvas.toDataURL('image/png');
  if (direct.length <= 750_000) return direct;

  const resized = document.createElement('canvas');
  resized.width = 360;
  resized.height = 360;
  const ctx = resized.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, 0, 0, 360, 360);
    const webp = resized.toDataURL('image/webp', 0.9);
    if (webp.length <= 750_000) return webp;
    return resized.toDataURL('image/jpeg', 0.9);
  }
  return sourceCanvas.toDataURL('image/webp', 0.88);
}

const PfpTemplateThumbnail: React.FC<{
  templateId: PfpTemplateId;
  config: BloxdCharacterConfig;
  auraColor: string;
  frameShape: PfpFrameShape;
  pose: BloxdPose;
  officialSkinImg: HTMLImageElement | null;
}> = React.memo(({ templateId, config, auraColor, frameShape, pose, officialSkinImg }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    renderPfpCanvas(canvas, config, {
      template: templateId,
      frameShape,
      auraColor,
      topTag: '',
      bottomName: '',
      pose,
      officialSkinImg,
      zoom: 1,
    });
  }, [templateId, config, auraColor, frameShape, pose, officialSkinImg]);

  return (
    <canvas
      ref={ref}
      width={96}
      height={96}
      className="w-full aspect-square rounded-lg block bg-[#070b10]"
    />
  );
});
PfpTemplateThumbnail.displayName = 'PfpTemplateThumbnail';

const StickerCardCanvas: React.FC<{
  sticker: StickerTemplateInfo;
  config: BloxdCharacterConfig;
  outlineStyle: StickerOutlineStyle;
  customCaption?: string;
  snapshotImg: HTMLImageElement | null;
  officialSkinImg: HTMLImageElement | null;
  onDownload: (sticker: StickerTemplateInfo) => void;
}> = React.memo(
  ({ sticker, config, outlineStyle, customCaption, snapshotImg, officialSkinImg, onDownload }) => {
    const ref = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = ref.current;
      if (!canvas) return;
      renderStickerCanvas(canvas, config, sticker, {
        customCaption,
        outlineStyle,
        snapshotImg,
        officialSkinImg,
      });
    }, [sticker, config, outlineStyle, customCaption, snapshotImg, officialSkinImg]);

    return (
      <div className="relative flex flex-col items-center">
        <div
          className="w-full aspect-square rounded-lg overflow-hidden border border-slate-800/80 flex items-center justify-center p-2"
          style={CHECKER_BG_STYLE}
        >
          <canvas ref={ref} width={200} height={200} className="w-full h-full object-contain" />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload(sticker);
          }}
          className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0a1217] border border-slate-800 hover:border-emerald-500/50 text-slate-200 transition-colors whitespace-nowrap"
        >
          <Download className="w-3 h-3 text-emerald-400" />
          <span>Download PNG</span>
        </button>
      </div>
    );
  }
);
StickerCardCanvas.displayName = 'StickerCardCanvas';

export const BloxdHubSection: React.FC = () => {
  const { studioUser, updateStudioProfile, isOfflineMode } = useAuth();
  const [activeTool, setActiveTool] = useState<BloxdSubTool>('skin');

  const isOwnerUser =
    Boolean(studioUser?.isOwner) ||
    Boolean(studioUser?.username?.toLowerCase().startsWith('zayrobangladesh'));
  const isCleanBloxdUsername = (name?: string) => {
    if (!name) return false;
    const clean = name.trim();
    return clean.length >= 2 && clean.length <= 24 && /^[a-zA-Z0-9_.-]+$/.test(clean);
  };
  const initialName = isOwnerUser
    ? 'ZayroBangladeshYT'
    : isCleanBloxdUsername(studioUser?.username)
      ? studioUser!.username
      : isCleanBloxdUsername(studioUser?.name)
        ? studioUser!.name
        : 'ZayroBangladeshYT';
  const [playerQuery, setPlayerQuery] = useState<string>(`bloxd.io/player/${initialName}`);
  const [fetchingLook, setFetchingLook] = useState<boolean>(false);
  const [fetchedLook, setFetchedLook] = useState<OfficialBloxdLookResponse | null>(null);
  const [officialSkinImg, setOfficialSkinImg] = useState<HTMLImageElement | null>(null);
  const [wardrobeMode, setWardrobeMode] = useState<'wardrobe' | 'custom'>(() =>
    isOfflineMode ? 'custom' : 'wardrobe'
  );
  const [equippedCosmetics, setEquippedCosmetics] = useState<Record<string, string>>({});
  const [equippedLabels, setEquippedLabels] = useState<Record<string, string>>({});
  const skinUploadInputRef = useRef<HTMLInputElement | null>(null);

  const [config, setConfig] = useState<BloxdCharacterConfig>(() =>
    createCharacterFromPlayerName(initialName)
  );
  const deferredConfig = useDeferredValue(config);

  // 3D Viewer States
  const viewerRef = useRef<Bloxd3DViewerHandle | null>(null);
  const [pose, setPose] = useState<BloxdPose>('idle');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [lightingTheme, setLightingTheme] = useState<StudioLightingTheme>('emerald-void');

  // Captured 3D WebGL Snapshot for PFP & Stickers
  const [captured3dUrl, setCaptured3dUrl] = useState<string | null>(null);
  const [capturedImg, setCapturedImg] = useState<HTMLImageElement | null>(null);
  const [use3dInPfp, setUse3dInPfp] = useState<boolean>(false);
  const [use3dInStickers, setUse3dInStickers] = useState<boolean>(false);

  // Nametag Maker States
  const nametagCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nametagOpts, setNametagOpts] = useState<NametagRenderOptions>({
    playerName: initialName,
    clanTag: 'ZAYRO',
    rankId: 'youtuber',
    nameColorMode: 'emerald',
    backdrop: 'skywars',
    showHearts: true,
    heartsCount: 10,
    showShadowBox: true,
    fontScale: 1.05,
  });
  const deferredNametagOpts = useDeferredValue(nametagOpts);
  const [tagCopied, setTagCopied] = useState(false);

  // PFP Maker States
  const pfpCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pfpTemplate, setPfpTemplate] = useState<PfpTemplateId>('emerald-sovereign');
  const [pfpFrame, setPfpFrame] = useState<PfpFrameShape>('rounded');
  const [pfpAuraColor, setPfpAuraColor] = useState<string>('#10b981');
  const deferredAuraColor = useDeferredValue(pfpAuraColor);
  const [pfpTopTag, setPfpTopTag] = useState<string>('BLOXD.IO');
  const [pfpBottomName, setPfpBottomName] = useState<string>(initialName);
  const [pfpPose, setPfpPose] = useState<BloxdPose>('idle');
  const [pfpZoom, setPfpZoom] = useState<number>(1.05);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Sticker Maker States
  const [stickerOutline, setStickerOutline] = useState<StickerOutlineStyle>('white');
  const [selectedStickerId, setSelectedStickerId] = useState<StickerMoodId>('gg-ez');
  const [customCaptions, setCustomCaptions] = useState<Partial<Record<StickerMoodId, string>>>({});
  const [stickerCopied, setStickerCopied] = useState(false);
  const selectedStickerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedSticker = useMemo(
    () => UNIQUE_STICKER_DESIGNS.find((s) => s.id === selectedStickerId) ?? UNIQUE_STICKER_DESIGNS[0],
    [selectedStickerId]
  );

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Decode official 64x64 Bloxd skin dataUrl into HTMLImageElement
  useEffect(() => {
    if (!config.customSkinDataUrl) {
      setOfficialSkinImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setOfficialSkinImg(img);
    img.src = config.customSkinDataUrl;
  }, [config.customSkinDataUrl]);

  // Decode captured 3D WebGL snapshot
  useEffect(() => {
    if (!captured3dUrl) {
      setCapturedImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setCapturedImg(img);
    img.src = captured3dUrl;
  }, [captured3dUrl]);

  const fetchRealBloxdPlayer = useCallback(async (rawInput: string, silentOnFail = false) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      if (!silentOnFail) {
        setStatusNotice({
          type: 'err',
          text: 'Paste a bloxd.io/player/PlayerName link or enter a player name.',
        });
      }
      return;
    }
    if (isOfflineMode) {
      if (!silentOnFail) {
        setStatusNotice({
          type: 'ok',
          text: 'Live Bloxd.io player lookup needs Online Mode — upload a local 64×64 .PNG skin or edit colors in Custom Wardrobe!',
        });
      }
      return;
    }

    setFetchingLook(true);
    try {
      const data = await fetchBloxdPlayerLook(trimmed);

      const composed = await composeOfficialBloxdSkin(
        data.tiles,
        data.tileSize,
        data.columns,
        data.atlasUrl
      );

      setFetchedLook(data);
      setEquippedCosmetics(data.cosmetics || {});
      setEquippedLabels(data.cosmeticLabels || {});
      setWardrobeMode('wardrobe');
      setPlayerQuery(data.profileUrl);
      setCaptured3dUrl(null);
      setUse3dInPfp(false);
      setUse3dInStickers(false);

      setConfig((prev) => ({
        ...prev,
        playerName: data.name,
        skinTone: composed.skinTone,
        hairColor: composed.hairColor,
        eyeColor: composed.eyeColor,
        shirtColor: composed.shirtColor,
        accentColor: composed.accentColor,
        pantsColor: composed.pantsColor,
        shoeColor: composed.shoeColor,
        customSkinDataUrl: composed.dataUrl,
        useOfficialSkin: true,
        heldItem: 'none',
        officialProfileUrl: data.profileUrl,
        officialRanks: data.ranks,
        officialCosmetics: data.cosmetics,
        officialAttachParts: data.attachParts ?? [],
      }));

      const detectedRank = mapBloxdRanksToNametagRank(data.ranks);
      setNametagOpts((prev) => ({
        ...prev,
        playerName: data.name,
        rankId: detectedRank !== 'none' ? detectedRank : prev.rankId,
      }));
      setPfpBottomName(data.name);
      setPfpAuraColor(composed.accentColor);
      setStatusNotice({
        type: 'ok',
        text: `Loaded real Bloxd.io skin for "${data.name}" (${data.profileUrl}).`,
      });
    } catch (err) {
      if (!silentOnFail) {
        setStatusNotice({
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to fetch Bloxd.io player.',
        });
      }
    } finally {
      setFetchingLook(false);
    }
  }, [isOfflineMode]);

  const handleApplyWardrobeResolved = useCallback(
    async (resolved: BloxdCosmeticsResolveResponse) => {
      try {
        const composed = await composeOfficialBloxdSkin(
          resolved.tiles,
          resolved.tileSize,
          resolved.columns,
          resolved.atlasUrl
        );
        setEquippedCosmetics(resolved.cosmetics);
        setEquippedLabels(resolved.labels);
        setCaptured3dUrl(null);
        setUse3dInPfp(false);
        setUse3dInStickers(false);
        setConfig((prev) => ({
          ...prev,
          skinTone: composed.skinTone,
          hairColor: composed.hairColor,
          eyeColor: composed.eyeColor,
          shirtColor: composed.shirtColor,
          accentColor: composed.accentColor,
          pantsColor: composed.pantsColor,
          shoeColor: composed.shoeColor,
          customSkinDataUrl: composed.dataUrl,
          useOfficialSkin: true,
          officialCosmetics: resolved.cosmetics,
          officialAttachParts: resolved.attachParts ?? [],
        }));
      } catch (err) {
        setStatusNotice({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not render selected cosmetic.',
        });
      }
    },
    []
  );

  const handleWardrobeError = useCallback((msg: string) => {
    setStatusNotice({ type: 'err', text: msg });
  }, []);

  const handleUploadLocalSkin = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Custom Skin';
        const nextName = config.playerName.trim() || cleanName;
        setCaptured3dUrl(null);
        setUse3dInPfp(false);
        setUse3dInStickers(false);
        setConfig((prev) => ({
          ...prev,
          playerName: prev.playerName.trim() || cleanName,
          customSkinDataUrl: dataUrl,
          useOfficialSkin: true,
          officialAttachParts: [],
        }));
        setNametagOpts((n) => ({ ...n, playerName: n.playerName.trim() || nextName }));
        setPfpBottomName((prev) => prev.trim() || nextName);
        setStatusNotice({
          type: 'ok',
          text: `Loaded uploaded skin PNG (${file.name}). Edit the display name field anytime.`,
        });
      };
      reader.readAsDataURL(file);
    },
    [config.playerName]
  );

  // Auto-fetch initial Bloxd player skin once on open
  const didAutoFetchRef = useRef(false);
  useEffect(() => {
    if (didAutoFetchRef.current) return;
    didAutoFetchRef.current = true;
    void fetchRealBloxdPlayer(initialName, true);
  }, [fetchRealBloxdPlayer, initialName]);

  // Render Nametag live canvas
  useEffect(() => {
    if (activeTool !== 'nametag') return;
    const canvas = nametagCanvasRef.current;
    if (!canvas) return;
    renderNametagCanvas(canvas, deferredConfig, {
      ...deferredNametagOpts,
      officialSkinImg,
    });
  }, [activeTool, deferredConfig, deferredNametagOpts, officialSkinImg]);

  // Render PFP live canvas
  useEffect(() => {
    if (activeTool !== 'pfp') return;
    const canvas = pfpCanvasRef.current;
    if (!canvas) return;
    renderPfpCanvas(canvas, deferredConfig, {
      template: pfpTemplate,
      frameShape: pfpFrame,
      auraColor: deferredAuraColor,
      topTag: pfpTopTag,
      bottomName: pfpBottomName,
      pose: pfpPose,
      snapshotImg: use3dInPfp ? capturedImg : null,
      officialSkinImg,
      zoom: pfpZoom,
    });
  }, [
    activeTool,
    deferredConfig,
    pfpTemplate,
    pfpFrame,
    deferredAuraColor,
    pfpTopTag,
    pfpBottomName,
    pfpPose,
    use3dInPfp,
    capturedImg,
    officialSkinImg,
    pfpZoom,
  ]);

  // Render Selected Sticker live canvas
  useEffect(() => {
    if (activeTool !== 'stickers') return;
    const canvas = selectedStickerCanvasRef.current;
    if (!canvas) return;
    renderStickerCanvas(canvas, deferredConfig, selectedSticker, {
      customCaption: customCaptions[selectedSticker.id],
      outlineStyle: stickerOutline,
      snapshotImg: use3dInStickers ? capturedImg : null,
      officialSkinImg,
    });
  }, [
    activeTool,
    deferredConfig,
    selectedSticker,
    customCaptions,
    stickerOutline,
    use3dInStickers,
    capturedImg,
    officialSkinImg,
  ]);

  const handleApplyOutfitPreset = (presetId: string) => {
    const preset = BLOXD_OUTFIT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      presetId: preset.id,
      useOfficialSkin: false,
      ...preset.config,
    }));
    setPfpAuraColor(preset.config.accentColor);
  };

  const handleRandomizeCustom = () => {
    const seedName = `Player${Math.floor(100 + Math.random() * 8999)}`;
    const next = createCharacterFromPlayerName(seedName);
    setConfig((prev) => ({
      ...next,
      playerName: prev.playerName,
      customSkinDataUrl: prev.customSkinDataUrl,
      officialProfileUrl: prev.officialProfileUrl,
      officialRanks: prev.officialRanks,
      officialCosmetics: prev.officialCosmetics,
      useOfficialSkin: false,
    }));
    setPfpAuraColor(next.accentColor);
  };

  const handleCapture3dToStudio = (switchToPfp: boolean) => {
    const png = viewerRef.current?.capturePng(true);
    if (!png) {
      setStatusNotice({ type: 'err', text: '3D canvas is still initializing — try again.' });
      return;
    }
    setCaptured3dUrl(png);
    setUse3dInPfp(true);
    setStatusNotice({
      type: 'ok',
      text: switchToPfp
        ? '3D pose captured and loaded into PFP Maker!'
        : '3D transparent pose captured!',
    });
    if (switchToPfp) {
      setActiveTool('pfp');
    }
  };

  const handleExport3dPng = (transparentBg: boolean) => {
    const png = viewerRef.current?.capturePng(transparentBg);
    if (!png) return;
    const slug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd_skin';
    downloadDataUrl(png, `${slug}_3d_${pose}.png`);
  };

  const handleExport3dGlb = async () => {
    try {
      const buffer = await viewerRef.current?.exportGlb();
      if (!buffer) return;
      const blob = new Blob([buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd_character';
      a.href = url;
      a.download = `${slug}.glb`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusNotice({
        type: 'ok',
        text: `Downloaded 3D model "${slug}.glb" (ready for BloxdCut 3D)!`,
      });
    } catch (err) {
      setStatusNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not export .GLB 3D model.',
      });
    }
  };

  const handleUploadCustomSkinPng = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setConfig((prev) => ({
        ...prev,
        useOfficialSkin: true,
        customSkinDataUrl: dataUrl,
      }));
      setStatusNotice({
        type: 'ok',
        text: `Loaded custom skin "${file.name}" onto 3D Bloxd rig!`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExport64Skin = () => {
    const slug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd_skin';
    if (config.useOfficialSkin && config.customSkinDataUrl) {
      downloadDataUrl(config.customSkinDataUrl, `${slug}_bloxd_official_64x64.png`);
      return;
    }
    const sheet = buildDownloadable64SkinSheet(config);
    downloadDataUrl(sheet.toDataURL('image/png'), `${slug}_64x64_skin.png`);
  };

  const handleSetAsStudioAvatar = async () => {
    if (!studioUser || !pfpCanvasRef.current) return;
    setSavingAvatar(true);
    try {
      const avatarDataUrl = buildCompactAvatarDataUrl(pfpCanvasRef.current);
      await updateStudioProfile(studioUser.name, studioUser.bio, avatarDataUrl);
      setStatusNotice({ type: 'ok', text: 'Updated your Zayro Studio profile picture!' });
    } catch (err) {
      setStatusNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update studio avatar.',
      });
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleCopyNametagText = async () => {
    const rank = NAMETAG_RANKS[nametagOpts.rankId];
    const parts = [
      nametagOpts.clanTag.trim() ? `[${nametagOpts.clanTag.trim().toUpperCase()}]` : '',
      rank.label ? `[${rank.label}]` : '',
      nametagOpts.playerName.trim() || 'Player',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join(' '));
      setTagCopied(true);
      window.setTimeout(() => setTagCopied(false), 1800);
    } catch {
      setStatusNotice({ type: 'err', text: 'Clipboard permission blocked.' });
    }
  };

  const handleCopySelectedSticker = async () => {
    const canvas = selectedStickerCanvasRef.current;
    if (!canvas || typeof ClipboardItem === 'undefined') {
      setStatusNotice({ type: 'err', text: 'Direct image copy is not supported in this browser.' });
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setStickerCopied(true);
        window.setTimeout(() => setStickerCopied(false), 1800);
      } catch {
        setStatusNotice({ type: 'err', text: 'Clipboard image write blocked by browser.' });
      }
    }, 'image/png');
  };

  const handleDownloadFullSticker = useCallback(
    (sticker: StickerTemplateInfo) => {
      const out = document.createElement('canvas');
      out.width = 400;
      out.height = 400;
      renderStickerCanvas(out, config, sticker, {
        customCaption: customCaptions[sticker.id],
        outlineStyle: stickerOutline,
        snapshotImg: use3dInStickers ? capturedImg : null,
        officialSkinImg,
      });
      const slug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd';
      downloadDataUrl(out.toDataURL('image/png'), `${slug}_sticker_${sticker.id}.png`);
    },
    [config, customCaptions, stickerOutline, use3dInStickers, capturedImg, officialSkinImg]
  );

  const handleDownloadStickerSheet = () => {
    const sheet = renderStickerPackSheetCanvas(config, stickerOutline, officialSkinImg);
    const slug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd';
    downloadDataUrl(sheet.toDataURL('image/png'), `${slug}_12_sticker_pack.png`);
  };

  const skinSlug = config.playerName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'bloxd';

  return (
    <div className="space-y-5 font-sans">
      {/* Header + Real Bloxd.io Player Link Fetcher */}
      <div className="rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
              <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight text-white">
                Bloxd Studio
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Paste a <span className="text-emerald-300 font-mono">bloxd.io/player/playerName</span>{' '}
              link or player name to fetch their real Bloxd skin — then build 3D Renders,
              Nametags, 10 unique PFPs, and 12 die-cut Stickers.
            </p>
          </div>

          {/* 4 Sub-Tool Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'skin', label: '3D Skin', icon: Layers },
                { id: 'nametag', label: 'Nametag', icon: Tag },
                { id: 'pfp', label: 'PFP Maker', icon: ImageIcon },
                { id: 'stickers', label: 'Stickers', icon: Sticker },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTool(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#091015] border border-slate-800 text-slate-300 hover:text-white hover:border-emerald-500/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Link / Player Name Input Row */}
        <div className="pt-3 border-t border-slate-800/80 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void fetchRealBloxdPlayer(playerQuery);
                }}
                placeholder="https://bloxd.io/player/PlayerName  or  PlayerName"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#080e12] border border-slate-700/80 focus:border-emerald-500 focus:outline-none text-xs sm:text-sm text-slate-100 placeholder-slate-500 font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={fetchingLook}
                onClick={() => void fetchRealBloxdPlayer(playerQuery)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                {fetchingLook ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Fetching Skin...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Fetch Real Skin</span>
                  </>
                )}
              </button>

              <input
                ref={skinUploadInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleUploadLocalSkin}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => skinUploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#080e12] border border-slate-700 hover:border-cyan-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>Upload Skin</span>
              </button>

              {QUICK_LOOKUPS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setPlayerQuery(item.value);
                    void fetchRealBloxdPlayer(item.value);
                  }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    config.playerName.toLowerCase() === item.label.toLowerCase() &&
                    config.useOfficialSkin
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                      : 'bg-[#080e12] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Loaded Real Bloxd.io Player Info Bar + Official vs Custom Mode Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-[#080e12] border border-slate-800/90 px-3.5 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {config.customSkinDataUrl ? (
                <img
                  src={config.customSkinDataUrl}
                  alt={config.playerName}
                  className="w-10 h-10 rounded-md border border-emerald-500/40 bg-[#0d161c] shrink-0"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-10 h-10 rounded-md border border-slate-800 bg-[#0d161c] shrink-0 flex items-center justify-center text-xs text-slate-500">
                  64px
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    type="text"
                    value={config.playerName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setConfig((c) => ({ ...c, playerName: nextName }));
                      setNametagOpts((prev) => ({ ...prev, playerName: nextName }));
                      setPfpBottomName(nextName);
                    }}
                    placeholder="Display name..."
                    aria-label="Player display name"
                    className="w-40 sm:w-48 px-2 py-0.5 rounded bg-[#0d161c] border border-slate-700/80 focus:border-emerald-500 focus:outline-none text-sm font-bold text-white"
                  />
                  {config.useOfficialSkin ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                      Official Bloxd.io Skin
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-[10px] font-bold text-cyan-300">
                      Custom Wardrobe
                    </span>
                  )}
                  {fetchedLook?.ranks?.map((r) => (
                    <span
                      key={r}
                      className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold uppercase text-amber-300"
                    >
                      {r}
                    </span>
                  ))}
                </div>
                <div className="text-[11px] text-slate-400 truncate flex items-center gap-2 mt-0.5">
                  {fetchedLook?.profileUrl ? (
                    <a
                      href={fetchedLook.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:underline truncate"
                    >
                      <span>{fetchedLook.profileUrl.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span>Enter any Bloxd.io player link or username above</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {config.customSkinDataUrl && (
                <div className="flex items-center p-0.5 rounded-lg bg-[#0d161c] border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, useOfficialSkin: true }))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      config.useOfficialSkin
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Real Bloxd Skin
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, useOfficialSkin: false }))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      !config.useOfficialSkin
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Custom Wardrobe
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleRandomizeCustom}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d161c] border border-slate-800 hover:border-slate-700 text-slate-200 text-[11px] font-medium whitespace-nowrap"
              >
                <Shuffle className="w-3 h-3 text-cyan-400" />
                <span>Randomize Custom</span>
              </button>
            </div>
          </div>
        </div>

        {statusNotice && (
          <div
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex flex-wrap items-center justify-between gap-2 ${
              statusNotice.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
            }`}
          >
            <span>{statusNotice.text}</span>
            {statusNotice.type === 'err' && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void fetchRealBloxdPlayer(playerQuery)}
                  className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-[11px] font-semibold text-rose-100 whitespace-nowrap"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlayerQuery('bloxd.io/player/ZayroBangladeshYT');
                    void fetchRealBloxdPlayer('ZayroBangladeshYT');
                  }}
                  className="px-2 py-1 rounded bg-[#080e12] hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
                >
                  Load ZayroBangladeshYT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlayerQuery('bloxd.io/player/Arthur');
                    void fetchRealBloxdPlayer('Arthur');
                  }}
                  className="px-2 py-1 rounded bg-[#080e12] hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 whitespace-nowrap"
                >
                  Load Arthur
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* 1. 3D SKIN VIEWER & CUSTOMIZER                                    */}
      {/* ================================================================= */}
      {activeTool === 'skin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interactive 3D Viewport */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-3 sm:p-4 space-y-3">
              <div className="relative">
                <Bloxd3DViewer
                  ref={viewerRef}
                  config={config}
                  pose={pose}
                  autoRotate={autoRotate}
                  lightingTheme={lightingTheme}
                  className="w-full h-[420px] sm:h-[460px] rounded-xl overflow-hidden border border-slate-800 bg-[#070d12]"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#080e12]/80 border border-slate-800 text-[11px] text-slate-300 pointer-events-none">
                  {config.useOfficialSkin ? 'Official Bloxd 3D Mesh · ' : 'Custom 3D Mesh · '}
                  Drag to orbit
                </div>
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                      autoRotate
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#080e12]/85 border-slate-800 text-slate-300'
                    }`}
                  >
                    {autoRotate ? 'Spin On' : 'Spin Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => viewerRef.current?.resetCamera()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#080e12]/85 border border-slate-800 hover:border-slate-700 text-slate-200 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Pose Switcher */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Pose Animation
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {POSES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPose(p.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        pose === p.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lighting + Export Bar */}
              <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {LIGHTING_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setLightingTheme(theme.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        lightingTheme === theme.id
                          ? 'bg-slate-800 text-white border border-slate-600'
                          : 'bg-[#080e12] border border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: theme.dot }}
                      />
                      <span>{theme.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Upload Skin (.PNG)</span>
                    <input
                      type="file"
                      accept="image/png,image/*"
                      onChange={handleUploadCustomSkinPng}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleExport3dGlb()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-fuchsia-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
                    title="Download rigged 3D Bloxd character (.GLB) for BloxdCut 3D Studio"
                  >
                    <Download className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>3D Model (.GLB)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport3dPng(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Render PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExport64Skin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-cyan-500/40 text-xs font-semibold text-slate-200 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    <span>64×64 Skin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCapture3dToStudio(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Send Pose to PFP</span>
                  </button>
                </div>
              </div>

              {/* BLACKOUT Movie Cast Quick-Load for 1-Click .GLB / 64x64 Skin Download */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    BLACKOUT Movie Cast Presets (Click to Preview &amp; Download .GLB / Skin)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {BLOXD_STORY_CAST_ROSTER.map((slot) => (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => {
                        setConfig({ ...slot.config, useOfficialSkin: false });
                        setWardrobeMode('custom');
                        setStatusNotice({
                          type: 'ok',
                          text: `Loaded "${slot.actorName}" — click "3D Model (.GLB)" or "64×64 Skin" to download!`,
                        });
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono border transition-colors whitespace-nowrap ${
                        config.playerName === slot.actorName
                          ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200 font-semibold'
                          : 'bg-[#080e12] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      @{slot.actorName}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Full Bloxd.io Cosmetics Wardrobe OR Legacy Custom Color Studio */}
          <div className="lg:col-span-5 rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="font-sans text-sm font-bold text-white whitespace-nowrap">
                  {wardrobeMode === 'wardrobe' ? 'Cosmetics' : 'Custom Colors'}
                </h3>
              </div>
              <div className="flex items-center p-0.5 rounded-md bg-[#080e12] border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setWardrobeMode('wardrobe');
                    if (!config.useOfficialSkin) {
                      setConfig((c) => ({ ...c, useOfficialSkin: true }));
                    }
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap ${
                    wardrobeMode === 'wardrobe'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Bloxd Items
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWardrobeMode('custom');
                    setConfig((c) => ({ ...c, useOfficialSkin: false }));
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap ${
                    wardrobeMode === 'custom'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Colors
                </button>
              </div>
            </div>

            {wardrobeMode === 'wardrobe' ? (
              <div className="space-y-3">
                <BloxdCosmeticsWardrobe
                  equippedCosmetics={equippedCosmetics}
                  equippedLabels={equippedLabels}
                  onApplyResolved={handleApplyWardrobeResolved}
                  onError={handleWardrobeError}
                  onOpenLegacyCustomizer={() => {
                    setWardrobeMode('custom');
                    setConfig((c) => ({ ...c, useOfficialSkin: false }));
                  }}
                />

                <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Add Held Weapon / Item to 3D Pose
                  </label>
                  <select
                    value={config.heldItem}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, heldItem: e.target.value as BloxdHeldItem }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                  >
                    {HELD_ITEM_OPTIONS.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <>
                {/* Outfit Preset Quick Strip */}
                <div className="flex flex-wrap gap-1.5">
                  {BLOXD_OUTFIT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyOutfitPreset(preset.id)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                        config.presetId === preset.id && !config.useOfficialSkin
                          ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-200'
                          : 'bg-[#080e12] border-slate-800 text-slate-300'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-sm"
                        style={{ backgroundColor: preset.config.accentColor }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>

                {/* Hair */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Hair Style
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {HAIR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, hairStyle: opt.id }))}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          config.hairStyle === opt.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Eyes */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Eyes & Visor
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {EYE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, eyeStyle: opt.id }))}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          config.eyeStyle === opt.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mouth */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Expression
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MOUTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, mouthStyle: opt.id }))}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          config.mouthStyle === opt.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hat, Back Gear, Held Item */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Headgear
                    </label>
                    <select
                      value={config.hat}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, hat: e.target.value as BloxdHatType }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                    >
                      {HAT_OPTIONS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Back Gear
                    </label>
                    <select
                      value={config.backGear}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, backGear: e.target.value as BloxdBackGear }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                    >
                      {BACK_GEAR_OPTIONS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Held Item
                    </label>
                    <select
                      value={config.heldItem}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, heldItem: e.target.value as BloxdHeldItem }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                    >
                      {HELD_ITEM_OPTIONS.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Color Palette Pickers */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Colors & Armor Trim
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { key: 'skinTone', label: 'Skin' },
                        { key: 'hairColor', label: 'Hair' },
                        { key: 'eyeColor', label: 'Eye Glow' },
                        { key: 'shirtColor', label: 'Hoodie' },
                        { key: 'accentColor', label: 'Accent' },
                        { key: 'pantsColor', label: 'Pants' },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 cursor-pointer hover:border-slate-700"
                      >
                        <span className="text-xs text-slate-300">{item.label}</span>
                        <input
                          type="color"
                          value={config[item.key]}
                          onChange={(e) =>
                            setConfig((c) => ({ ...c, [item.key]: e.target.value }))
                          }
                          className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. BLOXD NAMETAG MAKER                                            */}
      {/* ================================================================= */}
      {activeTool === 'nametag' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-sans text-sm font-bold text-white">Live Nametag Preview</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyNametagText()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
                >
                  {tagCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                  <span>{tagCopied ? 'Copied!' : 'Copy Tag Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!nametagCanvasRef.current) return;
                    downloadDataUrl(
                      nametagCanvasRef.current.toDataURL('image/png'),
                      `${skinSlug}_nametag.png`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
              </div>
            </div>

            <div
              className="rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center"
              style={nametagOpts.backdrop === 'transparent' ? CHECKER_BG_STYLE : undefined}
            >
              <canvas
                ref={nametagCanvasRef}
                width={760}
                height={360}
                className="w-full h-auto block"
              />
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Player Name
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={nametagOpts.playerName}
                  onChange={(e) =>
                    setNametagOpts((o) => ({ ...o, playerName: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Clan Tag
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={nametagOpts.clanTag}
                  placeholder="Optional"
                  onChange={(e) => setNametagOpts((o) => ({ ...o, clanTag: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Rank Badge
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.keys(NAMETAG_RANKS) as NametagRenderOptions['rankId'][]).map((rId) => {
                  const r = NAMETAG_RANKS[rId];
                  const active = nametagOpts.rankId === rId;
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => setNametagOpts((o) => ({ ...o, rankId: rId }))}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                        active
                          ? 'ring-2 ring-emerald-400 border-white/40'
                          : 'border-slate-800 opacity-85 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: r.bg || '#080e12',
                        color: r.fg,
                      }}
                    >
                      {r.label ? `${r.icon} ${r.label}` : 'None'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Name Color
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {NAMETAG_COLORS.map((nc) => (
                  <button
                    key={nc.id}
                    type="button"
                    onClick={() => setNametagOpts((o) => ({ ...o, nameColorMode: nc.id }))}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                      nametagOpts.nameColorMode === nc.id
                        ? 'bg-slate-800 border-emerald-500/60 text-white'
                        : 'bg-[#080e12] border-slate-800 text-slate-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/20"
                      style={{ background: nc.color }}
                    />
                    <span>{nc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Scene Background
              </label>
              <div className="flex flex-wrap gap-1.5">
                {NAMETAG_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setNametagOpts((o) => ({ ...o, backdrop: sc.id }))}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      nametagOpts.backdrop === sc.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 cursor-pointer text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={nametagOpts.showHearts}
                  onChange={(e) =>
                    setNametagOpts((o) => ({ ...o, showHearts: e.target.checked }))
                  }
                  className="accent-emerald-500"
                />
                <span>Health Hearts</span>
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 cursor-pointer text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={nametagOpts.showShadowBox}
                  onChange={(e) =>
                    setNametagOpts((o) => ({ ...o, showShadowBox: e.target.checked }))
                  }
                  className="accent-emerald-500"
                />
                <span>Nameplate Box</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Hearts</span>
                  <span className="font-mono">{nametagOpts.heartsCount}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={nametagOpts.heartsCount}
                  onChange={(e) =>
                    setNametagOpts((o) => ({ ...o, heartsCount: Number(e.target.value) }))
                  }
                  className="w-full accent-rose-500"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Tag Scale</span>
                  <span className="font-mono">{nametagOpts.fontScale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={nametagOpts.fontScale}
                  onChange={(e) =>
                    setNametagOpts((o) => ({ ...o, fontScale: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. UNIQUE BLOXD PFP MAKER (10 CUSTOM DESIGNS)                     */}
      {/* ================================================================= */}
      {activeTool === 'pfp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-sans text-sm font-bold text-white">512×512 HD PFP</h3>
                <p className="text-[11px] text-slate-400">
                  {UNIQUE_PFP_TEMPLATES.find((t) => t.id === pfpTemplate)?.name}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUse3dInPfp(false)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                    !use3dInPfp
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                      : 'bg-[#080e12] border-slate-800 text-slate-400'
                  }`}
                >
                  {config.useOfficialSkin ? 'Real Skin Art' : '2.5D Art'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!capturedImg) {
                      setActiveTool('skin');
                      setStatusNotice({
                        type: 'ok',
                        text: 'Rotate your 3D Bloxd skin and click "Send Pose to PFP".',
                      });
                      return;
                    }
                    setUse3dInPfp(true);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                    use3dInPfp && capturedImg
                      ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-300'
                      : 'bg-[#080e12] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {capturedImg ? '3D Pose' : 'Capture 3D'}
                </button>
              </div>
            </div>

            <div
              className="max-w-[380px] mx-auto rounded-xl overflow-hidden border border-slate-800 p-3 flex items-center justify-center"
              style={CHECKER_BG_STYLE}
            >
              <canvas
                ref={pfpCanvasRef}
                width={512}
                height={512}
                className="w-full aspect-square block"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!pfpCanvasRef.current) return;
                  downloadDataUrl(
                    pfpCanvasRef.current.toDataURL('image/png'),
                    `${skinSlug}_pfp_${pfpTemplate}.png`
                  );
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download HD PFP</span>
              </button>

              {studioUser && (
                <button
                  type="button"
                  disabled={savingAvatar}
                  onClick={() => void handleSetAsStudioAvatar()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#080e12] border border-cyan-500/50 hover:bg-cyan-500/15 text-cyan-300 text-xs font-bold transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{savingAvatar ? 'Saving...' : 'Use as Studio Avatar'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  10 Unique Custom PFP Designs
                </span>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {config.useOfficialSkin ? `Using ${config.playerName}'s Real Skin` : 'Live Preview'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {UNIQUE_PFP_TEMPLATES.map((tpl) => {
                  const selected = pfpTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setPfpTemplate(tpl.id);
                        setPfpAuraColor(tpl.primary);
                      }}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/50'
                          : 'bg-[#080e12] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <PfpTemplateThumbnail
                        templateId={tpl.id}
                        config={deferredConfig}
                        auraColor={tpl.primary}
                        frameShape={pfpFrame}
                        pose={pfpPose}
                        officialSkinImg={officialSkinImg}
                      />
                      <div className="mt-1.5 text-[11px] font-bold text-slate-100 truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{tpl.tag}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Frame Cutout
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'square', label: 'Square' },
                      { id: 'rounded', label: 'Card' },
                      { id: 'circle', label: 'Circle' },
                      { id: 'hex', label: 'Hexagon' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPfpFrame(f.id)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        pfpFrame === f.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e12] border border-slate-800 text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Character Pose & Zoom
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={pfpPose}
                    onChange={(e) => setPfpPose(e.target.value as BloxdPose)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                  >
                    {POSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min={0.75}
                    max={1.45}
                    step={0.05}
                    value={pfpZoom}
                    onChange={(e) => setPfpZoom(Number(e.target.value))}
                    className="flex-1 accent-emerald-500"
                  />
                  <span className="text-[11px] font-mono text-slate-400 w-9 text-right">
                    {pfpZoom.toFixed(1)}x
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Top Tag
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={pfpTopTag}
                  onChange={(e) => setPfpTopTag(e.target.value)}
                  placeholder="Optional badge"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Bottom Nameplate
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={pfpBottomName}
                  onChange={(e) => setPfpBottomName(e.target.value)}
                  placeholder="Player name"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Aura Color
                </label>
                <div className="flex items-center gap-1.5">
                  {AURA_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setPfpAuraColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`w-6 h-6 rounded-md border ${
                        pfpAuraColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={pfpAuraColor}
                    onChange={(e) => setPfpAuraColor(e.target.value)}
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4. UNIQUE BLOXD STICKER PACK (12 EXPRESSIVE DIE-CUT STICKERS)     */}
      {/* ================================================================= */}
      {activeTool === 'stickers' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#0c1419]/95 border border-emerald-950/70 p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-4 flex items-center gap-4">
              <div
                className="w-36 h-36 sm:w-40 sm:h-40 rounded-xl overflow-hidden border border-slate-800 shrink-0 p-2 flex items-center justify-center"
                style={CHECKER_BG_STYLE}
              >
                <canvas
                  ref={selectedStickerCanvasRef}
                  width={400}
                  height={400}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Selected Sticker
                </div>
                <div className="text-base font-bold text-white truncate">
                  {selectedSticker.label}
                </div>
                <p className="text-xs text-slate-400">
                  Transparent 400×400 die-cut PNG built from {config.playerName}’s skin.
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Custom Caption for {selectedSticker.label}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={14}
                      value={customCaptions[selectedSticker.id] ?? selectedSticker.defaultCaption}
                      onChange={(e) =>
                        setCustomCaptions((prev) => ({
                          ...prev,
                          [selectedSticker.id]: e.target.value,
                        }))
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 text-xs text-slate-100 focus:border-emerald-500/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCustomCaptions((prev) => {
                          const next = { ...prev };
                          delete next[selectedSticker.id];
                          return next;
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#080e12] border border-slate-800 hover:border-slate-700 text-xs text-slate-300"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Die-Cut Outline Style
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'white', label: 'White' },
                        { id: 'neon', label: 'Neon' },
                        { id: 'gold', label: 'Gold' },
                        { id: 'holo', label: 'Holo' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStickerOutline(st.id)}
                        className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          stickerOutline === st.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#080e12] border border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {capturedImg ? (
                  <button
                    type="button"
                    onClick={() => setUse3dInStickers((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      use3dInStickers
                        ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-300'
                        : 'bg-[#080e12] border-slate-800 text-slate-300'
                    }`}
                  >
                    {use3dInStickers ? 'Using Captured 3D Pose' : 'Switch to Captured 3D Pose'}
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    All 12 stickers automatically apply {config.playerName}’s skin & poses.
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopySelectedSticker()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#080e12] border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
                  >
                    {stickerCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>{stickerCopied ? 'Copied!' : 'Copy Sticker'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFullSticker(selectedSticker)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#080e12] border border-emerald-500/50 hover:bg-emerald-500/15 text-emerald-300 text-xs font-bold whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Selected</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadStickerSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>All 12 Pack Sheet PNG</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {UNIQUE_STICKER_DESIGNS.map((stk) => {
              const selected = selectedStickerId === stk.id;
              return (
                <div
                  key={stk.id}
                  onClick={() => setSelectedStickerId(stk.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedStickerId(stk.id);
                    }
                  }}
                  className={`rounded-xl p-3 border transition-all cursor-pointer ${
                    selected
                      ? 'bg-emerald-500/10 border-emerald-400 ring-1 ring-emerald-400/40'
                      : 'bg-[#0c1419]/95 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white">{stk.label}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: stk.badgeColor }}
                    />
                  </div>
                  <StickerCardCanvas
                    sticker={stk}
                    config={deferredConfig}
                    outlineStyle={stickerOutline}
                    customCaption={customCaptions[stk.id]}
                    snapshotImg={use3dInStickers ? capturedImg : null}
                    officialSkinImg={officialSkinImg}
                    onDownload={handleDownloadFullSticker}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
