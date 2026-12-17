import { useState, type FormEvent } from 'react';
import { Send, SmilePlus, X } from 'lucide-react';
import type { DirectThread, MakerProfile } from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { StickerPicker } from './StickerPicker';

interface DirectMessagesViewProps {
  threads: DirectThread[];
  activeThreadId: string;
  currentUserId?: string;
  makersById: Record<string, MakerProfile>;
  onSelectThread: (threadId: string) => void;
  onSendMessage: (threadId: string, text: string, stickerUrl?: string) => void;
  onOpenMaker: (makerId: string) => void;
}

export function DirectMessagesView({
  threads,
  activeThreadId,
  currentUserId = 'me',
  makersById,
  onSelectThread,
  onSendMessage,
  onOpenMaker,
}: DirectMessagesViewProps) {
  const [draft, setDraft] = useState('');
  const [selectedSticker, setSelectedSticker] = useState<string | undefined>(undefined);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? threads[0];
  const partner = activeThread ? makersById[activeThread.participantId] : undefined;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    const trimmed = draft.trim();
    if (!trimmed && !selectedSticker) return;
    onSendMessage(activeThread.id, trimmed, selectedSticker);
    setDraft('');
    setSelectedSticker(undefined);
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
      {/* Left Conversation List */}
      <aside
        className="md:col-span-4 border-b md:border-b-0 md:border-r p-3 space-y-1.5"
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
                dotBorderColor={isActive ? 'var(--studio-surface)' : 'var(--studio-surface-muted)'}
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
                  {lastMsg?.text ?? 'Start a conversation'}
                </p>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Right Active Thread */}
      {activeThread && partner ? (
        <div className="md:col-span-8 flex flex-col">
          <header
            className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--studio-border)' }}
          >
            <button
              type="button"
              onClick={() => onOpenMaker(partner.id)}
              className="flex items-center gap-3 text-left cursor-pointer hover:opacity-80 studio-smooth"
            >
              <MakerAvatar maker={partner} size="md" showOnlineDot />
              <div>
                <div className="font-display text-sm font-bold">{partner.name}</div>
                <div
                  className="text-xs font-mono-tabular"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  @{partner.handle} · {partner.online ? partner.statusText : 'Offline'}
                </div>
              </div>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto studio-scrollbar p-5 space-y-3.5">
            {activeThread.messages.length === 0 ? (
              <p className="text-sm text-center py-12" style={{ color: 'var(--studio-ink-muted)' }}>
                Say hello to {partner.name} to start a direct thread.
              </p>
            ) : (
              activeThread.messages.map((msg) => {
                const isMe = msg.senderId === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    {msg.text && (
                      <div
                        className="max-w-[78%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                        style={{
                          backgroundColor: isMe
                            ? 'var(--studio-accent)'
                            : 'var(--studio-surface-muted)',
                          color: isMe ? 'var(--studio-accent-ink)' : 'var(--studio-ink)',
                        }}
                      >
                        {msg.text}
                      </div>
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                aria-label="Open direct message sticker picker"
                className="p-2.5 rounded-xl border studio-smooth cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: pickerOpen ? 'var(--studio-surface-muted)' : 'transparent',
                }}
              >
                <SmilePlus size={15} />
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message @${partner.handle}...`}
                aria-label={`Message ${partner.name}`}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none"
                style={{ borderColor: 'var(--studio-border)' }}
              />
              <button
                type="submit"
                disabled={!draft.trim() && !selectedSticker}
                aria-label="Send direct message"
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
      ) : (
        <div className="md:col-span-8 flex items-center justify-center p-10 text-sm opacity-70">
          Select a conversation to begin messaging.
        </div>
      )}
    </div>
  );
}
