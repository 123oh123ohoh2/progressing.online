import { STUDIO_STICKERS } from '../data/stickers';
import type {
  ChannelMessage,
  ChatChannel,
  DirectMessage,
  DirectThread,
  MakerProfile,
  NotificationItem,
  PinComment,
  PostContentBlock,
  ProgressPin,
} from '../types/studio';

export interface BackendUser {
  id: string;
  username: string;
  name?: string;
  avatar?: string | null;
  bio?: string;
  joined?: string;
  timezone?: string;
  following?: string[];
  followers?: string[];
  badges?: string[];
  displayBadge?: string | null;
  streak?: number;
  adminRole?: string;
}

export interface BackendPost {
  id: string;
  author: string;
  title: string;
  date?: string;
  createdAt?: string;
  cover?: string | null;
  excerpt?: string;
  content?: string;
  likes?: number;
  likedBy?: string[];
  category?: string | null;
}

export interface BackendComment {
  id: string;
  postId: string;
  author: string;
  body?: string;
  image?: string | null;
  time?: string;
}

export interface BackendChatRoom {
  room: string;
  label?: string;
  topic?: string;
  unreadCount?: number;
}

export interface BackendConversation {
  room: string;
  with: string;
  lastMessage?: {
    id?: string;
    author?: string;
    body?: string;
    image?: string | null;
    time?: string;
  };
  unreadCount?: number;
}

export interface BackendChatMessage {
  id: string;
  room: string;
  author: string;
  body?: string;
  image?: string | null;
  time?: string;
  reactions?: Record<string, string[]>;
}

export interface BackendNotification {
  id: string;
  type: string;
  actor?: string;
  postId?: string;
  postTitle?: string;
  body?: string;
  time?: string;
  seen?: boolean;
  recipient?: string;
}

const AVATAR_PALETTE = [
  '#D9482B',
  '#2563EB',
  '#2E6F40',
  '#B45309',
  '#7C3AED',
  '#0F766E',
  '#BE185D',
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getStickerTokenId(stickerId: string): string {
  return stickerId === 'duo817' ? '817x2' : stickerId;
}

export function stickerUrlToToken(stickerUrl?: string): string | null {
  if (!stickerUrl) return null;
  const match = STUDIO_STICKERS.find((s) => s.url === stickerUrl);
  if (!match) return null;
  return `:${getStickerTokenId(match.id)}:`;
}

export function tokenToStickerUrl(tokenName: string): string | undefined {
  const clean = tokenName.trim().toLowerCase();
  const normalizedId = clean === '817x2' ? 'duo817' : clean;
  return STUDIO_STICKERS.find((s) => s.id === normalizedId)?.url;
}

export function extractStickerFromText(rawText?: string | null): {
  cleanText: string;
  stickerUrl?: string;
} {
  const text = String(rawText || '').trim();
  if (!text) return { cleanText: '' };

  let foundStickerUrl: string | undefined;
  const cleaned = text
    .replace(/:([a-z0-9_]+):/gi, (full, name: string) => {
      const url = tokenToStickerUrl(name);
      if (url && !foundStickerUrl) {
        foundStickerUrl = url;
        return '';
      }
      return full;
    })
    .replace(/\s+/g, ' ')
    .trim();

  return {
    cleanText: cleaned,
    stickerUrl: foundStickerUrl,
  };
}

export function encodeStickerMessage(text: string, stickerUrl?: string): string {
  const clean = text.trim();
  const token = stickerUrlToToken(stickerUrl);
  if (!token) return clean;
  if (!clean) return token;
  return `${clean} ${token}`;
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function htmlToReadableText(html?: string | null): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|h4|blockquote|li|div)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(withBreaks)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function textToSafeHtml(text: string): string {
  const escape = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return '<p></p>';
  return paragraphs
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

export function normalizeMediaUrl(raw?: string | null): string | undefined {
  const val = String(raw || '').trim();
  if (!val) return undefined;

  const emoticonMatch = val.match(/(?:^|\/)images\/emoticons\/([a-z0-9_]+)\.png$/i);
  if (emoticonMatch) {
    return tokenToStickerUrl(emoticonMatch[1]);
  }

  if (val.startsWith('/assets/')) return val;
  if (/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(val)) return val;

  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      // If the old Supabase storage is bandwidth-limited / offline, we can route through a proxy or render safe cat sticker fallback
      if (parsed.hostname.includes('supabase.co')) {
        // Return original URL but allow image error handlers to gracefully fall back
        return parsed.toString();
      }
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function getAllowedEmbedKind(
  rawSrc?: string | null
): { kind: 'youtube' | 'spotify'; src: string } | null {
  const val = String(rawSrc || '').trim();
  if (!val) return null;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 'youtube.com' ||
        host === 'www.youtube.com' ||
        host === 'youtube-nocookie.com' ||
        host === 'www.youtube-nocookie.com') &&
      parsed.pathname.startsWith('/embed/')
    ) {
      return { kind: 'youtube', src: parsed.toString() };
    }
    if (host === 'open.spotify.com' && parsed.pathname.startsWith('/embed/')) {
      return { kind: 'spotify', src: parsed.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

function extractAttr(attrs: string, attrName: string): string | undefined {
  const re = new RegExp(
    `(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    'i'
  );
  const match = attrs.match(re);
  if (!match) return undefined;
  return decodeHtmlEntities(match[1] ?? match[2] ?? match[3] ?? '');
}

export function parseBackendPostContent(html?: string | null): {
  blocks: PostContentBlock[];
  inlineImages: string[];
} {
  if (!html || !html.trim()) {
    return { blocks: [], inlineImages: [] };
  }

  const blocks: PostContentBlock[] = [];
  const inlineImages: string[] = [];
  const seenImages = new Set<string>();

  let currentKind: 'paragraph' | 'heading' | 'quote' = 'paragraph';
  let textBuffer = '';

  const flushText = () => {
    const cleaned = decodeHtmlEntities(textBuffer)
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    textBuffer = '';
    if (!cleaned) return;
    blocks.push({ type: currentKind, text: cleaned });
  };

  const addImage = (rawSrc?: string, rawAlt?: string) => {
    const src = normalizeMediaUrl(rawSrc);
    if (!src) return;
    if (!seenImages.has(src)) {
      seenImages.add(src);
      inlineImages.push(src);
    }
    blocks.push({
      type: 'image',
      src,
      alt: rawAlt?.trim() || undefined,
    });
  };

  const tokenRe = /<(\/?)([a-z0-9-]+)([^>]*)>|([^<]+)/gi;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(html)) !== null) {
    if (match[4] !== undefined) {
      textBuffer += match[4];
      continue;
    }

    const isClose = match[1] === '/';
    const tag = match[2].toLowerCase();
    const attrs = match[3] || '';

    if (tag === 'script' || tag === 'style') {
      continue;
    }

    if (tag === 'br') {
      if (textBuffer && !textBuffer.endsWith('\n')) {
        textBuffer += '\n';
      }
      continue;
    }

    if (tag === 'img' && !isClose) {
      flushText();
      addImage(extractAttr(attrs, 'src'), extractAttr(attrs, 'alt'));
      continue;
    }

    if (tag === 'iframe' && !isClose) {
      flushText();
      const embed = getAllowedEmbedKind(extractAttr(attrs, 'src'));
      if (embed) {
        blocks.push({ type: 'embed', kind: embed.kind, src: embed.src });
      }
      continue;
    }

    if ((tag === 'video' || tag === 'source') && !isClose) {
      const videoSrc = normalizeMediaUrl(extractAttr(attrs, 'src'));
      if (videoSrc) {
        flushText();
        blocks.push({ type: 'video', src: videoSrc });
      }
      continue;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      flushText();
      currentKind = isClose ? 'paragraph' : 'heading';
      continue;
    }

    if (tag === 'blockquote') {
      flushText();
      currentKind = isClose ? 'paragraph' : 'quote';
      continue;
    }

    if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'figure') {
      flushText();
      if (!isClose && tag === 'li') {
        textBuffer = '• ';
      }
      continue;
    }
  }

  flushText();
  return { blocks, inlineImages };
}

export function buildSafeRichPostHtml(
  text: string,
  extraImageUrls: string[] = []
): string {
  const baseHtml = textToSafeHtml(text);
  const safeExtras = extraImageUrls
    .map((u) => normalizeMediaUrl(u))
    .filter((u): u is string => Boolean(u))
    .map((u) => {
      const escaped = u
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `<p><img src="${escaped}" alt="" /></p>`;
    })
    .join('');
  return `${baseHtml}${safeExtras}`;
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return 'recently';
  const ts = new Date(iso.includes('T') ? iso : `${iso}T12:00:00Z`).getTime();
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatClockTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function normalizeBackendCategory(
  raw?: string | null
): ProgressPin['category'] {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'development' || val === 'dev' || val === 'code' || val === 'tech') {
    return 'development';
  }
  if (val === 'creative' || val === 'art' || val === 'design' || val === 'writing') {
    return 'creative';
  }
  return 'random';
}

export function mapBackendUserToMaker(
  user: BackendUser,
  currentUser: BackendUser | null,
  onlineStatuses: Record<string, string>
): MakerProfile {
  const username = user.username;
  const displayName = (user.name || username).trim();
  const words = displayName.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : displayName.slice(0, 2).toUpperCase() || 'MK';

  const status = onlineStatuses[username] || (currentUser?.username === username ? 'online' : 'offline');
  const online = status === 'online' || status === 'idle';
  const isFollowing = Boolean(currentUser?.following?.includes(username));
  const h = hashString(username);

  const badgeLabel =
    user.displayBadge ||
    (user.badges && user.badges.length > 0 ? user.badges[0] : null);

  return {
    id: username,
    backendId: user.id,
    name: displayName,
    handle: username,
    avatarColor: AVATAR_PALETTE[h % AVATAR_PALETTE.length],
    avatarInitials: initials,
    avatarImageUrl: user.avatar || undefined,
    avatarSticker:
      !user.avatar && STUDIO_STICKERS[h % STUDIO_STICKERS.length]
        ? STUDIO_STICKERS[h % STUDIO_STICKERS.length].url
        : undefined,
    role: badgeLabel ? badgeLabel.replace(/_/g, ' ') : 'Maker',
    bio: user.bio?.trim() || 'Building and logging progress in public.',
    streakDays: typeof user.streak === 'number' ? user.streak : 0,
    online,
    statusText:
      status === 'online' ? 'active now' : status === 'idle' ? 'away' : 'offline',
    following: isFollowing,
  };
}

export function mapBackendPostToPin(
  post: BackendPost,
  currentUsername: string | null,
  existingPin?: ProgressPin
): ProgressPin {
  const parsedContent = parseBackendPostContent(post.content);
  const rawBody = post.content ? htmlToReadableText(post.content) : post.excerpt || '';
  const { cleanText, stickerUrl: bodySticker } = extractStickerFromText(rawBody);
  const note = cleanText || htmlToReadableText(post.excerpt) || post.title;
  const h = hashString(post.id || post.title);
  const iso = post.createdAt || post.date || new Date().toISOString();
  const timestampMs = new Date(iso.includes('T') ? iso : `${iso}T12:00:00Z`).getTime() || Date.now();
  const likedBy = post.likedBy || [];
  const likedByMe = currentUsername ? likedBy.includes(currentUsername) : false;

  const coverUrl = normalizeMediaUrl(post.cover) ?? existingPin?.imageUrl;
  const inlineImages =
    parsedContent.inlineImages.length > 0
      ? parsedContent.inlineImages
      : existingPin?.galleryImages?.filter((u) => u !== coverUrl) ?? [];

  const galleryImages = Array.from(
    new Set([coverUrl, ...inlineImages].filter((u): u is string => Boolean(u)))
  );
  const primaryImage = coverUrl || galleryImages[0];
  const resolvedBlocks =
    parsedContent.blocks.length > 0 ? parsedContent.blocks : existingPin?.bodyBlocks;

  const visualType: ProgressPin['visualType'] = primaryImage
    ? 'image'
    : bodySticker
    ? 'sticker'
    : 'specimen';

  const aspectChoices: ProgressPin['aspectRatio'][] = ['4/3', '3/4', '1/1', '4/5'];
  const category = normalizeBackendCategory(post.category);

  return {
    id: post.id,
    title: post.title || 'Untitled entry',
    note,
    category,
    authorId: post.author,
    createdAt: formatRelativeTime(iso),
    timestampMs,
    visualType,
    imageUrl: primaryImage,
    galleryImages: galleryImages.length > 0 ? galleryImages : undefined,
    bodyBlocks: resolvedBlocks,
    isLivePost: true,
    stickerUrl: bodySticker,
    aspectRatio: visualType === 'image' ? '4/3' : aspectChoices[h % aspectChoices.length],
    specimenVariant: visualType === 'specimen' ? 'type-note' : undefined,
    specimenMeta:
      visualType === 'specimen'
        ? {
            primaryLabel: post.title,
            secondaryLabel: `@${post.author} · ${category}`,
            codeLine: note.slice(0, 64),
          }
        : undefined,
    likes: typeof post.likes === 'number' ? post.likes : likedBy.length,
    likedByMe,
    saves: existingPin?.saves ?? 0,
    comments: existingPin?.comments ?? [],
    tags: post.category ? [category] : ['progress'],
  };
}

export function mapBackendCommentToPinComment(
  comment: BackendComment,
  makersById: Record<string, MakerProfile>
): PinComment {
  const { cleanText, stickerUrl } = extractStickerFromText(comment.body);
  const author = makersById[comment.author];
  return {
    id: comment.id,
    authorId: comment.author,
    authorName: author?.name ?? comment.author,
    authorHandle: comment.author,
    text: cleanText,
    stickerUrl: stickerUrl || comment.image || undefined,
    createdAt: formatRelativeTime(comment.time),
  };
}

export function mapBackendRoomToChannel(room: BackendChatRoom): ChatChannel {
  return {
    id: room.room,
    slug: (room.label || room.room).replace(/^#/, ''),
    topic: room.topic || 'Studio channel',
    unreadCount: room.unreadCount ?? 0,
  };
}

export function mapBackendMessageToChannelMessage(
  msg: BackendChatMessage,
  currentUsername: string | null
): ChannelMessage {
  const { cleanText, stickerUrl } = extractStickerFromText(msg.body);
  const reactions = Object.entries(msg.reactions || {}).map(([emoji, users]) => ({
    emoji,
    count: users.length,
    reacted: currentUsername ? users.includes(currentUsername) : false,
  }));

  return {
    id: msg.id,
    channelId: msg.room,
    authorId: msg.author,
    text: cleanText,
    stickerUrl: stickerUrl || msg.image || undefined,
    createdAt: formatClockTime(msg.time),
    reactions,
  };
}

export function mapBackendConversationToDmThread(
  conv: BackendConversation,
  messages: BackendChatMessage[] = []
): DirectThread {
  const mappedMessages: DirectMessage[] = messages.map((m) => {
    const { cleanText, stickerUrl } = extractStickerFromText(m.body);
    return {
      id: m.id,
      senderId: m.author,
      text: cleanText,
      stickerUrl: stickerUrl || m.image || undefined,
      createdAt: formatClockTime(m.time),
    };
  });

  if (mappedMessages.length === 0 && conv.lastMessage) {
    const { cleanText, stickerUrl } = extractStickerFromText(conv.lastMessage.body);
    mappedMessages.push({
      id: conv.lastMessage.id || `last-${conv.room}`,
      senderId: conv.lastMessage.author || conv.with,
      text: cleanText,
      stickerUrl: stickerUrl || conv.lastMessage.image || undefined,
      createdAt: formatClockTime(conv.lastMessage.time),
    });
  }

  return {
    id: conv.room,
    participantId: conv.with,
    unreadCount: conv.unreadCount ?? 0,
    messages: mappedMessages,
  };
}

export function mapBackendNotification(n: BackendNotification): NotificationItem {
  const rawType = n.type || 'like';
  const type: NotificationItem['type'] =
    rawType === 'reply' || rawType === 'comment'
      ? 'comment'
      : rawType === 'follow'
      ? 'follow'
      : rawType === 'save'
      ? 'save'
      : 'like';

  let message = 'interacted with your studio log';
  if (rawType === 'like') {
    message = `liked your log "${n.postTitle || 'entry'}"`;
  } else if (rawType === 'reply' || rawType === 'comment') {
    message = n.body
      ? `replied "${n.body}" on "${n.postTitle || 'your log'}"`
      : `replied to "${n.postTitle || 'your log'}"`;
  } else if (rawType === 'follow') {
    message = 'started following your studio logs';
  } else if (rawType === 'message') {
    message = n.body ? `sent you a message: "${n.body}"` : 'sent you a direct message';
  } else if (rawType === 'mention') {
    message = n.body ? `mentioned you: "${n.body}"` : 'mentioned you in chat';
  } else if (rawType === 'badge') {
    message = 'awarded you a new studio badge';
  } else if (rawType === 'streak') {
    message = 'celebrated your daily build streak';
  }

  return {
    id: n.id,
    type,
    actorId: n.actor || 'progress',
    message,
    targetPinId: n.postId,
    createdAt: formatRelativeTime(n.time),
    read: Boolean(n.seen),
  };
}

export function makeDmRoomId(usernameA: string, usernameB: string): string {
  return `dm:${[usernameA, usernameB].sort().join(':')}`;
}
