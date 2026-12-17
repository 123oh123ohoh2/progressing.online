import { useState, type FormEvent } from 'react';
import { Bookmark, Heart, Send, SmilePlus, X } from 'lucide-react';
import type { MakerProfile, ProgressPin, SavedBoard } from '../types/studio';
import { MakerAvatar } from './MakerAvatar';
import { PinSpecimenVisual } from './PinSpecimenVisual';
import { StickerPicker } from './StickerPicker';

interface PinDetailModalProps {
  pin: ProgressPin;
  author?: MakerProfile;
  currentUserId?: string;
  boards: SavedBoard[];
  onClose: () => void;
  onToggleLike: (pinId: string) => void;
  onToggleSaveToBoard: (boardId: string, pinId: string) => void;
  onAddComment: (pinId: string, text: string, stickerUrl?: string) => void;
  onToggleFollow: (makerId: string) => void;
  onOpenDM: (makerId: string) => void;
}

export function PinDetailModal({
  pin,
  author,
  currentUserId = 'me',
  boards,
  onClose,
  onToggleLike,
  onToggleSaveToBoard,
  onAddComment,
  onToggleFollow,
  onOpenDM,
}: PinDetailModalProps) {
  const [commentText, setCommentText] = useState('');
  const [commentSticker, setCommentSticker] = useState<string | undefined>(undefined);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedBoardId, setSelectedBoardId] = useState(boards[0]?.id ?? '');

  const handleCommentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed && !commentSticker) return;
    onAddComment(pin.id, trimmed, commentSticker);
    setCommentText('');
    setCommentSticker(undefined);
    setPickerOpen(false);
  };

  const isSavedInSelected = boards
    .find((b) => b.id === selectedBoardId)
    ?.pinIds.includes(pin.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-modal-enter shadow-2xl"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          color: 'var(--studio-ink)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Visual Canvas */}
        <div
          className="md:col-span-7 flex items-center justify-center overflow-hidden min-h-[280px] md:min-h-[500px]"
          style={{ backgroundColor: 'var(--studio-surface-muted)' }}
        >
          <PinSpecimenVisual pin={pin} className="max-h-[75vh] object-contain" />
        </div>

        {/* Right: Instagram-style Details, Board Picker & Comments */}
        <div
          className="md:col-span-5 flex flex-col max-h-[90vh] border-t md:border-t-0 md:border-l"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          {/* Top Bar */}
          <div
            className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--studio-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <MakerAvatar maker={author} size="md" />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{author?.name ?? 'Maker'}</div>
                <div
                  className="text-xs font-mono-tabular truncate"
                  style={{ color: 'var(--studio-ink-muted)' }}
                >
                  @{author?.handle ?? 'maker'} · {pin.createdAt}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {author && author.id !== currentUserId && (
                <>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(author.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border studio-smooth cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: 'var(--studio-border)',
                      backgroundColor: author.following
                        ? 'var(--studio-surface-muted)'
                        : 'var(--studio-ink)',
                      color: author.following
                        ? 'var(--studio-ink)'
                        : 'var(--studio-surface)',
                    }}
                  >
                    {author.following ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDM(author.id);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border studio-smooth cursor-pointer whitespace-nowrap"
                    style={{ borderColor: 'var(--studio-border)' }}
                  >
                    DM
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close pin detail"
                className="p-1.5 rounded-lg hover:opacity-75 studio-smooth cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto studio-scrollbar p-5 space-y-4">
            <div>
              <div
                className="text-xs font-mono-tabular mb-1.5 capitalize"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                {pin.category} · {pin.tags.join(' · ')}
              </div>
              <h2
                id="pin-modal-title"
                className="font-display text-xl font-bold leading-snug tracking-tight"
              >
                {pin.title}
              </h2>
              <p
                className="mt-2.5 text-sm leading-relaxed"
                style={{ color: 'var(--studio-ink-muted)' }}
              >
                {pin.note}
              </p>
            </div>

            {/* Save to Board Row */}
            <div
              className="p-3 rounded-xl border flex items-center gap-2"
              style={{
                borderColor: 'var(--studio-border)',
                backgroundColor: 'var(--studio-surface-muted)',
              }}
            >
              <select
                aria-label="Select board to save pin"
                value={selectedBoardId}
                onChange={(e) => setSelectedBoardId(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
              >
                {boards.map((board) => (
                  <option
                    key={board.id}
                    value={board.id}
                    style={{ backgroundColor: 'var(--studio-surface)', color: 'var(--studio-ink)' }}
                  >
                    {board.name} ({board.pinIds.length})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => selectedBoardId && onToggleSaveToBoard(selectedBoardId, pin.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold studio-smooth cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: isSavedInSelected
                    ? 'var(--studio-ink)'
                    : 'var(--studio-accent)',
                  color: isSavedInSelected
                    ? 'var(--studio-surface)'
                    : 'var(--studio-accent-ink)',
                }}
              >
                <Bookmark size={13} className={isSavedInSelected ? 'fill-current' : ''} />
                <span>{isSavedInSelected ? 'Saved' : 'Save to Board'}</span>
              </button>
            </div>

            {/* Like & Stats Row */}
            <div className="flex items-center gap-4 text-xs font-mono-tabular">
              <button
                type="button"
                onClick={() => onToggleLike(pin.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border studio-smooth cursor-pointer"
                style={{ borderColor: 'var(--studio-border)' }}
              >
                <Heart
                  size={14}
                  className={pin.likedByMe ? 'fill-current text-rose-500' : ''}
                />
                <span>{pin.likes} likes</span>
              </button>
              <span style={{ color: 'var(--studio-ink-muted)' }}>
                {pin.saves} saves · {pin.comments.length} comments
              </span>
            </div>

            {/* Comments Thread */}
            <div
              className="pt-4 border-t space-y-3"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              <h3 className="text-xs font-semibold tracking-tight uppercase opacity-70">
                Discussion
              </h3>
              {pin.comments.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--studio-ink-muted)' }}>
                  No notes yet. Share feedback or ask how this was built.
                </p>
              ) : (
                <ul className="space-y-3">
                  {pin.comments.map((comment) => (
                    <li key={comment.id} className="text-sm">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">@{comment.authorHandle}</span>
                        <span
                          className="font-mono-tabular"
                          style={{ color: 'var(--studio-ink-muted)' }}
                        >
                          {comment.createdAt}
                        </span>
                      </div>
                      {comment.text && (
                        <p className="mt-0.5 text-[13px] leading-relaxed">{comment.text}</p>
                      )}
                      {comment.stickerUrl && (
                        <div
                          className="mt-1.5 inline-flex p-1.5 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--studio-sticker-bg)',
                            borderColor: 'var(--studio-border)',
                          }}
                        >
                          <img
                            src={comment.stickerUrl}
                            alt="Comment sticker"
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 object-contain"
                          />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Comment Composer */}
          <form
            onSubmit={handleCommentSubmit}
            className="relative p-3.5 border-t space-y-2"
            style={{ borderColor: 'var(--studio-border)' }}
          >
            {pickerOpen && (
              <div className="absolute bottom-full left-3 right-3 mb-2 z-20">
                <StickerPicker
                  compact
                  selectedUrl={commentSticker}
                  onClose={() => setPickerOpen(false)}
                  onSelect={(s) => {
                    setCommentSticker(s.url);
                    setPickerOpen(false);
                  }}
                />
              </div>
            )}

            {commentSticker && (
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center gap-2 px-2 py-1 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--studio-sticker-bg)',
                    borderColor: 'var(--studio-border)',
                  }}
                >
                  <img
                    src={commentSticker}
                    alt="Selected sticker"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setCommentSticker(undefined)}
                    aria-label="Remove selected sticker"
                    className="p-0.5 text-[#181715]/70 hover:text-[#181715] cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                aria-label="Attach cat sticker to comment"
                className="p-2 rounded-lg border studio-smooth cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: pickerOpen ? 'var(--studio-surface-muted)' : 'transparent',
                }}
              >
                <SmilePlus size={16} />
              </button>
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                aria-label="Write a comment"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm border bg-transparent focus:outline-none"
                style={{ borderColor: 'var(--studio-border)' }}
              />
              <button
                type="submit"
                disabled={!commentText.trim() && !commentSticker}
                aria-label="Post comment"
                className="p-2 rounded-lg studio-smooth cursor-pointer disabled:opacity-40 shrink-0"
                style={{
                  backgroundColor: 'var(--studio-accent)',
                  color: 'var(--studio-accent-ink)',
                }}
              >
                <Send size={15} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
