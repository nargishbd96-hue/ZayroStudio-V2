import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { LiveStreamItem } from '../types';
import { useAuth } from './AuthContext';
import { openScreenOrTabCapture } from '../lib/mediaPermissions';

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export interface StartLiveParams {
  title: string;
  description: string;
  thumbnailBase64?: string;
  thumbnailUrl?: string;
  sourceMode: 'screen' | 'tab' | 'camera';
}

interface LiveStreamContextValue {
  activeBroadcast: LiveStreamItem | null;
  localBroadcastStream: MediaStream | null;
  startModalOpen: boolean;
  startingLive: boolean;
  endingLive: boolean;
  liveError: string | null;
  chatPopupOpen: boolean;
  chatPopupStreamId: string | null;
  openStartModal: () => void;
  closeStartModal: () => void;
  clearLiveError: () => void;
  openChatPopup: (streamId?: string | null) => void;
  closeChatPopup: () => void;
  setChatPopupStreamId: React.Dispatch<React.SetStateAction<string | null>>;
  startBroadcast: (params: StartLiveParams) => Promise<LiveStreamItem | null>;
  endBroadcast: (streamIdOverride?: string) => Promise<void>;
}

const LiveStreamContext = createContext<LiveStreamContextValue | null>(null);

interface LiveStreamProviderProps {
  children: React.ReactNode;
  selfSocketId: string | null;
  wsConnected: boolean;
  sendWsEvent: (event: string, payload: Record<string, unknown>) => void;
  subscribeWsEvent: (handler: (event: string, payload: unknown) => void) => () => void;
  onStreamStarted?: (stream: LiveStreamItem) => void;
  onStreamEndedLocal?: (stream: LiveStreamItem) => void;
}

export const LiveStreamProvider: React.FC<LiveStreamProviderProps> = ({
  children,
  selfSocketId,
  wsConnected,
  sendWsEvent,
  subscribeWsEvent,
  onStreamStarted,
  onStreamEndedLocal,
}) => {
  const { authFetch, studioUser } = useAuth();
  const [activeBroadcast, setActiveBroadcast] = useState<LiveStreamItem | null>(null);
  const [localBroadcastStream, setLocalBroadcastStream] = useState<MediaStream | null>(null);
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [endingLive, setEndingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [chatPopupOpen, setChatPopupOpen] = useState(false);
  const [chatPopupStreamId, setChatPopupStreamId] = useState<string | null>(null);

  const activeBroadcastRef = useRef<LiveStreamItem | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const extraTracksRef = useRef<MediaStreamTrack[]>([]);
  const viewerPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const selfSocketIdRef = useRef<string | null>(selfSocketId);

  useEffect(() => {
    activeBroadcastRef.current = activeBroadcast;
  }, [activeBroadcast]);

  useEffect(() => {
    selfSocketIdRef.current = selfSocketId;
  }, [selfSocketId]);

  const cleanupBroadcastMedia = useCallback(() => {
    for (const pc of viewerPeersRef.current.values()) {
      try {
        pc.close();
      } catch {
        // ignore peer close
      }
    }
    viewerPeersRef.current.clear();
    pendingIceRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        try {
          track.onended = null;
          track.stop();
        } catch {
          // ignore
        }
      }
      localStreamRef.current = null;
    }
    for (const track of extraTracksRef.current) {
      try {
        track.stop();
      } catch {
        // ignore
      }
    }
    extraTracksRef.current = [];
    setLocalBroadcastStream(null);
  }, []);

  const endBroadcast = useCallback(
    async (streamIdOverride?: string) => {
      const targetId = streamIdOverride || activeBroadcastRef.current?.id;
      setEndingLive(true);
      cleanupBroadcastMedia();
      setActiveBroadcast(null);
      activeBroadcastRef.current = null;
      if (!streamIdOverride || chatPopupStreamId === targetId) {
        setChatPopupOpen(false);
      }

      if (targetId) {
        try {
          const res = await authFetch(`/api/live/${encodeURIComponent(targetId)}/end`, {
            method: 'POST',
          });
          if (res.ok) {
            const data = (await res.json()) as { stream: LiveStreamItem };
            onStreamEndedLocal?.(data.stream);
          }
        } catch {
          // ignore offline end error
        }
      }
      setEndingLive(false);
    },
    [authFetch, chatPopupStreamId, cleanupBroadcastMedia, onStreamEndedLocal]
  );

  // Clean up if user logs out
  useEffect(() => {
    if (!studioUser && activeBroadcastRef.current) {
      cleanupBroadcastMedia();
      setActiveBroadcast(null);
      activeBroadcastRef.current = null;
      setChatPopupOpen(false);
      setChatPopupStreamId(null);
    }
  }, [studioUser, cleanupBroadcastMedia]);

  // Re-register broadcaster socket on WS reconnect
  useEffect(() => {
    if (wsConnected && activeBroadcastRef.current && activeBroadcastRef.current.status === 'live') {
      sendWsEvent('live:registerBroadcaster', { streamId: activeBroadcastRef.current.id });
    }
  }, [wsConnected, selfSocketId, sendWsEvent]);

  // WebRTC signaling for broadcaster -> viewers
  useEffect(() => {
    return subscribeWsEvent((event, rawPayload) => {
      const payload = (rawPayload ?? {}) as Record<string, unknown>;

      if (event === 'live:ended') {
        const endedStream = rawPayload as LiveStreamItem;
        if (activeBroadcastRef.current?.id === endedStream.id) {
          cleanupBroadcastMedia();
          setActiveBroadcast(null);
          activeBroadcastRef.current = null;
        }
        return;
      }

      const active = activeBroadcastRef.current;
      const streamMedia = localStreamRef.current;
      if (!active || !streamMedia || active.status !== 'live') return;

      if (event === 'live:viewerJoined') {
        const streamId = String(payload.streamId || '');
        const viewerSocketId = String(payload.viewerSocketId || '');
        if (streamId !== active.id || !viewerSocketId || viewerSocketId === selfSocketIdRef.current) {
          return;
        }

        const prevPc = viewerPeersRef.current.get(viewerSocketId);
        if (prevPc) {
          try {
            prevPc.close();
          } catch {
            // ignore
          }
          viewerPeersRef.current.delete(viewerSocketId);
        }

        const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
        viewerPeersRef.current.set(viewerSocketId, pc);

        for (const track of streamMedia.getTracks()) {
          pc.addTrack(track, streamMedia);
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendWsEvent('live:rtc:ice', {
              streamId: active.id,
              targetSocketId: viewerSocketId,
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed' ||
            pc.connectionState === 'disconnected'
          ) {
            if (viewerPeersRef.current.get(viewerSocketId) === pc) {
              viewerPeersRef.current.delete(viewerSocketId);
              pendingIceRef.current.delete(viewerSocketId);
              try {
                pc.close();
              } catch {
                // ignore
              }
            }
          }
        };

        void (async () => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendWsEvent('live:rtc:offer', {
              streamId: active.id,
              targetSocketId: viewerSocketId,
              sdp: offer,
            });
          } catch {
            // ignore failed offer
          }
        })();
      } else if (event === 'live:viewerLeft') {
        const streamId = String(payload.streamId || '');
        const viewerSocketId = String(payload.viewerSocketId || '');
        if (streamId !== active.id) return;
        const pc = viewerPeersRef.current.get(viewerSocketId);
        if (pc) {
          try {
            pc.close();
          } catch {
            // ignore
          }
          viewerPeersRef.current.delete(viewerSocketId);
        }
        pendingIceRef.current.delete(viewerSocketId);
      } else if (event === 'live:rtc:answer') {
        const streamId = String(payload.streamId || '');
        const fromSocketId = String(payload.fromSocketId || '');
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (streamId !== active.id || !sdp) return;
        const pc = viewerPeersRef.current.get(fromSocketId);
        if (!pc) return;
        void (async () => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            const queued = pendingIceRef.current.get(fromSocketId) ?? [];
            pendingIceRef.current.delete(fromSocketId);
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c));
            }
          } catch {
            // ignore invalid SDP
          }
        })();
      } else if (event === 'live:rtc:ice') {
        const streamId = String(payload.streamId || '');
        const fromSocketId = String(payload.fromSocketId || '');
        const candidate = payload.candidate as RTCIceCandidateInit | undefined;
        if (streamId !== active.id || !candidate) return;
        const pc = viewerPeersRef.current.get(fromSocketId);
        if (!pc) return;
        if (pc.remoteDescription) {
          void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          const list = pendingIceRef.current.get(fromSocketId) ?? [];
          list.push(candidate);
          pendingIceRef.current.set(fromSocketId, list);
        }
      }
    });
  }, [subscribeWsEvent, sendWsEvent, cleanupBroadcastMedia]);

  const startBroadcast = useCallback(
    async (params: StartLiveParams): Promise<LiveStreamItem | null> => {
      setLiveError(null);
      if (!navigator.mediaDevices) {
        setLiveError('Browser media capture is unavailable in this view.');
        return null;
      }

      setStartingLive(true);
      let capturedStream: MediaStream | null = null;
      const extraTracks: MediaStreamTrack[] = [];

      try {
        if (params.sourceMode === 'screen' || params.sourceMode === 'tab') {
          if (!navigator.mediaDevices.getDisplayMedia) {
            throw new Error('Screen sharing is not supported in this browser. Switch to Camera mode.');
          }
          const displayStream = await openScreenOrTabCapture({
            preferCurrentTab: params.sourceMode === 'tab',
            withAudio: true,
            frameRate: 30,
          });
          const combined = new MediaStream();
          displayStream.getVideoTracks().forEach((t) => combined.addTrack(t));
          displayStream.getAudioTracks().forEach((t) => combined.addTrack(t));

          if (combined.getAudioTracks().length === 0 && navigator.mediaDevices.getUserMedia) {
            try {
              const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
              micStream.getAudioTracks().forEach((t) => {
                combined.addTrack(t);
                extraTracks.push(t);
              });
            } catch {
              // continue without mic audio
            }
          }
          capturedStream = combined;
        } else {
          try {
            capturedStream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
              audio: true,
            });
          } catch {
            capturedStream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
              audio: false,
            });
          }
        }

        const res = await authFetch('/api/live/start', {
          method: 'POST',
          body: JSON.stringify({
            title: params.title,
            description: params.description,
            thumbnailBase64: params.thumbnailBase64,
            thumbnailUrl: params.thumbnailUrl,
            sourceMode: params.sourceMode === 'camera' ? 'camera' : 'screen',
            socketId: selfSocketIdRef.current,
          }),
        });

        const data = (await res.json()) as { stream?: LiveStreamItem; error?: string };
        if (!res.ok || !data.stream) {
          throw new Error(data.error || 'Could not start live stream.');
        }
        const startedStream = data.stream;

        // Stop any prior local broadcast cleanly before assigning new one
        cleanupBroadcastMedia();

        localStreamRef.current = capturedStream;
        extraTracksRef.current = extraTracks;
        setLocalBroadcastStream(capturedStream);
        setActiveBroadcast(startedStream);
        activeBroadcastRef.current = startedStream;

        // Auto-end live stream if user stops sharing via browser native bar
        const primaryVideoTrack = capturedStream.getVideoTracks()[0];
        if (primaryVideoTrack) {
          primaryVideoTrack.onended = () => {
            if (activeBroadcastRef.current?.id === startedStream.id) {
              void endBroadcast(startedStream.id);
            }
          };
        }

        sendWsEvent('live:registerBroadcaster', { streamId: startedStream.id });
        setChatPopupStreamId(startedStream.id);
        setChatPopupOpen(true);
        setStartModalOpen(false);
        onStreamStarted?.(startedStream);
        return startedStream;
      } catch (err) {
        if (capturedStream) {
          capturedStream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
        }
        extraTracks.forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        const inIframe = typeof window !== 'undefined' && window.self !== window.top;
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? inIframe
              ? 'Preview frame blocked capture permission. Click "Open Direct Tab" above to share screen, tab, camera & mic normally.'
              : 'Screen, tab, or camera permission was cancelled. Allow access to go live.'
            : err instanceof Error
              ? err.message
              : 'Failed to start live stream.';
        setLiveError(msg);
        return null;
      } finally {
        setStartingLive(false);
      }
    },
    [authFetch, cleanupBroadcastMedia, endBroadcast, onStreamStarted, sendWsEvent]
  );

  useEffect(() => {
    return () => {
      cleanupBroadcastMedia();
    };
  }, [cleanupBroadcastMedia]);

  return (
    <LiveStreamContext.Provider
      value={{
        activeBroadcast,
        localBroadcastStream,
        startModalOpen,
        startingLive,
        endingLive,
        liveError,
        chatPopupOpen,
        chatPopupStreamId,
        openStartModal: () => {
          setLiveError(null);
          setStartModalOpen(true);
        },
        closeStartModal: () => setStartModalOpen(false),
        clearLiveError: () => setLiveError(null),
        openChatPopup: (streamId) => {
          if (streamId) setChatPopupStreamId(streamId);
          setChatPopupOpen(true);
        },
        closeChatPopup: () => setChatPopupOpen(false),
        setChatPopupStreamId,
        startBroadcast,
        endBroadcast,
      }}
    >
      {children}
    </LiveStreamContext.Provider>
  );
};

export function useLiveStream(): LiveStreamContextValue {
  const ctx = useContext(LiveStreamContext);
  if (!ctx) {
    throw new Error('useLiveStream must be used inside LiveStreamProvider');
  }
  return ctx;
}
