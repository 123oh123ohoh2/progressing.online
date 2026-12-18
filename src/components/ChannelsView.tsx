import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Gamepad2,
  Hash,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Music,
  Plus,
  Reply,
  Search,
  Send,
  SmilePlus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { uploadImageDataUrl } from '../services/progressApi';
import type {
  ChannelMessage,
  ChatChannel,
  ChatGameData,
  ChatPollData,
  ChatReplyRef,
  ChatSendPayload,
  ChatSongData,
  MakerProfile,
  SoloGameId,
} from '../types/studio';
import { ChatGamePickerPopover, SoloGameModal } from './ChatGamesModal';
import {
  ChatGameCard,
  ChatImageAttachment,
  ChatImageLightbox,
  ChatLinkPreviewCard,
  ChatPollCard,
  ChatPollComposerPopover,
  ChatReplyComposerBar,
  ChatReplyQuote,
  ChatRichMessageText,
  ChatSongCard,
  ChatTypingBar,
  MentionAutocompletePopover,
  SpotifySongSearchPopover,
  extractActiveMentionQuery,
  filterMentionCandidates,
  resizeChatImageToDataUrl,
} from './ChatMessageMedia';
import { MakerAvatar } from './MakerAvatar';
import { StickerPicker } from './StickerPicker';

interface ChannelsViewProps {
  channels: ChatChannel[];
  activeChannelId?: string;
  messages: ChannelMessage[];
  makersById: Record<string, MakerProfile>;
  currentUserId?: string;
  isLiveSession?: boolean;
  typingUsers?: string[];
  onSelectChannel: (channelId: string) => void;
  onSendMessage: (channelId: string, payload: ChatSendPayload) => void;
  onVotePoll?: (messageId: string, optionIndex: number) => void;
  onCreateChannel?: (payload: {
    name: string;
    label: string;
    topic?: string;
    isPrivate?: boolean;
  }) => Promise<string | null>;
  onJoinChannel?: (channelId: string) => Promise<void>;
  onLeaveChannel?: (channelId: string) => Promise<void>;
  onShareInvite?: (channelId: string) => Promise<string | null>;
  onTyping?: (channelId: string) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onOpenMaker: (makerId: string) => void;
  onToast?: (msg: string) => void;
}

export function ChannelsView({
  channels,
  activeChannelId: controlledChannelId,
  messages,
  makersById,
  currentUserId = 'me',
  isLiveSession = false,
  typingUsers = [],
  onSelectChannel,
  onSendMessage,
  onVotePoll,
  onCreateChannel,
  onJoinChannel,
  onLeaveChannel,
  onShareInvite,
  onTyping,
  onToggleReaction,
  onOpenMaker,
  onToast,
}: ChannelsViewProps) {
  const [internalChannelId, setInternalChannelId] = useState(channels[0]?.id ?? 'global');
  const activeChannelId = controlledChannelId ?? internalChannelId;
  const [roomSearch, setRoomSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<'all' | 'joined'>('all');

  const [draft, setDraft] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [selectedSticker, setSelectedSticker] = useState<string | undefined>(undefined);
  const [stagedImageUrl, setStagedImageUrl] = useState<string | undefined>(undefined);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatReplyRef | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [songSearchOpen, setSongSearchOpen] = useState(false);
  const [songInitialQuery, setSongInitialQuery] = useState('');
  const [gamePickerOpen, setGamePickerOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [activeSoloGame, setActiveSoloGame] = useState<SoloGameId | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [mentionIdx, setMentionIdx] = useState(0);
  const [mentionDismissed, setMentionDismissed] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomLabel, setNewRoomLabel] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newRoomPrivate, setNewRoomPrivate] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [roomActionBusy, setRoomActionBusy] = useState(false);
  const [sharedInviteUrl, setSharedInviteUrl] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const messageLogRef = useRef<HTMLDivElement | null>(null);

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ??
    channels[0] ?? {
      id: 'global',
      slug: 'global',
      topic: 'Studio global channel',
      unreadCount: 0,
      joined: true,
    };
  const channelMessages = messages.filter((m) => m.channelId === activeChannel.id);

  const allMakers = useMemo(() => Object.values(makersById), [makersById]);
  const activeMention = useMemo(
    () => (mentionDismissed ? null : extractActiveMentionQuery(draft)),
    [draft, mentionDismissed]
  );
  const mentionCandidates = useMemo(
    () =>
      activeMention ? filterMentionCandidates(allMakers, activeMention.query, 6) : [],
    [allMakers, activeMention]
  );

  const filteredChannels = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return channels.filter((ch) => {
      if (roomFilter === 'joined' && ch.id !== 'global' && ch.joined === false) {
        return false;
      }
      if (!q) return true;
      return (
        ch.slug.toLowerCase().includes(q) ||
        ch.topic.toLowerCase().includes(q) ||
        ch.id.toLowerCase().includes(q)
      );
    });
  }, [channels, roomSearch, roomFilter]);

  useEffect(() => {
    const el = messageLogRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeChannel.id, channelMessages.length]);

  const handleSelect = (id: string) => {
    setInternalChannelId(id);
    setReplyTo(null);
    setSharedInviteUrl(null);
    setInviteCopied(false);
    onSelectChannel(id);
  };

  const closeAllPopovers = () => {
    setPickerOpen(false);
    setSongSearchOpen(false);
    setGamePickerOpen(false);
    setPollOpen(false);
  };

  const processImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      onToast?.('Please choose an image file.');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await resizeChatImageToDataUrl(file);
      if (isLiveSession) {
        const uploadedUrl = await uploadImageDataUrl(dataUrl);
        if (uploadedUrl) {
          setStagedImageUrl(uploadedUrl);
        } else {
          onToast?.('Could not upload image. Try a smaller photo.');
        }
      } else {
        setStagedImageUrl(dataUrl);
      }
    } catch {
      onToast?.('Could not read that image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processImageFile(file);
    e.target.value = '';
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        void processImageFile(file);
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processImageFile(file);
  };

  const insertMentionHandle = (handle: string) => {
    if (!activeMention) return;
    const before = draft.slice(0, activeMention.start);
    const nextDraft = `${before}@${handle} `;
    setDraft(nextDraft);
    setMentionIdx(0);
    setMentionDismissed(true);
    window.setTimeout(() => {
      const el = textInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextDraft.length, nextDraft.length);
      }
    }, 0);
  };

  const handleDraftKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (mentionCandidates.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMentionIdx((prev) => (prev + 1) % mentionCandidates.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMentionIdx(
        (prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length
      );
    } else if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      const target = mentionCandidates[mentionIdx] ?? mentionCandidates[0];
      if (target) insertMentionHandle(target.handle);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setMentionDismissed(true);
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    setMentionDismissed(false);
    setMentionIdx(0);
    if (val.trim().length > 0) {
      onTyping?.(activeChannel.id);
    }

    if (val.startsWith('/song ')) {
      const q = val.slice(6);
      if (q.trim().length >= 2) {
        setSongInitialQuery(q.trim());
        setSongSearchOpen(true);
        setPickerOpen(false);
        setGamePickerOpen(false);
        setPollOpen(false);
      }
    } else if (val === '/game') {
      setDraft('');
      setGamePickerOpen(true);
      setPickerOpen(false);
      setSongSearchOpen(false);
      setPollOpen(false);
    } else if (val === '/poll') {
      setDraft('');
      setPollOpen(true);
      setPickerOpen(false);
      setSongSearchOpen(false);
      setGamePickerOpen(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed && !selectedSticker && !stagedImageUrl) return;
    onSendMessage(activeChannel.id, {
      text: trimmed,
      codeSnippet: codeDraft.trim() ? codeDraft.trim() : undefined,
      stickerUrl: selectedSticker,
      imageUrl: stagedImageUrl,
      replyTo,
    });
    setDraft('');
    setCodeDraft('');
    setSelectedSticker(undefined);
    setStagedImageUrl(undefined);
    setReplyTo(null);
    setShowCodeInput(false);
    closeAllPopovers();
  };

  const handleSendSong = (songData: ChatSongData) => {
    onSendMessage(activeChannel.id, {
      text: `🎵 ${songData.name} — ${songData.artists}`,
      songData,
      replyTo,
    });
    if (draft.startsWith('/song')) setDraft('');
    setReplyTo(null);
    setSongSearchOpen(false);
  };

  const handleSendGame = (gameData: ChatGameData) => {
    onSendMessage(activeChannel.id, {
      text: `🎮 ${gameData.prompt}`,
      gameData,
    });
    setGamePickerOpen(false);
  };

  const handleCreatePoll = (pollData: ChatPollData, closesAt: string | null) => {
    onSendMessage(activeChannel.id, {
      text: `📊 ${pollData.question}`,
      pollData,
      closesAt,
    });
    setPollOpen(false);
  };

  const handleCreateRoomSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateChannel) return;
    const rawLabel = newRoomLabel.trim();
    const rawId = (
      newRoomName.trim() ||
      rawLabel
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
    ).slice(0, 40);
    if (!rawId) {
      setCreateError('Enter a room ID (e.g. book-club).');
      return;
    }
    if (!rawLabel) {
      setCreateError('Enter a display name.');
      return;
    }
    setCreateError(null);
    setCreatingRoom(true);
    const err = await onCreateChannel({
      name: rawId,
      label: rawLabel,
      topic: newRoomTopic.trim(),
      isPrivate: newRoomPrivate,
    });
    setCreatingRoom(false);
    if (err) {
      setCreateError(err);
      return;
    }
    setCreateOpen(false);
    setNewRoomName('');
    setNewRoomLabel('');
    setNewRoomTopic('');
    setNewRoomPrivate(false);
  };

  const handleInviteClick = async () => {
    if (!onShareInvite) return;
    setRoomActionBusy(true);
    const url = await onShareInvite(activeChannel.id);
    setRoomActionBusy(false);
    if (url) {
      setSharedInviteUrl(url);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    }
  };

  const handleJoinLeaveClick = async () => {
    setRoomActionBusy(true);
    if (activeChannel.joined === false) {
      await onJoinChannel?.(activeChannel.id);
    } else {
      await onLeaveChannel?.(activeChannel.id);
    }
    setRoomActionBusy(false);
  };

  const jumpToMessage = (messageId: string) => {
    const target = messageLogRef.current?.querySelector(
      `[data-msg-id="${CSS.escape(messageId)}"]`
    ) as HTMLElement | null;
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    window.setTimeout(() => {
      setHighlightedMsgId((curr) => (curr === messageId ? null : curr));
    }, 1200);
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] min-h-[560px] md:h-[calc(100vh-7rem)]"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      {/* Channel / Community List Column */}
      <aside
        className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r p-3 space-y-2 min-w-0 min-h-0 max-h-56 md:max-h-none overflow-y-auto studio-scrollbar"
        style={{
          borderColor: 'var(--studio-border)',
          backgroundColor: 'var(--studio-surface-muted)',
        }}
      >
        <div className="px-1 flex items-center justify-between gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--studio-ink-muted)' }}
          >
            Communities
          </span>
          {onCreateChannel && (
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              aria-label="Create custom chat room"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer studio-smooth hover:opacity-85"
              style={{
                backgroundColor: 'var(--studio-surface)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-ink)',
              }}
            >
              <Plus size={12} />
              <span>New</span>
            </button>
          )}
        </div>

        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <Search size={13} className="shrink-0" style={{ color: 'var(--studio-ink-muted)' }} />
          <input
            type="search"
            value={roomSearch}
            onChange={(e) => setRoomSearch(e.target.value)}
            placeholder="Find rooms…"
            aria-label="Search communities"
            className="w-full min-w-0 bg-transparent text-xs focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl border" style={{ borderColor: 'var(--studio-border)' }}>
          {(['all', 'joined'] as const).map((tab) => {
            const active = roomFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setRoomFilter(tab)}
                className="py-1 rounded-lg text-[11px] font-semibold cursor-pointer studio-smooth"
                style={{
                  backgroundColor: active ? 'var(--studio-surface)' : 'transparent',
                  color: active ? 'var(--studio-ink)' : 'var(--studio-ink-muted)',
                }}
              >
                {tab === 'all' ? 'All rooms' : 'Joined'}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          {filteredChannels.length === 0 ? (
            <p className="text-xs px-2 py-3" style={{ color: 'var(--studio-ink-muted)' }}>
              No matching rooms.
            </p>
          ) : (
            filteredChannels.map((ch) => {
              const active = ch.id === activeChannel.id;
              const isUnjoined = ch.id !== 'global' && ch.joined === false;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelect(ch.id)}
                  className="w-full px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 studio-smooth cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--studio-surface)' : 'transparent',
                    color: active ? 'var(--studio-ink)' : 'var(--studio-ink-muted)',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    {ch.isPrivate ? (
                      <Lock size={13} className="shrink-0 opacity-75" />
                    ) : (
                      <Hash size={14} className="shrink-0 opacity-70" />
                    )}
                    <span className="truncate">{ch.slug}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 shrink-0">
                    {isUnjoined && (
                      <span
                        className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded border"
                        style={{
                          borderColor: 'var(--studio-border)',
                          color: 'var(--studio-ink-muted)',
                        }}
                      >
                        Join
                      </span>
                    )}
                    {ch.unreadCount > 0 && (
                      <span
                        className="font-mono-tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-md"
                        style={{
                          backgroundColor: 'var(--studio-accent)',
                          color: 'var(--studio-accent-ink)',
                        }}
                      >
                        {ch.unreadCount}
                      </span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Channel Stream */}
      <div
        className="md:col-span-8 lg:col-span-9 flex flex-col min-w-0 min-h-0 h-full relative"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        {dragOver && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed rounded-2xl pointer-events-none"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--studio-surface) 88%, transparent)',
              borderColor: 'var(--studio-accent)',
            }}
          >
            <span className="font-display text-sm font-bold">
              Drop image to share in #{activeChannel.slug}
            </span>
          </div>
        )}

        <header
          className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          <div className="min-w-0">
            <div className="font-display text-base font-bold flex items-center gap-1.5 min-w-0">
              {activeChannel.isPrivate ? (
                <Lock size={15} className="shrink-0" />
              ) : (
                <Hash size={16} className="shrink-0" />
              )}
              <span className="truncate">{activeChannel.slug}</span>
              {typeof activeChannel.memberCount === 'number' && (
                <span
                  className="ml-1 inline-flex items-center gap-1 text-[11px] font-mono-tabular font-normal shrink-0"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  <Users size={11} />
                  {activeChannel.memberCount}
                </span>
              )}
            </div>
            <p
              className="text-xs truncate mt-0.5"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              {activeChannel.topic}
              {activeChannel.createdBy ? ` · by @${activeChannel.createdBy}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeChannel.id !== 'global' && onShareInvite && (
              <button
                type="button"
                disabled={roomActionBusy}
                onClick={() => void handleInviteClick()}
                aria-label="Share community invite link"
                title="Generate & copy invite link"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer studio-smooth hover:opacity-90 disabled:opacity-50"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface-muted)',
                  color: 'var(--studio-ink)',
                }}
              >
                <Link2 size={13} />
                <span className="hidden sm:inline">Invite</span>
              </button>
            )}

            {activeChannel.id !== 'global' && (onJoinChannel || onLeaveChannel) && (
              <button
                type="button"
                disabled={roomActionBusy}
                onClick={() => void handleJoinLeaveClick()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer studio-smooth disabled:opacity-50"
                style={{
                  borderColor:
                    activeChannel.joined === false
                      ? 'var(--studio-accent)'
                      : 'var(--studio-border)',
                  backgroundColor:
                    activeChannel.joined === false
                      ? 'var(--studio-accent)'
                      : 'var(--studio-surface-muted)',
                  color:
                    activeChannel.joined === false
                      ? 'var(--studio-accent-ink)'
                      : 'var(--studio-ink)',
                }}
              >
                {activeChannel.joined === false ? (
                  <>
                    <UserPlus size={13} />
                    <span>Join</span>
                  </>
                ) : (
                  <>
                    <LogOut size={13} />
                    <span>Leave</span>
                  </>
                )}
              </button>
            )}
          </div>
        </header>

        {sharedInviteUrl && (
          <div
            className="px-4 py-2 border-b flex items-center justify-between gap-2 text-xs shrink-0"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <div className="min-w-0 flex items-center gap-2">
              <Link2 size={13} className="shrink-0" style={{ color: 'var(--studio-accent)' }} />
              <span className="font-mono-tabular truncate">{sharedInviteUrl}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sharedInviteUrl).catch(() => {});
                  setInviteCopied(true);
                  onToast?.('Invite link copied!');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface)',
                }}
              >
                {inviteCopied ? <Check size={12} /> : <Copy size={12} />}
                <span>{inviteCopied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSharedInviteUrl(null)}
                aria-label="Dismiss invite link"
                className="p-1 opacity-65 hover:opacity-100 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div
          ref={messageLogRef}
          className="flex-1 min-h-[260px] md:min-h-0 overflow-y-auto studio-scrollbar p-4 sm:p-5 space-y-5"
        >
          {channelMessages.map((msg) => {
            const author = makersById[msg.authorId];
            const authorHandle = author?.handle ?? msg.authorId;
            const isHighlighted = highlightedMsgId === msg.id;

            return (
              <div
                key={msg.id}
                data-msg-id={msg.id}
                className="group flex items-start gap-3 rounded-xl p-1 -m-1 transition-colors"
                style={{
                  backgroundColor: isHighlighted
                    ? 'var(--studio-surface-muted)'
                    : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => onOpenMaker(authorHandle)}
                  aria-label={`View ${author?.name ?? authorHandle} profile`}
                  className="shrink-0 cursor-pointer hover:opacity-85 studio-smooth"
                >
                  <MakerAvatar maker={author} size="lg" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenMaker(authorHandle)}
                        className="text-sm font-semibold hover:underline cursor-pointer truncate"
                      >
                        {author?.name ?? msg.authorId}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMaker(authorHandle)}
                        className="text-xs font-mono-tabular font-bold underline decoration-1 underline-offset-2 shrink-0 cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--studio-ink)' }}
                      >
                        @{authorHandle}
                      </button>
                      <span
                        className="text-xs font-mono-tabular shrink-0"
                        style={{ color: 'var(--studio-ink-muted)' }}
                      >
                        · {msg.createdAt}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo({
                          id: msg.id,
                          author: authorHandle,
                          body:
                            msg.text ||
                            msg.songData?.name ||
                            msg.pollData?.question ||
                            (msg.imageUrl ? 'Image attachment' : ''),
                        });
                        textInputRef.current?.focus();
                      }}
                      aria-label={`Reply to ${authorHandle}`}
                      className="opacity-70 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono-tabular cursor-pointer studio-smooth shrink-0"
                      style={{
                        color: 'var(--studio-ink-muted)',
                        backgroundColor: 'var(--studio-surface-muted)',
                      }}
                    >
                      <Reply size={11} />
                      <span>Reply</span>
                    </button>
                  </div>

                  {msg.replyTo && (
                    <div className="mt-1.5 max-w-md">
                      <ChatReplyQuote replyTo={msg.replyTo} onJump={jumpToMessage} />
                    </div>
                  )}

                  {msg.songData ? (
                    <ChatSongCard song={msg.songData} />
                  ) : msg.pollData ? (
                    <ChatPollCard
                      messageId={msg.id}
                      poll={msg.pollData}
                      votes={msg.votes}
                      closesAt={msg.closesAt}
                      currentUsername={currentUserId}
                      onVote={(id, idx) => onVotePoll?.(id, idx)}
                    />
                  ) : msg.gameData ? (
                    <ChatGameCard
                      messageId={msg.id}
                      game={msg.gameData}
                      onPromptReply={() => {
                        setReplyTo({
                          id: msg.id,
                          author: authorHandle,
                          body: msg.gameData?.prompt || msg.text,
                        });
                        textInputRef.current?.focus();
                      }}
                    />
                  ) : (
                    msg.text && (
                      <div className="mt-1 text-sm leading-relaxed">
                        <ChatRichMessageText
                          text={msg.text}
                          onOpenMaker={onOpenMaker}
                        />
                        <ChatLinkPreviewCard
                          text={msg.text}
                          isLiveSession={isLiveSession}
                        />
                      </div>
                    )
                  )}

                  {msg.imageUrl && (
                    <ChatImageAttachment
                      imageUrl={msg.imageUrl}
                      onOpen={(url) => setLightboxUrl(url)}
                    />
                  )}

                  {msg.stickerUrl && (
                    <div
                      className="mt-2 inline-flex p-2 rounded-2xl border"
                      style={{
                        backgroundColor: 'var(--studio-sticker-bg)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      <img
                        src={msg.stickerUrl}
                        alt="Attached cat sticker"
                        referrerPolicy="no-referrer"
                        className="w-24 h-24 object-contain"
                      />
                    </div>
                  )}

                  {msg.codeSnippet && (
                    <pre
                      className="mt-2 p-3 rounded-xl border text-xs font-mono-tabular overflow-x-auto"
                      style={{
                        backgroundColor: 'var(--studio-surface-muted)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      <code>{msg.codeSnippet}</code>
                    </pre>
                  )}

                  {/* Reactions */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {msg.reactions.map((r) => (
                      <button
                        key={r.emoji}
                        type="button"
                        onClick={() => onToggleReaction(msg.id, r.emoji)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-mono-tabular studio-smooth cursor-pointer"
                        style={{
                          borderColor: r.reacted
                            ? 'var(--studio-accent)'
                            : 'var(--studio-border)',
                          backgroundColor: r.reacted
                            ? 'var(--studio-surface-muted)'
                            : 'transparent',
                        }}
                      >
                        <span>{r.emoji}</span>
                        <span>{r.count}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onToggleReaction(msg.id, '🔥')}
                      aria-label="Add fire reaction"
                      className="px-2 py-0.5 rounded-lg text-xs opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      + react
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="shrink-0">
          <ChatTypingBar typingUsers={typingUsers} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="relative p-3 sm:p-4 border-t space-y-2 shrink-0"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {mentionCandidates.length > 0 && (
            <div className="absolute bottom-full left-4 right-4 sm:right-auto mb-2 z-30">
              <MentionAutocompletePopover
                candidates={mentionCandidates}
                activeIndex={mentionIdx}
                onSelect={insertMentionHandle}
              />
            </div>
          )}

          {pickerOpen && (
            <div className="absolute bottom-full left-4 right-4 sm:right-auto sm:w-[348px] mb-2 z-20">
              <StickerPicker
                compact
                selectedUrl={selectedSticker}
                onClose={() => setPickerOpen(false)}
                onSelect={(s) => {
                  setSelectedSticker(s.url);
                  setPickerOpen(false);
                }}
              />
            </div>
          )}

          {songSearchOpen && (
            <div className="absolute bottom-full left-4 right-4 sm:right-auto mb-2 z-20">
              <SpotifySongSearchPopover
                open={songSearchOpen}
                initialQuery={songInitialQuery}
                isLiveSession={isLiveSession}
                onClose={() => setSongSearchOpen(false)}
                onSelectTrack={handleSendSong}
              />
            </div>
          )}

          {gamePickerOpen && (
            <div className="absolute bottom-full left-4 right-4 sm:right-auto mb-2 z-20">
              <ChatGamePickerPopover
                open={gamePickerOpen}
                onClose={() => setGamePickerOpen(false)}
                onSendChatGame={handleSendGame}
                onOpenSoloGame={(id) => setActiveSoloGame(id)}
              />
            </div>
          )}

          {pollOpen && (
            <div className="absolute bottom-full left-4 right-4 sm:right-auto mb-2 z-20">
              <ChatPollComposerPopover
                open={pollOpen}
                onClose={() => setPollOpen(false)}
                onCreatePoll={handleCreatePoll}
              />
            </div>
          )}

          {replyTo && (
            <ChatReplyComposerBar replyTo={replyTo} onCancel={() => setReplyTo(null)} />
          )}

          {(selectedSticker || stagedImageUrl || uploadingImage) && (
            <div className="flex flex-wrap items-center gap-2">
              {uploadingImage && (
                <div
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-mono-tabular"
                  style={{
                    backgroundColor: 'var(--studio-surface-muted)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  <Loader2 size={14} className="animate-spin" />
                  <span>Uploading image…</span>
                </div>
              )}

              {stagedImageUrl && (
                <div
                  className="relative inline-flex rounded-xl border overflow-hidden"
                  style={{ borderColor: 'var(--studio-border)' }}
                >
                  <img
                    src={stagedImageUrl}
                    alt="Staged upload"
                    className="h-14 w-auto object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setStagedImageUrl(undefined)}
                    aria-label="Remove attached image"
                    className="absolute top-1 right-1 p-0.5 rounded-full bg-black/65 text-white hover:bg-black/85 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}

              {selectedSticker && (
                <div
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--studio-sticker-bg)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  <img
                    src={selectedSticker}
                    alt="Selected sticker"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedSticker(undefined)}
                    aria-label="Remove attached sticker"
                    className="p-0.5 text-[#181715]/70 hover:text-[#181715] cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          {showCodeInput && (
            <input
              type="text"
              value={codeDraft}
              onChange={(e) => setCodeDraft(e.target.value)}
              placeholder="Optional code or CSS snippet..."
              aria-label="Optional code snippet"
              className="w-full px-3 py-2 rounded-xl border text-xs font-mono-tabular bg-transparent focus:outline-none"
              style={{ borderColor: 'var(--studio-border)' }}
            />
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-2 min-w-0">
              <input
                ref={textInputRef}
                type="text"
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={handleDraftKeyDown}
                onPaste={handlePaste}
                placeholder={`Message #${activeChannel.slug} (@mention, /poll, /song, /game)...`}
                aria-label={`Message #${activeChannel.slug}`}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none"
                style={{ borderColor: 'var(--studio-border)' }}
              />
              <button
                type="submit"
                disabled={uploadingImage || (!draft.trim() && !selectedSticker && !stagedImageUrl)}
                aria-label="Send channel message"
                className="px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 studio-smooth cursor-pointer disabled:opacity-40 shrink-0"
                style={{
                  backgroundColor: 'var(--studio-accent)',
                  color: 'var(--studio-accent-ink)',
                }}
              >
                <Send size={14} />
                <span>Send</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach image"
                  title="Attach image"
                  className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: stagedImageUrl ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  <ImagePlus size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPollOpen((v) => !v);
                    setPickerOpen(false);
                    setSongSearchOpen(false);
                    setGamePickerOpen(false);
                  }}
                  aria-label="Create poll"
                  title="Create poll (/poll)"
                  className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: pollOpen ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  <BarChart3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSongInitialQuery('');
                    setSongSearchOpen((v) => !v);
                    setPickerOpen(false);
                    setGamePickerOpen(false);
                    setPollOpen(false);
                  }}
                  aria-label="Search Spotify song"
                  title="Share Spotify song (/song)"
                  className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: songSearchOpen ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  <Music size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGamePickerOpen((v) => !v);
                    setPickerOpen(false);
                    setSongSearchOpen(false);
                    setPollOpen(false);
                  }}
                  aria-label="Open chat mini-games"
                  title="Mini-games (/game)"
                  className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: gamePickerOpen ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  <Gamepad2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen((v) => !v);
                    setSongSearchOpen(false);
                    setGamePickerOpen(false);
                    setPollOpen(false);
                  }}
                  aria-label="Open channel sticker picker"
                  title="Cat stickers"
                  className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: pickerOpen ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  <SmilePlus size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowCodeInput((v) => !v)}
                  aria-label="Toggle code snippet input"
                  title="Code snippet"
                  className="px-2.5 py-1.5 rounded-xl border text-xs font-mono-tabular studio-smooth cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: showCodeInput ? 'var(--studio-surface-muted)' : 'transparent',
                  }}
                >
                  {'</>'}
                </button>
              </div>

              <span
                className="hidden sm:inline text-[11px] font-mono-tabular"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                @mention · /poll · /song · /game
              </span>
            </div>
          </div>
        </form>
      </div>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create custom chat room"
        >
          <form
            onSubmit={handleCreateRoomSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden animate-modal-enter"
            style={{
              backgroundColor: 'var(--studio-surface)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
              }}
            >
              <div className="font-display text-sm font-bold flex items-center gap-2">
                <Hash size={15} style={{ color: 'var(--studio-accent)' }} />
                <span>Create Community Room</span>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-mono-tabular uppercase tracking-wider mb-1 opacity-75">
                  Display Name
                </label>
                <input
                  type="text"
                  value={newRoomLabel}
                  onChange={(e) => {
                    const v = e.target.value;
                    setNewRoomLabel(v);
                    if (!newRoomName) {
                      setNewRoomName(
                        v
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-|-$/g, '')
                          .slice(0, 40)
                      );
                    }
                  }}
                  placeholder="e.g. Book Club"
                  maxLength={50}
                  required
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent focus:outline-none"
                  style={{ borderColor: 'var(--studio-border)' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono-tabular uppercase tracking-wider mb-1 opacity-75">
                  Room ID
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) =>
                    setNewRoomName(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, '-')
                        .slice(0, 40)
                    )
                  }
                  placeholder="e.g. book-club"
                  maxLength={40}
                  required
                  className="w-full px-3 py-2 rounded-xl border text-xs font-mono-tabular bg-transparent focus:outline-none"
                  style={{ borderColor: 'var(--studio-border)' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono-tabular uppercase tracking-wider mb-1 opacity-75">
                  Topic (optional)
                </label>
                <input
                  type="text"
                  value={newRoomTopic}
                  onChange={(e) => setNewRoomTopic(e.target.value)}
                  placeholder="What is this room for?"
                  maxLength={120}
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent focus:outline-none"
                  style={{ borderColor: 'var(--studio-border)' }}
                />
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold">Private community</div>
                  <div className="text-[11px]" style={{ color: 'var(--studio-ink-muted)' }}>
                    Only invited or joined members can read messages
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={newRoomPrivate}
                  onChange={(e) => setNewRoomPrivate(e.target.checked)}
                  className="w-4 h-4 accent-[var(--studio-accent)]"
                />
              </label>

              {createError && (
                <p className="text-xs font-medium text-rose-500">{createError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--studio-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer studio-smooth disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--studio-accent)',
                    color: 'var(--studio-accent-ink)',
                  }}
                >
                  {creatingRoom ? 'Creating…' : 'Create Room'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <SoloGameModal gameId={activeSoloGame} onClose={() => setActiveSoloGame(null)} />
      <ChatImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
