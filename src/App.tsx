import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Command,
  Menu,
  Palette,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BoardsView } from './components/BoardsView';
import { ChannelsView } from './components/ChannelsView';
import { CommandPalette } from './components/CommandPalette';
import { ComposePinModal } from './components/ComposePinModal';
import { CustomizerDrawer } from './components/CustomizerDrawer';
import { DirectMessagesView } from './components/DirectMessagesView';
import { ExploreFeedView } from './components/ExploreFeedView';
import { LeftSidebar } from './components/LeftSidebar';
import { NotificationsView } from './components/NotificationsView';
import { PinDetailModal } from './components/PinDetailModal';
import { ProfileView } from './components/ProfileView';
import { PublicProfileModal } from './components/PublicProfileModal';
import { RightOnlineRail } from './components/RightOnlineRail';
import { WatchTogetherView } from './components/WatchTogetherView';
import {
  createChatWebSocket,
  createLiveComment,
  createLivePost,
  deleteLivePost,
  fetchLiveWorkspace,
  fetchMe,
  fetchPostComments,
  fetchPostDetail,
  fetchRoomMessages,
  getAuthToken,
  markAllNotificationsSeen,
  markRoomRead,
  reactChatMessage,
  sendChatMessageRest,
  setAuthToken,
  toggleBookmarkLivePost,
  toggleFollowLiveUser,
  toggleLikeLivePost,
  updateLiveProfile,
  uploadImageDataUrl,
} from './services/progressApi';
import {
  buildSafeRichPostHtml,
  encodeStickerMessage,
  makeDmRoomId,
  mapBackendCommentToPinComment,
  mapBackendConversationToDmThread,
  mapBackendMessageToChannelMessage,
  mapBackendNotification,
  mapBackendPostToPin,
  mapBackendRoomToChannel,
  mapBackendUserToMaker,
  type BackendChatMessage,
  type BackendNotification,
  type BackendUser,
} from './utils/backendAdapter';
import {
  CURRENT_USER_ID,
  DEFAULT_PREFERENCES,
  SEED_BOARDS,
  SEED_CHANNELS,
  SEED_CHANNEL_MESSAGES,
  SEED_DM_THREADS,
  SEED_MAKERS,
  SEED_NOTIFICATIONS,
  SEED_PINS,
  SEED_WATCH_CHAT,
  SEED_WATCH_SESSIONS,
  STUDIO_THEMES,
} from './data/seedData';
import type {
  ChannelMessage,
  ChatChannel,
  DirectThread,
  FeedCategory,
  MakerProfile,
  NotificationItem,
  ProgressPin,
  SavedBoard,
  StudioPreferences,
  StudioView,
  ThemeId,
  WatchChatMessage,
} from './types/studio';
import {
  countUnreadDirectMessages,
  countUnreadNotifications,
  togglePinSavedInBoard,
} from './utils/studioLogic';

const STORAGE_KEY = 'progress_studio_v1_state';

interface PersistedState {
  preferences: StudioPreferences;
  pins: ProgressPin[];
  boards: SavedBoard[];
  makers: MakerProfile[];
  channels: ChatChannel[];
  channelMessages: ChannelMessage[];
  dmThreads: DirectThread[];
  watchChat: WatchChatMessage[];
  notifications: NotificationItem[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const seedMakerMap = Object.fromEntries(SEED_MAKERS.map((m) => [m.id, m]));
      const hydratedMakers = (parsed.makers ?? SEED_MAKERS).map((m) => ({
        ...seedMakerMap[m.id],
        ...m,
        avatarSticker: m.avatarSticker ?? seedMakerMap[m.id]?.avatarSticker,
      }));
      const cachedPins = parsed.pins ?? SEED_PINS;
      const existingPinIds = new Set(cachedPins.map((p) => p.id));
      const newSeedPins = SEED_PINS.filter((p) => !existingPinIds.has(p.id));

      return {
        preferences: { ...DEFAULT_PREFERENCES, ...parsed.preferences },
        pins: [...cachedPins, ...newSeedPins],
        boards: parsed.boards ?? SEED_BOARDS,
        makers: hydratedMakers,
        channels: parsed.channels ?? SEED_CHANNELS,
        channelMessages: parsed.channelMessages ?? SEED_CHANNEL_MESSAGES,
        dmThreads: parsed.dmThreads ?? SEED_DM_THREADS,
        watchChat: parsed.watchChat ?? SEED_WATCH_CHAT,
        notifications: parsed.notifications ?? SEED_NOTIFICATIONS,
      };
    }
  } catch {
    // Fallback cleanly to deterministic seed state
  }

  return {
    preferences: DEFAULT_PREFERENCES,
    pins: SEED_PINS,
    boards: SEED_BOARDS,
    makers: SEED_MAKERS,
    channels: SEED_CHANNELS,
    channelMessages: SEED_CHANNEL_MESSAGES,
    dmThreads: SEED_DM_THREADS,
    watchChat: SEED_WATCH_CHAT,
    notifications: SEED_NOTIFICATIONS,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [preferences, setPreferences] = useState<StudioPreferences>(initial.preferences);
  const [pins, setPins] = useState<ProgressPin[]>(initial.pins);
  const [boards, setBoards] = useState<SavedBoard[]>(initial.boards);
  const [makers, setMakers] = useState<MakerProfile[]>(initial.makers);
  const [channels, setChannels] = useState<ChatChannel[]>(initial.channels);
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>(
    initial.channelMessages
  );
  const [dmThreads, setDmThreads] = useState<DirectThread[]>(initial.dmThreads);
  const [watchChat, setWatchChat] = useState<WatchChatMessage[]>(initial.watchChat);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initial.notifications
  );

  const [activeView, setActiveView] = useState<StudioView>('explore');
  const [activeCategory, setActiveCategory] = useState<FeedCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [activeDmThreadId, setActiveDmThreadId] = useState<string>(
    initial.dmThreads[0]?.id ?? ''
  );
  const [selectedMakerId, setSelectedMakerId] = useState<string | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileOnlineOpen, setMobileOnlineOpen] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [profileModalUsername, setProfileModalUsername] = useState<string | null>(null);

  const handleUpdateProfile = async (updates: Partial<MakerProfile>) => {
    if (!liveUser) return;
    const res = await updateLiveProfile(liveUser.id, updates);
    if (res.ok && res.data) {
      setLiveUser(res.data);
      setMakers((prev) =>
        prev.map((m) =>
          m.id === liveUser.id || m.handle === liveUser.username
            ? { ...m, ...updates }
            : m
        )
      );
    }
  };

  const [liveUser, setLiveUser] = useState<BackendUser | null>(null);
  const [liveDailyPrompt, setLiveDailyPrompt] = useState<string | null>(null);
  const [activeLiveChannelId, setActiveLiveChannelId] = useState<string>('global');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const liveUserRef = useRef<BackendUser | null>(null);
  liveUserRef.current = liveUser;

  // Persist demo sandbox to localStorage only when not in a live authenticated session
  useEffect(() => {
    if (liveUser) return;
    try {
      const payload: PersistedState = {
        preferences,
        pins,
        boards,
        makers,
        channels,
        channelMessages,
        dmThreads,
        watchChat,
        notifications,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    liveUser,
    preferences,
    pins,
    boards,
    makers,
    channels,
    channelMessages,
    dmThreads,
    watchChat,
    notifications,
  ]);

  // Apply active theme + custom accent color
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-studio-theme', preferences.theme);
    root.style.setProperty('--studio-accent', preferences.accentColor);
  }, [preferences.theme, preferences.accentColor]);

  // Global keyboard shortcuts (Monkeytype-inspired snappiness)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }

      if (e.key === 'Escape') {
        setCommandOpen(false);
        setActivePinId(null);
        setComposerOpen(false);
        setCustomizerOpen(false);
        setMobileMenuOpen(false);
        setMobileOnlineOpen(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (!isTyping && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setComposerOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    window.setTimeout(() => {
      setToastText((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  const hydrateLiveWorkspace = useCallback(async (user: BackendUser) => {
    const data = await fetchLiveWorkspace(user.username);

    if (data.dailyPrompt) {
      setLiveDailyPrompt(data.dailyPrompt);
    }

    const mappedMakers = (data.users ?? [user]).map((u) =>
      mapBackendUserToMaker(u, user, data.statuses)
    );
    if (!mappedMakers.some((m) => m.id === user.username)) {
      mappedMakers.unshift(mapBackendUserToMaker(user, user, data.statuses));
    }
    setMakers(mappedMakers);

    if (data.posts) {
      setPins((prev) => {
        const prevMap = Object.fromEntries(prev.map((p) => [p.id, p]));
        return data.posts!.map((post) =>
          mapBackendPostToPin(post, user.username, prevMap[post.id])
        );
      });
    }

    const bookmarkIds = data.bookmarks.map((b) => b.id);
    setBoards([
      {
        id: 'bookmarks',
        name: 'Saved Bookmarks',
        description: 'Synced with your progressing.online bookmarks.',
        pinIds: bookmarkIds,
        updatedAt: 'live',
      },
    ]);

    const roomList = (data.rooms ?? []).map(mapBackendRoomToChannel);
    if (!roomList.some((r) => r.id === 'global')) {
      roomList.unshift({
        id: 'global',
        slug: 'global',
        topic: 'Community lounge on progressing.online',
        unreadCount: 0,
      });
    }
    setChannels(roomList);
    const defaultRoomId = roomList[0]?.id ?? 'global';
    setActiveLiveChannelId(defaultRoomId);

    const initialMessages = await fetchRoomMessages(defaultRoomId, 50);
    setChannelMessages(
      initialMessages.map((m) => mapBackendMessageToChannelMessage(m, user.username))
    );

    const mappedThreads = data.conversations.map((conv) =>
      mapBackendConversationToDmThread(conv)
    );
    if (mappedThreads.length > 0) {
      const topMsgs = await fetchRoomMessages(mappedThreads[0].id, 50);
      mappedThreads[0] = mapBackendConversationToDmThread(
        data.conversations[0],
        topMsgs
      );
      setActiveDmThreadId(mappedThreads[0].id);
    } else {
      setActiveDmThreadId('');
    }
    setDmThreads(mappedThreads);

    setNotifications(data.notifications.map(mapBackendNotification));
  }, []);

  // Auto-restore live session if JWT token exists in storage
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    let cancelled = false;
    fetchMe().then((meUser) => {
      if (cancelled || !meUser) return;
      setLiveUser(meUser);
      hydrateLiveWorkspace(meUser);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrateLiveWorkspace]);

  // Persistent WebSocket for presence, notifications, channels, and DMs when signed in
  useEffect(() => {
    const token = getAuthToken();
    if (!liveUser || !token) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore close error
        }
        wsRef.current = null;
      }
      return;
    }

    const room =
      activeView === 'channels'
        ? activeLiveChannelId || 'global'
        : activeView === 'dms' && activeDmThreadId
        ? activeDmThreadId
        : 'presence';

    let closed = false;
    let ws: WebSocket;
    try {
      ws = createChatWebSocket(room, token);
    } catch {
      return;
    }
    wsRef.current = ws;

    const sendActivity = () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'activity', active: !document.hidden }));
      }
    };
    ws.addEventListener('open', sendActivity);
    document.addEventListener('visibilitychange', sendActivity);

    ws.addEventListener('message', (event) => {
      if (closed) return;
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const type = payload.type;
      if (type === 'global-presence' && payload.statuses) {
        const statuses = payload.statuses as Record<string, string>;
        setMakers((prev) =>
          prev.map((m) => {
            const st = statuses[m.id] || 'offline';
            return {
              ...m,
              online: st === 'online' || st === 'idle',
              statusText: st === 'online' ? 'active now' : st === 'idle' ? 'away' : 'offline',
            };
          })
        );
      } else if (type === 'notification' && payload.notification) {
        const mapped = mapBackendNotification(payload.notification as BackendNotification);
        setNotifications((prev) =>
          prev.some((n) => n.id === mapped.id) ? prev : [mapped, ...prev]
        );
      } else if (type === 'message' && payload.message) {
        const msg = payload.message as BackendChatMessage;
        const username = liveUserRef.current?.username ?? null;
        if (msg.room && msg.room.startsWith('dm:')) {
          const mappedDm = mapBackendConversationToDmThread(
            { room: msg.room, with: msg.author },
            [msg]
          );
          const singleMsg = mappedDm.messages[0];
          setDmThreads((prev) =>
            prev.map((t) => {
              if (t.id !== msg.room) return t;
              if (t.messages.some((m) => m.id === singleMsg.id)) return t;
              return { ...t, messages: [...t.messages, singleMsg] };
            })
          );
        } else {
          const mappedMsg = mapBackendMessageToChannelMessage(msg, username);
          setChannelMessages((prev) =>
            prev.some((m) => m.id === mappedMsg.id) ? prev : [...prev, mappedMsg]
          );
        }
      } else if (type === 'reaction' && payload.messageId && payload.reactions) {
        const msgId = String(payload.messageId);
        const reactionsObj = payload.reactions as Record<string, string[]>;
        const username = liveUserRef.current?.username ?? null;
        setChannelMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  reactions: Object.entries(reactionsObj).map(([emoji, users]) => ({
                    emoji,
                    count: users.length,
                    reacted: username ? users.includes(username) : false,
                  })),
                }
              : m
          )
        );
      }
    });

    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', sendActivity);
      try {
        ws.close();
      } catch {
        // Ignore close error
      }
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
  }, [liveUser, activeView, activeLiveChannelId, activeDmThreadId]);

  const makersById = useMemo(
    () => Object.fromEntries(makers.map((m) => [m.id, m])),
    [makers]
  );

  const pinsById = useMemo(
    () => Object.fromEntries(pins.map((p) => [p.id, p])),
    [pins]
  );

  const currentUserId = liveUser ? liveUser.username : CURRENT_USER_ID;
  const me = makersById[currentUserId] ?? makers[0];
  const onlineMakers = useMemo(() => makers.filter((m) => m.online), [makers]);
  const unreadNotifications = countUnreadNotifications(notifications);
  const unreadDms = countUnreadDirectMessages(dmThreads);
  const unreadChannels = channels.reduce((acc, c) => acc + c.unreadCount, 0);

  const handleSelectTheme = (themeId: ThemeId) => {
    const themeMeta = STUDIO_THEMES.find((t) => t.id === themeId);
    setPreferences((prev) => ({
      ...prev,
      theme: themeId,
      accentColor: themeMeta?.swatchAccent ?? prev.accentColor,
    }));
  };

  const handleCycleTheme = () => {
    const idx = STUDIO_THEMES.findIndex((t) => t.id === preferences.theme);
    const next = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length];
    handleSelectTheme(next.id);
    showToast(`Theme: ${next.name}`);
  };

  const handleOpenPin = async (pinId: string) => {
    setActivePinId(pinId);
    const [detail, comments] = await Promise.all([
      fetchPostDetail(pinId),
      fetchPostComments(pinId),
    ]);
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.id !== pinId) return pin;
        const mappedComments = comments.map((c) =>
          mapBackendCommentToPinComment(c, makersById)
        );
        const refreshed = detail
          ? mapBackendPostToPin(detail, liveUser?.username ?? null, pin)
          : pin;
        return {
          ...refreshed,
          comments: mappedComments,
        };
      })
    );
  };

  const handleToggleLike = async (pinId: string) => {
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.id !== pinId) return pin;
        const nextLiked = !pin.likedByMe;
        return {
          ...pin,
          likedByMe: nextLiked,
          likes: Math.max(0, pin.likes + (nextLiked ? 1 : -1)),
        };
      })
    );
    if (liveUser) {
      await toggleLikeLivePost(pinId, liveUser.username);
    }
  };

  const handleToggleSaveToBoard = async (boardId: string, pinId: string) => {
    const result = togglePinSavedInBoard(boards, boardId, pinId);
    setBoards(result.boards);
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId
          ? { ...p, saves: Math.max(0, p.saves + (result.added ? 1 : -1)) }
          : p
      )
    );
    const boardName = boards.find((b) => b.id === boardId)?.name ?? 'Board';
    showToast(result.added ? `Saved to ${boardName}` : `Removed from ${boardName}`);
    if (liveUser) {
      await toggleBookmarkLivePost(pinId);
    }
  };

  const handleQuickSave = (pinId: string) => {
    const targetBoard = boards[0];
    if (!targetBoard) return;
    handleToggleSaveToBoard(targetBoard.id, pinId);
  };

  const handleAddComment = async (pinId: string, text: string, stickerUrl?: string) => {
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${Date.now()}`,
                  authorId: me.id,
                  authorName: me.name,
                  authorHandle: me.handle,
                  text,
                  stickerUrl,
                  createdAt: 'just now',
                },
              ],
            }
          : p
      )
    );

    if (liveUser) {
      const encoded = encodeStickerMessage(text, stickerUrl);
      await createLiveComment(pinId, liveUser.username, encoded, null);
    }
  };

  const handleToggleFollow = async (makerId: string) => {
    const target = makersById[makerId];
    const wasFollowing = Boolean(target?.following);
    setMakers((prev) =>
      prev.map((m) =>
        m.id === makerId ? { ...m, following: !m.following } : m
      )
    );
    if (liveUser && target?.backendId) {
      await toggleFollowLiveUser(target.backendId, liveUser.id, wasFollowing);
    }
  };

  const handleUpdateMyAvatarSticker = async (stickerUrl: string) => {
    setMakers((prev) =>
      prev.map((m) =>
        m.id === currentUserId
          ? { ...m, avatarSticker: stickerUrl, avatarImageUrl: undefined }
          : m
      )
    );
    showToast('Updated studio avatar');
    if (liveUser) {
      await updateLiveProfile(liveUser.id, { avatar: stickerUrl });
    }
  };

  const handleCreatePin = async (data: {
    title: string;
    note: string;
    category: ProgressPin['category'];
    aspectRatio: ProgressPin['aspectRatio'];
    visualType: ProgressPin['visualType'];
    imageUrl?: string;
    extraImages?: string[];
    stickerUrl?: string;
    specimenVariant?: ProgressPin['specimenVariant'];
    tags: string[];
  }) => {
    if (liveUser) {
      const uploadOne = async (raw?: string): Promise<string | null> => {
        if (!raw) return null;
        if (!raw.startsWith('data:')) return raw;
        return uploadImageDataUrl(raw);
      };

      const [coverUrl, ...uploadedExtras] = await Promise.all([
        uploadOne(data.imageUrl),
        ...(data.extraImages ?? []).map((u) => uploadOne(u)),
      ]);
      const validExtras = uploadedExtras.filter((u): u is string => Boolean(u));
      const bodyWithSticker = encodeStickerMessage(data.note, data.stickerUrl);
      const res = await createLivePost({
        author: liveUser.username,
        title: data.title,
        content: buildSafeRichPostHtml(bodyWithSticker, validExtras),
        cover: coverUrl,
        excerpt: data.note.slice(0, 140),
        category: data.category,
      });

      if (!res.ok) {
        showToast(res.error);
        return;
      }

      const mappedPin = mapBackendPostToPin(res.post, liveUser.username);
      setPins((prev) => [mappedPin, ...prev]);
      setActiveView('explore');
      setActiveCategory('all');
      showToast('Published to progressing.online');
      return;
    }

    const demoGallery = [data.imageUrl, ...(data.extraImages ?? [])].filter(
      (u): u is string => Boolean(u)
    );
    const newPin: ProgressPin = {
      id: `pin-${Date.now()}`,
      title: data.title,
      note: data.note,
      category: data.category,
      authorId: me.id,
      createdAt: 'just now',
      timestampMs: Date.now(),
      visualType: data.visualType,
      imageUrl: data.imageUrl,
      galleryImages: demoGallery.length > 0 ? demoGallery : undefined,
      stickerUrl: data.stickerUrl,
      aspectRatio: data.aspectRatio,
      specimenVariant: data.specimenVariant,
      specimenMeta:
        data.visualType === 'specimen'
          ? {
              primaryLabel: data.title,
              secondaryLabel: `@${me.handle} · ${data.category}`,
              swatches: ['#F6F4F0', '#FFFFFF', '#E4DFD5', preferences.accentColor, '#181715'],
              codeLine: `log('${data.title.slice(0, 28)}');`,
            }
          : undefined,
      likes: 1,
      likedByMe: true,
      saves: 0,
      comments: [],
      tags: data.tags,
    };

    setPins((prev) => [newPin, ...prev]);
    setActiveView('explore');
    setActiveCategory('all');
    showToast('Published progress pin');
  };

  const handleDeletePin = async (pinId: string) => {
    setActivePinId((curr) => (curr === pinId ? null : curr));
    setPins((prev) => prev.filter((p) => p.id !== pinId));
    setBoards((prev) =>
      prev.map((b) => ({ ...b, pinIds: b.pinIds.filter((id) => id !== pinId) }))
    );
    if (liveUser) {
      const ok = await deleteLivePost(pinId);
      showToast(ok ? 'Deleted entry' : 'Could not delete from server');
    } else {
      showToast('Deleted pin');
    }
  };

  const handleCreateBoard = (name: string, description: string) => {
    const newBoard: SavedBoard = {
      id: `board-${Date.now()}`,
      name,
      description,
      pinIds: [],
      updatedAt: 'just now',
    };
    setBoards((prev) => [newBoard, ...prev]);
    showToast(`Created board "${name}"`);
  };

  const handleOpenDMWithMaker = async (makerId: string) => {
    const targetRoomId = liveUser
      ? makeDmRoomId(liveUser.username, makerId)
      : undefined;
    const existing = dmThreads.find(
      (t) => t.participantId === makerId || (targetRoomId && t.id === targetRoomId)
    );
    if (existing) {
      setActiveDmThreadId(existing.id);
      setDmThreads((prev) =>
        prev.map((t) => (t.id === existing.id ? { ...t, unreadCount: 0 } : t))
      );
      if (liveUser) {
        const msgs = await fetchRoomMessages(existing.id, 50);
        setDmThreads((prev) =>
          prev.map((t) =>
            t.id === existing.id
              ? mapBackendConversationToDmThread(
                  { room: existing.id, with: makerId },
                  msgs
                )
              : t
          )
        );
        markRoomRead(existing.id);
      }
    } else {
      const created: DirectThread = {
        id: targetRoomId ?? `dm-${makerId}-${Date.now()}`,
        participantId: makerId,
        unreadCount: 0,
        messages: [],
      };
      setDmThreads((prev) => [created, ...prev]);
      setActiveDmThreadId(created.id);
      if (liveUser && targetRoomId) {
        const msgs = await fetchRoomMessages(targetRoomId, 50);
        if (msgs.length > 0) {
          setDmThreads((prev) =>
            prev.map((t) =>
              t.id === targetRoomId
                ? mapBackendConversationToDmThread(
                    { room: targetRoomId, with: makerId },
                    msgs
                  )
                : t
            )
          );
        }
      }
    }
    setActiveView('dms');
    setSelectedMakerId(null);
    setMobileOnlineOpen(false);
  };

  const handleSelectChannel = async (channelId: string) => {
    setActiveLiveChannelId(channelId);
    setChannels((prev) =>
      prev.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c))
    );
    if (liveUser) {
      const msgs = await fetchRoomMessages(channelId, 50);
      setChannelMessages((prev) => {
        const others = prev.filter((m) => m.channelId !== channelId);
        return [
          ...others,
          ...msgs.map((m) => mapBackendMessageToChannelMessage(m, liveUser.username)),
        ];
      });
      markRoomRead(channelId);
    }
  };

  const handleSendChannelMessage = async (
    channelId: string,
    text: string,
    codeSnippet?: string,
    stickerUrl?: string
  ) => {
    if (liveUser) {
      const combined = codeSnippet ? `${text}\n\`\`\`\n${codeSnippet}\n\`\`\`` : text;
      const body = encodeStickerMessage(combined, stickerUrl);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && activeView === 'channels') {
        ws.send(JSON.stringify({ type: 'send', body, image: null, replyTo: null }));
        return;
      }
      const res = await sendChatMessageRest({
        room: channelId,
        author: liveUser.username,
        body,
        image: null,
      });
      if (res.ok && res.data) {
        const mapped = mapBackendMessageToChannelMessage(res.data, liveUser.username);
        setChannelMessages((prev) =>
          prev.some((m) => m.id === mapped.id) ? prev : [...prev, mapped]
        );
      }
      return;
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setChannelMessages((prev) => [
      ...prev,
      {
        id: `cm-${Date.now()}`,
        channelId,
        authorId: me.id,
        text,
        codeSnippet,
        stickerUrl,
        createdAt: timeStr,
        reactions: [],
      },
    ]);
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    setChannelMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId) return msg;
        const found = msg.reactions.find((r) => r.emoji === emoji);
        if (!found) {
          return {
            ...msg,
            reactions: [...msg.reactions, { emoji, count: 1, reacted: true }],
          };
        }
        const nextReacted = !found.reacted;
        const nextCount = found.count + (nextReacted ? 1 : -1);
        return {
          ...msg,
          reactions:
            nextCount <= 0
              ? msg.reactions.filter((r) => r.emoji !== emoji)
              : msg.reactions.map((r) =>
                  r.emoji === emoji
                    ? { ...r, count: nextCount, reacted: nextReacted }
                    : r
                ),
        };
      })
    );
    if (liveUser) {
      await reactChatMessage(messageId, emoji);
    }
  };

  const handleSelectDmThread = async (threadId: string) => {
    setActiveDmThreadId(threadId);
    setDmThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
    if (liveUser) {
      const target = dmThreads.find((t) => t.id === threadId);
      const msgs = await fetchRoomMessages(threadId, 50);
      if (target) {
        setDmThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? mapBackendConversationToDmThread(
                  { room: threadId, with: target.participantId },
                  msgs
                )
              : t
          )
        );
      }
      markRoomRead(threadId);
    }
  };

  const handleSendDm = async (threadId: string, text: string, stickerUrl?: string) => {
    if (liveUser) {
      const body = encodeStickerMessage(text, stickerUrl);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && activeView === 'dms' && activeDmThreadId === threadId) {
        ws.send(JSON.stringify({ type: 'send', body, image: null, replyTo: null }));
        return;
      }
      const res = await sendChatMessageRest({
        room: threadId,
        author: liveUser.username,
        body,
        image: null,
      });
      if (res.ok && res.data) {
        const sent = res.data;
        const single = mapBackendConversationToDmThread(
          { room: threadId, with: sent.author },
          [sent]
        ).messages[0];
        setDmThreads((prev) =>
          prev.map((t) =>
            t.id === threadId && !t.messages.some((m) => m.id === single.id)
              ? { ...t, unreadCount: 0, messages: [...t.messages, single] }
              : t
          )
        );
      }
      return;
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setDmThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              unreadCount: 0,
              messages: [
                ...t.messages,
                {
                  id: `dm-msg-${Date.now()}`,
                  senderId: me.id,
                  text,
                  stickerUrl,
                  createdAt: timeStr,
                },
              ],
            }
          : t
      )
    );
  };

  const handleSendWatchChat = (text: string, stickerUrl?: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setWatchChat((prev) => [
      ...prev,
      {
        id: `wc-${Date.now()}`,
        authorId: me.id,
        authorName: me.name,
        text,
        stickerUrl,
        createdAt: timeStr,
      },
    ]);
  };

  const handleOpenNotification = (item: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    if (item.targetPinId && pinsById[item.targetPinId]) {
      handleOpenPin(item.targetPinId);
    } else if (item.type === 'watch') {
      setActiveView('watch');
    } else if (item.type === 'follow') {
      setSelectedMakerId(item.actorId);
    }
  };

  const handleAuthenticated = (user: BackendUser) => {
    setLiveUser(user);
    hydrateLiveWorkspace(user);
    showToast(`Signed in as @${user.username}`);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setLiveUser(null);
    setLiveDailyPrompt(null);
    const demo = loadInitialState();
    setPins(demo.pins);
    setBoards(demo.boards);
    setMakers(demo.makers);
    setChannels(demo.channels);
    setChannelMessages(demo.channelMessages);
    setDmThreads(demo.dmThreads);
    setWatchChat(demo.watchChat);
    setNotifications(demo.notifications);
    setActiveDmThreadId(demo.dmThreads[0]?.id ?? '');
    setSelectedMakerId(null);
    showToast('Signed out · Studio Demo active');
  };

  const activePin = activePinId ? pinsById[activePinId] ?? null : null;

  return (
    <div className="min-h-screen flex w-full">
      {/* Left Navigation Sidebar */}
      <LeftSidebar
        activeView={activeView}
        unreadNotifications={unreadNotifications}
        unreadDms={unreadDms}
        unreadChannels={unreadChannels}
        me={me}
        isLiveSession={Boolean(liveUser)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onOpenComposer={() => setComposerOpen(true)}
        onOpenCustomizer={() => setCustomizerOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Center Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Search & Quick Controls Bar */}
        <header
          className="sticky top-0 z-30 h-14 px-3.5 sm:px-6 border-b flex items-center justify-between gap-2 sm:gap-4 backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--studio-surface) 88%, transparent)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <Menu size={16} />
            </button>

            <div
              className="flex items-center gap-2 flex-1 min-w-0 max-w-xl px-3 py-1.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
              }}
            >
              <Search size={15} className="shrink-0" style={{ color: 'var(--studio-ink-muted)' }} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeView !== 'explore') {
                    setActiveView('explore');
                  }
                }}
                placeholder="Search builds, makers..."
                aria-label="Search builds, makers, notes"
                className="w-full min-w-0 bg-transparent text-sm focus:outline-none"
              />
              <kbd
                className="hidden sm:inline text-[11px] font-mono-tabular px-1.5 py-0.5 rounded border"
                style={{
                  borderColor: 'var(--studio-border)',
                  color: 'var(--studio-ink-muted)',
                }}
              >
                /
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium studio-smooth cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <Command size={13} />
              <span className="font-mono-tabular">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={handleCycleTheme}
              aria-label="Cycle color theme"
              title="Cycle color theme"
              className="p-2 rounded-xl border studio-smooth cursor-pointer"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <Palette size={15} />
            </button>

            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              aria-label="Customize layout and theme"
              className="p-2 rounded-xl border studio-smooth cursor-pointer"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <SlidersHorizontal size={15} />
            </button>

            <button
              type="button"
              onClick={() => setMobileOnlineOpen(true)}
              aria-label={`View ${onlineMakers.length} online makers`}
              className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono-tabular cursor-pointer"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <Users size={14} />
              <span>{onlineMakers.length}</span>
            </button>
          </div>
        </header>

        {/* Main View Canvas */}
        <main className="flex-1 p-4 sm:p-6">
          {activeView === 'explore' && (
            <ExploreFeedView
              pins={pins}
              makersById={makersById}
              boards={boards}
              activeCategory={activeCategory}
              searchQuery={searchQuery}
              preferences={preferences}
              dailyPromptQuestion={liveDailyPrompt}
              onSelectCategory={setActiveCategory}
              onChangeColumns={(cols) =>
                setPreferences((prev) => ({ ...prev, masonryColumns: cols }))
              }
              onResetSearch={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              onOpenPin={handleOpenPin}
              onToggleLike={handleToggleLike}
              onQuickSave={handleQuickSave}
              onOpenMaker={(id) => {
                setSelectedMakerId(id);
                setMobileOnlineOpen(true);
              }}
              onOpenComposer={() => setComposerOpen(true)}
              onJoinWatchTogether={() => setActiveView('watch')}
            />
          )}

          {activeView === 'boards' && (
            <BoardsView
              boards={boards}
              pinsById={pinsById}
              makersById={makersById}
              onCreateBoard={handleCreateBoard}
              onRemovePinFromBoard={handleToggleSaveToBoard}
              onOpenPin={handleOpenPin}
            />
          )}

          {activeView === 'watch' && (
            <WatchTogetherView
              sessions={SEED_WATCH_SESSIONS}
              messages={watchChat}
              onlineMakers={onlineMakers}
              currentUserId={currentUserId}
              onSendChat={handleSendWatchChat}
            />
          )}

          {activeView === 'channels' && (
            <ChannelsView
              channels={channels}
              messages={channelMessages}
              makersById={makersById}
              onSelectChannel={handleSelectChannel}
              onSendMessage={handleSendChannelMessage}
              onToggleReaction={handleToggleReaction}
              onOpenMaker={(id) => {
                setSelectedMakerId(id);
                setMobileOnlineOpen(true);
              }}
            />
          )}

          {activeView === 'dms' && (
            <DirectMessagesView
              threads={dmThreads}
              activeThreadId={activeDmThreadId}
              currentUserId={currentUserId}
              makersById={makersById}
              onSelectThread={handleSelectDmThread}
              onSendMessage={handleSendDm}
              onOpenMaker={(id) => {
                setSelectedMakerId(id);
                setMobileOnlineOpen(true);
              }}
            />
          )}

          {activeView === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              makersById={makersById}
              onMarkAllRead={async () => {
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                if (liveUser) {
                  await markAllNotificationsSeen(liveUser.username);
                }
              }}
              onOpenNotification={handleOpenNotification}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              me={me}
              myPins={pins.filter((p) => p.authorId === me.id)}
              boards={boards}
              isLiveSession={Boolean(liveUser)}
              onOpenPin={handleOpenPin}
              onOpenComposer={() => setComposerOpen(true)}
              onSelectAvatarSticker={handleUpdateMyAvatarSticker}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSignOut={handleSignOut}
              onUpdateProfile={handleUpdateProfile}
            />
          )}
        </main>
      </div>

      {profileModalUsername && (
        <PublicProfileModal
          username={profileModalUsername}
          onClose={() => setProfileModalUsername(null)}
          onOpenPin={handleOpenPin}
          currentUser={me}
        />
      )}

      {/* Compact Right Rail: Current Online People */}
      <RightOnlineRail
        makers={makers}
        currentUserId={currentUserId}
        selectedMakerId={selectedMakerId}
        mobileOpen={mobileOnlineOpen}
        onCloseMobile={() => setMobileOnlineOpen(false)}
        onSelectMaker={setSelectedMakerId}
        onToggleFollow={handleToggleFollow}
        onStartDM={handleOpenDMWithMaker}
        onOpenProfile={setProfileModalUsername}
      />

      {/* Modals & Drawers */}
      {activePin && (
        <PinDetailModal
          pin={activePin}
          author={makersById[activePin.authorId]}
          currentUserId={currentUserId}
          boards={boards}
          onClose={() => setActivePinId(null)}
          onToggleLike={handleToggleLike}
          onToggleSaveToBoard={handleToggleSaveToBoard}
          onAddComment={handleAddComment}
          onToggleFollow={handleToggleFollow}
          onOpenDM={handleOpenDMWithMaker}
          onDeletePin={handleDeletePin}
        />
      )}

      <ComposePinModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onCreatePin={handleCreatePin}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <CustomizerDrawer
        open={customizerOpen}
        preferences={preferences}
        onClose={() => setCustomizerOpen(false)}
        onUpdate={(patch) => setPreferences((prev) => ({ ...prev, ...patch }))}
        onSelectTheme={handleSelectTheme}
        onReset={() => setPreferences(DEFAULT_PREFERENCES)}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onSelectTheme={handleSelectTheme}
        onOpenComposer={() => setComposerOpen(true)}
      />

      {/* Subtle Action Feedback Toast */}
      {toastText && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-lg animate-modal-enter"
          style={{
            backgroundColor: 'var(--studio-ink)',
            color: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          {toastText}
        </div>
      )}
    </div>
  );
}
