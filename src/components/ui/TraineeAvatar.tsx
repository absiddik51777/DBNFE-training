import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { sanitizeImageUrl } from '../../lib/imageUrlUtils';

interface TraineeAvatarProps {
  photoUrl?: string | null;
  name?: string | null;
  sizeClass?: string;
  iconSize?: number;
  className?: string;
  onImageErrorChange?: (hasError: boolean) => void;
}

export const TraineeAvatar: React.FC<TraineeAvatarProps> = ({
  photoUrl,
  name,
  sizeClass = 'w-10 h-10',
  iconSize = 18,
  className = '',
  onImageErrorChange,
}) => {
  const safeSrc = sanitizeImageUrl(photoUrl);
  const [hasError, setHasError] = useState(false);
  const onErrorChangeRef = React.useRef(onImageErrorChange);
  onErrorChangeRef.current = onImageErrorChange;

  useEffect(() => {
    setHasError(false);
    onErrorChangeRef.current?.(false);
  }, [safeSrc]);

  const trimmedName = (name || '').trim();
  const initial = trimmedName ? trimmedName.charAt(0).toUpperCase() : '';

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 bg-theme-surface-subtle border border-theme-border-strong flex items-center justify-center text-theme-text-muted font-bold select-none ${className}`}
    >
      {safeSrc && !hasError ? (
        <img
          src={safeSrc}
          alt={trimmedName ? `${trimmedName} ছবি` : 'প্রশিক্ষণার্থীর ছবি'}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover rounded-full"
          onError={() => {
            setHasError(true);
            onImageErrorChange?.(true);
          }}
        />
      ) : initial ? (
        <span className="text-xs font-bold text-theme-primary-soft-fg">{initial}</span>
      ) : (
        <User size={iconSize} />
      )}
    </div>
  );
};
