import { useState } from 'react';
import {
  LogIn,
  LogOut,
  Sparkles,
  User,
  Shield,
  Bell,
  Palette,
  KeyRound,
  FlaskConical,
  ExternalLink,
  Trash2,
  Check,
  Music,
} from 'lucide-react';
import type { MakerProfile, ProgressPin, SavedBoard } from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { PinSpecimenVisual } from './PinSpecimenVisual';
import { StickerPicker } from './StickerPicker';
import { apiRequest } from '../services/progressApi';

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
  onUpdateProfile?: (updates: Partial<MakerProfile>) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
}

const TIMEZONES = [
  { value: 'America/Los_Angeles', label: 'Pacific Time - US & Canada' },
  { value: 'America/Denver', label: 'Mountain Time - US & Canada' },
  { value: 'America/Chicago', label: 'Central Time - US & Canada' },
  { value: 'America/New_York', label: 'Eastern Time - US & Canada' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Berlin', label: 'Central Europe' },
  { value: 'Asia/Tokyo', label: 'Tokyo' },
  { value: 'Asia/Seoul', label: 'Seoul' },
  { value: 'UTC', label: 'UTC' },
];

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
  onUpdateProfile,
  onDeleteAccount,
}: ProfileViewProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'stats' | 'settings'>('profile');
  const [activeSettingsTab, setActiveSettingsTab] = useState<
    'profile' | 'account' | 'notifications' | 'appearance' | 'integrations' | 'beta'
  >('profile');

  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [nameVal, setNameVal] = useState(me.name || '');
  const [bioVal, setBioVal] = useState(me.bio || '');
  const [timezoneVal, setTimezoneVal] = useState((me as any).timezone || 'UTC');
  const [spotifyVal, setSpotifyVal] = useState((me as any).spotify || '');
  const [emailVal, setEmailVal] = useState((me as any).email || '');
  const [emailNotifs, setEmailNotifs] = useState((me as any).emailNotifications ?? true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const totalLikes = myPins.reduce((acc, p) => acc + p.likes, 0);
  const isBetaTester = Array.isArray((me as any).badges) && (me as any).badges.includes('tester');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    if (onUpdateProfile) {
      await onUpdateProfile({
        name: nameVal,
        bio: bioVal,
        timezone: timezoneVal,
        spotify: spotifyVal,
      } as any);
    }
    setSaving(false);
    showToast('Profile saved successfully.');
  };

  const handleSaveEmail = async () => {
    setSaving(true);
    if (onUpdateProfile) {
      await onUpdateProfile({ email: emailVal, emailNotifications: emailNotifs } as any);
    }
    setSaving(false);
    showToast('Account email saved.');
  };

  const handleChangePassword = async () => {
    if (!currentPass || !newPass) {
      showToast('Fill in both password fields.');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('New passwords do not match.');
      return;
    }
    const res = await apiRequest('account/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
    });
    if (res.ok) {
      showToast('Password changed successfully.');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } else {
      showToast(res.error || 'Could not change password.');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl relative pb-20">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-2xl border shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-bottom-3"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
            color: 'var(--studio-ink)',
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* Banner & Header */}
      <section
        className="rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        {(me as any).bannerImage && (
          <div className="w-full h-40 overflow-hidden">
            <img src={(me as any).bannerImage} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="relative">
                {me.avatarImageUrl ? (
                  <img src={me.avatarImageUrl} alt={me.name} className="w-16 h-16 rounded-full object-cover border-2" style={{ borderColor: 'var(--studio-border)' }} />
                ) : (
                  <MakerAvatar maker={me} size="xl" />
                )}
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 bg-emerald-500" style={{ borderColor: 'var(--studio-surface)' }} />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">{me.name}</h1>
                <div
                  className="text-xs font-mono-tabular mt-0.5"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  @{me.handle} · {me.role}
                </div>
                <p className="mt-2 text-sm max-w-xl leading-relaxed">{me.bio || 'No bio yet.'}</p>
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
                  showToast('Avatar updated.');
                }}
              />
            </div>
          )}
        </div>

        {/* Tab Switcher */}
        <div className="flex border-t px-6 gap-6" style={{ borderColor: 'var(--studio-border)' }}>
          {(['profile', 'stats', 'settings'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className="py-3 text-xs font-semibold capitalize studio-smooth cursor-pointer border-b-2"
              style={{
                borderColor: activeTab === tab ? 'var(--studio-accent)' : 'transparent',
                color: activeTab === tab ? 'var(--studio-ink)' : 'var(--studio-ink-muted)',
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      {/* TAB CONTENT: PROFILE */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              <section
                className="rounded-2xl border p-5 space-y-3"
                style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}
              >
                <h3 className="font-display text-sm font-semibold">Recent Build Cadence</h3>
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

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold">Your Build Logs ({myPins.length})</h3>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        <h4 className="font-display text-sm font-semibold line-clamp-1">{pin.title}</h4>
                        <p className="text-xs font-mono-tabular mt-1" style={{ color: 'var(--studio-ink-muted)' }}>
                          {pin.category} · {pin.createdAt} · {pin.likes} likes
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className="space-y-6">
              <section
                className="rounded-2xl border p-5 space-y-3"
                style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}
              >
                <h3 className="font-display text-sm font-semibold">Profile Details</h3>
                <div className="space-y-2 text-xs font-mono-tabular">
                  <div><span style={{ color: 'var(--studio-ink-muted)' }}>Joined:</span> {new Date((me as any).joined || Date.now()).toLocaleDateString()}</div>
                  <div><span style={{ color: 'var(--studio-ink-muted)' }}>Streak:</span> 🔥 {me.streakDays} days</div>
                  <div><span style={{ color: 'var(--studio-ink-muted)' }}>Timezone:</span> {timezoneVal}</div>
                </div>
              </section>

              {spotifyVal && (
                <section
                  className="rounded-2xl border p-5 space-y-3"
                  style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}
                >
                  <div className="flex items-center gap-2">
                    <Music size={16} className="text-emerald-500" />
                    <h3 className="font-display text-sm font-semibold">Featured Track</h3>
                  </div>
                  <p className="text-xs font-mono-tabular truncate" style={{ color: 'var(--studio-ink-muted)' }}>{spotifyVal}</p>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: STATS */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border" style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}>
            <span className="block text-2xl font-bold font-mono-tabular">{myPins.length}</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Posts Published</span>
          </div>
          <div className="p-5 rounded-2xl border" style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}>
            <span className="block text-2xl font-bold font-mono-tabular">{totalLikes}</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Likes Received</span>
          </div>
          <div className="p-5 rounded-2xl border" style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}>
            <span className="block text-2xl font-bold font-mono-tabular">{me.streakDays}d</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Current Streak</span>
          </div>
          <div className="p-5 rounded-2xl border" style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}>
            <span className="block text-2xl font-bold font-mono-tabular">{boards.length}</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Saved Boards</span>
          </div>
        </div>
      )}

      {/* TAB CONTENT: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Sub Navigation */}
          <nav className="space-y-1">
            {[
              { id: 'profile', label: 'Profile', icon: User },
              { id: 'account', label: 'Account', icon: KeyRound },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'appearance', label: 'Appearance', icon: Palette },
              { id: 'integrations', label: 'Integrations', icon: ExternalLink },
              { id: 'beta', label: 'Beta', icon: FlaskConical },
            ].map((sub) => {
              const Icon = sub.icon;
              const active = activeSettingsTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveSettingsTab(sub.id as any)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold studio-smooth cursor-pointer text-left"
                  style={{
                    backgroundColor: active ? 'var(--studio-surface-muted)' : 'transparent',
                    color: active ? 'var(--studio-ink)' : 'var(--studio-ink-muted)',
                  }}
                >
                  <Icon size={15} />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Sub Panel Content */}
          <div
            className="md:col-span-3 rounded-2xl border p-6 space-y-6"
            style={{ backgroundColor: 'var(--studio-surface)', borderColor: 'var(--studio-border)' }}
          >
            {activeSettingsTab === 'profile' && (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold">Profile Settings</h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Display Name</label>
                    <input
                      type="text"
                      value={nameVal}
                      onChange={(e) => setNameVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Username</label>
                    <input
                      type="text"
                      value={`@${me.handle}`}
                      disabled
                      className="w-full px-3 py-2 rounded-xl border text-sm opacity-60 cursor-not-allowed"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Bio</label>
                    <textarea
                      rows={3}
                      value={bioVal}
                      onChange={(e) => setBioVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Timezone</label>
                    <select
                      value={timezoneVal}
                      onChange={(e) => setTimezoneVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz.value} value={tz.value}>{tz.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Featured Spotify Link</label>
                    <input
                      type="text"
                      placeholder="https://open.spotify.com/track/..."
                      value={spotifyVal}
                      onChange={(e) => setSpotifyVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl text-xs font-semibold studio-smooth cursor-pointer mt-2"
                    style={{ backgroundColor: 'var(--studio-accent)', color: 'var(--studio-accent-ink)' }}
                  >
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            )}

            {activeSettingsTab === 'account' && (
              <div className="space-y-6">
                <h2 className="font-display text-lg font-semibold">Account & Security</h2>
                <div className="space-y-4 pb-6 border-b" style={{ borderColor: 'var(--studio-border)' }}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Email Address</h3>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      placeholder="your@email.com"
                      value={emailVal}
                      onChange={(e) => setEmailVal(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                    <button
                      type="button"
                      onClick={handleSaveEmail}
                      className="px-4 py-2 rounded-xl text-xs font-semibold studio-smooth cursor-pointer"
                      style={{ backgroundColor: 'var(--studio-accent)', color: 'var(--studio-accent-ink)' }}
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div className="space-y-4 pb-6 border-b" style={{ borderColor: 'var(--studio-border)' }}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--studio-ink-muted)' }}>Change Password</h3>
                  <div className="space-y-3">
                    <input
                      type="password"
                      placeholder="Current password"
                      value={currentPass}
                      onChange={(e) => setCurrentPass(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                    <input
                      type="password"
                      placeholder="New password (min 8 chars)"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                    <input
                      type="password"
                      placeholder="Confirm new password"
                      value={confirmPass}
                      onChange={(e) => setConfirmPass(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)', color: 'var(--studio-ink)' }}
                    />
                    <button
                      type="button"
                      onClick={handleChangePassword}
                      className="px-4 py-2 rounded-xl text-xs font-semibold border studio-smooth cursor-pointer"
                      style={{ borderColor: 'var(--studio-border)' }}
                    >
                      Update Password
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-500">Danger Zone</h3>
                  <p className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>Permanently delete your account and all your data.</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('Are you sure you want to delete your account? This cannot be undone.')) {
                        if (onDeleteAccount) onDeleteAccount();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/30 studio-smooth cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Delete Account</span>
                  </button>
                </div>
              </div>
            )}

            {activeSettingsTab === 'notifications' && (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold">Notifications</h2>
                <div className="space-y-3">
                  <label className="flex items-center justify-between p-3 rounded-xl border cursor-pointer" style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}>
                    <div>
                      <span className="block text-xs font-semibold">Email Notifications</span>
                      <span className="text-[11px]" style={{ color: 'var(--studio-ink-muted)' }}>Receive email updates for likes and follows.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotifs}
                      onChange={(e) => setEmailNotifs(e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl border cursor-pointer" style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}>
                    <div>
                      <span className="block text-xs font-semibold">Browser Push Notifications</span>
                      <span className="text-[11px]" style={{ color: 'var(--studio-ink-muted)' }}>Popup alerts for new messages and mentions.</span>
                    </div>
                    <input type="checkbox" defaultChecked className="w-4 h-4 accent-indigo-600 rounded" />
                  </label>
                </div>
              </div>
            )}

            {activeSettingsTab === 'appearance' && (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold">Appearance & Themes</h2>
                <p className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>Customize your Studio color palette, typography scaling, and cat modes using the Customizer drawer in the top bar.</p>
              </div>
            )}

            {activeSettingsTab === 'integrations' && (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold">Connected Integrations</h2>
                <div className="p-4 rounded-xl border flex items-center justify-between" style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}>
                  <div className="flex items-center gap-3">
                    <Music size={20} className="text-emerald-500" />
                    <div>
                      <span className="block text-xs font-semibold">Spotify</span>
                      <span className="text-[11px]" style={{ color: 'var(--studio-ink-muted)' }}>Show current listening status on your profile.</span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500">Connected</span>
                </div>
              </div>
            )}

            {activeSettingsTab === 'beta' && (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold">Beta Preview & Tester Access</h2>
                <div className="p-4 rounded-xl border space-y-2" style={{ backgroundColor: 'var(--studio-surface-muted)', borderColor: 'var(--studio-border)' }}>
                  <div className="flex items-center gap-2">
                    <FlaskConical size={18} className="text-purple-500" />
                    <span className="text-xs font-semibold">Early Tester Status</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                    {isBetaTester ? 'You have early access to beta features, profile banners, and v2 design previews.' : 'Tester badge required for early access features.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
