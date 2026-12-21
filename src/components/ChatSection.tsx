import React, { useEffect, useRef, useState } from 'react';
import {
  Hash,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ChatGroup, ChatMessage, RankDefinition, StudioUserPublic } from '../types';
import { SafeImage } from './SafeImage';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

interface ChatSectionProps {
  groups: ChatGroup[];
  messages: ChatMessage[];
  members: StudioUserPublic[];
  ranks?: RankDefinition[];
  onlineCount: number;
  wsConnected: boolean;
  requestedRoomId?: string | null;
  onActiveRoomChange?: (roomId: string) => void;
  onGroupCreated: (group: ChatGroup) => void;
  onMessageCreated?: (msg: ChatMessage) => void;
  onStartCall?: (chatRoomId: string, mode: 'audio' | 'video') => Promise<void> | void;
  onOpenPlayerProfile?: (userId: string) => void;
}

const REACTION_EMOJIS = ['🔥', '⚔️', '💎', '😂', 'GG'];

export const ChatSection: React.FC<ChatSectionProps> = ({
  groups,
  messages,
  members,
  ranks,
  onlineCount,
  wsConnected,
  requestedRoomId,
  onActiveRoomChange,
  onGroupCreated,
  onMessageCreated,
  onStartCall,
  onOpenPlayerProfile,
}) => {
  const { studioUser, authFetch, recordChatMessage } = useAuth();
  const [startingCallMode, setStartingCallMode] = useState<'audio' | 'video' | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string>('official-zayro-lounge');
  const [text, setText] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showMediaInput, setShowMediaInput] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [showDmModal, setShowDmModal] = useState(false);

  const messagesListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (requestedRoomId && groups.some((g) => g.id === requestedRoomId)) {
      setActiveRoomId(requestedRoomId);
    }
  }, [requestedRoomId, groups]);

  const activeRoom = groups.find((g) => g.id === activeRoomId) ?? groups[0];
  const roomMessages = messages.filter((m) => m.roomId === activeRoom?.id);

  useEffect(() => {
    if (activeRoom?.id) {
      onActiveRoomChange?.(activeRoom.id);
    }
  }, [activeRoom?.id, onActiveRoomChange]);

  useEffect(() => {
    const el = messagesListRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [roomMessages.length, activeRoom?.id]);

  if (!studioUser) return null;

  const officialGroups = groups.filter((g) => g.type === 'official');
  const customGroups = groups.filter((g) => g.type === 'group');
  const dmRooms = groups.filter((g) => g.type === 'dm');

  const getDmOtherMember = (room: ChatGroup): StudioUserPublic | undefined => {
    if (room.type !== 'dm') return undefined;
    const otherId = room.memberIds.find((id) => id !== studioUser.id);
    return members.find((m) => m.id === otherId);
  };

  const getRoomDisplayName = (room: ChatGroup): string => {
    if (room.type !== 'dm') return room.name;
    const other = getDmOtherMember(room);
    return other ? `${other.name} (@${other.username})` : room.name;
  };

  const activeDmOther = activeRoom ? getDmOtherMember(activeRoom) : undefined;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 640, 0.8);
      setImageBase64(compressed);
      setShowMediaInput(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid image.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    setError(null);
    setSending(true);
    try {
      const res = await authFetch('/api/chat/messages', {
        method: 'POST',
        body: JSON.stringify({
          roomId: activeRoom.id,
          text,
          imageUrl: imageUrl.trim() || undefined,
          imageBase64: imageBase64 || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          res.status === 401
            ? 'Session expired. Please open your profile and sign in again.'
            : (data as { error?: string } | null)?.error || 'Failed to send message.'
        );
        return;
      }
      if (data && typeof (data as ChatMessage).id === 'string') {
        onMessageCreated?.(data as ChatMessage);
      }
      setText('');
      setImageUrl('');
      setImageBase64('');
      setShowMediaInput(false);
      void recordChatMessage().catch(() => {});
    } catch {
      setError('Could not reach chat server.');
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    await authFetch(`/api/chat/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingGroup(true);
    try {
      const res = await authFetch('/api/chat/groups', {
        method: 'POST',
        body: JSON.stringify({
          name: groupName,
          description: groupDesc,
          memberIds: selectedMembers,
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as ChatGroup;
        onGroupCreated(created);
        setActiveRoomId(created.id);
        setGroupName('');
        setGroupDesc('');
        setSelectedMembers([]);
        setShowNewGroupModal(false);
      }
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleStartDm = async (targetUserId: string) => {
    const res = await authFetch('/api/chat/dm', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
    if (res.ok) {
      const dmRoom = (await res.json()) as ChatGroup;
      onGroupCreated(dmRoom);
      setActiveRoomId(dmRoom.id);
      setShowDmModal(false);
    }
  };

  const otherMembers = members.filter((m) => m.id !== studioUser.id);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-11rem)] min-h-[560px]">
      {/* Left Channel & DM Sidebar */}
      <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/60 flex flex-col overflow-hidden max-h-60 lg:max-h-none">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-100">Channels & DMs</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowNewGroupModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              title="Create Group"
            >
              <Plus className="w-3.5 h-3.5" />
              Group
            </button>
            <button
              type="button"
              onClick={() => setShowDmModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 whitespace-nowrap"
              title="Start 1-to-1 DM"
            >
              <UserPlus className="w-3.5 h-3.5" />
              1-to-1
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {/* Official Group */}
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-medium text-slate-500">Official Channel</div>
            {officialGroups.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => setActiveRoomId(room.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                  activeRoom?.id === room.id
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30'
                    : 'text-slate-300 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate flex-1">{room.name}</span>
              </button>
            ))}
          </div>

          {/* Custom Groups */}
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-medium text-slate-500">Community Groups</div>
            {customGroups.length === 0 ? (
              <p className="px-2 text-xs text-slate-500">No custom groups yet.</p>
            ) : (
              customGroups.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setActiveRoomId(room.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                    activeRoom?.id === room.id
                      ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30'
                      : 'text-slate-300 hover:bg-slate-900 border border-transparent'
                  }`}
                >
                  <Hash className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate flex-1">{room.name}</span>
                </button>
              ))
            )}
          </div>

          {/* 1-to-1 DMs */}
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-medium text-slate-500">1-to-1 Direct Chats</div>
            {dmRooms.length === 0 ? (
              <p className="px-2 text-xs text-slate-500">Start a private 1-to-1 DM above.</p>
            ) : (
              dmRooms.map((room) => {
                const dmOther = getDmOtherMember(room);
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setActiveRoomId(room.id)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                      activeRoom?.id === room.id
                        ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30'
                        : 'text-slate-300 hover:bg-slate-900 border border-transparent'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 text-violet-400 shrink-0" />
                    <span className="truncate flex-1">{getRoomDisplayName(room)}</span>
                    {dmOther && <AdminBadgeIcon username={dmOther.username} member={dmOther} ranks={ranks} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Right Active Conversation */}
      <div className="lg:col-span-8 xl:col-span-9 flex flex-col min-h-0">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-100 truncate">
                {activeRoom ? getRoomDisplayName(activeRoom) : 'Chat Media'}
              </h2>
              {activeDmOther && (
                <AdminBadgeIcon username={activeDmOther.username} member={activeDmOther} ranks={ranks} showText />
              )}
              {activeRoom?.isOfficial && (
                <span className="text-xs font-medium text-amber-400 shrink-0">Official</span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate">
              <LinkifyText text={activeRoom?.description || 'Real-time WebSocket chat'} />
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-300 shrink-0">
            {activeRoom && onStartCall && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={startingCallMode !== null}
                  onClick={() => {
                    setStartingCallMode('audio');
                    void Promise.resolve(onStartCall(activeRoom.id, 'audio')).finally(() =>
                      setStartingCallMode(null)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  title="Start Audio Call"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Audio</span>
                </button>
                <button
                  type="button"
                  disabled={startingCallMode !== null}
                  onClick={() => {
                    setStartingCallMode('video');
                    void Promise.resolve(onStartCall(activeRoom.id, 'video')).finally(() =>
                      setStartingCallMode(null)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  title="Start Video Call"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Video</span>
                </button>
              </div>
            )}
            <span className="hidden md:inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              {onlineCount} online
            </span>
            <span aria-hidden="true" className="hidden md:inline text-slate-700">·</span>
            <span className={`font-medium ${wsConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
              {wsConnected ? 'Live' : 'Reconnecting'}
            </span>
          </div>
        </div>

        {/* Message List */}
        <div ref={messagesListRef} className="flex-1 overflow-y-auto p-5 space-y-4">
          {roomMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-1">
              <p className="text-sm font-medium text-slate-300">No messages in this room yet.</p>
              <p className="text-xs">Send a message or photo below to start the conversation.</p>
            </div>
          ) : (
            roomMessages.map((msg) => {
              const isOwn = studioUser.id === msg.uid;
              const senderMember = members.find((m) => m.id === msg.uid);
              const timeLabel = new Date(msg.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] sm:max-w-[72%] rounded-xl px-4 py-3 border ${
                      isOwn
                        ? 'bg-cyan-500/10 border-cyan-500/30'
                        : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs mb-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile?.(msg.uid)}
                        className="inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity"
                      >
                        <div className="w-5 h-5 rounded overflow-hidden border border-slate-700 shrink-0">
                          <SafeImage src={msg.avatarUrl} alt={msg.username} className="w-full h-full object-cover" />
                        </div>
                        <span className={`font-semibold ${isOwn ? 'text-cyan-300' : 'text-violet-300'} hover:underline`}>
                          {msg.name || msg.username}
                        </span>
                      </button>
                      <AdminBadgeIcon
                        username={msg.username}
                        member={senderMember}
                        ranks={ranks}
                        showText
                      />
                      <span className="text-slate-500">@{msg.username}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-500 font-mono tabular-nums">{timeLabel}</span>
                    </div>

                    {msg.text && (
                      <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                        <LinkifyText text={msg.text} />
                      </p>
                    )}

                    {msg.imageUrl && (
                      <div className="mt-2.5 rounded-lg overflow-hidden border border-slate-800 max-w-sm">
                        <SafeImage
                          src={msg.imageUrl}
                          alt={`Shared media by ${msg.username}`}
                          className="w-full max-h-64 object-cover"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      {REACTION_EMOJIS.map((emoji) => {
                        const users = msg.reactions[emoji] ?? [];
                        const reacted = users.includes(studioUser.id);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReact(msg.id, emoji)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs transition-colors ${
                              reacted
                                ? 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-200'
                                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span>{emoji}</span>
                            {users.length > 0 && (
                              <span className="font-mono tabular-nums text-[11px]">{users.length}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Composer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60">
          <form onSubmit={handleSend} className="space-y-2.5">
            {showMediaInput && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste meme/image URL (https://...) or upload a photo"
                  className="flex-1 min-w-[200px] px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <label className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap">
                  {imageBase64 ? 'Photo Ready' : 'Upload Photo'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFilePick} className="sr-only" />
                </label>
              </div>
            )}

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMediaInput((v) => !v)}
                className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
                  showMediaInput
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-100'
                }`}
                aria-label="Toggle media attachment"
              >
                <ImageIcon className="w-4 h-4" />
              </button>

              <input
                type="text"
                maxLength={400}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Message ${activeRoom ? getRoomDisplayName(activeRoom) : 'chat'}...`}
                className="flex-1 px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />

              <button
                type="submit"
                disabled={sending || (!text.trim() && !imageUrl.trim() && !imageBase64)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Create Group Modal */}
      {showNewGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">Create Community Group</h3>
              <button
                type="button"
                onClick={() => setShowNewGroupModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Group Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="BedWars Squad BD"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Description</label>
                <input
                  type="text"
                  maxLength={140}
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Teammates for BedWars duos and squads"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
              {otherMembers.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Invite Members (optional)</label>
                  <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-lg bg-slate-950 border border-slate-800">
                    {otherMembers.map((m) => {
                      const checked = selectedMembers.includes(m.id);
                      return (
                        <label key={m.id} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer py-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedMembers((prev) =>
                                checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                              )
                            }
                          />
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span>{m.name} (@{m.username})</span>
                            <AdminBadgeIcon username={m.username} member={m} ranks={ranks} />
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <button
                type="submit"
                disabled={creatingGroup}
                className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60"
              >
                {creatingGroup ? 'Creating...' : 'Create Group'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 1-to-1 DM Picker Modal */}
      {showDmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">Start 1-to-1 Direct Chat</h3>
              <button
                type="button"
                onClick={() => setShowDmModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto divide-y divide-slate-800/80">
              {otherMembers.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-400">
                  No other registered members yet.
                </p>
              ) : (
                otherMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleStartDm(m.id)}
                    className="w-full flex items-center justify-between gap-3 p-3 hover:bg-slate-800/60 rounded-lg transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                        <SafeImage src={m.avatarUrl} alt={m.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                          <span className="truncate">{m.name}</span>
                          <AdminBadgeIcon username={m.username} member={m} ranks={ranks} showText />
                        </div>
                        <div className="text-xs text-slate-400 truncate">@{m.username}</div>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-cyan-400 shrink-0">Message</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
