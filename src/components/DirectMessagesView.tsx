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
  Gamepad2,
  ImagePlus,
  Loader2,
  Music,
  Phone,
  Radio,
  Reply,
  Search,
  Send,
  SmilePlus,
  X,
} from 'lucide-react';
import {
  createListenSession,
  endListenSession,
  fetchListenSessions,
  fetchRobloxPresence,
  fetchSpotifyNowPlaying,
  fetchSteamNowPlaying,
  fetchUserByIdOrUsername,
  joinListenSession,
  leaveListenSession,
  syncMeToListenSession,
  uploadImageDataUrl,
  type ListenSession,
  type RobloxPresenceResponse,
  type SpotifyNowPlayingTrack,
  type SteamNowPlayingResponse,
} from '../services/progressApi';
import type {
  ChatGameData,
  ChatPollData,
  ChatReplyRef,
  ChatSendPayload,
  ChatSongData,
  DirectThread,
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
import { DmListenBanner } from './SpotifyNowPlayingCard';
import { StickerPicker } from './StickerPicker';

interface DirectMessagesViewProps {
  threads: DirectThread[];
  activeThreadId: string;
  currentUserId?: string;
  currentUserBackendId?: string;
  currentUserSpotifyConnected?: boolean;
  isLiveSession?: boolean;
  typingUsers?: string[];
  makersById: Record<string, MakerProfile>;
  onSelectThread: (threadId: string) => void;
  onStartNewDm?: (makerId: string) => void;
  onSendMessage: (threadId: string, payload: ChatSendPayload) => void;
  onVotePoll?: (messageId: string, optionIndex: number) => void;
  onTyping?: (threadId: string) => void;
  onOpenMaker: (makerId: string) => void;
  onToast?: (msg: string) => void;
}

const GAME_CACHE_TTL = 30_000;

export function DirectMessagesView({
  threads,
  activeThreadId,
  currentUserId = 'me',
  currentUserBackendId,
  currentUserSpotifyConnected = false,
  isLiveSession = false,
  typingUsers = [],
  makersById,
  onSelectThread,
  onStartNewDm,
  onSendMessage,
  onVotePoll,
  onTyping,
  onOpenMaker,
  onToast,
}: DirectMessagesViewProps) {
  const [draft, setDraft] = useState('');
  const [dmLookup, setDmLookup] = useState('');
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

  const [partnerTrack, setPartnerTrack] = useState<SpotifyNowPlayingTrack | null>(null);
  const [partnerSession, setPartnerSession] = useState<ListenSession | null>(null);
  const [myHostSession, setMyHostSession] = useState<ListenSession | null>(null);
  const [robloxPresence, setRobloxPresence] = useState<RobloxPresenceResponse | null>(null);
  const [steamNP, setSteamNP] = useState<SteamNowPlayingResponse | null>(null);
  const [listenBusy, setListenBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const messageLogRef = useRef<HTMLDivElement | null>(null);

  const gameCacheRef = useRef<
    Record<
      string,
      {
        steam: SteamNowPlayingResponse | null;
        roblox: RobloxPresenceResponse | null;
        fetchedAt: number;
      }
    >
  >({});

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];
  const partner = activeThread ? makersById[activeThread.participantId] : undefined;
  const partnerHandle = partner?.handle || activeThread?.participantId || '';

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

  const dmQuickMatches = useMemo(() => {
    const clean = dmLookup.trim().replace(/^@/, '').toLowerCase();
    if (!clean) return [];
    return allMakers
      .filter(
        (m) =>
          m.id !== currentUserId &&
          (m.handle.toLowerCase().includes(clean) ||
            m.name.toLowerCase().includes(clean))
      )
      .slice(0, 5);
  }, [allMakers, currentUserId, dmLookup]);

  useEffect(() => {
    setReplyTo(null);
  }, [activeThread?.id]);

  useEffect(() => {
    const el = messageLogRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeThread?.id, activeThread?.messages.length]);

  useEffect(() => {
    setPartnerTrack(null);
    setPartnerSession(null);
    setRobloxPresence(null);
    setSteamNP(null);

    if (!isLiveSession || !partnerHandle) return;
    let cancelled = false;
    let resolvedPeerId = partner?.backendId || '';

    const pollPresence = async () => {
      const [sessions, lookedUpUser] = await Promise.all([
        fetchListenSessions().catch(() => []),
        !resolvedPeerId
          ? fetchUserByIdOrUsername(partnerHandle).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (cancelled) return;

      if (!resolvedPeerId && lookedUpUser?.id) {
        resolvedPeerId = lookedUpUser.id;
      }

      const foundPartnerSession =
        sessions.find(
          (s) => s.hostUsername.toLowerCase() === partnerHandle.toLowerCase()
        ) ?? null;
      const foundMySession =
        sessions.find(
          (s) => s.hostUsername.toLowerCase() === currentUserId.toLowerCase()
        ) ?? null;
      setPartnerSession(foundPartnerSession);
      setMyHostSession(foundMySession);

      if (resolvedPeerId) {
        const sp = await fetchSpotifyNowPlaying(resolvedPeerId).catch(() => null);
        if (cancelled) return;
        setPartnerTrack(sp?.playing ?? null);

        const cached = gameCacheRef.current[resolvedPeerId];
        if (cached && Date.now() - cached.fetchedAt < GAME_CACHE_TTL) {
          setRobloxPresence(cached.roblox);
          setSteamNP(cached.steam);
        } else {
          const [rb, st] = await Promise.all([
            fetchRobloxPresence(resolvedPeerId).catch(() => null),
            fetchSteamNowPlaying(resolvedPeerId).catch(() => null),
          ]);
          if (cancelled) return;
          const validRoblox = rb?.presence?.inGame ? rb : null;
          const validSteam = st?.playing?.gameName ? st : null;
          gameCacheRef.current[resolvedPeerId] = {
            roblox: validRoblox,
            steam: validSteam,
            fetchedAt: Date.now(),
          };
          setRobloxPresence(validRoblox);
          setSteamNP(validSteam);
        }
      }
    };

    pollPresence();
    const timer = window.setInterval(pollPresence, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isLiveSession, partnerHandle, partner?.backendId, currentUserId]);

  const handleJoinAndSync = async (sessionId: string) => {
    if (!currentUserBackendId) return;
    setListenBusy(true);
    await joinListenSession(sessionId, currentUserBackendId);
    const sync = await syncMeToListenSession(sessionId, currentUserBackendId);
    setListenBusy(false);
    onToast?.(sync.synced ? 'Joined and synced!' : sync.reason || "Couldn't sync.");
    const sessions = await fetchListenSessions().catch(() => []);
    setPartnerSession(
      sessions.find((s) => s.id === sessionId) ?? partnerSession
    );
  };

  const handleSync = async (sessionId: string) => {
    if (!currentUserBackendId) return;
    setListenBusy(true);
    const sync = await syncMeToListenSession(sessionId, currentUserBackendId);
    setListenBusy(false);
    onToast?.(sync.synced ? 'Synced!' : sync.reason || "Couldn't sync.");
  };

  const handleLeave = async (sessionId: string) => {
    if (!currentUserBackendId) return;
    setListenBusy(true);
    await leaveListenSession(sessionId, currentUserBackendId);
    setListenBusy(false);
    const sessions = await fetchListenSessions().catch(() => []);
    setPartnerSession(sessions.find((s) => s.id === sessionId) ?? null);
  };

  const handleEndSession = async (sessionId: string) => {
    if (!currentUserBackendId) return;
    setListenBusy(true);
    await endListenSession(sessionId, currentUserBackendId);
    setListenBusy(false);
    setMyHostSession(null);
    setPartnerSession(null);
    onToast?.('Ended listening session.');
  };

  const handleToggleMySession = async () => {
    if (!currentUserBackendId) return;
    setListenBusy(true);
    if (myHostSession) {
      await endListenSession(myHostSession.id, currentUserBackendId);
      setMyHostSession(null);
      onToast?.('Ended listening session.');
    } else {
      const created = await createListenSession(currentUserBackendId);
      if (created) {
        setMyHostSession(created);
        onToast?.('Listen Together session started!');
      } else {
        onToast?.('Play something on Spotify first to start a session.');
      }
    }
    setListenBusy(false);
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
    if (activeThread && val.trim().length > 0) {
      onTyping?.(activeThread.id);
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
    if (!activeThread) return;
    const trimmed = draft.trim();
    if (!trimmed && !selectedSticker && !stagedImageUrl) return;
    onSendMessage(activeThread.id, {
      text: trimmed,
      stickerUrl: selectedSticker,
      imageUrl: stagedImageUrl,
      replyTo,
    });
    setDraft('');
    setSelectedSticker(undefined);
    setStagedImageUrl(undefined);
    setReplyTo(null);
    closeAllPopovers();
  };

  const handleSendSong = (songData: ChatSongData) => {
    if (!activeThread) return;
    onSendMessage(activeThread.id, {
      text: `🎵 ${songData.name} — ${songData.artists}`,
      songData,
      replyTo,
    });
    if (draft.startsWith('/song')) setDraft('');
    setReplyTo(null);
    setSongSearchOpen(false);
  };

  const handleSendGame = (gameData: ChatGameData) => {
    if (!activeThread) return;
    onSendMessage(activeThread.id, {
      text: `🎮 ${gameData.prompt}`,
      gameData,
    });
    setGamePickerOpen(false);
  };

  const handleCreatePoll = (pollData: ChatPollData, closesAt: string | null) => {
    if (!activeThread) return;
    onSendMessage(activeThread.id, {
      text: `📊 ${pollData.question}`,
      pollData,
      closesAt,
    });
    setPollOpen(false);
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

  const showSpotifyBanner = Boolean(partnerSession || partnerTrack?.isPlaying);
  const activeRobloxGame = robloxPresence?.presence?.inGame
    ? robloxPresence.presence
    : null;
  const activeSteamGame = steamNP?.playing?.gameName ? steamNP.playing : null;

  return (
    <div
      className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] min-h-[560px] md:h-[calc(100vh-7rem)]"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      {/* Left Conversation List */}
      <aside
        className="md:col-span-4 border-b md:border-b-0 md:border-r p-3 space-y-1.5 min-w-0 min-h-0 max-h-56 md:max-h-none overflow-y-auto studio-scrollbar"
        style={{
          borderColor: 'var(--studio-border)',
          backgroundColor: 'var(--studio-surface-muted)',
        }}
      >
        <div
          className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider"
          style={{ color: 'var(--studio-ink-muted)' }}
        >
          Direct Messages
        </div>
        {onStartNewDm && (
          <div className="relative mb-1">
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
                value={dmLookup}
                onChange={(e) => setDmLookup(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && dmQuickMatches.length > 0) {
                    e.preventDefault();
                    onStartNewDm(dmQuickMatches[0].id);
                    setDmLookup('');
                  }
                }}
                placeholder="Message @username…"
                aria-label="Start new direct message"
                className="w-full min-w-0 bg-transparent text-xs focus:outline-none"
              />
            </div>

            {dmQuickMatches.length > 0 && (
              <div
                className="mt-1 rounded-xl border overflow-hidden shadow-md"
                style={{
                  backgroundColor: 'var(--studio-surface)',
                  borderColor: 'var(--studio-border)',
                }}
              >
                {dmQuickMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onStartNewDm(m.id);
                      setDmLookup('');
                    }}
                    className="w-full px-2.5 py-1.5 flex items-center gap-2 text-left text-xs hover:opacity-85 cursor-pointer"
                  >
                    <MakerAvatar maker={m} size="sm" />
                    <span className="font-semibold truncate flex-1">{m.name}</span>
                    <span
                      className="font-mono-tabular font-bold underline"
                      style={{ color: 'var(--studio-ink)' }}
                    >
                      @{m.handle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {threads.map((thread) => {
          const person = makersById[thread.participantId];
          if (!person) return null;
          const isActive = thread.id === activeThread?.id;
          const lastMsg = thread.messages[thread.messages.length - 1];

          return (
            <button
              key={thread.id}
              type="button"
              onClick={() => onSelectThread(thread.id)}
              className="w-full p-2.5 rounded-xl text-left flex items-center gap-3 studio-smooth cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--studio-surface)' : 'transparent',
              }}
            >
              <MakerAvatar
                maker={person}
                size="lg"
                showOnlineDot
                dotBorderColor={
                  isActive ? 'var(--studio-surface)' : 'var(--studio-surface-muted)'
                }
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{person.name}</span>
                  {thread.unreadCount > 0 && (
                    <span
                      className="font-mono-tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: 'var(--studio-accent)',
                        color: 'var(--studio-accent-ink)',
                      }}
                    >
                      {thread.unreadCount}
                    </span>
                  )}
                </div>
                <p
                  className="text-xs truncate mt-0.5"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  {lastMsg?.text ||
                    (lastMsg?.imageUrl ? 'Sent an image' : 'Start a conversation')}
                </p>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Right Active Thread */}
      {activeThread && partner ? (
        <div
          className="md:col-span-8 flex flex-col min-w-0 min-h-0 h-full relative"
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
                Drop image to send to @{partner.handle}
              </span>
            </div>
          )}

          <header
            className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--studio-border)' }}
          >
            <button
              type="button"
              onClick={() => onOpenMaker(partner.id)}
              className="flex items-center gap-3 text-left cursor-pointer hover:opacity-80 studio-smooth min-w-0"
            >
              <MakerAvatar maker={partner} size="md" showOnlineDot />
              <div className="min-w-0">
                <div className="font-display text-sm font-bold truncate">{partner.name}</div>
                <div
                  className="text-xs font-mono-tabular truncate"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  @{partner.handle} · {partner.online ? partner.statusText : 'Offline'}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {isLiveSession && currentUserSpotifyConnected && (
                <button
                  type="button"
                  disabled={listenBusy}
                  onClick={handleToggleMySession}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold studio-smooth cursor-pointer shrink-0 disabled:opacity-50"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: myHostSession
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'var(--studio-surface-muted)',
                    color: myHostSession ? '#10b981' : 'var(--studio-ink)',
                  }}
                >
                  <Radio size={13} />
                  <span>{myHostSession ? 'Listening Live' : 'Listen Together'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToast?.('Voice & video calling coming soon!')}
                aria-label="Voice call (coming soon)"
                title="Voice & video calling coming soon"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer studio-smooth opacity-80 hover:opacity-100"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface-muted)',
                  color: 'var(--studio-ink-muted)',
                }}
              >
                <Phone size={13} />
                <span className="font-mono-tabular text-[11px]">Call · Soon</span>
              </button>
            </div>
          </header>

          {/* Partner Game Presence Banner (Roblox / Steam) */}
          {(activeRobloxGame || activeSteamGame) && (
            <div
              className="px-4 py-2 border-b flex items-center gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
              }}
            >
              {activeRobloxGame?.gameIconUrl ? (
                <img
                  src={activeRobloxGame.gameIconUrl}
                  alt={activeRobloxGame.gameName || 'Roblox'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-rose-500/10 text-rose-500 shrink-0">
                  <Gamepad2 size={14} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-rose-500 font-semibold mr-2">
                  {activeRobloxGame ? 'Playing on Roblox' : 'Playing on Steam'}
                </span>
                <span className="font-semibold truncate">
                  {activeRobloxGame?.gameName || activeSteamGame?.gameName}
                </span>
              </div>
            </div>
          )}

          {/* Partner Spotify Now Playing / Listen Together Banner */}
          {showSpotifyBanner && (
            <DmListenBanner
              partnerHandle={partner.handle}
              track={partnerTrack}
              session={partnerSession}
              currentUsername={currentUserId}
              busy={listenBusy}
              onJoinAndSync={handleJoinAndSync}
              onSync={handleSync}
              onLeave={handleLeave}
              onEndSession={handleEndSession}
            />
          )}

          <div
            ref={messageLogRef}
            className="flex-1 min-h-[260px] md:min-h-0 overflow-y-auto studio-scrollbar p-4 sm:p-5 space-y-3.5"
          >
            {activeThread.messages.length === 0 ? (
              <p
                className="text-sm text-center py-12"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                Say hello to {partner.name} to start a direct thread.
              </p>
            ) : (
              activeThread.messages.map((msg) => {
                const isMe = msg.senderId === currentUserId;
                const senderHandle =
                  makersById[msg.senderId]?.handle || msg.senderId;
                const isHighlighted = highlightedMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    data-msg-id={msg.id}
                    className={`group flex flex-col rounded-xl p-1 -m-1 transition-colors ${
                      isMe ? 'items-end' : 'items-start'
                    }`}
                    style={{
                      backgroundColor: isHighlighted
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
                    }}
                  >
                    <div
                      className={`flex items-end gap-1.5 max-w-[85%] ${
                        isMe ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div className="min-w-0">
                        {msg.songData ? (
                          <div>
                            {msg.replyTo && (
                              <ChatReplyQuote
                                replyTo={msg.replyTo}
                                onJump={jumpToMessage}
                              />
                            )}
                            <ChatSongCard song={msg.songData} />
                          </div>
                        ) : msg.pollData ? (
                          <div>
                            {msg.replyTo && (
                              <ChatReplyQuote
                                replyTo={msg.replyTo}
                                onJump={jumpToMessage}
                              />
                            )}
                            <ChatPollCard
                              messageId={msg.id}
                              poll={msg.pollData}
                              votes={msg.votes}
                              closesAt={msg.closesAt}
                              currentUsername={currentUserId}
                              onVote={(id, idx) => onVotePoll?.(id, idx)}
                            />
                          </div>
                        ) : msg.gameData ? (
                          <div>
                            {msg.replyTo && (
                              <ChatReplyQuote
                                replyTo={msg.replyTo}
                                onJump={jumpToMessage}
                              />
                            )}
                            <ChatGameCard
                              messageId={msg.id}
                              game={msg.gameData}
                              onPromptReply={() => {
                                setReplyTo({
                                  id: msg.id,
                                  author: senderHandle,
                                  body: msg.gameData?.prompt || msg.text,
                                });
                                textInputRef.current?.focus();
                              }}
                            />
                          </div>
                        ) : (
                          (msg.text || msg.replyTo) && (
                            <div className="space-y-1">
                              <div
                                className="px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                                style={{
                                  backgroundColor: isMe
                                    ? 'var(--studio-accent)'
                                    : 'var(--studio-surface-muted)',
                                  color: isMe
                                    ? 'var(--studio-accent-ink)'
                                    : 'var(--studio-ink)',
                                }}
                              >
                                {msg.replyTo && (
                                  <ChatReplyQuote
                                    replyTo={msg.replyTo}
                                    inverted={isMe}
                                    onJump={jumpToMessage}
                                  />
                                )}
                                {msg.text && (
                                  <ChatRichMessageText
                                    text={msg.text}
                                    inverted={isMe}
                                    onOpenMaker={onOpenMaker}
                                  />
                                )}
                              </div>
                              {msg.text && (
                                <ChatLinkPreviewCard
                                  text={msg.text}
                                  isLiveSession={isLiveSession}
                                />
                              )}
                            </div>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo({
                            id: msg.id,
                            author: senderHandle,
                            body:
                              msg.text ||
                              msg.songData?.name ||
                              (msg.imageUrl ? 'Image attachment' : ''),
                          });
                          textInputRef.current?.focus();
                        }}
                        aria-label={`Reply to message from ${senderHandle}`}
                        className="opacity-70 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg cursor-pointer studio-smooth shrink-0"
                        style={{
                          color: 'var(--studio-ink-muted)',
                          backgroundColor: 'var(--studio-surface-muted)',
                        }}
                      >
                        <Reply size={12} />
                      </button>
                    </div>

                    {msg.imageUrl && (
                      <ChatImageAttachment
                        imageUrl={msg.imageUrl}
                        onOpen={(url) => setLightboxUrl(url)}
                      />
                    )}

                    {msg.stickerUrl && (
                      <div
                        className="mt-1.5 inline-flex p-2 rounded-2xl border"
                        style={{
                          backgroundColor: 'var(--studio-sticker-bg)',
                          borderColor: 'var(--studio-border)',
                        }}
                      >
                        <img
                          src={msg.stickerUrl}
                          alt="Direct message cat sticker"
                          referrerPolicy="no-referrer"
                          className="w-24 h-24 object-contain"
                        />
                      </div>
                    )}

                    <span
                      className="mt-1 text-[11px] font-mono-tabular px-1"
                      style={{ color: 'var(--studio-ink-muted)' }}
                    >
                      {msg.createdAt}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="shrink-0">
            <ChatTypingBar typingUsers={typingUsers} />
          </div>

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
              <ChatReplyComposerBar
                replyTo={replyTo}
                onCancel={() => setReplyTo(null)}
              />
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

            <div className="space-y-2">
              <div className="flex items-center gap-2 min-w-0">
                <input
                  ref={textInputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={handleDraftKeyDown}
                  onPaste={handlePaste}
                  placeholder={`Message @${partner.handle} (@mention, /poll, /song, /game)...`}
                  aria-label={`Message ${partner.name}`}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none"
                  style={{ borderColor: 'var(--studio-border)' }}
                />
                <button
                  type="submit"
                  disabled={
                    uploadingImage ||
                    (!draft.trim() && !selectedSticker && !stagedImageUrl)
                  }
                  aria-label="Send direct message"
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
                      backgroundColor: stagedImageUrl
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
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
                      backgroundColor: pollOpen
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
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
                      backgroundColor: songSearchOpen
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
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
                      backgroundColor: gamePickerOpen
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
                    }}
                  >
                    <Gamepad2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen((o) => !o);
                      setSongSearchOpen(false);
                      setGamePickerOpen(false);
                      setPollOpen(false);
                    }}
                    aria-label="Open direct message sticker picker"
                    title="Cat stickers"
                    className="p-2 rounded-xl border studio-smooth cursor-pointer shrink-0"
                    style={{
                      borderColor: 'var(--studio-border)',
                      backgroundColor: pickerOpen
                        ? 'var(--studio-surface-muted)'
                        : 'transparent',
                    }}
                  >
                    <SmilePlus size={15} />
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
      ) : (
        <div className="md:col-span-8 flex items-center justify-center p-10 text-sm opacity-70">
          Select a conversation to begin messaging.
        </div>
      )}

      <SoloGameModal gameId={activeSoloGame} onClose={() => setActiveSoloGame(null)} />
      <ChatImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
