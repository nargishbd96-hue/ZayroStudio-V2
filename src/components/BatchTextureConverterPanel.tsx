import React, { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  CheckCircle2,
  Download,
  FileImage,
  FolderOpen,
  Loader2,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';

export type TargetPixelSize = 16 | 32 | 64;
type SizingMode = 'square' | 'proportional';

interface SourceTextureEntry {
  id: string;
  relativePath: string;
  fileName: string;
  srcWidth: number;
  srcHeight: number;
  srcDataUrl: string;
  sourceImageData: ImageData;
}

interface ConvertedTextureEntry {
  id: string;
  relativePath: string;
  outputPngPath: string;
  fileName: string;
  srcWidth: number;
  srcHeight: number;
  dstWidth: number;
  dstHeight: number;
  srcDataUrl: string;
  dstDataUrl: string;
  dstBlob: Blob;
}

interface PassThroughZipEntry {
  relativePath: string;
  data: Uint8Array;
}

function isSupportedImageFile(name: string): boolean {
  return /\.(png|jpe?g|webp|bmp|gif)$/i.test(name);
}

function replaceExtWithPng(filePath: string): string {
  if (/\.[^/.]+$/.test(filePath)) {
    return filePath.replace(/\.[^/.]+$/, '.png');
  }
  return `${filePath}.png`;
}

/**
 * Pure pixel-exact Nearest-Neighbor resampling over raw RGBA ImageData.
 * Avoids browser bilinear/box downscaling filters completely.
 */
function nearestNeighborResample(
  srcData: ImageData,
  dstW: number,
  dstH: number
): { dataUrl: string; blobPromise: Promise<Blob> } {
  const srcW = srcData.width;
  const srcH = srcData.height;
  const src = srcData.data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const ctx = outCanvas.getContext('2d')!;
  const dstImg = ctx.createImageData(dstW, dstH);
  const dst = dstImg.data;

  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y * srcH) / dstH));
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x * srcW) / dstW));
      const sIdx = (sy * srcW + sx) * 4;
      const dIdx = (y * dstW + x) * 4;
      dst[dIdx] = src[sIdx];
      dst[dIdx + 1] = src[sIdx + 1];
      dst[dIdx + 2] = src[sIdx + 2];
      dst[dIdx + 3] = src[sIdx + 3];
    }
  }

  ctx.putImageData(dstImg, 0, 0);
  const dataUrl = outCanvas.toDataURL('image/png');
  const blobPromise = new Promise<Blob>((resolve) => {
    outCanvas.toBlob(
      (b) => {
        if (b) {
          resolve(b);
          return;
        }
        const byteStr = atob(dataUrl.split(',')[1] || '');
        const bytes = new Uint8Array(byteStr.length);
        for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
        resolve(new Blob([bytes], { type: 'image/png' }));
      },
      'image/png'
    );
  });

  return { dataUrl, blobPromise };
}

function loadImageDataFromBlob(blob: Blob): Promise<{
  dataUrl: string;
  imageData: ImageData;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx || w <= 0 || h <= 0) {
        URL.revokeObjectURL(url);
        reject(new Error('Invalid image dimensions'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, w, h);
      const dataUrl = c.toDataURL('image/png');
      URL.revokeObjectURL(url);
      resolve({ dataUrl, imageData, width: w, height: h });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image'));
    };
    img.src = url;
  });
}

interface BatchTextureConverterPanelProps {
  onSendToEditor?: (dataUrl: string, fileName: string) => void;
}

export const BatchTextureConverterPanel: React.FC<BatchTextureConverterPanelProps> = ({
  onSendToEditor,
}) => {
  const [targetSize, setTargetSize] = useState<TargetPixelSize>(16);
  const [sizingMode, setSizingMode] = useState<SizingMode>('square');
  const [sourceEntries, setSourceEntries] = useState<SourceTextureEntry[]>([]);
  const [convertedEntries, setConvertedEntries] = useState<ConvertedTextureEntry[]>([]);
  const [passThroughFiles, setPassThroughFiles] = useState<PassThroughZipEntry[]>([]);
  const [sourceArchiveName, setSourceArchiveName] = useState<string>('converted-pack');
  const [processing, setProcessing] = useState(false);
  const [conversionProgress, setConversionProgress] = useState<{ done: number; total: number } | null>(null);
  const [exportingZip, setExportingZip] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filePickerRef = useRef<HTMLInputElement | null>(null);
  const folderPickerRef = useRef<HTMLInputElement | null>(null);

  // Re-run Nearest-Neighbor conversion whenever source files, targetSize, or sizingMode change
  useEffect(() => {
    let cancelled = false;
    if (sourceEntries.length === 0) {
      setConvertedEntries([]);
      return;
    }

    const convertAll = async () => {
      setProcessing(true);
      setConversionProgress({ done: 0, total: sourceEntries.length });
      const next: ConvertedTextureEntry[] = [];
      const usedOutputPaths = new Set<string>();

      for (let i = 0; i < sourceEntries.length; i++) {
        const item = sourceEntries[i];
        let dstW: number = targetSize;
        let dstH: number = targetSize;
        if (sizingMode === 'proportional' && item.srcWidth !== item.srcHeight) {
          dstW = targetSize;
          dstH = Math.max(1, Math.round((item.srcHeight / item.srcWidth) * targetSize));
        }

        const { dataUrl, blobPromise } = nearestNeighborResample(item.sourceImageData, dstW, dstH);
        const dstBlob = await blobPromise;
        if (cancelled) return;

        let outPath = replaceExtWithPng(item.relativePath);
        if (usedOutputPaths.has(outPath.toLowerCase())) {
          const dotIdx = outPath.lastIndexOf('.');
          const stem = dotIdx >= 0 ? outPath.slice(0, dotIdx) : outPath;
          let suffix = 2;
          while (usedOutputPaths.has(`${stem}_${suffix}.png`.toLowerCase())) {
            suffix += 1;
          }
          outPath = `${stem}_${suffix}.png`;
        }
        usedOutputPaths.add(outPath.toLowerCase());

        next.push({
          id: item.id,
          relativePath: item.relativePath,
          outputPngPath: outPath,
          fileName: outPath.split('/').pop() || replaceExtWithPng(item.fileName),
          srcWidth: item.srcWidth,
          srcHeight: item.srcHeight,
          dstWidth: dstW,
          dstHeight: dstH,
          srcDataUrl: item.srcDataUrl,
          dstDataUrl: dataUrl,
          dstBlob,
        });

        if ((i + 1) % 12 === 0 || i === sourceEntries.length - 1) {
          setConversionProgress({ done: i + 1, total: sourceEntries.length });
          await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          if (cancelled) return;
        }
      }
      if (!cancelled) {
        setConvertedEntries(next);
        setConversionProgress(null);
        setProcessing(false);
      }
    };

    void convertAll();
    return () => {
      cancelled = true;
    };
  }, [sourceEntries, targetSize, sizingMode]);

  const ingestUploadedFiles = useCallback(async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    setProcessing(true);
    setStatusMsg(null);

    const decodedSources: SourceTextureEntry[] = [];
    const extras: PassThroughZipEntry[] = [];
    let archiveBaseName = 'zayro-converted-textures';

    try {
      for (const file of fileList) {
        const lower = file.name.toLowerCase();

        if (lower.endsWith('.zip')) {
          archiveBaseName = file.name.replace(/\.zip$/i, '') || archiveBaseName;
          const zip = await JSZip.loadAsync(await file.arrayBuffer());
          const entries = Object.values(zip.files);

          for (const entry of entries) {
            if (entry.dir) continue;
            if (entry.name.startsWith('__MACOSX/') || entry.name.endsWith('.DS_Store')) continue;

            if (isSupportedImageFile(entry.name)) {
              try {
                const blob = await entry.async('blob');
                const decoded = await loadImageDataFromBlob(blob);
                const shortName = entry.name.split('/').pop() || entry.name;
                decodedSources.push({
                  id: `${entry.name}-${Math.random().toString(36).slice(2, 7)}`,
                  relativePath: entry.name,
                  fileName: shortName,
                  srcWidth: decoded.width,
                  srcHeight: decoded.height,
                  srcDataUrl: decoded.dataUrl,
                  sourceImageData: decoded.imageData,
                });
              } catch {
                // Skip unreadable image entries
              }
            } else {
              const rawBytes = await entry.async('uint8array');
              extras.push({ relativePath: entry.name, data: rawBytes });
            }
          }
        } else if (isSupportedImageFile(file.name)) {
          const relPath =
            (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
          try {
            const decoded = await loadImageDataFromBlob(file);
            decodedSources.push({
              id: `${relPath}-${Math.random().toString(36).slice(2, 7)}`,
              relativePath: relPath,
              fileName: file.name,
              srcWidth: decoded.width,
              srcHeight: decoded.height,
              srcDataUrl: decoded.dataUrl,
              sourceImageData: decoded.imageData,
            });
          } catch {
            // Skip unreadable image file
          }
        }
      }

      if (decodedSources.length === 0) {
        setStatusMsg('No PNG, JPG, or WEBP textures were found inside the uploaded file(s).');
        setProcessing(false);
        return;
      }

      setSourceArchiveName(archiveBaseName);
      setPassThroughFiles(extras);
      setSourceEntries(decodedSources);
      setStatusMsg(
        `Loaded ${decodedSources.length} image${decodedSources.length === 1 ? '' : 's'} — Nearest-Neighbor conversion active.`
      );
    } catch {
      setStatusMsg('Could not read the uploaded archive or image files.');
      setProcessing(false);
    }
  }, []);

  const handleDownloadSingle = (item: ConvertedTextureEntry) => {
    const url = item.dstDataUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadAllZip = async () => {
    if (convertedEntries.length === 0 || exportingZip) return;
    setExportingZip(true);
    try {
      const zip = new JSZip();
      for (const item of convertedEntries) {
        zip.file(item.outputPngPath, item.dstBlob);
      }
      for (const extra of passThroughFiles) {
        zip.file(extra.relativePath, extra.data);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sourceArchiveName}-${targetSize}x${targetSize}-nearest.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatusMsg(
        `Exported ${convertedEntries.length} textures at ${targetSize}×${targetSize}px (.zip)`
      );
    } finally {
      setExportingZip(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={filePickerRef}
        type="file"
        multiple
        accept=".zip,image/png,image/jpeg,image/webp,image/bmp,image/gif"
        onChange={(e) => {
          if (e.target.files) void ingestUploadedFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <input
        ref={folderPickerRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={(e) => {
          if (e.target.files) void ingestUploadedFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Converter Controls & Upload Dropzone */}
      <section className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-50 flex items-center gap-2">
              <Archive className="w-5 h-5 text-emerald-400" />
              Nearest-Neighbor Batch Texture Converter
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Upload any <span className="text-slate-200 font-medium">.zip texture pack</span>, folder, or multiple PNG/JPG images — every texture converts with zero blur to exact 16×16, 32×32, or 64×64 pixels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => filePickerRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Upload .zip / Images
            </button>

            <button
              type="button"
              onClick={() => folderPickerRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              Select Folder
            </button>

            {convertedEntries.length > 0 && (
              <button
                type="button"
                onClick={() => void handleDownloadAllZip()}
                disabled={exportingZip || processing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold whitespace-nowrap"
              >
                {exportingZip ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Download All ({convertedEntries.length}) .zip
              </button>
            )}
          </div>
        </div>

        {/* Target Resolution & Resampling Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-300">Target Pixel Size:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {([16, 32, 64] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTargetSize(sz)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-bold tabular-nums transition-colors whitespace-nowrap ${
                    targetSize === sz
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {sz}×{sz} px
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setSizingMode('square')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  sizingMode === 'square'
                    ? 'bg-slate-800 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Force {targetSize}×{targetSize} Square
              </button>
              <button
                type="button"
                onClick={() => setSizingMode('proportional')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  sizingMode === 'proportional'
                    ? 'bg-slate-800 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Keep Aspect Ratio
              </button>
            </div>

            {sourceEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSourceEntries([]);
                  setConvertedEntries([]);
                  setPassThroughFiles([]);
                  setStatusMsg(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-rose-300 hover:border-rose-500/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Drag & Drop Target */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) {
              void ingestUploadedFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => filePickerRef.current?.click()}
          className={`rounded-xl border-2 border-dashed px-6 py-8 text-center cursor-pointer transition-colors ${
            dragOver
              ? 'border-emerald-400 bg-emerald-500/10'
              : 'border-slate-700/80 bg-slate-950/60 hover:border-emerald-500/50'
          }`}
        >
          <div className="flex flex-col items-center gap-2">
            <FileImage className="w-8 h-8 text-emerald-400" />
            <div className="text-sm font-semibold text-slate-100">
              Drop a .zip texture pack or multiple PNG / JPG files here
            </div>
            <div className="text-xs text-slate-400">
              Nearest-Neighbor scaling preserves razor-sharp pixel edges · outputs lossless PNGs & keeps pack folder paths
            </div>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {/* Converted Textures Preview Grid */}
      {processing ? (
        <div className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-10 flex items-center justify-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
          <span className="tabular-nums">
            {conversionProgress
              ? `Converting textures (${conversionProgress.done} / ${conversionProgress.total})...`
              : 'Reading textures with Nearest-Neighbor resampling...'}
          </span>
        </div>
      ) : convertedEntries.length > 0 ? (
        <section className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">
              Converted Textures ({convertedEntries.length})
              {passThroughFiles.length > 0 && ` · +${passThroughFiles.length} pack metadata files preserved`}
            </span>
            <span className="font-mono tabular-nums text-emerald-400">
              Output: {sizingMode === 'proportional' ? `${targetSize}px Width (Aspect Kept)` : `${targetSize}×${targetSize}px`} Nearest-Neighbor PNG
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[600px] overflow-y-auto pr-1">
            {convertedEntries.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="flex items-center gap-3">
                  {/* Original */}
                  <div className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-14 h-14 rounded-lg border border-slate-800 bg-[#080d12] flex items-center justify-center overflow-hidden"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #101920 25%, transparent 25%), linear-gradient(-45deg, #101920 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #101920 75%), linear-gradient(-45deg, transparent 75%, #101920 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                      }}
                      title={`Original ${item.srcWidth}x${item.srcHeight}`}
                    >
                      <img
                        src={item.srcDataUrl}
                        alt={item.fileName}
                        className="w-12 h-12 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500">
                      {item.srcWidth}×{item.srcHeight}
                    </span>
                  </div>

                  <span className="text-slate-600 text-xs font-mono">→</span>

                  {/* Converted */}
                  <div className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-14 h-14 rounded-lg border border-emerald-500/40 bg-[#080d12] flex items-center justify-center overflow-hidden"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #101920 25%, transparent 25%), linear-gradient(-45deg, #101920 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #101920 75%), linear-gradient(-45deg, transparent 75%, #101920 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                      }}
                      title={`Converted ${item.dstWidth}x${item.dstHeight}`}
                    >
                      <img
                        src={item.dstDataUrl}
                        alt={`${item.fileName} converted`}
                        className="w-12 h-12 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-emerald-400 font-bold">
                      {item.dstWidth}×{item.dstHeight}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate" title={item.outputPngPath}>
                    {item.fileName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate" title={item.outputPngPath}>
                    {item.outputPngPath}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {onSendToEditor && (
                    <button
                      type="button"
                      onClick={() => onSendToEditor(item.dstDataUrl, item.fileName)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-[11px] font-medium text-slate-200 whitespace-nowrap"
                    >
                      <Pencil className="w-3 h-3 text-emerald-400" />
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    PNG
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
