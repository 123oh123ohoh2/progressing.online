import { useState, useEffect } from 'react';
import { X, UserPlus, UserCheck, Flame, Calendar, Music } from 'lucide-react';
import type { ProgressPin, MakerProfile } from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { PinSpecimenVisual } from './PinSpecimenVisual';
import { apiRequest } from '../services/progressApi';
import { mapBackendPostToPin } from '../utils/backendAdapter';

interface PublicProfileModalProps {
  username: string;
  onClose: () => void;
  onOpenPin: (pinId: string) => void;
  currentUser: MakerProfile | null;
  onFollowToggle?: (username: string) => void;
}

export function PublicProfileModal({
  username,
  onClose,
  onOpenPin,
  currentUser,
  onFollowToggle,
}: PublicProfileModalProps) {
  const [profileUser, setProfileUser] = useState<any | null>(null);
  const [userPins, setUserPins] = useState<ProgressPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      const res = await apiRequest<any>(`users/username/${username}`);
      if (res.ok && res.data && mounted) {
        setProfileUser(res.data);
        setFollowerCount(res.data.followers?.length || 0);
        if (currentUser) {
          const isFoll = (res.data.followers || []).includes(currentUser.handle) || (res.data.followers || []).includes(currentUser.id);
          setFollowing(!!isFoll);
        }
        const postsRes = await apiRequest<any[]>(`posts?author=${username}`);
        if (postsRes.ok && postsRes.data && mounted) {
          setUserPins(postsRes.data.map((p) => mapBackendPostToPin(p, currentUser?.handle ?? null)));
        }
      }
      if (mounted) setLoading(false);
    }
    load();
    return () => { mounted = false; };
  }, [username, currentUser]);

  const handleFollow = async () => {
    if (!currentUser) return;
    const res = await apiRequest<any>(`users/${profileUser?.id || username}/follow`, { method: 'POST' });
    if (res.ok) {
      setFollowing(!following);
      setFollowerCount((c) => (following ? Math.max(0, c - 1) : c + 1));
      if (onFollowToggle) onFollowToggle(username);
    }
  };

  const isOwn = currentUser && currentUser.handle === username;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl relative"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full border shadow-sm studio-smooth cursor-pointer hover:scale-105"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <X size={18} />
        </button>

        {loading ? (
          <div className="py-20 text-center font-mono-tabular text-sm" style={{ color: 'var(--studio-ink-muted)' }}>
            Loading profile…
          </div>
        ) : !profileUser ? (
          <div className="py-20 text-center">
            <h3 className="font-display text-lg font-semibold">User not found</h3>
            <p className="text-sm mt-1" style={{ color: 'var(--studio-ink-muted)' }}>@{username} does not exist.</p>
          </div>
        ) : (
          <div>
            {profileUser.bannerImage && (
              <div className="w-full h-36 overflow-hidden">
                <img src={profileUser.bannerImage} alt="" className="w-full h-full object-cover" />
              </div>
            )}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {profileUser.avatar ? (
                      <img src={profileUser.avatar} alt={profileUser.name} className="w-16 h-16 rounded-full object-cover border-2" style={{ borderColor: 'var(--studio-border)' }} />
                    ) : (
                      <MakerAvatar maker={{ id: profileUser.id, name: profileUser.name, handle: profileUser.username, avatarColor: '#6366f1', avatarInitials: profileUser.name?.[0] || 'U', role: '', bio: '', streakDays: 0, online: true, statusText: '', following: false }} size="xl" />
                    )}
                    <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 bg-emerald-500" style={{ borderColor: 'var(--studio-surface)' }} />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight">{profileUser.name}</h2>
                    <div className="text-xs font-mono-tabular mt-0.5" style={{ color: 'var(--studio-ink-muted)' }}>
                      @{profileUser.username}
                    </div>
                  </div>
                </div>

                {!isOwn && currentUser && (
                  <button
                    type="button"
                    onClick={handleFollow}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold studio-smooth cursor-pointer"
                    style={{
                      backgroundColor: following ? 'var(--studio-surface-muted)' : 'var(--studio-accent)',
                      color: following ? 'var(--studio-ink)' : 'var(--studio-accent-ink)',
                      borderColor: 'var(--studio-border)',
                      borderWidth: 1,
                    }}
                  >
                    {following ? <UserCheck size={14} /> : <UserPlus size={14} />}
                    <span>{following ? 'Following' : 'Follow'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular" style={{ color: 'var(--studio-ink-muted)' }}>
                <span><strong>{followerCount}</strong> followers</span>
                <span><strong>{profileUser.following?.length || 0}</strong> following</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} /> Joined {new Date(profileUser.joined || Date.now()).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
                </span>
                {(profileUser.streak || 0) > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                    <Flame size={13} /> {profileUser.streak} streak
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--studio-ink)' }}>
                {profileUser.bio || <span style={{ color: 'var(--studio-ink-muted)' }}>No bio yet.</span>}
              </p>

              {profileUser.spotify && (
                <div className="p-3 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}>
                  <Music size={18} className="text-emerald-500 shrink-0" />
                  <div className="text-xs truncate">
                    <span className="font-semibold block">Featured Track</span>
                    <span style={{ color: 'var(--studio-ink-muted)' }} className="truncate block">{profileUser.spotify}</span>
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--studio-border)' }}>
                <h3 className="font-display text-sm font-semibold">Latest Build Logs ({userPins.length})</h3>
                {userPins.length === 0 ? (
                  <p className="text-xs py-4 text-center font-mono-tabular" style={{ color: 'var(--studio-ink-muted)' }}>No posts published yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {userPins.map((pin) => (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => { onClose(); onOpenPin(pin.id); }}
                        className="text-left rounded-xl border overflow-hidden studio-smooth cursor-pointer hover:-translate-y-0.5 p-3 flex items-center gap-3"
                        style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}
                      >
                        <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0">
                          <PinSpecimenVisual pin={pin} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-display text-xs font-semibold truncate">{pin.title}</h4>
                          <span className="text-[10px] font-mono-tabular" style={{ color: 'var(--studio-ink-muted)' }}>{pin.createdAt} · {pin.likes} likes</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
