import { useState, type FormEvent } from 'react';
import { Hash, Send, SmilePlus, X } from 'lucide-react';
import type {
  ChannelMessage,
  ChatChannel,
  MakerProfile,
} from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { StickerPicker } from './StickerPicker';

interface ChannelsViewProps {
  channels: ChatChannel[];
  messages: ChannelMessage[];
  makersById: Record<string, MakerProfile>;
  onSelectChannel: (channelId: string) => void;
  onSendMessage: (
    channelId: string,
    text: string,
    codeSnippet?: string,
    stickerUrl?: string
  ) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onOpenMaker: (makerId: string) => void;
}

export function ChannelsView({
  channels,
  messages,
  makersById,
  onSelectChannel,
  onSendMessage,
  onToggleReaction,
  onOpenMaker,
}: ChannelsViewProps) {
  const [activeChannelId, setActiveChannelId] = useState(channels[0]?.id ?? 'global');
  const [draft, setDraft] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [selectedSticker, setSelectedSticker] = useState<string | undefined>(undefined);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ??
    channels[0] ?? { id: 'global', slug: 'global', topic: 'Studio global channel', unreadCount: 0 };
  const channelMessages = messages.filter(
    (m) => m.channelId === activeChannel.id
  );

  const handleSelect = (id: string) => {
    setActiveChannelId(id);
    onSelectChannel(id);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed && !selectedSticker) return;
    onSendMessage(
      activeChannel.id,
      trimmed,
      codeDraft.trim() ? codeDraft.trim() : undefined,
      selectedSticker
    );
    setDraft('');
    setCodeDraft('');
    setSelectedSticker(undefined);
    setShowCodeInput(false);
    setPickerOpen(false);
  };

  return (
    <div
      className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[600px] md:h-[calc(100vh-7rem)]"
      style={{
        backgroundColor: 'var(--studio-surface)',
        borderColor: 'var(--studio-border)',
      }}
    >
      {/* Channel List Column */}
      <aside
        className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r p-3 space-y-1"
        style={{
          borderColor: 'var(--studio-border)',
          backgroundColor: 'var(--studio-surface-muted)',
        }}
      >
        <div
          className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider"
          style={{ color: 'var(--studio-ink-muted)' }}
        >
          Channels
        </div>
        {channels.map((ch) => {
          const active = ch.id === activeChannel.id;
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
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Hash size={14} className="shrink-0 opacity-70" />
                <span className="truncate">{ch.slug}</span>
              </span>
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
            </button>
          );
        })}
      </aside>

      {/* Active Channel Stream */}
      <div className="md:col-span-8 lg:col-span-9 flex flex-col">
        <header
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          <div className="min-w-0">
            <div className="font-display text-base font-bold flex items-center gap-1.5">
              <Hash size={16} />
              <span>{activeChannel.slug}</span>
            </div>
            <p
              className="text-xs truncate mt-0.5"
              style={{ color: 'var(--studio-ink-muted)' }}
            >
              {activeChannel.topic}
            </p>
          </div>
          <span
            className="text-xs font-mono-tabular shrink-0"
            style={{ color: 'var(--studio-ink-muted)' }}
          >
            {channelMessages.length} posts
          </span>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto studio-scrollbar p-5 space-y-5">
          {channelMessages.map((msg) => {
            const author = makersById[msg.authorId];
            return (
              <div key={msg.id} className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => author && onOpenMaker(author.id)}
                  aria-label={`View ${author?.name ?? 'member'} profile`}
                  className="shrink-0 cursor-pointer hover:opacity-85 studio-smooth"
                >
                  <MakerAvatar maker={author} size="lg" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <button
                      type="button"
                      onClick={() => author && onOpenMaker(author.id)}
                      className="text-sm font-semibold hover:underline cursor-pointer"
                    >
                      {author?.name ?? 'Maker'}
                    </button>
                    <span
                      className="text-xs font-mono-tabular"
                      style={{ color: 'var(--studio-ink-muted)' }}
                    >
                      @{author?.handle ?? 'maker'} · {msg.createdAt}
                    </span>
                  </div>
                  {msg.text && <p className="mt-1 text-sm leading-relaxed">{msg.text}</p>}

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

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="relative p-4 border-t space-y-2.5"
          style={{ borderColor: 'var(--studio-border)' }}
        >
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

          {selectedSticker && (
            <div className="flex items-center gap-2">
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-label="Open channel sticker picker"
              className="p-2.5 rounded-xl border studio-smooth cursor-pointer shrink-0"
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
              className="px-2.5 py-2 rounded-xl border text-xs font-mono-tabular studio-smooth cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--studio-border)',
                backgroundColor: showCodeInput ? 'var(--studio-surface-muted)' : 'transparent',
              }}
            >
              {'</>'}
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message #${activeChannel.slug}`}
              aria-label={`Message #${activeChannel.slug}`}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none"
              style={{ borderColor: 'var(--studio-border)' }}
            />
            <button
              type="submit"
              disabled={!draft.trim() && !selectedSticker}
              aria-label="Send channel message"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 studio-smooth cursor-pointer disabled:opacity-40 shrink-0"
              style={{
                backgroundColor: 'var(--studio-accent)',
                color: 'var(--studio-accent-ink)',
              }}
            >
              <Send size={14} />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
