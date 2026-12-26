import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  FolderUp,
  ImagePlus,
  Layers,
  Loader2,
  Trash2,
} from 'lucide-react';
import { BatchGlbPreviewModal } from './BatchGlbPreviewModal';
import {
  BatchConvertedItem,
  BatchConvertOptions,
  convertPngFileToBloxdGlb,
  downloadModelsZip,
  triggerBinaryDownload,
} from '../lib/bloxdBatchGlb';
import {
  BloxdModelType,
  downloadTexturedModelsZip,
  runTexturedGlbBatch,
  TexturedBatchReport,
  TexturedGlbOptions,
} from '../lib/bloxdTexturedGlb';
import { formatBytes } from '../lib/imageToVoxelGlb';

type BatchEngine = 'textured-script' | 'quantized-pbr';
type ReportTab = 'exported' | 'fallbacks' | 'missing';

const DEFAULT_QUANTIZED_OPTIONS: BatchConvertOptions = {
  maxMaterials: 7,
  maxResolution: 32,
  thickness: 1,
  alphaThreshold: 128,
  rotYDeg: 45,
  rotZDeg: 15,
  roughness: 0.85,
  metalness: 0.05,
};

const DEFAULT_TEXTURED_OPTIONS: TexturedGlbOptions = {
  maxRimRes: 128,
  alphaThreshold: 128,
  thickness: 0.0625,
  customModelType: 'extrude',
  useAllowlist: true,
};

const MODEL_TYPE_OPTIONS: Array<{ value: BloxdModelType; label: string }> = [
  { value: 'extrude', label: 'Extrude (Item / Gun / Food)' },
  { value: 'torch_wall', label: 'Torch Wall (22.5° Tilt)' },
  { value: 'cross', label: 'Cross (Plant / Mushroom / Spike)' },
  { value: 'bed', label: 'Bed Box (1 × 0.5625 × 1)' },
  { value: 'door', label: 'Door Panel (1 × 1 × 0.1875)' },
  { value: 'trapdoor', label: 'Trapdoor (1 × 0.1875 × 1)' },
  { value: 'table', label: 'Table (1 × 0.75 × 1)' },
  { value: 'box', label: 'Full Cube (1 × 1 × 1)' },
];

async function extractPngFilesFromInput(incoming: File[]): Promise<File[]> {
  const result: File[] = [];
  for (const file of incoming) {
    if (/\.zip$/i.test(file.name)) {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter(
        (entry) => !entry.dir && entry.name.toLowerCase().endsWith('.png')
      );
      for (const entry of entries) {
        const blob = await entry.async('blob');
        const baseName = entry.name.split('/').pop() || entry.name;
        result.push(new File([blob], baseName, { type: 'image/png' }));
      }
    } else if (/\.png$/i.test(file.name) || file.type === 'image/png') {
      result.push(file);
    }
  }
  return result;
}

export const BatchVoxelGlbPanel: React.FC = () => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [engine, setEngine] = useState<BatchEngine>('textured-script');
  const [texturedOpts, setTexturedOpts] = useState<TexturedGlbOptions>(DEFAULT_TEXTURED_OPTIONS);
  const [quantOpts, setQuantOpts] = useState<BatchConvertOptions>(DEFAULT_QUANTIZED_OPTIONS);

  const [filesQueue, setFilesQueue] = useState<File[]>([]);
  const [texturedReport, setTexturedReport] = useState<TexturedBatchReport | null>(null);
  const [reportTab, setReportTab] = useState<ReportTab>('exported');
  const [quantItems, setQuantItems] = useState<BatchConvertedItem[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; label: string } | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    fileName: string;
    glbBytes: Uint8Array;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    const el = folderInputRef.current;
    if (!el) return;
    el.setAttribute('webkitdirectory', '');
    el.setAttribute('directory', '');
  }, []);

  const runConversion = async (
    rawFiles: File[],
    targetEngine: BatchEngine,
    tOpts: TexturedGlbOptions,
    qOpts: BatchConvertOptions
  ) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsConverting(true);
    setProgress({ current: 0, total: 1, label: 'Reading PNG files...' });

    try {
      const pngFiles = await extractPngFilesFromInput(rawFiles);
      if (pngFiles.length === 0) {
        setErrorMsg('No .png files found. Upload .png files, a textures folder, or a .zip pack.');
        setIsConverting(false);
        setProgress(null);
        return;
      }

      setFilesQueue(pngFiles);

      if (targetEngine === 'textured-script') {
        const report = await runTexturedGlbBatch(pngFiles, tOpts, (cur, total, label) => {
          setProgress({ current: cur, total, label });
        });
        setTexturedReport(report);
        setReportTab('exported');
        setNoticeMsg(
          tOpts.useAllowlist
            ? `Exported ${report.exportedCount} / ${report.totalAllowlist} allowlist .glb models (${report.fallbacks.length} fallbacks, ${report.missing.length} missing).`
            : `Exported ${report.exportedCount} crisp textured .glb models (1 PBR material, NEAREST, no COLOR_0).`
        );
      } else {
        const usedPaths = new Set<string>();
        const results: BatchConvertedItem[] = [];
        for (let i = 0; i < pngFiles.length; i++) {
          const file = pngFiles[i];
          setProgress({ current: i + 1, total: pngFiles.length, label: file.name });
          try {
            results.push(await convertPngFileToBloxdGlb(file, qOpts, usedPaths));
          } catch (err) {
            results.push({
              id: `err_${i}_${file.name}`,
              sourceName: file.name,
              zipPath: file.name,
              outputFileName: file.name.replace(/\.png$/i, '.glb'),
              sourceWidth: 0,
              sourceHeight: 0,
              gridWidth: 0,
              gridHeight: 0,
              voxelCount: 0,
              triangleCount: 0,
              materialCount: 0,
              paletteHex: [],
              glbBytes: new Uint8Array(0),
              previewDataUrl: '',
              hasColor0: false,
              error: err instanceof Error ? err.message : 'Failed to convert PNG.',
            });
          }
          if (i % 4 === 3) await new Promise((r) => window.setTimeout(r, 0));
        }
        setQuantItems(results);
        const okCount = results.filter((r) => !r.error).length;
        setNoticeMsg(
          `Converted ${okCount} PNGs to quantized .GLB (max ${qOpts.maxMaterials} PBR mats, Y=${qOpts.rotYDeg}° Z=${qOpts.rotZDeg}°).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch conversion failed.');
    } finally {
      setIsConverting(false);
      setProgress(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      void runConversion(dropped, engine, texturedOpts, quantOpts);
    }
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    setErrorMsg(null);
    try {
      if (engine === 'textured-script' && texturedReport) {
        const size = await downloadTexturedModelsZip(texturedReport.items, 'models.zip');
        setNoticeMsg(`Downloaded models.zip (${texturedReport.exportedCount} .glb · ${formatBytes(size)}).`);
      } else {
        const size = await downloadModelsZip(quantItems);
        const count = quantItems.filter((i) => !i.error).length;
        setNoticeMsg(`Downloaded models.zip (${count} .glb · ${formatBytes(size)}).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create models.zip.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleClear = () => {
    setFilesQueue([]);
    setTexturedReport(null);
    setQuantItems([]);
    setErrorMsg(null);
    setNoticeMsg(null);
  };

  const validTexturedItems = texturedReport?.items.filter((i) => !i.error && i.glbBytes.byteLength > 0) || [];
  const validQuantItems = quantItems.filter((i) => !i.error && i.glbBytes.byteLength > 0);
  const readyCount = engine === 'textured-script' ? validTexturedItems.length : validQuantItems.length;
  const totalBytes =
    engine === 'textured-script'
      ? validTexturedItems.reduce((s, i) => s + i.glbBytes.byteLength, 0)
      : validQuantItems.reduce((s, i) => s + i.glbBytes.byteLength, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Sidebar */}
      <aside className="lg:col-span-4 bg-[#10151f] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Archive className="w-4 h-4 text-[#00e5ff]" />
            <span>Batch PNG / Folder / ZIP → .GLB</span>
          </h3>

          {/* Engine Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0b0f17] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setEngine('textured-script')}
              className={`h-8 rounded-md text-[11px] font-semibold transition-colors ${
                engine === 'textured-script'
                  ? 'bg-[#00e5ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Textured Pack (1 Mat)
            </button>
            <button
              type="button"
              onClick={() => setEngine('quantized-pbr')}
              className={`h-8 rounded-md text-[11px] font-semibold transition-colors ${
                engine === 'quantized-pbr'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Quantized (≤7 Mats)
            </button>
          </div>
        </div>

        {/* Upload Zone: PNGs, Folder, or .ZIP */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed p-3.5 space-y-2.5 transition-colors ${
            isDragging ? 'border-[#00e5ff] bg-[#00e5ff]/10' : 'border-slate-700 bg-[#0b0f17]'
          }`}
        >
          <p className="text-[11px] text-slate-300 text-center">
            Drop .png files, a textures folder, or a texture-pack .zip
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <label className="h-9 px-2 rounded-lg bg-[#141c28] hover:bg-[#1c2838] border border-white/[0.08] text-[11px] font-medium text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap">
              <ImagePlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>PNGs</span>
              <input
                type="file"
                accept=".png,image/png"
                multiple
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (list.length > 0) void runConversion(list, engine, texturedOpts, quantOpts);
                }}
              />
            </label>

            <label className="h-9 px-2 rounded-lg bg-[#141c28] hover:bg-[#1c2838] border border-white/[0.08] text-[11px] font-medium text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap">
              <FolderUp className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
              <span>Folder</span>
              <input
                ref={folderInputRef}
                type="file"
                accept=".png,image/png"
                multiple
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (list.length > 0) void runConversion(list, engine, texturedOpts, quantOpts);
                }}
              />
            </label>

            <label className="h-9 px-2 rounded-lg bg-[#141c28] hover:bg-[#1c2838] border border-white/[0.08] text-[11px] font-medium text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap">
              <FileArchive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>.ZIP</span>
              <input
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (list.length > 0) void runConversion(list, engine, texturedOpts, quantOpts);
                }}
              />
            </label>
          </div>
        </div>

        {/* Engine-Specific Settings */}
        {engine === 'textured-script' ? (
          <div className="space-y-3 pt-2 border-t border-white/[0.06]">
            <label className="flex items-start gap-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.06] p-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={texturedOpts.useAllowlist}
                onChange={(e) =>
                  setTexturedOpts((o) => ({ ...o, useAllowlist: e.target.checked }))
                }
                className="accent-[#00e5ff] w-3.5 h-3.5 mt-0.5 shrink-0"
              />
              <div className="text-[11px] leading-snug">
                <div className="font-semibold text-slate-100">
                  Bloxd Allowlist Mode (424 Exact Models)
                </div>
                <div className="text-slate-400 mt-0.5">
                  Sections 2–19: food, plants, torches, doors, beds, boats, buckets, gliders &amp;
                  guns with automatic fallback matching.
                </div>
              </div>
            </label>

            {!texturedOpts.useAllowlist && (
              <div className="space-y-1">
                <label className="block text-[11px] text-slate-300 font-medium">
                  3D Mesh Shape (Any-PNG Mode)
                </label>
                <select
                  value={texturedOpts.customModelType}
                  onChange={(e) =>
                    setTexturedOpts((o) => ({
                      ...o,
                      customModelType: e.target.value as BloxdModelType,
                    }))
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-100 focus:outline-none focus:border-[#00e5ff]"
                >
                  {MODEL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">MAX_RIM_RES</span>
                  <span className="font-mono tabular-nums text-[#99f6ff]">
                    {texturedOpts.maxRimRes}px
                  </span>
                </div>
                <select
                  value={texturedOpts.maxRimRes}
                  onChange={(e) =>
                    setTexturedOpts((o) => ({ ...o, maxRimRes: Number(e.target.value) }))
                  }
                  className="w-full h-8 px-2 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-100 focus:outline-none focus:border-[#00e5ff]"
                >
                  <option value={32}>32 px</option>
                  <option value={64}>64 px</option>
                  <option value={128}>128 px (Default)</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">Thickness</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {texturedOpts.thickness}
                  </span>
                </div>
                <input
                  type="number"
                  step={0.015625}
                  min={0.015625}
                  max={0.25}
                  value={texturedOpts.thickness}
                  onChange={(e) =>
                    setTexturedOpts((o) => ({
                      ...o,
                      thickness: Math.max(0.015625, Number(e.target.value) || 0.0625),
                    }))
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#00e5ff]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">ALPHA_THRESHOLD</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {texturedOpts.alphaThreshold}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={250}
                step={1}
                value={texturedOpts.alphaThreshold}
                onChange={(e) =>
                  setTexturedOpts((o) => ({ ...o, alphaThreshold: Number(e.target.value) }))
                }
                className="w-full accent-[#00e5ff]"
              />
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Embeds original full-res PNG with NEAREST filter, CLAMP_TO_EDGE, alphaMode MASK,
              doubleSided material, exposed 3D side rim, and zero COLOR_0 attributes.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pt-2 border-t border-white/[0.06]">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">
                  Max PBR Materials (Bloxd Limit ≤ 8)
                </span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {quantOpts.maxMaterials}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                step={1}
                value={quantOpts.maxMaterials}
                onChange={(e) =>
                  setQuantOpts((o) => ({ ...o, maxMaterials: Math.min(7, Number(e.target.value)) }))
                }
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[11px] text-slate-300 block">Grip Rot Y (°)</span>
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={quantOpts.rotYDeg}
                  onChange={(e) =>
                    setQuantOpts((o) => ({ ...o, rotYDeg: Number(e.target.value) || 0 }))
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-slate-300 block">Grip Rot Z (°)</span>
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={quantOpts.rotZDeg}
                  onChange={(e) =>
                    setQuantOpts((o) => ({ ...o, rotZDeg: Number(e.target.value) || 0 }))
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[11px] text-slate-300 block">Max Size</span>
                <select
                  value={quantOpts.maxResolution}
                  onChange={(e) =>
                    setQuantOpts((o) => ({ ...o, maxResolution: Number(e.target.value) }))
                  }
                  className="w-full h-8 px-2 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-100"
                >
                  <option value={16}>16 × 16</option>
                  <option value={24}>24 × 24</option>
                  <option value={32}>32 × 32</option>
                  <option value={48}>48 × 48</option>
                  <option value={64}>64 × 64</option>
                </select>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-slate-300 block">
                  Thickness ({quantOpts.thickness})
                </span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={quantOpts.thickness}
                  onChange={(e) =>
                    setQuantOpts((o) => ({ ...o, thickness: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-400 mt-1.5"
                />
              </div>
            </div>
          </div>
        )}

        {filesQueue.length > 0 && (
          <button
            type="button"
            disabled={isConverting}
            onClick={() => void runConversion(filesQueue, engine, texturedOpts, quantOpts)}
            className="w-full h-8 rounded-lg bg-[#162130] hover:bg-[#1e2d40] border border-white/[0.08] text-xs font-medium text-[#00e5ff] disabled:opacity-50"
          >
            Re-run on {filesQueue.length} loaded PNGs
          </button>
        )}

        {/* Export Controls */}
        <div className="mt-auto pt-3 border-t border-white/[0.06] space-y-2">
          <button
            type="button"
            disabled={isConverting || isZipping || readyCount === 0}
            onClick={() => void handleDownloadZip()}
            className="w-full h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isZipping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {isZipping
                ? 'Packaging models.zip...'
                : readyCount > 0
                  ? `Download models.zip (${readyCount} .GLB)`
                  : 'Download models.zip'}
            </span>
          </button>

          {(texturedReport || quantItems.length > 0) && (
            <button
              type="button"
              onClick={handleClear}
              className="w-full h-8 rounded-lg bg-transparent hover:bg-white/[0.05] border border-white/[0.08] text-[11px] font-medium text-slate-400 hover:text-slate-200 inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Queue</span>
            </button>
          )}

          {errorMsg && <p className="text-xs text-rose-400 leading-snug">{errorMsg}</p>}
          {noticeMsg && (
            <p className="text-xs text-emerald-300 flex items-start gap-1.5 leading-snug">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{noticeMsg}</span>
            </p>
          )}
        </div>
      </aside>

      {/* Right Column: Live Output & Diagnostics */}
      <section className="lg:col-span-8 bg-[#0c1118] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col min-h-[480px] max-h-[720px]">
        <div className="h-11 px-4 bg-[#121824] border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-mono tabular-nums text-slate-300 truncate">
            {isConverting && progress
              ? `Building ${progress.current}/${progress.total}: ${progress.label}`
              : engine === 'textured-script' && texturedReport
                ? `${texturedReport.exportedCount} / ${texturedReport.totalAllowlist} exported · ${formatBytes(totalBytes)} · NEAREST PNG (1 Mat)`
                : engine === 'quantized-pbr' && validQuantItems.length > 0
                  ? `${validQuantItems.length} .GLB ready · ${formatBytes(totalBytes)} · Y=${quantOpts.rotYDeg}° Z=${quantOpts.rotZDeg}° · No COLOR_0`
                  : 'Ready · Upload textures folder, PNGs, or a .zip pack'}
          </div>

          {engine === 'textured-script' && texturedReport && (
            <div className="inline-flex rounded-md bg-[#0b0f17] p-0.5 border border-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => setReportTab('exported')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                  reportTab === 'exported' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                Exported ({texturedReport.exportedCount})
              </button>
              {texturedOpts.useAllowlist && (
                <>
                  <button
                    type="button"
                    onClick={() => setReportTab('fallbacks')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      reportTab === 'fallbacks' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Fallbacks ({texturedReport.fallbacks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportTab('missing')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      reportTab === 'missing' ? 'bg-rose-400 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Missing ({texturedReport.missing.length})
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {isConverting && progress ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3">
            <Loader2 className="w-7 h-7 text-[#00e5ff] animate-spin" />
            <p className="text-sm font-medium text-slate-100">
              Packing Binary glTF 2.0 (.GLB) models...
            </p>
            <div className="w-64 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#00e5ff] transition-all"
                style={{
                  width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {progress.current} / {progress.total} · {progress.label}
            </p>
          </div>
        ) : engine === 'textured-script' ? (
          !texturedReport ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#141c28] border border-white/[0.08] flex items-center justify-center text-[#00e5ff]">
                <FolderUp className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="text-sm font-semibold text-slate-100">
                  Upload your Bloxd textures folder, PNGs, or pack .zip
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Matches all 424 exact .glb filenames (Sections 2–19) with extrude, cross,
                  torch_wall (22.5° tilt), bed, door, trapdoor, table, and box geometry—embedding
                  your crisp full-resolution PNG with NEAREST filtering and 3D outer side rim.
                </p>
              </div>
            </div>
          ) : reportTab === 'exported' ? (
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {texturedReport.items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No matching PNG filenames found for the Bloxd Allowlist. Switch off Allowlist
                  Mode on the left to convert any custom PNGs.
                </div>
              ) : (
                texturedReport.items.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#141c28] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                      {item.previewDataUrl ? (
                        <img
                          src={item.previewDataUrl}
                          alt={item.glbName}
                          className="w-7 h-7 object-contain"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <Layers className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {item.glbName}
                      </div>
                      {item.error ? (
                        <div className="text-[11px] text-rose-400">{item.error}</div>
                      ) : (
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                          <span className="text-[#99f6ff]">{item.modelType}</span>
                          <span>
                            {item.width}×{item.height}px
                          </span>
                          <span>{item.triangleCount} tris</span>
                          <span>{formatBytes(item.glbBytes.byteLength)}</span>
                          {item.useAlphaMask && <span className="text-emerald-300">MASK</span>}
                          {item.usedFallback && (
                            <span className="text-amber-300">fallback: {item.sourcePngName}</span>
                          )}
                        </div>
                      )}
                    </div>
                    {!item.error && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewItem({
                              fileName: item.glbName,
                              glbBytes: item.glbBytes,
                              subtitle: `${item.modelType} · ${item.width}×${item.height}px · ${item.triangleCount} tris`,
                            })
                          }
                          className="h-7 px-2 rounded-md bg-[#182231] hover:bg-[#223045] border border-white/[0.08] text-[11px] font-medium text-[#99f6ff] inline-flex items-center gap-1 whitespace-nowrap"
                          title="Inspect 3D .GLB preview"
                        >
                          <Eye className="w-3 h-3" />
                          <span>3D</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerBinaryDownload(item.glbBytes, item.glbName, 'model/gltf-binary')
                          }
                          className="h-7 px-2.5 rounded-md bg-[#182231] hover:bg-[#223045] border border-white/[0.08] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Download className="w-3 h-3" />
                          <span>.GLB</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : reportTab === 'fallbacks' ? (
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {texturedReport.fallbacks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No fallback textures were needed.
                </div>
              ) : (
                texturedReport.fallbacks.map((fb, idx) => (
                  <div key={`${fb.glbName}_${idx}`} className="px-4 py-2.5 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="font-semibold text-slate-100">{fb.glbName}:</span>
                    <span className="text-slate-400 font-mono">
                      {fb.expected} → <strong className="text-amber-300">{fb.used}</strong>
                    </span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {texturedReport.missing.length === 0 ? (
                <div className="p-8 text-center text-xs text-emerald-300">
                  Every single allowlist PNG was found!
                </div>
              ) : (
                texturedReport.missing.map((m, idx) => (
                  <div key={`${m.glbName}_${idx}`} className="px-4 py-2 text-xs flex items-center justify-between gap-3">
                    <span className="text-slate-200 truncate">{m.glbName}</span>
                    <span className="font-mono text-[11px] text-rose-300 shrink-0">
                      needs {m.expected}
                    </span>
                  </div>
                ))
              )}
            </div>
          )
        ) : quantItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#141c28] border border-white/[0.08] flex items-center justify-center text-emerald-400">
              <Layers className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h4 className="text-sm font-semibold text-slate-100">
                Quantized ≤7 PBR Materials Batch Mode
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Converts any PNGs into untextured baseColorFactor materials (≤7 per model, zero
                COLOR_0) with baked Y=45° and Z=15° first-person grip rotation.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {quantItems.map((item) => (
              <div
                key={item.id}
                className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-3 hover:bg-white/[0.02]"
              >
                <div className="w-9 h-9 rounded-lg bg-[#141c28] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                  {item.previewDataUrl ? (
                    <img
                      src={item.previewDataUrl}
                      alt={item.sourceName}
                      className="w-7 h-7 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <Layers className="w-4 h-4 text-rose-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-100 truncate">{item.zipPath}</div>
                  {item.error ? (
                    <div className="text-[11px] text-rose-400">{item.error}</div>
                  ) : (
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                      <span>
                        {item.gridWidth}×{item.gridHeight}px
                      </span>
                      <span>{item.voxelCount} vox</span>
                      <span>{item.triangleCount} tris</span>
                      <span className="text-emerald-300">{item.materialCount} mats</span>
                      <span>{formatBytes(item.glbBytes.byteLength)}</span>
                    </div>
                  )}
                </div>
                {!item.error && (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-0.5">
                      {item.paletteHex.map((hex, idx) => (
                        <span
                          key={`${item.id}_${idx}`}
                          className="w-3.5 h-3.5 rounded-sm border border-white/15"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewItem({
                          fileName: item.outputFileName,
                          glbBytes: item.glbBytes,
                          subtitle: `${item.materialCount} PBR mats · ${item.triangleCount} tris`,
                        })
                      }
                      className="h-7 px-2 rounded-md bg-[#182231] hover:bg-[#223045] border border-white/[0.08] text-[11px] font-medium text-[#99f6ff] inline-flex items-center gap-1 whitespace-nowrap"
                      title="Inspect 3D .GLB preview"
                    >
                      <Eye className="w-3 h-3" />
                      <span>3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerBinaryDownload(item.glbBytes, item.outputFileName, 'model/gltf-binary')
                      }
                      className="h-7 px-2.5 rounded-md bg-[#182231] hover:bg-[#223045] border border-white/[0.08] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3 h-3" />
                      <span>.GLB</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {previewItem && (
        <BatchGlbPreviewModal
          fileName={previewItem.fileName}
          glbBytes={previewItem.glbBytes}
          subtitle={previewItem.subtitle}
          onClose={() => setPreviewItem(null)}
        />
      )}
    </div>
  );
};
