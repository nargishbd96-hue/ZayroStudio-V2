import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  BookOpen,
  Box,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  FolderOpen,
  ImagePlus,
  Layers,
  Lightbulb,
  Paintbrush,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  BASE_CONFIGS,
  buildLivePreviewTextureMap,
  createStarterDemoPackInputs,
  extractZipTexturesFor3D,
  FOOD_BARREL_ITEMS,
  generateBloxdPackZip,
  grayscaleBaseToDataUrl,
  loadOfficialBloxdDefaultInputs,
  sourceToDataUrl,
  STANDALONE_BLOCKS,
  type GeneratePackResult,
  type LoadedTextureSource,
  type StandaloneBlock,
  type TintMode,
  vibrantTintToDataUrl,
} from '../lib/bloxdPackGenerator';
import { Bloxd3DPackPreview } from './Bloxd3DPackPreview';

interface BloxdPackGeneratorPanelProps {
  getEditorCanvasDataUrl?: () => string | null;
  onOpenInEditor?: (dataUrl: string, fileName: string) => void;
}

type BuilderFilter = 'all' | 'barrels' | 'bases' | 'standalone';
type StandaloneCategoryFilter = 'all' | StandaloneBlock['category'];

function loadImageFile(file: File): Promise<{ img: HTMLImageElement; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => resolve({ img, previewUrl: dataUrl });
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

function loadDataUrlImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode canvas artwork.'));
    img.src = dataUrl;
  });
}

const DebouncedColorInput: React.FC<{
  value: string;
  onCommit: (hex: string) => void;
  ariaLabel: string;
  className?: string;
}> = React.memo(({ value, onCommit, ariaLabel, className }) => {
  const [local, setLocal] = useState(value);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setLocal(next);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onCommit(next);
      timerRef.current = null;
    }, 90);
  };

  const handleFlush = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      onCommit(local);
    }
  };

  return (
    <input
      type="color"
      value={local}
      aria-label={ariaLabel}
      onChange={handleChange}
      onBlur={handleFlush}
      className={className || 'w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer shrink-0'}
    />
  );
});

const TintedSwatch: React.FC<{
  source?: LoadedTextureSource | null;
  color: string;
  isGlass?: boolean;
  tintMode?: TintMode;
  grayOnly?: boolean;
  autoGrayscale?: boolean;
  alt: string;
  className?: string;
}> = React.memo(
  ({
    source,
    color,
    isGlass = false,
    tintMode = 'full',
    grayOnly = false,
    autoGrayscale = true,
    alt,
    className,
  }) => {
    const url = useMemo(() => {
      if (!source) return '';
      return vibrantTintToDataUrl(source, color, isGlass, tintMode, grayOnly, autoGrayscale);
    }, [source, color, isGlass, tintMode, grayOnly, autoGrayscale]);

    if (!url) return null;
    return (
      <img
        src={url}
        alt={alt}
        className={className || 'w-6 h-6 rounded border border-slate-700/90 shrink-0 bg-slate-900'}
        style={{ imageRendering: 'pixelated' }}
      />
    );
  }
);

export const BloxdPackGeneratorPanel: React.FC<BloxdPackGeneratorPanelProps> = ({
  getEditorCanvasDataUrl,
  onOpenInEditor,
}) => {
  const [starterInit] = useState(() => createStarterDemoPackInputs());

  const [fallbackZip, setFallbackZip] = useState<JSZip | null>(null);
  const [fallbackZipLabel, setFallbackZipLabel] = useState<string>('');
  const [fallbackZipError, setFallbackZipError] = useState<string | null>(null);
  const [fallbackZipTextures, setFallbackZipTextures] = useState<Record<string, string>>({});
  const [show3DPreview, setShow3DPreview] = useState<boolean>(true);
  const [showPlanSheet, setShowPlanSheet] = useState<boolean>(true);

  const [barrelImages, setBarrelImages] = useState<{
    side?: { src: LoadedTextureSource; previewUrl: string; label: string };
    top?: { src: LoadedTextureSource; previewUrl: string; label: string };
    bottom?: { src: LoadedTextureSource; previewUrl: string; label: string };
  }>(() => ({
    side: {
      src: starterInit.barrelImages.side,
      previewUrl: starterInit.barrelImages.side.toDataURL('image/png'),
      label: 'Starter barrel_side',
    },
    top: {
      src: starterInit.barrelImages.top,
      previewUrl: starterInit.barrelImages.top.toDataURL('image/png'),
      label: 'Starter barrel_top',
    },
    bottom: {
      src: starterInit.barrelImages.bottom,
      previewUrl: starterInit.barrelImages.bottom.toDataURL('image/png'),
      label: 'Starter barrel_bottom',
    },
  }));

  const [foodStates, setFoodStates] = useState(() =>
    FOOD_BARREL_ITEMS.map((item) => ({ checked: true, color: item.color }))
  );
  const [keepBarrelBodyUntinted, setKeepBarrelBodyUntinted] = useState(true);
  // Default OFF so every color picker recolors any uploaded or official base freely
  const [grayOnlyTint, setGrayOnlyTint] = useState(false);
  // Default ON so every uploaded or loaded base acts as a neutral grayscale ("ধূসর") base
  const [autoGrayscaleBase, setAutoGrayscaleBase] = useState(true);

  const [baseImages, setBaseImages] = useState<
    Record<string, { src: LoadedTextureSource; previewUrl: string; label: string }>
  >(() =>
    Object.fromEntries(
      Object.entries(starterInit.baseImages).map(([id, canvas]) => [
        id,
        {
          src: canvas,
          previewUrl: canvas.toDataURL('image/png'),
          label: '16x16 Grayscale Base',
        },
      ])
    )
  );

  const [baseColorOverrides, setBaseColorOverrides] = useState<Record<string, string>>({});

  const [variantStates, setVariantStates] = useState<
    Record<string, Array<{ checked: boolean; color: string }>>
  >(() =>
    Object.fromEntries(
      BASE_CONFIGS.map((cfg) => [
        cfg.id,
        cfg.variants.map((v) => ({ checked: true, color: v.color })),
      ])
    )
  );

  const [standaloneImages, setStandaloneImages] = useState<
    Record<string, { src: LoadedTextureSource; previewUrl: string; label: string }>
  >(() =>
    Object.fromEntries(
      Object.entries(starterInit.standaloneImages).map(([file, canvas]) => [
        file,
        {
          src: canvas,
          previewUrl: canvas.toDataURL('image/png'),
          label: '16x16 Starter Face',
        },
      ])
    )
  );

  // Accordion state — keeps only 2 families expanded by default so rendering is instant & lag-free
  const [expandedFamilies, setExpandedFamilies] = useState<Record<string, boolean>>({
    planks: true,
    leaves: true,
  });

  const [activeFilter, setActiveFilter] = useState<BuilderFilter>('all');
  const [standaloneCategory, setStandaloneCategory] = useState<StandaloneCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingOfficial, setIsLoadingOfficial] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [lastResult, setLastResult] = useState<GeneratePackResult | null>(null);
  const [packName, setPackName] = useState('Zayro_Bloxd_1x1_Pack');

  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const hasEditorBridge = Boolean(getEditorCanvasDataUrl);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const loadedSourceCount = useMemo(() => {
    const barrelCount = Object.values(barrelImages).filter(Boolean).length;
    const baseCount = Object.keys(baseImages).length;
    const standaloneCount = Object.keys(standaloneImages).length;
    return barrelCount + baseCount + standaloneCount;
  }, [barrelImages, baseImages, standaloneImages]);

  const filteredBaseConfigs = useMemo(() => {
    if (!normalizedQuery) return BASE_CONFIGS;
    return BASE_CONFIGS.filter(
      (cfg) =>
        cfg.displayName.toLowerCase().includes(normalizedQuery) ||
        cfg.targetFile.toLowerCase().includes(normalizedQuery) ||
        cfg.variants.some(
          (v) =>
            v.name.toLowerCase().includes(normalizedQuery) ||
            v.file.toLowerCase().includes(normalizedQuery)
        )
    );
  }, [normalizedQuery]);

  const filteredStandaloneBlocks = useMemo(() => {
    return STANDALONE_BLOCKS.filter((blk) => {
      if (standaloneCategory !== 'all' && blk.category !== standaloneCategory) return false;
      if (!normalizedQuery) return true;
      return (
        blk.name.toLowerCase().includes(normalizedQuery) ||
        blk.file.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [standaloneCategory, normalizedQuery]);

  const rawLivePreviewTextures = useMemo(() => {
    const liveInputMap = buildLivePreviewTextureMap({
      barrelImages: {
        side: barrelImages.side?.src || null,
        top: barrelImages.top?.src || null,
        bottom: barrelImages.bottom?.src || null,
      },
      foodStates,
      keepBarrelBodyUntinted,
      grayOnlyTint,
      autoGrayscaleBase,
      baseImages: Object.fromEntries(
        Object.entries(baseImages).map(([k, v]) => [k, v.src])
      ),
      baseColorOverrides,
      variantStates,
      standaloneImages: Object.fromEntries(
        Object.entries(standaloneImages).map(([k, v]) => [k, v.src])
      ),
    });

    return {
      ...fallbackZipTextures,
      ...(lastResult?.textureMap ?? {}),
      ...liveInputMap,
    };
  }, [
    fallbackZipTextures,
    barrelImages,
    foodStates,
    keepBarrelBodyUntinted,
    grayOnlyTint,
    autoGrayscaleBase,
    baseImages,
    baseColorOverrides,
    variantStates,
    standaloneImages,
    lastResult,
  ]);
  const livePreviewTextures = useDeferredValue(rawLivePreviewTextures);

  useEffect(() => {
    if (!fallbackZip) {
      setFallbackZipTextures({});
      return;
    }
    let cancelled = false;
    void extractZipTexturesFor3D(fallbackZip)
      .then((extracted) => {
        if (!cancelled) setFallbackZipTextures(extracted);
      })
      .catch(() => {
        if (!cancelled) setFallbackZipTextures({});
      });
    return () => {
      cancelled = true;
    };
  }, [fallbackZip]);

  const handleFallbackZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFallbackZipError(null);
    setFallbackZipLabel(`Reading ${file.name}...`);
    try {
      const zip = await JSZip.loadAsync(file);
      const fileCount = Object.values(zip.files).filter((f) => !f.dir).length;
      setFallbackZip(zip);
      setFallbackZipLabel(`${file.name} (${fileCount} files connected)`);
    } catch {
      setFallbackZip(null);
      setFallbackZipTextures({});
      setFallbackZipLabel('');
      setFallbackZipError('Could not read the selected ZIP file.');
    }
  };

  const handleLoadStarterDemo = () => {
    const demo = createStarterDemoPackInputs();
    setBarrelImages({
      side: {
        src: demo.barrelImages.side,
        previewUrl: demo.barrelImages.side.toDataURL('image/png'),
        label: 'Starter barrel_side',
      },
      top: {
        src: demo.barrelImages.top,
        previewUrl: demo.barrelImages.top.toDataURL('image/png'),
        label: 'Starter barrel_top',
      },
      bottom: {
        src: demo.barrelImages.bottom,
        previewUrl: demo.barrelImages.bottom.toDataURL('image/png'),
        label: 'Starter barrel_bottom',
      },
    });

    const nextBases: Record<string, { src: LoadedTextureSource; previewUrl: string; label: string }> =
      {};
    Object.entries(demo.baseImages).forEach(([id, canvas]) => {
      nextBases[id] = {
        src: canvas,
        previewUrl: canvas.toDataURL('image/png'),
        label: '16x16 Starter Base',
      };
    });
    setBaseImages(nextBases);

    const nextStandalone: Record<
      string,
      { src: LoadedTextureSource; previewUrl: string; label: string }
    > = {};
    Object.entries(demo.standaloneImages).forEach(([file, canvas]) => {
      nextStandalone[file] = {
        src: canvas,
        previewUrl: canvas.toDataURL('image/png'),
        label: '16x16 Starter Face',
      };
    });
    setStandaloneImages(nextStandalone);
    setLastResult(null);
    setProgressLabel(`Loaded ${BASE_CONFIGS.length} starter base families + soil & workstation faces`);
  };

  const handleLoadOfficialBloxdBases = async () => {
    if (isLoadingOfficial) return;
    setIsLoadingOfficial(true);
    setProgressLabel('Loading Bloxd.io Default2 base textures...');
    try {
      const official = await loadOfficialBloxdDefaultInputs();
      setBarrelImages((prev) => ({
        ...prev,
        ...(official.barrelImages.side
          ? {
              side: {
                src: official.barrelImages.side.img,
                previewUrl: official.barrelImages.side.url,
                label: official.barrelImages.side.label,
              },
            }
          : {}),
        ...(official.barrelImages.top
          ? {
              top: {
                src: official.barrelImages.top.img,
                previewUrl: official.barrelImages.top.url,
                label: official.barrelImages.top.label,
              },
            }
          : {}),
        ...(official.barrelImages.bottom
          ? {
              bottom: {
                src: official.barrelImages.bottom.img,
                previewUrl: official.barrelImages.bottom.url,
                label: official.barrelImages.bottom.label,
              },
            }
          : {}),
      }));
      setBaseImages((prev) => {
        const next = { ...prev };
        Object.entries(official.baseImages).forEach(([id, entry]) => {
          next[id] = { src: entry.img, previewUrl: entry.url, label: entry.label };
        });
        return next;
      });
      setStandaloneImages((prev) => {
        const next = { ...prev };
        Object.entries(official.standaloneImages).forEach(([file, entry]) => {
          next[file] = { src: entry.img, previewUrl: entry.url, label: entry.label };
        });
        return next;
      });
      setLastResult(null);
      setProgressLabel('Loaded official Bloxd Default2 textures into matching base & unique slots');
    } finally {
      setIsLoadingOfficial(false);
    }
  };

  const handleClearInputs = () => {
    setBarrelImages({});
    setBaseImages({});
    setBaseColorOverrides({});
    setStandaloneImages({});
    setLastResult(null);
    setProgressPercent(0);
    setProgressLabel('');
  };

  const handleBarrelFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    part: 'side' | 'top' | 'bottom'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { img, previewUrl } = await loadImageFile(file);
    setBarrelImages((prev) => ({
      ...prev,
      [part]: { src: img, previewUrl, label: file.name },
    }));
  };

  const handleBarrelFromEditor = async (part: 'side' | 'top' | 'bottom') => {
    const dataUrl = getEditorCanvasDataUrl?.();
    if (!dataUrl) return;
    const img = await loadDataUrlImage(dataUrl);
    setBarrelImages((prev) => ({
      ...prev,
      [part]: { src: img, previewUrl: dataUrl, label: 'Editor Canvas' },
    }));
  };

  const handleBaseFile = async (e: React.ChangeEvent<HTMLInputElement>, configId: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { img, previewUrl } = await loadImageFile(file);
    setBaseImages((prev) => ({
      ...prev,
      [configId]: { src: img, previewUrl, label: file.name },
    }));
  };

  const handleBaseFromEditor = async (configId: string) => {
    const dataUrl = getEditorCanvasDataUrl?.();
    if (!dataUrl) return;
    const img = await loadDataUrlImage(dataUrl);
    setBaseImages((prev) => ({
      ...prev,
      [configId]: { src: img, previewUrl: dataUrl, label: 'Editor Canvas' },
    }));
  };

  const handleStandaloneFile = async (e: React.ChangeEvent<HTMLInputElement>, fileName: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { img, previewUrl } = await loadImageFile(file);
    setStandaloneImages((prev) => ({
      ...prev,
      [fileName]: { src: img, previewUrl, label: file.name },
    }));
  };

  const handleStandaloneFromEditor = async (fileName: string) => {
    const dataUrl = getEditorCanvasDataUrl?.();
    if (!dataUrl) return;
    const img = await loadDataUrlImage(dataUrl);
    setStandaloneImages((prev) => ({
      ...prev,
      [fileName]: { src: img, previewUrl: dataUrl, label: 'Editor Canvas' },
    }));
  };

  const handleTileClick = (dataUrl: string, fileName: string) => {
    if (onOpenInEditor) {
      onOpenInEditor(dataUrl, fileName);
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const toggleAllVariants = (configId: string, checked: boolean) => {
    const cfg = BASE_CONFIGS.find((c) => c.id === configId);
    setVariantStates((prev) => {
      const current =
        prev[configId] && prev[configId].length > 0
          ? prev[configId]
          : (cfg?.variants || []).map((v) => ({ checked: true, color: v.color }));
      return {
        ...prev,
        [configId]: current.map((v) => ({ ...v, checked })),
      };
    });
  };

  const applyColorToAllVariants = (configId: string, color: string) => {
    const cfg = BASE_CONFIGS.find((c) => c.id === configId);
    setVariantStates((prev) => {
      const current =
        prev[configId] && prev[configId].length === (cfg?.variants.length || 0)
          ? prev[configId]
          : (cfg?.variants || []).map((v) => ({ checked: true, color: v.color }));
      return {
        ...prev,
        [configId]: current.map((v) => ({ ...v, color })),
      };
    });
  };

  const toggleFamilyExpanded = (configId: string) => {
    setExpandedFamilies((prev) => ({ ...prev, [configId]: !prev[configId] }));
  };

  const setAllFamiliesExpanded = (open: boolean) => {
    setExpandedFamilies(
      Object.fromEntries(BASE_CONFIGS.map((cfg) => [cfg.id, open]))
    );
  };

  const handleGenerateAndDownload = async (triggerDownload = true) => {
    if (isGenerating) return;
    setIsGenerating(true);
    setProgressPercent(2);
    setProgressLabel('Preparing pack files...');

    try {
      const result = await generateBloxdPackZip({
        fallbackZip,
        barrelImages: {
          side: barrelImages.side?.src || null,
          top: barrelImages.top?.src || null,
          bottom: barrelImages.bottom?.src || null,
        },
        foodStates,
        keepBarrelBodyUntinted,
        grayOnlyTint,
        autoGrayscaleBase,
        baseImages: Object.fromEntries(
          Object.entries(baseImages).map(([k, v]) => [k, v.src])
        ),
        baseColorOverrides,
        variantStates,
        standaloneImages: Object.fromEntries(
          Object.entries(standaloneImages).map(([k, v]) => [k, v.src])
        ),
        onProgress: (pct, label) => {
          setProgressPercent(pct);
          setProgressLabel(label);
        },
      });

      setLastResult(result);

      if (triggerDownload && result.totalFiles > 0) {
        const cleanName = (packName.trim() || 'Zayro_Bloxd_1x1_Pack').replace(/[^a-zA-Z0-9_-]+/g, '_');
        const url = URL.createObjectURL(result.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanName}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip"
        onChange={handleFallbackZipUpload}
        className="hidden"
      />

      {/* Top Action & Fallback Strip */}
      <div className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-50">
              Bloxd.io Master 1×1 Solid Pack Builder
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Generates full Bloxd texture packs including Grass Side, Log Cut Tops, Furnace, Crafting Table, Chests & Food Barrels
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPlanSheet((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                showPlanSheet
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showPlanSheet ? 'Hide Plan Sheet' : 'Plan Sheet'}</span>
              {showPlanSheet ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShow3DPreview((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                show3DPreview
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {show3DPreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {show3DPreview ? '3D Preview On' : 'Show 3D Preview'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShow3DPreview(true);
                zipInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              title="Load any Bloxd .zip pack to inspect and test in 3D"
            >
              <Box className="w-3.5 h-3.5 text-emerald-400" />
              Test .zip in 3D
            </button>
            <button
              type="button"
              onClick={handleLoadStarterDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              16×16 Starter Bases
            </button>
            <button
              type="button"
              onClick={handleLoadOfficialBloxdBases}
              disabled={isLoadingOfficial}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-slate-200 disabled:opacity-50 transition-colors whitespace-nowrap"
              title="Load authentic Bloxd Default2 base textures"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              {isLoadingOfficial ? 'Loading Default2...' : 'Bloxd Default2 Bases'}
            </button>
            <button
              type="button"
              onClick={handleClearInputs}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Inputs
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-slate-800/80 items-center">
          {/* Official Fallback ZIP */}
          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={() => zipInputRef.current?.click()}
              className="w-full text-left px-4 py-3 rounded-lg border border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-950/70 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <FileArchive className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Official Fallback Pack (.zip)</span>
                </div>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {fallbackZipError
                    ? fallbackZipError
                    : fallbackZipLabel || 'Optional: preserves all untouched textures, items & UI'}
                </p>
              </div>
              <span className="text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
                {fallbackZip ? 'Change' : 'Select ZIP'}
              </span>
            </button>
          </div>

          {/* Pack Name + Log Option */}
          <div className="lg:col-span-4 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="pack-name-input" className="text-xs text-slate-400 whitespace-nowrap">
                Pack Name
              </label>
              <input
                id="pack-name-input"
                type="text"
                value={packName}
                onChange={(e) => setPackName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoGrayscaleBase}
                onChange={(e) => setAutoGrayscaleBase(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Auto-Grayscale Base (convert any base to neutral gray for exact tinting)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={grayOnlyTint}
                onChange={(e) => setGrayOnlyTint(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Tint gray pixels only (turn ON to preserve colored accents)</span>
            </label>
          </div>

          {/* Generate Controls */}
          <div className="lg:col-span-3 flex items-center gap-2 justify-end">
            <button
              type="button"
              disabled={isGenerating || (loadedSourceCount === 0 && !fallbackZip)}
              onClick={() => handleGenerateAndDownload(false)}
              className="px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
            >
              Build & Preview
            </button>
            <button
              type="button"
              disabled={isGenerating || (loadedSourceCount === 0 && !fallbackZip)}
              onClick={() => handleGenerateAndDownload(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export ZIP
            </button>
          </div>
        </div>

        {/* Progress & Summary */}
        {(isGenerating || progressLabel || lastResult) && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            {(isGenerating || progressPercent > 0) && (
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="text-slate-300 truncate">{progressLabel || 'Ready'}</span>
                <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                  {progressPercent}%
                </span>
              </div>
            )}
            {isGenerating && (
              <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-[width] duration-150"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            {lastResult && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span className="text-emerald-400 font-semibold">
                      {lastResult.generatedCount} textures generated
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lastResult.fallbackPreservedCount} official preserved</span>
                    <span aria-hidden="true">·</span>
                    <span>{lastResult.totalFiles} total files in ZIP</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {onOpenInEditor
                      ? 'Click any tile below to edit in Pixel Studio'
                      : 'Click any tile below to download individual PNG'}
                  </span>
                </div>

                {lastResult.previewEntries.length > 0 && (
                  <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-12 gap-2 max-h-44 overflow-y-auto pr-1">
                    {lastResult.previewEntries.map((entry) => (
                      <button
                        key={entry.path}
                        type="button"
                        onClick={() => entry.dataUrl && handleTileClick(entry.dataUrl, entry.fileName)}
                        title={
                          onOpenInEditor
                            ? `Edit ${entry.fileName} in Pixel Studio`
                            : `Download ${entry.fileName}`
                        }
                        className="group p-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-emerald-500/60 flex flex-col items-center gap-1 transition-colors"
                      >
                        {entry.dataUrl && (
                          <img
                            src={entry.dataUrl}
                            alt={entry.fileName}
                            className="w-9 h-9 object-contain"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        <span className="text-[10px] font-mono text-slate-400 group-hover:text-slate-100 truncate w-full text-center">
                          {entry.fileName.replace('.png', '')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Plan Sheet & Step-by-Step Guide */}
      {showPlanSheet && (
        <section className="bg-[#0c1419]/95 border border-cyan-500/35 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div>
              <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
                <BookOpen className="w-4 h-4" />
                <span>Full Plan Sheet &amp; Usage Guide</span>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-50 mt-0.5">
                How to Build a Bloxd.io Texture Pack in 5 Steps
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Follow this checklist from base textures to importing your final .zip directly into Bloxd.io.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPlanSheet(false)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-600 text-xs font-medium text-slate-300 whitespace-nowrap"
            >
              Collapse Guide
            </button>
          </div>

          {/* 5-Step Workflow Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              {
                step: '01',
                title: 'Load Base Textures',
                body: 'Click "16×16 Starter Bases" for crisp solid starter blocks, "Bloxd Default2 Bases" for official textures, or upload your own base PNGs inside any block section.',
              },
              {
                step: '02',
                title: 'Attach Fallback ZIP',
                body: 'Optional but recommended: upload an official Bloxd texture pack .zip in "Official Fallback Pack". Every block you do not customize stays untouched and glitch-free.',
              },
              {
                step: '03',
                title: 'Choose Colors & Rules',
                body: 'Pick colors per family or Food Barrel. Keep "Tint gray pixels only" ON so brown wood, bark, and iron details keep their natural look instead of getting washed out.',
              },
              {
                step: '04',
                title: 'Check Live 3D Preview',
                body: 'Rotate blocks inside the 3D Preview viewport to verify Grass Side, Log Cut Top, Furnace, Crafting Table, and Chests before exporting. Use Search to edit any single block.',
              },
              {
                step: '05',
                title: 'Export & Upload to Bloxd',
                body: 'Set your Pack Name, click "Build & Preview" to inspect generated tiles, then click "Export ZIP". In Bloxd.io, open Settings → Texture Packs → Upload your .zip file.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-3.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1.5"
              >
                <div className="text-[11px] font-mono font-bold text-emerald-400">
                  Step {item.step}
                </div>
                <div className="text-xs font-bold text-slate-100">{item.title}</div>
                <p className="text-[11px] leading-relaxed text-slate-400">{item.body}</p>
              </div>
            ))}
          </div>

          {/* Controls Cheat-Sheet & Troubleshooting */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>Important Controls &amp; Best Settings</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-2 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-100">Auto-Grayscale Base (ON by default):</strong> Any PNG you upload (even colored Bloxd Default2 leaves or wood) automatically converts to a neutral gray base so every single color picker works accurately.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-100">Unified Leaves Family:</strong> Standard, Autumn, Fruity, and Pine Cone leaves all generate together from one single grayscale leaf base.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-100">Keep Side &amp; Bottom Natural Wood (Keep ON):</strong> Food Barrels tint only the fruit layer on the top face so the wooden barrel body stays realistic.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-100">Verified Official Names:</strong> Every texture filename is matched directly against the official Bloxd.io texture pack repository (387 verified files).
                  </span>
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Quick Troubleshooting &amp; Bloxd.io Install</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1.5 pr-3 font-semibold">Problem</th>
                      <th className="py-1.5 font-semibold">Quick Fix</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300 divide-y divide-slate-800/70">
                    <tr>
                      <td className="py-1.5 pr-3 text-slate-200 font-medium">Wood or rims changed color</td>
                      <td className="py-1.5">Turn ON &ldquo;Tint gray pixels only&rdquo; and &ldquo;Keep Side &amp; Bottom Natural Wood&rdquo;.</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 text-slate-200 font-medium">Some blocks look missing</td>
                      <td className="py-1.5">Attach an official Bloxd Default2 pack as your Fallback .zip before exporting.</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 text-slate-200 font-medium">Export ZIP button is disabled</td>
                      <td className="py-1.5">Load at least one base set (&ldquo;16×16 Starter Bases&rdquo;) or upload a .zip file first.</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 text-slate-200 font-medium">Want to edit 1 custom tile</td>
                      <td className="py-1.5">Click any generated tile after &ldquo;Build &amp; Preview&rdquo; to edit in Texture Maker or download PNG.</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 text-slate-200 font-medium">How to test any .zip fast</td>
                      <td className="py-1.5">Click &ldquo;Test .zip in 3D&rdquo; in the top bar — it loads instantly in the 3D viewer.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                <strong className="text-emerald-300">Install in Bloxd.io:</strong> Open Bloxd.io → click Gear (Settings) → Texture Packs → Upload Pack → select your exported <span className="font-mono text-slate-200">.zip</span> → Enable!
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Live 3D Block & World Showcase Tester */}
      {show3DPreview && (
        <Bloxd3DPackPreview
          textureMap={livePreviewTextures}
          hasCustomTextures={loadedSourceCount > 0 || Boolean(fallbackZip) || Boolean(lastResult)}
        />
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
          {(
            [
              { id: 'all', label: 'All Sections' },
              { id: 'barrels', label: `Food Barrels (${FOOD_BARREL_ITEMS.length})` },
              { id: 'bases', label: `Base Families (${BASE_CONFIGS.length})` },
              { id: 'standalone', label: `Multi-Face & Unique (${STANDALONE_BLOCKS.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeFilter === tab.id
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search furnace, grass_side, pine..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* 1. Food Barrels Triple Base */}
      {(activeFilter === 'all' || activeFilter === 'barrels') && (
        <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div>
              <h4 className="text-sm font-bold text-slate-100">
                01. Food Barrels Triple Base
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Fruit color applies to Barrel Top content only — wooden Barrel Side &amp; Bottom remain natural wood
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepBarrelBodyUntinted}
                  onChange={(e) => setKeepBarrelBodyUntinted(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Keep Side &amp; Bottom Natural Wood</span>
              </label>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {FOOD_BARREL_ITEMS.length} fruit barrels
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                { key: 'side', title: 'Barrel Side (Natural Wood & Hoops)' },
                { key: 'top', title: 'Barrel Top (Fruit Center Tinted)' },
                { key: 'bottom', title: 'Barrel Bottom (Natural Wood)' },
              ] as const
            ).map((part) => {
              const loaded = barrelImages[part.key];
              return (
                <div
                  key={part.key}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">{part.title}</span>
                    {loaded && (
                      <img
                        src={loaded.previewUrl}
                        alt={part.title}
                        className="w-7 h-7 rounded border border-slate-700 shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer whitespace-nowrap">
                      <Upload className="w-3 h-3 text-emerald-400" />
                      <span>{loaded ? 'Replace PNG' : 'Upload PNG'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        onChange={(e) => handleBarrelFile(e, part.key)}
                        className="hidden"
                      />
                    </label>
                    {hasEditorBridge && (
                      <button
                        type="button"
                        onClick={() => handleBarrelFromEditor(part.key)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-300 whitespace-nowrap"
                        title="Use current artwork from Pixel Editor"
                      >
                        <Paintbrush className="w-3 h-3 text-emerald-400" />
                        Editor
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {FOOD_BARREL_ITEMS.map((item, idx) => {
              const st = foodStates[idx] || { checked: true, color: item.color };
              return (
                <div
                  key={item.prefix}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800/80 text-xs"
                >
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.checked}
                      onChange={(e) =>
                        setFoodStates((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, checked: e.target.checked } : row
                          )
                        )
                      }
                      className="accent-emerald-500"
                    />
                    <span className="text-slate-200 truncate">{item.name}</span>
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <TintedSwatch
                      source={barrelImages.top?.src || barrelImages.side?.src}
                      color={st.color}
                      tintMode={keepBarrelBodyUntinted ? 'barrel-top' : 'full'}
                      grayOnly={grayOnlyTint}
                      autoGrayscale={false}
                      alt={`${item.name} top preview`}
                    />
                    <DebouncedColorInput
                      value={st.color}
                      ariaLabel={`${item.name} color`}
                      onCommit={(nextColor) =>
                        setFoodStates((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, color: nextColor } : row
                          )
                        )
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Neutral Grayscale Base Color Families (Collapsible for zero lag) */}
      {(activeFilter === 'all' || activeFilter === 'bases') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="text-xs text-slate-400">
              Click any family header to expand variants &amp; pick custom colors (all bases auto-convert to neutral gray when enabled)
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAllFamiliesExpanded(true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-[11px] font-medium text-slate-300"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => setAllFamiliesExpanded(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-[11px] font-medium text-slate-300"
              >
                Collapse All
              </button>
            </div>
          </div>

          {filteredBaseConfigs.map((cfg, cfgIdx) => {
            const loaded = baseImages[cfg.id];
            const states =
              variantStates[cfg.id] && variantStates[cfg.id].length === cfg.variants.length
                ? variantStates[cfg.id]
                : cfg.variants.map((v) => ({ checked: true, color: v.color }));
            const enabledCount = states.filter((s) => s.checked).length;
            const isSpecialPreserve = cfg.tintMode === 'ore-veins' || cfg.tintMode === 'grass-side';
            const effectiveAutoGray = autoGrayscaleBase && !isSpecialPreserve;
            const isOpen = Boolean(normalizedQuery) || Boolean(expandedFamilies[cfg.id]);
            const basePreviewUrl = loaded
              ? effectiveAutoGray
                ? grayscaleBaseToDataUrl(loaded.src) || loaded.previewUrl
                : loaded.previewUrl || sourceToDataUrl(loaded.src)
              : '';

            return (
              <div
                key={cfg.id}
                className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleFamilyExpanded(cfg.id)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 group"
                  >
                    {loaded && basePreviewUrl ? (
                      <img
                        src={basePreviewUrl}
                        alt={cfg.displayName}
                        className="w-10 h-10 rounded-lg border border-emerald-500/40 shrink-0 bg-slate-900"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                        <Layers className="w-4 h-4 text-slate-600" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-100 group-hover:text-emerald-300 transition-colors flex items-center gap-1.5 truncate">
                        <span>
                          {String(cfgIdx + 2).padStart(2, '0')}. {cfg.displayName}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                      </h4>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                        <span className="truncate">{cfg.baseHint}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                          {enabledCount}/{cfg.variants.length}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {loaded && (
                      <div
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300"
                        title="Tint all variants in this family with one color"
                      >
                        <span>Tint All</span>
                        <DebouncedColorInput
                          value={baseColorOverrides[cfg.id] || states[0]?.color || '#ffffff'}
                          ariaLabel={`Tint all ${cfg.displayName}`}
                          className="w-5 h-5 rounded bg-transparent border border-slate-700 cursor-pointer"
                          onCommit={(nextColor) => {
                            setBaseColorOverrides((prev) => ({
                              ...prev,
                              [cfg.id]: nextColor,
                            }));
                            applyColorToAllVariants(cfg.id, nextColor);
                          }}
                        />
                      </div>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{loaded ? 'Change Base' : 'Upload Base'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        onChange={(e) => handleBaseFile(e, cfg.id)}
                        className="hidden"
                      />
                    </label>
                    {hasEditorBridge && (
                      <button
                        type="button"
                        onClick={() => handleBaseFromEditor(cfg.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 whitespace-nowrap"
                      >
                        <Paintbrush className="w-3.5 h-3.5 text-emerald-400" />
                        Editor
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleAllVariants(cfg.id, enabledCount < cfg.variants.length)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      {enabledCount < cfg.variants.length ? 'All' : 'None'}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-72 overflow-y-auto pr-1">
                    {cfg.variants.map((v, vIdx) => {
                      const st = states[vIdx] || { checked: true, color: v.color };
                      return (
                        <div
                          key={v.file}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800/80 text-xs"
                        >
                          <label
                            className="flex items-center gap-2 min-w-0 cursor-pointer"
                            title={v.file}
                          >
                            <input
                              type="checkbox"
                              checked={st.checked}
                              onChange={(e) =>
                                setVariantStates((prev) => {
                                  const current =
                                    prev[cfg.id] && prev[cfg.id].length === cfg.variants.length
                                      ? prev[cfg.id]
                                      : cfg.variants.map((item) => ({
                                          checked: true,
                                          color: item.color,
                                        }));
                                  return {
                                    ...prev,
                                    [cfg.id]: current.map((row, idx) =>
                                      idx === vIdx ? { ...row, checked: e.target.checked } : row
                                    ),
                                  };
                                })
                              }
                              className="accent-emerald-500"
                            />
                            <span className="text-slate-200 truncate">{v.name}</span>
                          </label>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <TintedSwatch
                              source={loaded?.src}
                              color={st.color}
                              isGlass={!!cfg.isGlass}
                              tintMode={cfg.tintMode || 'full'}
                              grayOnly={grayOnlyTint}
                              autoGrayscale={effectiveAutoGray}
                              alt={`${v.name} preview`}
                            />
                            <DebouncedColorInput
                              value={st.color}
                              ariaLabel={`${v.name} color`}
                              onCommit={(nextColor) =>
                                setVariantStates((prev) => {
                                  const current =
                                    prev[cfg.id] && prev[cfg.id].length === cfg.variants.length
                                      ? prev[cfg.id]
                                      : cfg.variants.map((item) => ({
                                          checked: true,
                                          color: item.color,
                                        }));
                                  return {
                                    ...prev,
                                    [cfg.id]: current.map((row, idx) =>
                                      idx === vIdx ? { ...row, color: nextColor } : row
                                    ),
                                  };
                                })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* 3. Standalone Multi-Face & Unique Blocks */}
      {(activeFilter === 'all' || activeFilter === 'standalone') && (
        <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div>
              <h4 className="text-sm font-bold text-slate-100">
                Standalone & Multi-Face Blocks
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Dedicated slots for unique-pattern textures (Dirt, Coarse Dirt, Farmland / Tilled Soil, Podzol, Bread, Mossy/Cracked Bricks, Ice) and multi-face Furnace, Crafting Table &amp; Chests
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'workstations', label: 'Furnace & Crafting' },
                  { id: 'chests', label: 'Chests' },
                  { id: 'utility', label: 'Utility' },
                  { id: 'nature', label: 'Nature' },
                  { id: 'building', label: 'Building' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setStandaloneCategory(cat.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    standaloneCategory === cat.id
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredStandaloneBlocks.map((blk) => {
              const loaded = standaloneImages[blk.file];
              return (
                <div
                  key={blk.file}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {blk.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {blk.file}
                      </div>
                    </div>
                    {loaded && (
                      <img
                        src={loaded.previewUrl}
                        alt={blk.name}
                        className="w-8 h-8 rounded border border-emerald-500/40 shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer whitespace-nowrap">
                      <FolderOpen className="w-3 h-3 text-emerald-400" />
                      <span>{loaded ? 'Replace' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        onChange={(e) => handleStandaloneFile(e, blk.file)}
                        className="hidden"
                      />
                    </label>
                    {hasEditorBridge && (
                      <button
                        type="button"
                        onClick={() => handleStandaloneFromEditor(blk.file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-300 whitespace-nowrap"
                        title="Use current Pixel Editor canvas"
                      >
                        <Paintbrush className="w-3 h-3 text-emerald-400" />
                        Editor
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
