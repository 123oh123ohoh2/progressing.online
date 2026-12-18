import { useEffect, useState } from 'react';
import { ExternalLink, Music, Radio } from 'lucide-react';
import type { ListenSession, SpotifyNowPlayingTrack } from '../services/progressApi';

function formatClock(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function SpotifyGlyph({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141 4.32-1.32 9.719-.66 13.439 1.621.361.181.54.78.302 1.2zm.12-3.36c-3.899-2.34-10.32-2.58-14.037-1.38-.6.181-1.2-.18-1.381-.72-.18-.6.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.72 1.621.539.3.719 1.02.42 1.56-.301.42-1.021.6-1.442.3z" />
    </svg>
  );
}

function useLiveTrackProgress(
  progressMs?: number,
  durationMs?: number,
  fetchedAt?: number,
  isPlaying?: boolean
) {
  const [now, setNow] = useState(() => Date.now());

  const hasProgress =
    typeof progressMs === 'number' &&
    typeof durationMs === 'number' &&
    durationMs > 0;

  useEffect(() => {
    if (!hasProgress || !isPlaying) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasProgress, isPlaying, progressMs, durationMs, fetchedAt]);

  if (!hasProgress || typeof progressMs !== 'number' || typeof durationMs !== 'number') {
    return { hasProgress: false, elapsed: 0, duration: 0, pct: 0 };
  }

  const base = fetchedAt ?? now;
  const elapsedRaw = isPlaying ? progressMs + Math.max(0, now - base) : progressMs;
  const elapsed = Math.max(0, Math.min(durationMs, elapsedRaw));
  const pct = Math.min(100, (elapsed / durationMs) * 100);
  return { hasProgress: true, elapsed, duration: durationMs, pct };
}

interface SpotifyNowPlayingCardProps {
  track: SpotifyNowPlayingTrack;
  compact?: boolean;
  sessionAction?: {
    isActiveHost?: boolean;
    busy?: boolean;
    onStartSession?: () => void;
    onEndSession?: () => void;
  };
}

export function SpotifyNowPlayingCard({
  track,
  compact = false,
  sessionAction,
}: SpotifyNowPlayingCardProps) {
  const [artFailed, setArtFailed] = useState(false);
  const artistLabel = track.artistNames || track.artistName || '';
  const safeHref =
    track.trackUrl && track.trackUrl.startsWith('https://open.spotify.com/')
      ? track.trackUrl
      : undefined;

  const { hasProgress, elapsed, duration, pct } = useLiveTrackProgress(
    track.progressMs,
    track.durationMs,
    track.fetchedAt,
    Boolean(track.isPlaying)
  );

  useEffect(() => {
    setArtFailed(false);
  }, [track.albumArt]);

  return (
    <div
      className={`rounded-2xl border studio-smooth ${compact ? 'p-3.5' : 'p-4'}`}
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular font-semibold text-emerald-500">
          <SpotifyGlyph size={13} />
          <span>{track.isPlaying ? 'Listening on Spotify' : 'Paused on Spotify'}</span>
        </div>

        <div className="flex items-center gap-2">
          {sessionAction && (
            <button
              type="button"
              disabled={sessionAction.busy}
              onClick={
                sessionAction.isActiveHost
                  ? sessionAction.onEndSession
                  : sessionAction.onStartSession
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold cursor-pointer studio-smooth disabled:opacity-50"
              style={{
                borderColor: 'var(--studio-border)',
                color: sessionAction.isActiveHost ? '#ef4444' : 'var(--studio-ink)',
                backgroundColor: 'var(--studio-surface-muted)',
              }}
            >
              <Radio size={11} />
              <span>
                {sessionAction.isActiveHost ? 'End Session' : 'Listen Together'}
              </span>
            </button>
          )}
          {safeHref && (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open track on Spotify"
              className="p-1 rounded-lg hover:opacity-75 transition-opacity"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {track.albumArt && !artFailed ? (
          <img
            src={track.albumArt}
            alt={track.trackName || 'Spotify album art'}
            referrerPolicy="no-referrer"
            onError={() => setArtFailed(true)}
            className="w-12 h-12 rounded-xl object-cover shrink-0 border"
            style={{ borderColor: 'var(--studio-border)' }}
          />
        ) : (
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-500 shrink-0">
            <Music size={18} />
          </div>
        )}

        <div className="flex-1 min-w-0">
          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs font-semibold truncate hover:underline"
            >
              {track.trackName || 'Unknown track'}
            </a>
          ) : (
            <div className="text-xs font-semibold truncate">
              {track.trackName || 'Unknown track'}
            </div>
          )}

          {artistLabel && (
            <div
              className="text-[11px] truncate mt-0.5"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              {artistLabel}
            </div>
          )}

          {hasProgress && (
            <div className="mt-2 space-y-1">
              <div
                className="w-full h-1 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--studio-surface-muted)' }}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-linear"
                  style={{ width: `${pct.toFixed(2)}%` }}
                />
              </div>
              <div
                className="flex items-center justify-between text-[10px] font-mono-tabular"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                <span>{formatClock(elapsed)}</span>
                <span>{formatClock(duration)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DmListenBannerProps {
  partnerHandle: string;
  track?: SpotifyNowPlayingTrack | null;
  session?: ListenSession | null;
  currentUsername?: string;
  busy?: boolean;
  onJoinAndSync: (sessionId: string) => void;
  onSync: (sessionId: string) => void;
  onLeave: (sessionId: string) => void;
  onEndSession: (sessionId: string) => void;
}

export function DmListenBanner({
  partnerHandle,
  track,
  session,
  currentUsername,
  busy = false,
  onJoinAndSync,
  onSync,
  onLeave,
  onEndSession,
}: DmListenBannerProps) {
  const [artFailed, setArtFailed] = useState(false);

  const trackName = track?.trackName || session?.trackName || 'Listening to Spotify';
  const artistNames =
    track?.artistNames || track?.artistName || session?.artistNames || '';
  const albumArt = track?.albumArt || session?.albumArt || '';
  const isPlaying = track ? Boolean(track.isPlaying) : session?.isPlaying !== false;
  const progressMs =
    typeof track?.progressMs === 'number'
      ? track.progressMs
      : session?.progressMs;
  const durationMs =
    typeof track?.durationMs === 'number'
      ? track.durationMs
      : session?.durationMs;

  const { hasProgress, elapsed, duration, pct } = useLiveTrackProgress(
    progressMs,
    durationMs,
    track?.fetchedAt,
    isPlaying
  );

  useEffect(() => {
    setArtFailed(false);
  }, [albumArt]);

  const isHost = Boolean(
    currentUsername && session && session.hostUsername === currentUsername
  );
  const isJoined = Boolean(
    currentUsername && session && session.participants.includes(currentUsername)
  );
  const safeHref =
    track?.trackUrl && track.trackUrl.startsWith('https://open.spotify.com/')
      ? track.trackUrl
      : undefined;

  return (
    <div
      className="px-4 py-2.5 border-b flex items-center justify-between gap-3"
      style={{
        backgroundColor: 'var(--studio-surface-muted)',
        borderColor: 'var(--studio-border)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {albumArt && !artFailed ? (
          <img
            src={albumArt}
            alt={trackName}
            referrerPolicy="no-referrer"
            onError={() => setArtFailed(true)}
            className="w-9 h-9 rounded-lg object-cover shrink-0 border"
            style={{ borderColor: 'var(--studio-border)' }}
          />
        ) : (
          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-emerald-500/15 text-emerald-500 shrink-0">
            <SpotifyGlyph size={16} />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-emerald-500 shrink-0">
              <SpotifyGlyph size={11} />
            </span>
            {safeHref ? (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold truncate hover:underline"
              >
                {trackName}
              </a>
            ) : (
              <span className="text-xs font-semibold truncate">{trackName}</span>
            )}
            <span
              className="text-[11px] truncate hidden sm:inline"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              {artistNames ? `· ${artistNames}` : `· @${partnerHandle}`}
            </span>
          </div>

          {hasProgress && (
            <div className="flex items-center gap-2 mt-1">
              <div
                className="flex-1 h-1 rounded-full overflow-hidden max-w-[200px]"
                style={{ backgroundColor: 'var(--studio-surface)' }}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-linear"
                  style={{ width: `${pct.toFixed(2)}%` }}
                />
              </div>
              <span
                className="text-[10px] font-mono-tabular shrink-0"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                {formatClock(elapsed)} / {formatClock(duration)}
              </span>
            </div>
          )}
        </div>
      </div>

      {session && (
        <div className="flex items-center gap-1.5 shrink-0">
          {isHost ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEndSession(session.id)}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold text-rose-500 cursor-pointer disabled:opacity-50"
              style={{
                borderColor: 'var(--studio-border)',
                backgroundColor: 'var(--studio-surface)',
              }}
            >
              End
            </button>
          ) : isJoined ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onSync(session.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white cursor-pointer disabled:opacity-50"
              >
                Sync
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onLeave(session.id)}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface)',
                }}
              >
                Leave
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onJoinAndSync(session.id)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white cursor-pointer disabled:opacity-50"
            >
              Join &amp; Sync
            </button>
          )}
        </div>
      )}
    </div>
  );
}
