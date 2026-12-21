import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  ExternalLink,
  Hand,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Plus,
  RefreshCw,
  Trash2,
  UserMinus,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import {
  MeetingParticipant,
  MeetingRoom,
  RankDefinition,
  StudioUserPublic,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { openScreenOrTabCapture } from '../lib/mediaPermissions';

interface MeetingsSectionProps {
  rooms: MeetingRoom[];
  meetingParticipants: Record<string, MeetingParticipant[]>;
  members: StudioUserPublic[];
  ranks?: RankDefinition[];
  wsConnected: boolean;
  selfSocketId: string | null;
  pendingJoinRequest: { roomId: string; mode: 'video' | 'audio'; nonce: number } | null;
  onPendingJoinHandled: () => void;
  sendWsEvent: (event: string, payload: Record<string, unknown>) => void;
  subscribeWsEvent: (handler: (event: string, payload: unknown) => void) => () => void;
  onRoomCreated: (room: MeetingRoom) => void;
  onRoomDeleted: (roomId: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const QUICK_REACTIONS = ['👍', '🔥', '👏', '💎', '😂'];

interface FloatingReaction {
  id: string;
  username: string;
  emoji: string;
}

interface RemoteTileProps {
  participant: MeetingParticipant;
  stream: MediaStream | null;
  member?: StudioUserPublic;
  ranks?: RankDefinition[];
  canHost: boolean;
  onHostAction: (action: 'mute' | 'kick', socketId: string) => void;
}

const RemotePeerTile: React.FC<RemoteTileProps> = ({
  participant,
  stream,
  member,
  ranks,
  canHost,
  onHostAction,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const vEl = videoRef.current;
    if (vEl && vEl.srcObject !== stream) {
      vEl.srcObject = stream;
    }
    const aEl = audioRef.current;
    if (aEl && aEl.srcObject !== stream) {
      aEl.srcObject = stream;
    }
  }, [stream, participant.videoEnabled, participant.screenSharing]);

  const showVideo = Boolean(stream && (participant.videoEnabled || participant.screenSharing));

  return (
    <div className="relative aspect-video bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col items-center justify-center group">
      {/* Always attach audio element so remote audio plays even when camera is off */}
      <audio ref={audioRef} autoPlay playsInline className="hidden" />

      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <div
            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 transition-colors ${
              participant.audioEnabled ? 'border-emerald-400/70' : 'border-slate-700'
            }`}
          >
            <SafeImage
              src={participant.avatarUrl}
              alt={participant.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            {participant.audioEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Audio Connected</span>
              </>
            ) : (
              <>
                <MicOff className="w-3.5 h-3.5 text-slate-500" />
                <span>Mic Muted</span>
              </>
            )}
          </div>
        </div>
      )}

      {participant.handRaised && (
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500/90 text-slate-950 text-xs font-semibold flex items-center gap-1 shadow-lg">
          <Hand className="w-3.5 h-3.5" />
          <span>Hand Raised</span>
        </div>
      )}

      {participant.screenSharing && (
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-cyan-500/90 text-slate-950 text-xs font-semibold flex items-center gap-1">
          <MonitorUp className="w-3.5 h-3.5" />
          <span>Screen</span>
        </div>
      )}

      {/* Bottom identity & host controls */}
      <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-slate-100 truncate">
            {participant.name}
          </span>
          <AdminBadgeIcon
            username={participant.username}
            member={member}
            ranks={ranks}
          />
          {!participant.audioEnabled && (
            <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          )}
        </div>

        {canHost && (
          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              onClick={() => onHostAction('mute', participant.socketId)}
              title={`Mute @${participant.username}`}
              className="p-1.5 rounded-md bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50"
            >
              <MicOff className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onHostAction('kick', participant.socketId)}
              title={`Remove @${participant.username}`}
              className="p-1.5 rounded-md bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-rose-400 hover:border-rose-500/50"
            >
              <UserMinus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const MeetingsSection: React.FC<MeetingsSectionProps> = ({
  rooms,
  meetingParticipants,
  members,
  ranks,
  wsConnected,
  selfSocketId,
  pendingJoinRequest,
  onPendingJoinHandled,
  sendWsEvent,
  subscribeWsEvent,
  onRoomCreated,
  onRoomDeleted,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();

  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMode, setNewMode] = useState<'video' | 'audio'>('video');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [ringingTarget, setRingingTarget] = useState<string | null>(null);
  const [ringStatus, setRingStatus] = useState<string | null>(null);

  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const activeRoomIdRef = useRef<string | null>(null);
  const selfSocketIdRef = useRef<string | null>(selfSocketId);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    selfSocketIdRef.current = selfSocketId;
  }, [selfSocketId]);

  const syncLocalVideoPreview = useCallback(() => {
    const el = localVideoRef.current;
    if (!el) return;
    const activeStream = screenStreamRef.current ?? localStreamRef.current;
    if (el.srcObject !== activeStream) {
      el.srcObject = activeStream;
    }
  }, []);

  useEffect(() => {
    syncLocalVideoPreview();
  }, [activeRoomId, videoEnabled, screenSharing, syncLocalVideoPreview]);

  const stopMediaAndPeers = useCallback(() => {
    for (const pc of peerConnectionsRef.current.values()) {
      try {
        pc.close();
      } catch {
        // ignore close error
      }
    }
    peerConnectionsRef.current.clear();
    pendingIceRef.current.clear();
    setRemoteStreams({});

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        track.stop();
      }
      screenStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setAudioEnabled(false);
    setVideoEnabled(false);
    setScreenSharing(false);
    setHandRaised(false);
  }, []);

  const leaveMeeting = useCallback(() => {
    const currentRoom = activeRoomIdRef.current;
    if (currentRoom) {
      sendWsEvent('meet:leave', { roomId: currentRoom });
    }
    setActiveRoomId(null);
    activeRoomIdRef.current = null;
    setMediaNotice(null);
    stopMediaAndPeers();
  }, [sendWsEvent, stopMediaAndPeers]);

  useEffect(() => {
    return () => {
      if (activeRoomIdRef.current) {
        sendWsEvent('meet:leave', { roomId: activeRoomIdRef.current });
      }
      stopMediaAndPeers();
    };
  }, [sendWsEvent, stopMediaAndPeers]);

  const attachLocalTracksToPeer = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    const screen = screenStreamRef.current;
    const existingSenders = pc.getSenders();

    if (stream) {
      for (const track of stream.getTracks()) {
        if (track.kind === 'video' && screen) continue;
        const alreadySending = existingSenders.some((s) => s.track === track);
        if (!alreadySending) {
          pc.addTrack(track, stream);
        }
      }
    }
    if (screen) {
      for (const track of screen.getVideoTracks()) {
        const alreadySending = existingSenders.some((s) => s.track === track);
        if (!alreadySending) {
          pc.addTrack(track, screen);
        }
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remoteSocketId: string, roomId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(remoteSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnectionsRef.current.set(remoteSocketId, pc);

      attachLocalTracksToPeer(pc);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsEvent('rtc:ice', {
            roomId,
            targetSocketId: remoteSocketId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const incoming = event.streams[0];
        if (incoming) {
          setRemoteStreams((prev) => ({ ...prev, [remoteSocketId]: incoming }));
        } else {
          setRemoteStreams((prev) => {
            const current = prev[remoteSocketId] ?? new MediaStream();
            if (!current.getTracks().some((t) => t.id === event.track.id)) {
              current.addTrack(event.track);
            }
            return { ...prev, [remoteSocketId]: current };
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          setRemoteStreams((prev) => {
            if (!prev[remoteSocketId]) return prev;
            const copy = { ...prev };
            delete copy[remoteSocketId];
            return copy;
          });
        }
      };

      return pc;
    },
    [attachLocalTracksToPeer, sendWsEvent]
  );

  const flushPendingIce = useCallback(async (remoteSocketId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(remoteSocketId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(remoteSocketId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale ice candidate
      }
    }
  }, []);

  const renegotiateWithAllPeers = useCallback(
    async (roomId: string) => {
      for (const [remoteSocketId, pc] of peerConnectionsRef.current.entries()) {
        try {
          if (pc.signalingState !== 'stable') continue;
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendWsEvent('rtc:offer', {
            roomId,
            targetSocketId: remoteSocketId,
            sdp: offer,
          });
        } catch {
          // ignore transient renegotiation error
        }
      }
    },
    [sendWsEvent]
  );

  const acquireLocalMedia = useCallback(async (mode: 'video' | 'audio') => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice(
        'Camera/Mic requires HTTPS or direct browser tab — joined in Listen-Only mode.'
      );
      return { audioOk: false, videoOk: false };
    }

    let videoErrName = '';
    if (mode === 'video') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        localStreamRef.current = stream;
        setAudioEnabled(true);
        setVideoEnabled(true);
        setMediaNotice(null);
        return { audioOk: true, videoOk: true };
      } catch (err) {
        videoErrName = err instanceof Error ? err.name : '';
      }
    }

    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = audioStream;
      setAudioEnabled(true);
      setVideoEnabled(false);
      setMediaNotice(
        mode === 'video'
          ? videoErrName === 'NotFoundError'
            ? 'No camera found — joined with Microphone Audio.'
            : 'Camera permission unavailable — joined with Microphone Audio.'
          : null
      );
      return { audioOk: true, videoOk: false };
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      localStreamRef.current = null;
      setAudioEnabled(false);
      setVideoEnabled(false);
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setMediaNotice('No microphone or camera detected on this device — joined in Listen-Only mode.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setMediaNotice('Microphone/Camera is currently in use by another app — joined in Listen-Only mode.');
      } else {
        setMediaNotice(
          'Mic/Camera permission blocked by browser or preview frame — allow Mic/Cam in browser settings or open in a direct tab.'
        );
      }
      return { audioOk: false, videoOk: false };
    }
  }, []);

  const joinMeeting = useCallback(
    async (roomId: string, mode: 'video' | 'audio') => {
      if (!wsConnected) {
        setMediaNotice('Connecting to live server — please try again in a second.');
        return;
      }
      setJoining(true);
      setMediaNotice(null);
      if (activeRoomIdRef.current && activeRoomIdRef.current !== roomId) {
        sendWsEvent('meet:leave', { roomId: activeRoomIdRef.current });
      }
      stopMediaAndPeers();

      const { audioOk, videoOk } = await acquireLocalMedia(mode);
      setActiveRoomId(roomId);
      activeRoomIdRef.current = roomId;
      syncLocalVideoPreview();

      sendWsEvent('meet:join', {
        roomId,
        audioEnabled: audioOk,
        videoEnabled: videoOk,
        screenSharing: false,
        handRaised: false,
      });
      setJoining(false);
    },
    [wsConnected, sendWsEvent, stopMediaAndPeers, acquireLocalMedia, syncLocalVideoPreview]
  );

  // Auto-join if triggered from Chat Audio/Video call button or Incoming Call accept
  useEffect(() => {
    if (!pendingJoinRequest) return;
    if (!wsConnected) return;
    void joinMeeting(pendingJoinRequest.roomId, pendingJoinRequest.mode);
    onPendingJoinHandled();
  }, [pendingJoinRequest, wsConnected, joinMeeting, onPendingJoinHandled]);

  // WebRTC & Room signaling listener
  useEffect(() => {
    return subscribeWsEvent((event, payload) => {
      const currentRoom = activeRoomIdRef.current;

      if (event === 'meet:joined') {
        const { roomId, selfSocketId: mySock, participants } = payload as {
          roomId: string;
          selfSocketId: string;
          participants: MeetingParticipant[];
        };
        if (roomId !== activeRoomIdRef.current) return;
        selfSocketIdRef.current = mySock;

        // Connect to all existing peers in the room
        for (const p of participants) {
          if (p.socketId === mySock) continue;
          const pc = getOrCreatePeerConnection(p.socketId, roomId);
          // Deterministic offer initiator to avoid glare
          if (mySock < p.socketId) {
            void (async () => {
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                sendWsEvent('rtc:offer', {
                  roomId,
                  targetSocketId: p.socketId,
                  sdp: offer,
                });
              } catch {
                // ignore offer race
              }
            })();
          }
        }
      } else if (event === 'meet:state') {
        if (!currentRoom) return;
        const snapshot = payload as Record<string, MeetingParticipant[]>;
        const roomPeers = snapshot[currentRoom] ?? [];
        const mySock = selfSocketIdRef.current;
        if (!mySock) return;

        for (const p of roomPeers) {
          if (p.socketId === mySock) continue;
          if (!peerConnectionsRef.current.has(p.socketId)) {
            const pc = getOrCreatePeerConnection(p.socketId, currentRoom);
            if (mySock < p.socketId) {
              void (async () => {
                try {
                  const offer = await pc.createOffer();
                  await pc.setLocalDescription(offer);
                  sendWsEvent('rtc:offer', {
                    roomId: currentRoom,
                    targetSocketId: p.socketId,
                    sdp: offer,
                  });
                } catch {
                  // ignore offer race
                }
              })();
            }
          }
        }
      } else if (event === 'meet:peerLeft') {
        const { roomId, socketId: leftId } = payload as { roomId: string; socketId: string };
        if (roomId !== currentRoom) return;
        const pc = peerConnectionsRef.current.get(leftId);
        if (pc) {
          try {
            pc.close();
          } catch {
            // ignore
          }
          peerConnectionsRef.current.delete(leftId);
        }
        pendingIceRef.current.delete(leftId);
        setRemoteStreams((prev) => {
          if (!prev[leftId]) return prev;
          const copy = { ...prev };
          delete copy[leftId];
          return copy;
        });
      } else if (event === 'rtc:offer') {
        const { roomId, fromSocketId, sdp } = payload as {
          roomId: string;
          fromSocketId: string;
          sdp: RTCSessionDescriptionInit;
        };
        if (roomId !== currentRoom) return;
        const pc = getOrCreatePeerConnection(fromSocketId, roomId);
        void (async () => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            await flushPendingIce(fromSocketId, pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendWsEvent('rtc:answer', {
              roomId,
              targetSocketId: fromSocketId,
              sdp: answer,
            });
          } catch {
            // ignore bad offer
          }
        })();
      } else if (event === 'rtc:answer') {
        const { roomId, fromSocketId, sdp } = payload as {
          roomId: string;
          fromSocketId: string;
          sdp: RTCSessionDescriptionInit;
        };
        if (roomId !== currentRoom) return;
        const pc = peerConnectionsRef.current.get(fromSocketId);
        if (!pc) return;
        void (async () => {
          try {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              await flushPendingIce(fromSocketId, pc);
            }
          } catch {
            // ignore bad answer
          }
        })();
      } else if (event === 'rtc:ice') {
        const { roomId, fromSocketId, candidate } = payload as {
          roomId: string;
          fromSocketId: string;
          candidate: RTCIceCandidateInit;
        };
        if (roomId !== currentRoom || !candidate) return;
        const pc = peerConnectionsRef.current.get(fromSocketId);
        if (!pc || !pc.remoteDescription) {
          const list = pendingIceRef.current.get(fromSocketId) ?? [];
          list.push(candidate);
          pendingIceRef.current.set(fromSocketId, list);
          return;
        }
        void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      } else if (event === 'meet:reaction') {
        const { roomId, username, emoji } = payload as {
          roomId: string;
          username: string;
          emoji: string;
        };
        if (roomId !== currentRoom) return;
        const id = `${Date.now()}-${Math.random()}`;
        setReactions((prev) => [...prev.slice(-6), { id, username, emoji }]);
        window.setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== id));
        }, 3200);
      } else if (event === 'meet:hostCommand') {
        const { roomId, action, byUsername } = payload as {
          roomId: string;
          action: 'mute' | 'kick';
          byUsername: string;
        };
        if (roomId !== currentRoom) return;
        if (action === 'mute') {
          if (localStreamRef.current) {
            for (const track of localStreamRef.current.getAudioTracks()) {
              track.enabled = false;
            }
          }
          setAudioEnabled(false);
          sendWsEvent('meet:updateState', { roomId, audioEnabled: false });
          setMediaNotice(`Muted by @${byUsername}.`);
        } else if (action === 'kick') {
          setActiveRoomId(null);
          activeRoomIdRef.current = null;
          stopMediaAndPeers();
          setMediaNotice(`Removed from call by @${byUsername}.`);
        }
      }
    });
  }, [subscribeWsEvent, getOrCreatePeerConnection, flushPendingIce, sendWsEvent, stopMediaAndPeers]);

  if (!studioUser) return null;

  const activeRoom = activeRoomId ? rooms.find((r) => r.id === activeRoomId) ?? null : null;
  const activePeers = activeRoomId ? meetingParticipants[activeRoomId] ?? [] : [];
  const remotePeers = activePeers.filter((p) => p.socketId !== selfSocketId);
  const canHostActiveRoom =
    Boolean(activeRoom) &&
    (studioUser.isOwner ||
      permissions.isAdmin ||
      permissions.canModerate ||
      activeRoom?.createdBy === studioUser.id);

  const handleToggleMic = async () => {
    if (!activeRoomId) return;
    if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
      const next = !audioEnabled;
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = next;
      }
      setAudioEnabled(next);
      sendWsEvent('meet:updateState', { roomId: activeRoomId, audioEnabled: next });
      return;
    }

    // Acquire mic if joined Listen-Only
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = micStream.getAudioTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([track]);
      } else {
        localStreamRef.current.addTrack(track);
      }
      for (const pc of peerConnectionsRef.current.values()) {
        pc.addTrack(track, localStreamRef.current);
      }
      setAudioEnabled(true);
      setMediaNotice(null);
      sendWsEvent('meet:updateState', { roomId: activeRoomId, audioEnabled: true });
      await renegotiateWithAllPeers(activeRoomId);
    } catch {
      setMediaNotice('Microphone access denied by browser.');
    }
  };

  const handleToggleCamera = async () => {
    if (!activeRoomId) return;
    if (localStreamRef.current && localStreamRef.current.getVideoTracks().length > 0) {
      const next = !videoEnabled;
      for (const track of localStreamRef.current.getVideoTracks()) {
        track.enabled = next;
      }
      setVideoEnabled(next);
      sendWsEvent('meet:updateState', { roomId: activeRoomId, videoEnabled: next });
      return;
    }

    // Request camera if joined Audio-Only or Listen-Only
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const track = camStream.getVideoTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([track]);
      } else {
        localStreamRef.current.addTrack(track);
      }
      for (const pc of peerConnectionsRef.current.values()) {
        pc.addTrack(track, localStreamRef.current);
      }
      setVideoEnabled(true);
      setMediaNotice(null);
      syncLocalVideoPreview();
      sendWsEvent('meet:updateState', { roomId: activeRoomId, videoEnabled: true });
      await renegotiateWithAllPeers(activeRoomId);
    } catch {
      setMediaNotice('Camera not found or permission denied.');
    }
  };

  const handleToggleScreenShare = async () => {
    if (!activeRoomId) return;
    if (screenSharing && screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        track.stop();
      }
      screenStreamRef.current = null;
      setScreenSharing(false);
      syncLocalVideoPreview();

      // Restore camera track or null
      const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
      for (const pc of peerConnectionsRef.current.values()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(camTrack);
        }
      }
      sendWsEvent('meet:updateState', { roomId: activeRoomId, screenSharing: false });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const screen = await openScreenOrTabCapture({ withAudio: true });
      const screenTrack = screen.getVideoTracks()[0];
      screenStreamRef.current = screen;
      setScreenSharing(true);
      syncLocalVideoPreview();

      screenTrack.onended = () => {
        void (async () => {
          if (screenStreamRef.current) {
            screenStreamRef.current = null;
            setScreenSharing(false);
            syncLocalVideoPreview();
            const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
            for (const pc of peerConnectionsRef.current.values()) {
              const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
              if (videoSender) {
                await videoSender.replaceTrack(camTrack);
              }
            }
            if (activeRoomIdRef.current) {
              sendWsEvent('meet:updateState', {
                roomId: activeRoomIdRef.current,
                screenSharing: false,
              });
            }
          }
        })();
      };

      let needRenegotiate = false;
      for (const pc of peerConnectionsRef.current.values()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, screen);
          needRenegotiate = true;
        }
      }
      sendWsEvent('meet:updateState', { roomId: activeRoomId, screenSharing: true });
      if (needRenegotiate) {
        await renegotiateWithAllPeers(activeRoomId);
      }
    } catch {
      // user cancelled screen picker
    }
  };

  const handleToggleHand = () => {
    if (!activeRoomId) return;
    const next = !handRaised;
    setHandRaised(next);
    sendWsEvent('meet:updateState', { roomId: activeRoomId, handRaised: next });
  };

  const handleSendReaction = (emoji: string) => {
    if (!activeRoomId) return;
    sendWsEvent('meet:react', { roomId: activeRoomId, emoji });
  };

  const handleHostAction = (action: 'mute' | 'kick', targetSocketId: string) => {
    if (!activeRoomId) return;
    sendWsEvent('meet:hostAction', { roomId: activeRoomId, action, targetSocketId });
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await authFetch('/api/meetings', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          mode: newMode,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCreateError((data as { error?: string } | null)?.error || 'Could not create room.');
        return;
      }
      const created = data as MeetingRoom;
      onRoomCreated(created);
      setNewTitle('');
      setNewDesc('');
      setShowCreateModal(false);
      await joinMeeting(created.id, created.mode);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    const res = await authFetch(`/api/meetings/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      if (activeRoomId === roomId) {
        leaveMeeting();
      }
      onRoomDeleted(roomId);
    }
  };

  const handleRingUser = async (targetUserId?: string) => {
    if (!activeRoomId) return;
    setRingingTarget(targetUserId ?? 'all');
    setRingStatus(null);
    try {
      const res = await authFetch('/api/meetings/ring', {
        method: 'POST',
        body: JSON.stringify({
          roomId: activeRoomId,
          targetUserId,
          mode: videoEnabled ? 'video' : 'audio',
        }),
      });
      if (res.ok) {
        setRingStatus(targetUserId ? 'Ringing member...' : 'Ringing all online studio members!');
      }
    } finally {
      setRingingTarget(null);
    }
  };

  const handleCopyInvite = (room: MeetingRoom) => {
    const text = `Join "${room.title}" on Zayro Studio Meet & Calls!`;
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(room.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === room.id ? null : prev)), 2000);
  };

  const totalLiveInCalls = Object.values(meetingParticipants).reduce(
    (sum, list) => sum + list.length,
    0
  );

  // === ACTIVE IN-CALL STAGE ===
  if (activeRoomId && activeRoom) {
    const totalTiles = 1 + remotePeers.length;
    const gridCols =
      totalTiles <= 1
        ? 'grid-cols-1 max-w-3xl mx-auto'
        : totalTiles === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : totalTiles <= 4
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

    return (
      <div className="space-y-4">
        {/* Call Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <h2 className="text-base font-bold text-slate-100 truncate">{activeRoom.title}</h2>
              <span className="text-xs font-mono tabular-nums text-cyan-300 shrink-0">
                {Math.max(1, activePeers.length)} in call
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">{activeRoom.description}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRingStatus(null);
                setShowInviteModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5" />
              Ring / Invite
            </button>
            <button
              type="button"
              onClick={() => handleCopyInvite(activeRoom)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedId === activeRoom.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Info
                </>
              )}
            </button>
          </div>
        </div>

        {mediaNotice && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
            <span>{mediaNotice}</span>
            <div className="flex items-center gap-2 shrink-0">
              {typeof window !== 'undefined' && window.self !== window.top && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-100 font-medium hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open Direct Tab
                </a>
              )}
              <button
                type="button"
                onClick={() => void joinMeeting(activeRoom.id, activeRoom.mode)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Retry Devices
              </button>
            </div>
          </div>
        )}

        {/* Video / Audio Tile Stage */}
        <div className="relative bg-slate-900/60 border border-slate-800 rounded-xl p-4">
          {reactions.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {reactions.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                >
                  <span>{r.emoji}</span>
                  <span className="text-slate-400">@{r.username}</span>
                </span>
              ))}
            </div>
          )}

          <div className={`grid ${gridCols} gap-4`}>
            {/* Local User Tile */}
            <div className="relative aspect-video bg-slate-950 border border-cyan-500/40 rounded-xl overflow-hidden flex flex-col items-center justify-center">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${
                  videoEnabled || screenSharing ? 'block' : 'hidden'
                } ${screenSharing ? '' : '-scale-x-100'}`}
              />

              {!videoEnabled && !screenSharing && (
                <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                  <div
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 ${
                      audioEnabled ? 'border-cyan-400' : 'border-slate-700'
                    }`}
                  >
                    <SafeImage
                      src={studioUser.avatarUrl}
                      alt={studioUser.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    {audioEnabled ? (
                      <>
                        <Mic className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Audio Live</span>
                      </>
                    ) : (
                      <>
                        <MicOff className="w-3.5 h-3.5 text-slate-500" />
                        <span>Muted</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {handRaised && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold flex items-center gap-1">
                  <Hand className="w-3.5 h-3.5" />
                  <span>Hand Raised</span>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-cyan-300 truncate">
                    {studioUser.name} (You)
                  </span>
                  <AdminBadgeIcon
                    username={studioUser.username}
                    member={studioUser}
                    ranks={ranks}
                    isOwner={studioUser.isOwner}
                    isAdmin={permissions.isAdmin}
                  />
                </div>
                {!audioEnabled && <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
              </div>
            </div>

            {/* Remote Participants */}
            {remotePeers.map((peer) => (
              <RemotePeerTile
                key={peer.socketId}
                participant={peer}
                stream={remoteStreams[peer.socketId] ?? null}
                member={members.find((m) => m.id === peer.userId)}
                ranks={ranks}
                canHost={canHostActiveRoom}
                onHostAction={handleHostAction}
              />
            ))}
          </div>

          {remotePeers.length === 0 && (
            <div className="mt-4 text-center py-3 text-xs text-slate-400 border-t border-slate-800/80">
              Waiting for other Zayro Studio members to join this call. Use{' '}
              <span className="text-cyan-300 font-medium">Ring / Invite</span> above to alert someone!
            </div>
          )}
        </div>

        {/* Call Control Dock */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleMic()}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                audioEnabled
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
              }`}
            >
              {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{audioEnabled ? 'Mute' : 'Unmute'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleCamera()}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                videoEnabled
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-100'
              }`}
            >
              {videoEnabled ? <Video className="w-4 h-4 text-cyan-400" /> : <VideoOff className="w-4 h-4" />}
              <span>{videoEnabled ? 'Stop Cam' : 'Start Cam'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleScreenShare()}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                screenSharing
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-slate-100'
              }`}
            >
              <MonitorUp className="w-4 h-4" />
              <span>{screenSharing ? 'Stop Share' : 'Share Screen'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleHand}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                handRaised
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-slate-100'
              }`}
            >
              <Hand className="w-4 h-4" />
              <span>Raise Hand</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendReaction(emoji)}
                  className="px-2 py-1 rounded hover:bg-slate-800 text-sm transition-colors"
                  title={`Send ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={leaveMeeting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave Call</span>
            </button>
          </div>
        </div>

        {/* Invite / Ring Modal */}
        {showInviteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
                <h3 className="text-base font-semibold text-slate-100">Ring Studio Members</h3>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <button
                  type="button"
                  disabled={ringingTarget === 'all'}
                  onClick={() => void handleRingUser(undefined)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 disabled:opacity-60"
                >
                  <BellRing className="w-4 h-4" />
                  <span>Ring All Online Members</span>
                </button>

                {ringStatus && (
                  <p className="text-xs text-emerald-400 text-center">{ringStatus}</p>
                )}

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                  {members
                    .filter((m) => m.id !== studioUser.id)
                    .map((m) => (
                      <div
                        key={m.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                            <SafeImage
                              src={m.avatarUrl}
                              alt={m.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                              <span className="truncate">{m.name}</span>
                              <AdminBadgeIcon username={m.username} member={m} ranks={ranks} />
                            </div>
                            <div className="text-xs text-slate-500 truncate">@{m.username}</div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={ringingTarget === m.id}
                          onClick={() => void handleRingUser(m.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700 whitespace-nowrap shrink-0"
                        >
                          {ringingTarget === m.id ? 'Ringing...' : 'Ring'}
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // === MEETING LOBBY / ROOMS LIST ===
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Meet & Calls</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Real-time peer-to-peer WebRTC Video Calls, Audio Rooms, and Screen Sharing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono tabular-nums text-slate-300">
            <Users className="w-3.5 h-3.5 text-cyan-400" />
            {totalLiveInCalls} in calls
          </span>
          <button
            type="button"
            onClick={() => {
              setNewMode('audio');
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Headphones className="w-4 h-4 text-emerald-400" />
            New Audio Room
          </button>
          <button
            type="button"
            onClick={() => {
              setNewMode('video');
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Video Meeting
          </button>
        </div>
      </div>

      {mediaNotice && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200">
          {mediaNotice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const peers = meetingParticipants[room.id] ?? [];
          const canDelete =
            !room.isOfficial &&
            (room.createdBy === studioUser.id ||
              studioUser.isOwner ||
              permissions.isAdmin ||
              permissions.canModerate);

          return (
            <div
              key={room.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        room.mode === 'video'
                          ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {room.mode === 'video' ? (
                        <Video className="w-5 h-5" />
                      ) : (
                        <Headphones className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-100 truncate">
                        {room.title}
                      </h3>
                      <div className="text-xs text-slate-400 truncate">
                        by @{room.createdByUsername}
                        {room.isOfficial ? ' · Official' : ''}
                      </div>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteRoom(room.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0"
                      aria-label={`Delete ${room.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-400 line-clamp-2">{room.description}</p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {peers.length > 0 ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex -space-x-2">
                        {peers.slice(0, 4).map((p) => (
                          <div
                            key={p.socketId}
                            className="w-6 h-6 rounded-full overflow-hidden border border-slate-900"
                          >
                            <SafeImage
                              src={p.avatarUrl}
                              alt={p.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-emerald-400 font-medium">
                        {peers.length} live
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Empty room · Ready to join</span>
                  )}

                  <span className="text-[11px] font-medium text-slate-400">
                    {room.mode === 'video' ? 'Video & Voice' : 'Voice Only'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  disabled={joining}
                  onClick={() => void joinMeeting(room.id, 'video')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  Join Video
                </button>
                <button
                  type="button"
                  disabled={joining}
                  onClick={() => void joinMeeting(room.id, 'audio')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs font-medium hover:bg-slate-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  Join Audio
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Meeting Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">
                Create {newMode === 'video' ? 'Video Meeting' : 'Audio Call Room'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setNewMode('video')}
                  className={`py-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    newMode === 'video'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  Video Call
                </button>
                <button
                  type="button"
                  onClick={() => setNewMode('audio')}
                  className={`py-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    newMode === 'audio'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5" />
                  Audio Room
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Room Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="BedWars Squad Strategy Call"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Description (optional)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Screen sharing & squad planning"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {createError && <p className="text-xs text-rose-400">{createError}</p>}

              <button
                type="submit"
                disabled={creating}
                className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60"
              >
                {creating ? 'Starting...' : 'Create & Join Call'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
