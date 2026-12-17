import { useState } from 'react';
import type { MakerProfile } from '../types/studio';

interface MakerAvatarProps {
  maker?: Partial<MakerProfile>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnlineDot?: boolean;
  dotBorderColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MakerAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-9 h-9 text-xs',
  xl: 'w-16 h-16 text-lg',
};

const DOT_CLASSES: Record<NonNullable<MakerAvatarProps['size']>, string> = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
  xl: 'w-3.5 h-3.5',
};

export function MakerAvatar({
  maker,
  size = 'md',
  showOnlineDot = false,
  dotBorderColor = 'var(--studio-surface)',
  className = '',
}: MakerAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const photoUrl = maker?.avatarImageUrl;
  const stickerUrl = maker?.avatarSticker;
  const initials = maker?.avatarInitials ?? 'MK';
  const bg = maker?.avatarColor ?? '#444';

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {photoUrl && !imgError ? (
        <span
          className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden border flex items-center justify-center`}
          style={{
            backgroundColor: 'var(--studio-surface-muted)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <img
            src={photoUrl}
            alt={maker?.name ?? 'Maker avatar'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        </span>
      ) : stickerUrl && !imgError ? (
        <span
          className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden border flex items-center justify-center p-0.5`}
          style={{
            backgroundColor: 'var(--studio-sticker-bg)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <img
            src={stickerUrl}
            alt={maker?.name ?? 'Maker avatar'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain"
          />
        </span>
      ) : (
        <span
          className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-semibold text-white`}
          style={{ backgroundColor: bg }}
        >
          {initials}
        </span>
      )}

      {showOnlineDot && maker?.online && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 ${DOT_CLASSES[size]} rounded-full border-2`}
          style={{
            backgroundColor: 'var(--studio-online)',
            borderColor: dotBorderColor,
          }}
          title="Online"
        />
      )}
    </span>
  );
}
