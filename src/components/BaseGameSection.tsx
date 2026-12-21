import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  Video,
  VideoOff,
} from 'lucide-react';
import { FloatingFaceCamOverlay, useFaceCam } from '../context/FaceCamContext';

type BloxdServerId = 'normal' | 'crazygames' | 'staging';

const BLOXD_SERVERS: Array<{
  id: BloxdServerId;
  label: string;
  description: string;
  embedUrl: string;
  openUrl: string;
}> = [
  {
    id: 'normal',
    label: 'Normal',
    description: 'Official main Bloxd.io server',
    embedUrl: 'https://bloxd.io',
    openUrl: 'https://bloxd.io',
  },
  {
    id: 'crazygames',
    label: 'CrazyGames',
    description: 'CrazyGames mirror embed',
    embedUrl: 'https://www.crazygames.com/embed/bloxdhop-io',
    openUrl: 'https://www.crazygames.com/game/bloxdhop-io',
  },
  {
    id: 'staging',
    label: 'Staging',
    description: 'Bloxd.io experimental test server',
    embedUrl: 'https://staging.bloxd.io',
    openUrl: 'https://staging.bloxd.io',
  },
];

export const BaseGameSection: React.FC = () => {
  const { faceCamOn, camLoading, toggleFaceCam, setInlineHostActive } = useFaceCam();
  const [bloxdServer, setBloxdServer] = useState<BloxdServerId>('normal');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const frameContainerRef = useRef<HTMLDivElement | null>(null);
  const frameViewportRef = useRef<HTMLDivElement | null>(null);

  const activeBloxdServer = BLOXD_SERVERS.find((s) => s.id === bloxdServer) ?? BLOXD_SERVERS[0];

  const handleToggleFullscreen = async () => {
    const el = frameContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showInlineFullscreenCam =
    isFullscreen &&
    typeof document !== 'undefined' &&
    document.fullscreenElement === frameContainerRef.current;

  useEffect(() => {
    setInlineHostActive(showInlineFullscreenCam);
    return () => setInlineHostActive(false);
  }, [showInlineFullscreenCam, setInlineHostActive]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Base Game · Bloxd.io</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Play official Bloxd.io live with server switching, FaceCam overlay, and fullscreen mode
          </p>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-2">
          <span>Active Server:</span>
          <span className="font-semibold text-cyan-300">{activeBloxdServer.label}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{activeBloxdServer.description}</span>
        </div>
      </div>

      <div
        ref={frameContainerRef}
        className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Bloxd.io Live Frame</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
              {BLOXD_SERVERS.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => setBloxdServer(srv.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    bloxdServer === srv.id
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {srv.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleFaceCam}
              disabled={camLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                faceCamOn
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {faceCamOn ? (
                <>
                  <Video className="w-3.5 h-3.5" />
                  FaceCam On
                </>
              ) : (
                <>
                  <VideoOff className="w-3.5 h-3.5" />
                  {camLoading ? 'Starting Cam...' : 'FaceCam'}
                </>
              )}
            </button>
            <a
              href={activeBloxdServer.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open {activeBloxdServer.label}
            </a>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit Fullscreen
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  Fullscreen
                </>
              )}
            </button>
          </div>
        </div>

        <div
          ref={frameViewportRef}
          className={`relative bg-[#06090c] overflow-hidden ${isFullscreen ? 'flex-1 h-screen' : 'h-[620px]'}`}
          style={{ contain: 'layout paint size', transform: 'translateZ(0)' }}
        >
          <iframe
            key={activeBloxdServer.id}
            src={activeBloxdServer.embedUrl}
            title={`Bloxd.io - ${activeBloxdServer.label}`}
            className="w-full h-full border-0 block"
            loading="eager"
            allow="fullscreen; gamepad; pointer-lock; autoplay; clipboard-read; clipboard-write"
          />

          {showInlineFullscreenCam && <FloatingFaceCamOverlay boundsRef={frameViewportRef} />}
        </div>
      </div>
    </div>
  );
};
