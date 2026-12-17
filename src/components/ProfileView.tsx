import { useState } from 'react';
import { LogIn, LogOut, Sparkles } from 'lucide-react';
import type { MakerProfile, ProgressPin, SavedBoard } from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { PinSpecimenVisual } from './PinSpecimenVisual';
import { StickerPicker } from './StickerPicker';

interface ProfileViewProps {
  me: MakerProfile;
  myPins: ProgressPin[];
  boards: SavedBoard[];
  isLiveSession?: boolean;
  onOpenPin: (pinId: string) => void;
  onOpenComposer: () => void;
  onSelectAvatarSticker: (stickerUrl: string) => void;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

const HEATMAP_LEVELS = [1, 2, 0, 3, 2, 1, 3, 4, 2, 1, 0, 2, 3, 4, 3, 2, 4, 1, 2, 3, 4];

export function ProfileView({
  me,
  myPins,
  boards,
  isLiveSession = false,
  onOpenPin,
  onOpenComposer,
  onSelectAvatarSticker,
  onOpenAuth,
  onSignOut,
}: ProfileViewProps) {
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const totalLikes = myPins.reduce((acc, p) => acc + p.likes, 0);

  return (
    <div className="space-y-6 max-w-5xl">
      <section
        className="rounded-2xl border p-6 space-y-5"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <MakerAvatar maker={me} size="xl" />
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">{me.name}</h1>
              <div
                className="text-xs font-mono-tabular mt-0.5"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                @{me.handle} · {me.role} · {me.statusText}
              </div>
              <p className="mt-2 text-sm max-w-xl leading-relaxed">{me.bio}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold studio-smooth cursor-pointer"
                  style={{
                    borderColor: 'var(--studio-border)',
                    backgroundColor: avatarPickerOpen
                      ? 'var(--studio-surface-muted)'
                      : 'transparent',
                  }}
                >
                  <Sparkles size={13} />
                  <span>{avatarPickerOpen ? 'Hide Avatar Picker' : 'Switch Cat Avatar'}</span>
                </button>

                {isLiveSession && onSignOut ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold studio-smooth cursor-pointer"
                    style={{ borderColor: 'var(--studio-border)' }}
                  >
                    <LogOut size={13} />
                    <span>Sign out</span>
                  </button>
                ) : (
                  onOpenAuth && (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold studio-smooth cursor-pointer"
                      style={{
                        backgroundColor: 'var(--studio-accent)',
                        color: 'var(--studio-accent-ink)',
                      }}
                    >
                      <LogIn size={13} />
                      <span>Sign in to progressing.online</span>
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0 font-mono-tabular">
            <div>
              <div className="text-xl font-bold">{me.streakDays}d</div>
              <div className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                Streak
              </div>
            </div>
            <div>
              <div className="text-xl font-bold">{myPins.length}</div>
              <div className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                Logs
              </div>
            </div>
            <div>
              <div className="text-xl font-bold">{totalLikes}</div>
              <div className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                Likes
              </div>
            </div>
            <div>
              <div className="text-xl font-bold">{boards.length}</div>
              <div className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                Boards
              </div>
            </div>
          </div>
        </div>

        {avatarPickerOpen && (
          <div className="max-w-md pt-2">
            <StickerPicker
              title="Choose Your Studio Cat Avatar"
              selectedUrl={me.avatarSticker}
              onClose={() => setAvatarPickerOpen(false)}
              onSelect={(sticker) => {
                onSelectAvatarSticker(sticker.url);
                setAvatarPickerOpen(false);
              }}
            />
          </div>
        )}
      </section>

      {/* 21-day Momentum Heatmap */}
      <section
        className="rounded-2xl border p-5 space-y-3"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-display text-sm font-semibold">Recent Build Cadence</span>
          <span className="font-mono-tabular" style={{ color: 'var(--studio-ink-muted)' }}>
            Last 21 days
          </span>
        </div>
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: 'repeat(21, minmax(0, 1fr))' }}
        >
          {HEATMAP_LEVELS.map((level, idx) => (
            <div
              key={idx}
              className="aspect-square rounded-sm border"
              style={{
                borderColor: 'var(--studio-border)',
                backgroundColor:
                  level === 0 ? 'var(--studio-surface-muted)' : 'var(--studio-accent)',
                opacity: level === 0 ? 0.6 : 0.25 + level * 0.18,
              }}
              title={`Day ${idx + 1}: ${level} progress entries`}
            />
          ))}
        </div>
      </section>

      {/* My Pins */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Your Build Logs</h2>
          <button
            type="button"
            onClick={onOpenComposer}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold studio-smooth cursor-pointer"
            style={{
              backgroundColor: 'var(--studio-accent)',
              color: 'var(--studio-accent-ink)',
            }}
          >
            + Log Progress
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myPins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              onClick={() => onOpenPin(pin.id)}
              className="text-left rounded-2xl border overflow-hidden studio-smooth cursor-pointer hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--studio-surface)',
                borderColor: 'var(--studio-border)',
              }}
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                <PinSpecimenVisual pin={pin} />
              </div>
              <div className="p-4">
                <h3 className="font-display text-sm font-semibold line-clamp-1">
                  {pin.title}
                </h3>
                <p
                  className="text-xs font-mono-tabular mt-1"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  {pin.category} · {pin.createdAt} · {pin.likes} likes
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
