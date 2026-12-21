import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Circle, FlipHorizontal2, Square, X } from 'lucide-react';

export type FaceCamShape = 'box' | 'circle';
export type FaceCamSize = 'sm' | 'md' | 'lg';

interface FaceCamContextValue {
  faceCamOn: boolean;
  camLoading: boolean;
  camError: string | null;
  camStream: MediaStream | null;
  camShape: FaceCamShape;
  camSize: FaceCamSize;
  camMirrored: boolean;
  camPos: { x: number; y: number };
  inlineHostActive: boolean;
  setInlineHostActive: React.Dispatch<React.SetStateAction<boolean>>;
  startFaceCam: () => Promise<void>;
  stopFaceCam: () => void;
  toggleFaceCam: () => void;
  clearCamError: () => void;
  setCamShape: React.Dispatch<React.SetStateAction<FaceCamShape>>;
  setCamSize: React.Dispatch<React.SetStateAction<FaceCamSize>>;
  setCamMirrored: React.Dispatch<React.SetStateAction<boolean>>;
  setCamPos: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
}

const FaceCamContext = createContext<FaceCamContextValue | null>(null);

export const FaceCamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [faceCamOn, setFaceCamOn] = useState(false);
  const [camLoading, setCamLoading] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [camShape, setCamShape] = useState<FaceCamShape>('box');
  const [camSize, setCamSize] = useState<FaceCamSize>('md');
  const [camMirrored, setCamMirrored] = useState(true);
  const [camPos, setCamPos] = useState<{ x: number; y: number }>({ x: 20, y: 84 });
  const [inlineHostActive, setInlineHostActive] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  const stopFaceCam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamStream(null);
    setFaceCamOn(false);
    setCamLoading(false);
  }, []);

  const clearCamError = useCallback(() => setCamError(null), []);

  const startFaceCam = useCallback(async () => {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Browser camera access is unavailable in this view.');
      setFaceCamOn(false);
      return;
    }
    setCamLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = stream;
      setCamStream(stream);
      setFaceCamOn(true);
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCamError(
          'Camera permission blocked. Allow camera in your browser or open the studio directly in a new tab.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setCamError('No webcam device was detected.');
      } else {
        setCamError('Could not start FaceCam. Please check camera permissions.');
      }
      setFaceCamOn(false);
    } finally {
      setCamLoading(false);
    }
  }, []);

  const toggleFaceCam = useCallback(() => {
    if (faceCamOn) {
      stopFaceCam();
      setCamError(null);
    } else {
      void startFaceCam();
    }
  }, [faceCamOn, startFaceCam, stopFaceCam]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return (
    <FaceCamContext.Provider
      value={{
        faceCamOn,
        camLoading,
        camError,
        camStream,
        camShape,
        camSize,
        camMirrored,
        camPos,
        inlineHostActive,
        setInlineHostActive,
        startFaceCam,
        stopFaceCam,
        toggleFaceCam,
        clearCamError,
        setCamShape,
        setCamSize,
        setCamMirrored,
        setCamPos,
      }}
    >
      {children}
    </FaceCamContext.Provider>
  );
};

export function useFaceCam(): FaceCamContextValue {
  const ctx = useContext(FaceCamContext);
  if (!ctx) {
    throw new Error('useFaceCam must be used inside FaceCamProvider');
  }
  return ctx;
}

interface FloatingFaceCamOverlayProps {
  boundsRef?: React.RefObject<HTMLDivElement | null>;
}

export const FloatingFaceCamOverlay: React.FC<FloatingFaceCamOverlayProps> = ({ boundsRef }) => {
  const {
    faceCamOn,
    camError,
    camStream,
    camShape,
    camSize,
    camMirrored,
    camPos,
    startFaceCam,
    stopFaceCam,
    clearCamError,
    setCamShape,
    setCamSize,
    setCamMirrored,
    setCamPos,
  } = useFaceCam();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const camDims =
    camShape === 'circle'
      ? camSize === 'sm'
        ? { w: 120, h: 120 }
        : camSize === 'lg'
          ? { w: 204, h: 204 }
          : { w: 160, h: 160 }
      : camSize === 'sm'
        ? { w: 152, h: 108 }
        : camSize === 'lg'
          ? { w: 256, h: 176 }
          : { w: 200, h: 140 };

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (camStream && faceCamOn) {
      videoEl.srcObject = camStream;
      void videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [camStream, faceCamOn, camShape]);

  const getBounds = useCallback(() => {
    if (boundsRef?.current) {
      const r = boundsRef.current.getBoundingClientRect();
      return { width: r.width, height: r.height };
    }
    return {
      width: typeof window !== 'undefined' ? window.innerWidth : 1280,
      height: typeof window !== 'undefined' ? window.innerHeight : 720,
    };
  }, [boundsRef]);

  useEffect(() => {
    const clampPosition = () => {
      const bounds = getBounds();
      const maxX = Math.max(12, bounds.width - camDims.w - 12);
      const maxY = Math.max(12, bounds.height - camDims.h - 12);
      setCamPos((prev) => ({
        x: Math.min(maxX, Math.max(12, prev.x)),
        y: Math.min(maxY, Math.max(12, prev.y)),
      }));
    };
    clampPosition();
    window.addEventListener('resize', clampPosition);
    return () => window.removeEventListener('resize', clampPosition);
  }, [camDims.w, camDims.h, getBounds, setCamPos]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const bounds = getBounds();
      const maxX = Math.max(12, bounds.width - camDims.w - 12);
      const maxY = Math.max(12, bounds.height - camDims.h - 12);
      const nextX = Math.min(maxX, Math.max(12, drag.origX + (e.clientX - drag.startX)));
      const nextY = Math.min(maxY, Math.max(12, drag.origY + (e.clientY - drag.startY)));
      setCamPos({ x: Math.round(nextX), y: Math.round(nextY) });
    };
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [camDims.w, camDims.h, getBounds, setCamPos]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: camPos.x,
      origY: camPos.y,
    };
  };

  const posClass = boundsRef ? 'absolute' : 'fixed';

  return (
    <>
      {camError && (
        <div
          className={`${posClass} top-20 right-4 sm:right-6 z-50 max-w-sm bg-slate-900/95 border border-rose-500/50 rounded-xl p-3.5 shadow-2xl flex items-start justify-between gap-3`}
        >
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-rose-300">FaceCam Access Needed</div>
            <p className="text-xs text-slate-300 leading-relaxed">{camError}</p>
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void startFaceCam()}
                className="px-2.5 py-1 rounded-md bg-cyan-500 text-slate-950 text-[11px] font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap"
              >
                Retry Cam
              </button>
              <button
                type="button"
                onClick={clearCamError}
                className="px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-medium hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={clearCamError}
            className="text-slate-400 hover:text-slate-100 p-1"
            aria-label="Close camera notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {faceCamOn && camStream && (
        <div
          onPointerDown={handlePointerDown}
          style={{
            left: `${camPos.x}px`,
            top: `${camPos.y}px`,
            width: `${camDims.w}px`,
            height: `${camDims.h}px`,
          }}
          className={`group ${posClass} z-50 cursor-grab active:cursor-grabbing select-none touch-none shadow-2xl border-2 border-cyan-400/80 bg-slate-900 overflow-hidden ${
            camShape === 'circle' ? 'rounded-full' : 'rounded-xl'
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover pointer-events-none ${
              camMirrored ? '-scale-x-100' : ''
            }`}
          />

          <div
            className={`absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 px-2 py-1.5 bg-slate-950/80 backdrop-blur-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ${
              camShape === 'circle' ? 'pb-2' : ''
            }`}
          >
            <button
              type="button"
              onClick={() =>
                setCamSize((prev) => (prev === 'sm' ? 'md' : prev === 'md' ? 'lg' : 'sm'))
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-semibold text-slate-200 uppercase"
              title="Cycle FaceCam size"
            >
              {camSize}
            </button>
            <button
              type="button"
              onClick={() => setCamShape((prev) => (prev === 'box' ? 'circle' : 'box'))}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              title={camShape === 'box' ? 'Switch to Circle' : 'Switch to Box'}
              aria-label={camShape === 'box' ? 'Switch to Circle' : 'Switch to Box'}
            >
              {camShape === 'box' ? (
                <Circle className="w-3 h-3" />
              ) : (
                <Square className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setCamMirrored((m) => !m)}
              className={`p-1 rounded transition-colors ${
                camMirrored
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
              title="Mirror camera"
              aria-label="Mirror camera"
            >
              <FlipHorizontal2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={stopFaceCam}
              className="p-1 rounded bg-rose-600/80 hover:bg-rose-500 text-white"
              title="Turn off FaceCam"
              aria-label="Turn off FaceCam"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
