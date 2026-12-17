import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { STUDIO_STICKERS } from '../data/stickers';
import type { ProgressPin, SpecimenVariant } from '../types/studio';
import { StickerPicker } from './StickerPicker';

interface ComposePinModalProps {
  open: boolean;
  onClose: () => void;
  onCreatePin: (pinData: {
    title: string;
    note: string;
    category: ProgressPin['category'];
    aspectRatio: ProgressPin['aspectRatio'];
    visualType: ProgressPin['visualType'];
    imageUrl?: string;
    stickerUrl?: string;
    specimenVariant?: SpecimenVariant;
    tags: string[];
  }) => void;
}

const SPECIMEN_OPTIONS: { id: SpecimenVariant; label: string }[] = [
  { id: 'waveform', label: 'Motion Curve' },
  { id: 'grid-study', label: 'Grid Study' },
  { id: 'palette', label: 'Color Tokens' },
  { id: 'shader-field', label: 'Contour Field' },
  { id: 'pcb-trace', label: 'Circuit Trace' },
  { id: 'type-note', label: 'Editorial Note' },
];

export function ComposePinModal({
  open,
  onClose,
  onCreatePin,
}: ComposePinModalProps) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<ProgressPin['category']>('development');
  const [aspectRatio, setAspectRatio] = useState<ProgressPin['aspectRatio']>('4/3');
  const [visualType, setVisualType] = useState<ProgressPin['visualType']>('specimen');
  const [specimenVariant, setSpecimenVariant] = useState<SpecimenVariant>('waveform');
  const [selectedStickerUrl, setSelectedStickerUrl] = useState<string>(
    STUDIO_STICKERS[0].url
  );
  const [uploadedImage, setUploadedImage] = useState<string>('');
  const [tagsRaw, setTagsRaw] = useState('build-log, ui');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImage(reader.result);
        setVisualType('image');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanNote = note.trim();
    if (!cleanTitle || !cleanNote) {
      setError('Please enter both a headline and a short build note.');
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const resolvedType: ProgressPin['visualType'] =
      visualType === 'image' && uploadedImage
        ? 'image'
        : visualType === 'sticker'
        ? 'sticker'
        : 'specimen';

    onCreatePin({
      title: cleanTitle,
      note: cleanNote,
      category,
      aspectRatio,
      visualType: resolvedType,
      imageUrl: resolvedType === 'image' ? uploadedImage : undefined,
      stickerUrl: resolvedType === 'sticker' ? selectedStickerUrl : undefined,
      specimenVariant,
      tags: tags.length > 0 ? tags : [category],
    });

    setTitle('');
    setNote('');
    setUploadedImage('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compose-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border overflow-hidden shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          color: 'var(--studio-ink)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          <h2 id="compose-modal-title" className="font-display text-base font-bold">
            Log New Progress
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-500">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="pin-title" className="block text-xs font-semibold mb-1.5">
              Headline
            </label>
            <input
              id="pin-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              placeholder="e.g. Smoothed masonry column balance"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none"
              style={{ borderColor: 'var(--studio-border)' }}
            />
          </div>

          <div>
            <label htmlFor="pin-note" className="block text-xs font-semibold mb-1.5">
              What did you build, fix, or discover?
            </label>
            <textarea
              id="pin-note"
              rows={3}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setError('');
              }}
              placeholder="Share concise technical notes or studio reflections..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm bg-transparent focus:outline-none resize-none"
              style={{ borderColor: 'var(--studio-border)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pin-category" className="block text-xs font-semibold mb-1.5">
                Category
              </label>
              <select
                id="pin-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProgressPin['category'])
                }
                className="w-full px-3 py-2 rounded-xl border text-sm cursor-pointer"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface)',
                  color: 'var(--studio-ink)',
                }}
              >
                <option value="development">Development</option>
                <option value="creative">Creative</option>
                <option value="random">Random</option>
              </select>
            </div>

            <div>
              <label htmlFor="pin-aspect" className="block text-xs font-semibold mb-1.5">
                Card Proportion
              </label>
              <select
                id="pin-aspect"
                value={aspectRatio}
                onChange={(e) =>
                  setAspectRatio(e.target.value as ProgressPin['aspectRatio'])
                }
                className="w-full px-3 py-2 rounded-xl border text-sm cursor-pointer"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface)',
                  color: 'var(--studio-ink)',
                }}
              >
                <option value="4/3">Landscape (4:3)</option>
                <option value="3/4">Portrait (3:4)</option>
                <option value="1/1">Square (1:1)</option>
              </select>
            </div>
          </div>

          {/* Visual Card Style */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex items-center gap-1 p-0.5 rounded-xl border"
                style={{
                  borderColor: 'var(--studio-border)',
                  backgroundColor: 'var(--studio-surface-muted)',
                }}
              >
                {(['specimen', 'sticker'] as const).map((mode) => {
                  const active = visualType === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setVisualType(mode)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold studio-smooth cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--studio-surface)' : 'transparent',
                        color: active ? 'var(--studio-ink)' : 'var(--studio-ink-muted)',
                      }}
                    >
                      {mode === 'specimen' ? 'Specimen' : 'Cat Sticker'}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:opacity-80">
                <ImagePlus size={13} />
                <span>{uploadedImage ? 'Replace Photo' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>

            {uploadedImage && visualType === 'image' ? (
              <div className="relative rounded-xl overflow-hidden border h-32" style={{ borderColor: 'var(--studio-border)' }}>
                <img src={uploadedImage} alt="Uploaded preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setUploadedImage('');
                    setVisualType('specimen');
                  }}
                  className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/70 text-white text-[11px] cursor-pointer"
                >
                  Use Specimen
                </button>
              </div>
            ) : visualType === 'sticker' ? (
              <StickerPicker
                compact
                title="Pick Pin Mascot"
                selectedUrl={selectedStickerUrl}
                onSelect={(s) => setSelectedStickerUrl(s.url)}
              />
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {SPECIMEN_OPTIONS.map((opt) => {
                  const active = specimenVariant === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setVisualType('specimen');
                        setSpecimenVariant(opt.id);
                      }}
                      className="px-2.5 py-2 rounded-xl border text-xs font-medium studio-smooth cursor-pointer"
                      style={{
                        borderColor: active
                          ? 'var(--studio-accent)'
                          : 'var(--studio-border)',
                        backgroundColor: active
                          ? 'var(--studio-surface-muted)'
                          : 'transparent',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="pin-tags" className="block text-xs font-semibold mb-1.5">
              Tags (comma separated)
            </label>
            <input
              id="pin-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border text-sm bg-transparent focus:outline-none"
              style={{ borderColor: 'var(--studio-border)' }}
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--studio-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold studio-smooth cursor-pointer"
              style={{
                backgroundColor: 'var(--studio-accent)',
                color: 'var(--studio-accent-ink)',
              }}
            >
              Publish Pin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
