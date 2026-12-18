import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  CornerDownRight,
  ExternalLink,
  Gamepad2,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { fetchLinkPreview, searchSpotifyTracks } from '../services/progressApi';
import type {
  ChatGameData,
  ChatPollData,
  ChatReplyRef,
  ChatSongData,
  LinkPreviewData,
  MakerProfile,
  SpotifySearchTrack,
} from '../types/studio';
import {
  extractFirstHttpUrl,
  parseRichMessageSegments,
} from '../utils/backendAdapter';
import { MakerAvatar } from './MakerAvatar';

const DEMO_FALLBACK_TRACKS: SpotifySearchTrack[] = [
  {
    id: 'demo-1',
    name: 'Nights',
    artists: 'Frank Ocean',
    spotifyUrl: 'https://open.spotify.com/search/Frank%20Ocean%20Nights',
  },
  {
    id: 'demo-2',
    name: 'Resonance',
    artists: 'HOME',
    spotifyUrl: 'https://open.spotify.com/search/HOME%20Resonance',
  },
  {
    id: 'demo-3',
    name: 'Lovers Rock',
    artists: 'TV Girl',
    spotifyUrl: 'https://open.spotify.com/search/TV%20Girl%20Lovers%20Rock',
  },
  {
    id: 'demo-4',
    name: 'Chamber Of Reflection',
    artists: 'Mac DeMarco',
    spotifyUrl: 'https://open.spotify.com/search/Mac%20DeMarco%20Chamber%20Of%20Reflection',
  },
  {
    id: 'demo-5',
    name: 'Midnight Pretenders',
    artists: 'Tomoko Aran',
    spotifyUrl: 'https://open.spotify.com/search/Tomoko%20Aran%20Midnight%20Pretenders',
  },
];

let activePreviewAudio: HTMLAudioElement | null = null;
let activePreviewListener: ((playingUrl: string | null) => void) | null = null;

function stopSharedPreview() {
  if (activePreviewAudio) {
    activePreviewAudio.pause();
    activePreviewAudio = null;
  }
  activePreviewListener?.(null);
}

export function ChatReplyQuote({
  replyTo,
  inverted = false,
  onJump,
}: {
  replyTo: ChatReplyRef;
  inverted?: boolean;
  onJump?: (messageId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onJump?.(replyTo.id)}
      className="w-full text-left mb-1.5 px-2.5 py-1.5 rounded-xl border-l-2 flex items-center gap-2 text-xs transition-opacity hover:opacity-90 cursor-pointer"
      style={{
        borderLeftColor: inverted ? 'var(--studio-accent-ink)' : 'var(--studio-accent)',
        backgroundColor: inverted
          ? 'rgba(255, 255, 255, 0.14)'
          : 'var(--studio-surface)',
        color: inverted ? 'var(--studio-accent-ink)' : 'var(--studio-ink)',
      }}
    >
      <CornerDownRight size={12} className="shrink-0 opacity-75" />
      <span className="font-mono-tabular font-bold underline decoration-1 underline-offset-2 shrink-0">
        @{replyTo.author}
      </span>
      <span className="truncate opacity-80">
        {replyTo.body?.trim() ? replyTo.body.slice(0, 120) : 'Image attachment'}
      </span>
    </button>
  );
}

export function ChatSongCard({ song }: { song: ChatSongData }) {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    return () => {
      if (activePreviewAudio?.src === song.previewUrl) {
        stopSharedPreview();
      }
    };
  }, [song.previewUrl]);

  const handleTogglePreview = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!song.previewUrl) return;

    if (isPlaying && activePreviewAudio) {
      stopSharedPreview();
      return;
    }

    stopSharedPreview();
    const audio = new Audio(song.previewUrl);
    audio.volume = 0.7;
    activePreviewAudio = audio;
    activePreviewListener = (url) => {
      setIsPlaying(url === song.previewUrl);
    };
    audio.addEventListener('ended', () => {
      if (activePreviewAudio === audio) {
        stopSharedPreview();
      }
    });
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        stopSharedPreview();
      });
  };

  const href = song.spotifyUrl || song.trackUrl || '#';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1.5 flex items-center gap-3 p-2.5 rounded-2xl border max-w-xs studio-smooth hover:opacity-95"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
        color: 'var(--studio-ink)',
      }}
    >
      {song.albumArt ? (
        <img
          src={song.albumArt}
          alt={song.name}
          referrerPolicy="no-referrer"
          className="w-11 h-11 rounded-xl object-cover shrink-0"
        />
      ) : (
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'rgba(29, 185, 84, 0.14)',
            color: '#1DB954',
          }}
        >
          <Music size={18} />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold truncate">{song.name}</div>
        <div
          className="text-[11px] truncate mt-0.5"
          style={{ color: 'var(--studio-ink-muted)' }}
        >
          {song.artists}
        </div>
        <div className="inline-flex items-center gap-1 mt-1 text-[10px] font-mono-tabular font-semibold text-[#1DB954]">
          <span>Spotify</span>
          <ExternalLink size={10} />
        </div>
      </div>

      {song.previewUrl && (
        <button
          type="button"
          onClick={handleTogglePreview}
          aria-label={isPlaying ? 'Pause 30s preview' : 'Play 30s preview'}
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer studio-smooth"
          style={{
            backgroundColor: '#1DB954',
            color: '#FFFFFF',
          }}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
        </button>
      )}
    </a>
  );
}

export function ChatGameCard({
  messageId,
  game,
  onPromptReply,
}: {
  messageId: string;
  game: ChatGameData;
  onPromptReply?: (hintText?: string) => void;
}) {
  const [selectedChoice, setSelectedChoice] = useState<'a' | 'b' | null>(null);

  const label =
    game.gameType === 'wyr'
      ? 'Would You Rather'
      : game.gameType === 'word'
      ? 'Word Association'
      : 'Emoji Story';

  return (
    <div
      className="mt-1.5 p-3 rounded-2xl border max-w-sm space-y-2.5"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
        color: 'var(--studio-ink)',
      }}
      data-game-id={messageId}
    >
      <div
        className="flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider font-semibold"
        style={{ color: 'var(--studio-accent)' }}
      >
        <Gamepad2 size={13} />
        <span>{label}</span>
      </div>

      <p className="text-sm font-medium leading-snug">{game.prompt}</p>

      {game.gameType === 'wyr' && game.optionA && game.optionB ? (
        <div className="grid grid-cols-1 gap-1.5">
          {(
            [
              { key: 'a', label: game.optionA },
              { key: 'b', label: game.optionB },
            ] as const
          ).map((opt) => {
            const active = selectedChoice === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedChoice(opt.key)}
                className="w-full text-left px-3 py-2 rounded-xl border text-xs font-medium studio-smooth cursor-pointer flex items-center justify-between gap-2"
                style={{
                  borderColor: active ? 'var(--studio-accent)' : 'var(--studio-border)',
                  backgroundColor: active
                    ? 'var(--studio-accent)'
                    : 'var(--studio-surface)',
                  color: active ? 'var(--studio-accent-ink)' : 'var(--studio-ink)',
                }}
              >
                <span>{opt.label}</span>
                {active && <span className="font-mono-tabular text-[10px]">Picked</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            onPromptReply?.(
              game.gameType === 'word'
                ? 'Type your next word...'
                : 'Add an emoji to the story...'
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold studio-smooth cursor-pointer hover:opacity-90"
          style={{
            borderColor: 'var(--studio-border)',
            backgroundColor: 'var(--studio-surface)',
            color: 'var(--studio-ink)',
          }}
        >
          <Sparkles size={12} />
          <span>
            {game.gameType === 'word' ? 'Reply with a word →' : 'Add an emoji →'}
          </span>
        </button>
      )}
    </div>
  );
}

export function ChatImageAttachment({
  imageUrl,
  onOpen,
}: {
  imageUrl: string;
  onOpen: (url: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(imageUrl)}
      className="mt-1.5 block rounded-2xl overflow-hidden border max-w-xs cursor-zoom-in studio-smooth hover:opacity-95"
      style={{
        borderColor: 'var(--studio-border)',
        backgroundColor: 'var(--studio-surface-muted)',
      }}
    >
      <img
        src={imageUrl}
        alt="Shared chat image"
        loading="lazy"
        referrerPolicy="no-referrer"
        className="max-h-64 w-auto object-cover block"
      />
    </button>
  );
}

export function ChatImageLightbox({
  imageUrl,
  onClose,
}: {
  imageUrl: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!imageUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image preview"
        className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
      >
        <X size={18} />
      </button>
      <img
        src={imageUrl}
        alt="Full preview"
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
      />
    </div>
  );
}

export function ChatTypingBar({ typingUsers }: { typingUsers: string[] }) {
  if (typingUsers.length === 0) return null;

  const label =
    typingUsers.length === 1
      ? `@${typingUsers[0]} is typing…`
      : typingUsers.length === 2
      ? `@${typingUsers[0]} and @${typingUsers[1]} are typing…`
      : `${typingUsers.length} people are typing…`;

  return (
    <div
      className="px-4 py-1 text-xs font-mono-tabular flex items-center gap-1.5"
      style={{ color: 'var(--studio-ink-muted)' }}
      aria-live="polite"
    >
      <span>{label}</span>
    </div>
  );
}

export function ChatReplyComposerBar({
  replyTo,
  onCancel,
}: {
  replyTo: ChatReplyRef;
  onCancel: () => void;
}) {
  return (
    <div
      className="px-3 py-2 rounded-xl border-l-2 border flex items-center justify-between gap-3 text-xs"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
        borderLeftColor: 'var(--studio-accent)',
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="font-mono-tabular font-semibold">
          Replying to @{replyTo.author}
        </div>
        <div className="truncate opacity-75">
          {replyTo.body?.trim() ? replyTo.body : 'Image attachment'}
        </div>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel reply"
        className="p-1 rounded-lg hover:opacity-75 cursor-pointer shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function SpotifySongSearchPopover({
  open,
  initialQuery = '',
  isLiveSession,
  onClose,
  onSelectTrack,
}: {
  open: boolean;
  initialQuery?: string;
  isLiveSession: boolean;
  onClose: () => void;
  onSelectTrack: (track: ChatSongData) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SpotifySearchTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(isLiveSession ? [] : DEMO_FALLBACK_TRACKS);
      setErrorText(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorText(null);

    const timer = window.setTimeout(async () => {
      if (isLiveSession) {
        const res = await searchSpotifyTracks(trimmed, 5);
        if (cancelled) return;
        setLoading(false);
        if (res.tracks.length > 0) {
          setResults(res.tracks);
          setErrorText(null);
        } else {
          setResults([]);
          setErrorText(res.error || 'No matching tracks found');
        }
      } else {
        const lower = trimmed.toLowerCase();
        const filtered = DEMO_FALLBACK_TRACKS.filter(
          (t) =>
            t.name.toLowerCase().includes(lower) ||
            t.artists.toLowerCase().includes(lower)
        );
        if (cancelled) return;
        setLoading(false);
        setResults(filtered);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, isLiveSession]);

  if (!open) return null;

  return (
    <div
      className="w-full sm:w-[360px] rounded-2xl border shadow-xl overflow-hidden"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      <div
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--studio-surface-muted)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Music size={14} className="text-[#1DB954]" />
          <span>Share a Spotify Song</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Spotify song search"
          className="p-1 rounded-lg hover:opacity-75 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="p-3 space-y-2.5">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--studio-surface-muted)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <Search size={14} style={{ color: 'var(--studio-ink-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search track or artist…"
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>

        <div className="max-h-56 overflow-y-auto studio-scrollbar space-y-1">
          {loading ? (
            <div
              className="py-5 text-center text-xs font-mono-tabular"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              Searching Spotify…
            </div>
          ) : results.length === 0 ? (
            <div
              className="py-5 text-center text-xs"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              {query.trim().length < 2
                ? 'Type at least 2 characters to search tracks.'
                : errorText || 'No tracks found.'}
            </div>
          ) : (
            results.map((track, idx) => (
              <button
                key={`${track.id || track.name}-${idx}`}
                type="button"
                onClick={() =>
                  onSelectTrack({
                    id: track.id,
                    name: track.name,
                    artists: track.artists,
                    albumArt: track.albumArt,
                    previewUrl: track.previewUrl,
                    spotifyUrl: track.spotifyUrl,
                  })
                }
                className="w-full p-2 rounded-xl flex items-center gap-2.5 text-left studio-smooth cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--studio-surface-muted)' }}
              >
                {track.albumArt ? (
                  <img
                    src={track.albumArt}
                    alt={track.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'rgba(29, 185, 84, 0.14)',
                      color: '#1DB954',
                    }}
                  >
                    <Music size={14} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{track.name}</div>
                  <div
                    className="text-[11px] truncate"
                    style={{ color: 'var(--studio-ink-muted)' }}
                  >
                    {track.artists}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#1DB954] shrink-0">
                  Share
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function resizeChatImageToDataUrl(
  file: File,
  maxDim = 1280,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function isSafeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const linkPreviewCache = new Map<string, LinkPreviewData | null>();
const linkPreviewInFlight = new Map<string, Promise<LinkPreviewData | null>>();

export function ChatRichMessageText({
  text,
  inverted = false,
  onOpenMaker,
  className = '',
}: {
  text: string;
  inverted?: boolean;
  onOpenMaker?: (handle: string) => void;
  className?: string;
}) {
  const segments = parseRichMessageSegments(text);
  return (
    <span className={`whitespace-pre-wrap break-words ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'mention') {
          return (
            <button
              key={`m-${idx}-${seg.handle}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMaker?.(seg.handle);
              }}
              className="inline font-extrabold underline decoration-2 underline-offset-2 px-1 py-0.2 rounded-md cursor-pointer studio-smooth hover:opacity-85"
              style={{
                color: inverted ? 'var(--studio-accent-ink)' : 'var(--studio-ink)',
                backgroundColor: inverted
                  ? 'rgba(0, 0, 0, 0.28)'
                  : 'rgba(0, 0, 0, 0.13)',
              }}
            >
              {seg.raw}
            </button>
          );
        }
        if (seg.type === 'url') {
          const safeUrl = isSafeHttpUrl(seg.url);
          if (!safeUrl) {
            return <span key={`u-${idx}`}>{seg.url}</span>;
          }
          return (
            <a
              key={`u-${idx}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="underline decoration-1 underline-offset-2 break-all hover:opacity-80"
              style={{
                color: inverted ? 'var(--studio-accent-ink)' : 'var(--studio-accent)',
              }}
            >
              {seg.url}
            </a>
          );
        }
        return <span key={`t-${idx}`}>{seg.value}</span>;
      })}
    </span>
  );
}

export function ChatLinkPreviewCard({
  text,
  isLiveSession,
}: {
  text: string;
  isLiveSession: boolean;
}) {
  const url = extractFirstHttpUrl(text);
  const [preview, setPreview] = useState<LinkPreviewData | null>(() =>
    url && linkPreviewCache.has(url) ? linkPreviewCache.get(url) ?? null : null
  );

  useEffect(() => {
    if (!url || !isLiveSession) {
      setPreview(null);
      return;
    }
    if (linkPreviewCache.has(url)) {
      setPreview(linkPreviewCache.get(url) ?? null);
      return;
    }

    let cancelled = false;
    let promise = linkPreviewInFlight.get(url);
    if (!promise) {
      promise = fetchLinkPreview(url)
        .then((res) => {
          linkPreviewCache.set(url, res);
          return res;
        })
        .catch(() => {
          linkPreviewCache.set(url, null);
          return null;
        })
        .finally(() => {
          linkPreviewInFlight.delete(url);
        });
      linkPreviewInFlight.set(url, promise);
    }

    promise.then((res) => {
      if (!cancelled) {
        setPreview(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url, isLiveSession]);

  if (!url || !preview || (!preview.title && !preview.description && !preview.image)) {
    return null;
  }

  const safeHref = isSafeHttpUrl(preview.url || url);
  const safeImage = isSafeHttpUrl(preview.image);
  if (!safeHref) return null;

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 block max-w-sm rounded-2xl border overflow-hidden studio-smooth hover:opacity-95"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
        color: 'var(--studio-ink)',
      }}
    >
      {safeImage && (
        <img
          src={safeImage}
          alt={preview.title || 'Link preview'}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full max-h-40 object-cover border-b"
          style={{ borderColor: 'var(--studio-border)' }}
        />
      )}
      <div className="p-3 space-y-1">
        {preview.siteName && (
          <div
            className="text-[10px] font-mono-tabular uppercase tracking-wider flex items-center gap-1"
            style={{ color: 'var(--studio-ink-muted)' }}
          >
            <span>{preview.siteName}</span>
            <ExternalLink size={10} />
          </div>
        )}
        {preview.title && (
          <div className="text-xs font-semibold line-clamp-2">{preview.title}</div>
        )}
        {preview.description && (
          <div
            className="text-[11px] line-clamp-2 leading-relaxed"
            style={{ color: 'var(--studio-ink-muted)' }}
          >
            {preview.description}
          </div>
        )}
      </div>
    </a>
  );
}

export function ChatPollCard({
  messageId,
  poll,
  votes = {},
  closesAt,
  currentUsername,
  onVote,
}: {
  messageId: string;
  poll: ChatPollData;
  votes?: Record<string, string[]>;
  closesAt?: string | null;
  currentUsername: string;
  onVote: (messageId: string, optionIndex: number) => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!closesAt) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [closesAt]);

  const closesMs = closesAt ? new Date(closesAt).getTime() : null;
  const isClosed = Boolean(closesMs && closesMs <= nowMs);
  const totalVotes = Object.values(votes).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );
  const myOptionKey = Object.keys(votes).find((k) =>
    (votes[k] || []).includes(currentUsername)
  );

  let timerText = '';
  if (closesMs) {
    const diff = closesMs - nowMs;
    if (diff <= 0) {
      timerText = 'Closed';
    } else {
      const hours = Math.floor(diff / 3_600_000);
      const mins = Math.floor((diff % 3_600_000) / 60_000);
      timerText = hours > 0 ? `${hours}h ${mins}m left` : `${Math.max(1, mins)}m left`;
    }
  }

  return (
    <div
      className="mt-1.5 p-3.5 rounded-2xl border max-w-sm w-full space-y-2.5"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
        color: 'var(--studio-ink)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider font-semibold"
          style={{ color: 'var(--studio-accent)' }}
        >
          <BarChart3 size={13} />
          <span>Poll</span>
        </div>
        {timerText && (
          <span
            className="text-[11px] font-mono-tabular"
            style={{ color: 'var(--studio-ink-muted)' }}
          >
            {timerText}
          </span>
        )}
      </div>

      <p className="text-sm font-semibold leading-snug">{poll.question}</p>

      <div className="space-y-1.5">
        {poll.options.map((opt, idx) => {
          const optVotes = votes[String(idx)] || [];
          const pct =
            totalVotes > 0 ? Math.round((optVotes.length / totalVotes) * 100) : 0;
          const voted = myOptionKey === String(idx);
          const showPct = myOptionKey !== undefined || isClosed;

          return (
            <button
              key={`${messageId}-opt-${idx}`}
              type="button"
              disabled={isClosed}
              onClick={() => onVote(messageId, idx)}
              className="relative w-full text-left px-3 py-2 rounded-xl border text-xs font-medium overflow-hidden cursor-pointer disabled:cursor-default studio-smooth"
              style={{
                borderColor: voted ? 'var(--studio-accent)' : 'var(--studio-border)',
                backgroundColor: 'var(--studio-surface)',
              }}
            >
              <span
                className="absolute inset-y-0 left-0 transition-all duration-300"
                style={{
                  width: `${showPct ? pct : 0}%`,
                  backgroundColor: voted
                    ? 'color-mix(in srgb, var(--studio-accent) 22%, transparent)'
                    : 'rgba(0, 0, 0, 0.06)',
                }}
              />
              <span className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  {voted && (
                    <Check
                      size={12}
                      className="shrink-0"
                      style={{ color: 'var(--studio-accent)' }}
                    />
                  )}
                  <span className="truncate font-semibold">{opt}</span>
                </span>
                {showPct && (
                  <span className="font-mono-tabular text-[11px] shrink-0 font-semibold">
                    {pct}%
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="text-[11px] font-mono-tabular"
        style={{ color: 'var(--studio-ink-muted)' }}
      >
        {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        {isClosed ? ' · Final results' : ''}
      </div>
    </div>
  );
}

export function ChatPollComposerPopover({
  open,
  onClose,
  onCreatePoll,
}: {
  open: boolean;
  onClose: () => void;
  onCreatePoll: (pollData: ChatPollData, closesAt: string | null) => void;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [durationHours, setDurationHours] = useState<number | null>(24);

  useEffect(() => {
    if (!open) {
      setQuestion('');
      setOptions(['', '']);
      setDurationHours(24);
    }
  }, [open]);

  if (!open) return null;

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
  const canSubmit = question.trim().length > 0 && cleanOptions.length >= 2;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const closesAt =
      durationHours !== null
        ? new Date(Date.now() + durationHours * 3_600_000).toISOString()
        : null;
    onCreatePoll({ question: question.trim(), options: cleanOptions }, closesAt);
    onClose();
  };

  return (
    <div
      className="w-full sm:w-[350px] rounded-2xl border shadow-xl overflow-hidden"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      <div
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--studio-surface-muted)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <BarChart3 size={14} style={{ color: 'var(--studio-accent)' }} />
          <span>Create a Poll</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close poll composer"
          className="p-1 rounded-lg hover:opacity-75 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="p-3.5 space-y-2.5">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question..."
          maxLength={140}
          className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent focus:outline-none"
          style={{ borderColor: 'var(--studio-border)' }}
        />

        <div className="space-y-1.5">
          {options.map((opt, idx) => (
            <div key={`poll-opt-input-${idx}`} className="flex items-center gap-1.5">
              <input
                type="text"
                value={opt}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((v, i) => (i === idx ? e.target.value : v))
                  )
                }
                placeholder={`Option ${idx + 1}`}
                maxLength={80}
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs bg-transparent focus:outline-none"
                style={{ borderColor: 'var(--studio-border)' }}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove option"
                  className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {options.length < 4 ? (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:opacity-80"
              style={{ color: 'var(--studio-accent)' }}
            >
              <Plus size={12} />
              <span>Add option</span>
            </button>
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--studio-ink-muted)' }}>
              Max 4 options
            </span>
          )}

          <select
            value={durationHours === null ? 'none' : String(durationHours)}
            onChange={(e) =>
              setDurationHours(e.target.value === 'none' ? null : Number(e.target.value))
            }
            aria-label="Poll duration"
            className="px-2 py-1 rounded-lg border text-[11px] font-mono-tabular bg-transparent"
            style={{ borderColor: 'var(--studio-border)' }}
          >
            <option value="1">1h</option>
            <option value="24">24h</option>
            <option value="168">7d</option>
            <option value="none">No limit</option>
          </select>
        </div>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="w-full py-2 rounded-xl text-xs font-semibold cursor-pointer studio-smooth disabled:opacity-40"
          style={{
            backgroundColor: 'var(--studio-accent)',
            color: 'var(--studio-accent-ink)',
          }}
        >
          Post Poll
        </button>
      </div>
    </div>
  );
}

export function extractActiveMentionQuery(
  text: string
): { start: number; query: string } | null {
  const match = text.match(/(?:^|\s)@([a-zA-Z0-9_.]*)$/);
  if (!match || match.index === undefined) return null;
  const atOffset = match[0].indexOf('@');
  return {
    start: match.index + atOffset,
    query: match[1].toLowerCase(),
  };
}

export function filterMentionCandidates(
  makers: MakerProfile[],
  query: string,
  limit = 6
): MakerProfile[] {
  const q = query.trim().toLowerCase();
  const startsWith = makers.filter(
    (m) =>
      m.handle.toLowerCase().startsWith(q) || m.name.toLowerCase().startsWith(q)
  );
  const contains = makers.filter(
    (m) =>
      !startsWith.includes(m) &&
      (m.handle.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
  );
  return [...startsWith, ...contains].slice(0, limit);
}

export function MentionAutocompletePopover({
  candidates,
  activeIndex,
  onSelect,
}: {
  candidates: MakerProfile[];
  activeIndex: number;
  onSelect: (handle: string) => void;
}) {
  if (candidates.length === 0) return null;

  return (
    <div
      className="w-full sm:w-72 rounded-2xl border shadow-xl overflow-hidden py-1"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
      role="listbox"
      aria-label="Mention a maker"
    >
      {candidates.map((m, idx) => {
        const selected = idx === activeIndex;
        return (
          <button
            key={m.id}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(m.handle);
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 text-left text-xs cursor-pointer studio-smooth"
            style={{
              backgroundColor: selected
                ? 'var(--studio-surface-muted)'
                : 'transparent',
            }}
          >
            <MakerAvatar maker={m} size="sm" />
            <span className="font-semibold truncate flex-1">{m.name}</span>
            <span
              className="font-mono-tabular font-bold underline shrink-0"
              style={{ color: 'var(--studio-ink)' }}
            >
              @{m.handle}
            </span>
          </button>
        );
      })}
    </div>
  );
}
