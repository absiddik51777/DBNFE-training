import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { sanitizeImageUrl } from '../../lib/imageUrlUtils';
import type { Trainee } from '../../types';

const MALE_FALLBACK_AVATAR =
  '/assets/aistudio/345627ac-fc84-41b2-808d-8ebdddcd0a47_removalai_preview_52402bed.png';
const FEMALE_FALLBACK_AVATAR =
  '/assets/aistudio/47cf7641-9cc8-411b-b923-9a61f044763d_removalai_preview_5fe636d3.png';

interface TraineeAvatarProps {
  photoUrl?: string | null;
  name?: string | null;
  gender?: Trainee['gender'] | string | null;
  brnVerified?: boolean | null;
  showBrnBadge?: boolean;
  sizeClass?: string;
  badgeSizeClass?: string;
  className?: string;
  onImageErrorChange?: (hasError: boolean) => void;
}

const GenderFallbackAvatar: React.FC<{ gender?: string | null }> = ({ gender }) => {
  const src = gender === 'Female' ? FEMALE_FALLBACK_AVATAR : MALE_FALLBACK_AVATAR;

  return (
    <div className="w-full h-full bg-neutral-100 dark:bg-neutral-800 flex items-end justify-center overflow-hidden">
      <img
        src={src}
        alt={gender === 'Female' ? 'নারী অ্যাভাটার' : 'পুরুষ অ্যাভাটার'}
        className="w-full h-full object-contain object-bottom pt-1 dark:brightness-125 select-none pointer-events-none"
      />
    </div>
  );
};

export const TraineeAvatar: React.FC<TraineeAvatarProps> = ({
  photoUrl,
  name,
  gender,
  brnVerified,
  showBrnBadge = false,
  sizeClass = 'w-14 h-14',
  badgeSizeClass = 'w-3.5 h-3.5',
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

  const renderBrnBadge = () => {
    if (!showBrnBadge) return null;

    if (brnVerified === true) {
      return (
        <span
          title="জন্ম নিবন্ধন: যাচাইকৃত (Verified)"
          className={`absolute bottom-0 right-0 ${badgeSizeClass} rounded-full bg-blue-600 text-white flex items-center justify-center ring-[1.5px] ring-theme-surface shadow-xs`}
        >
          <Check size={8} strokeWidth={3} />
        </span>
      );
    }

    if (brnVerified === false) {
      return (
        <span
          title="জন্ম নিবন্ধন: অবৈধ / অসামঞ্জস্য (Invalid)"
          className={`absolute bottom-0 right-0 ${badgeSizeClass} rounded-full bg-rose-600 text-white flex items-center justify-center ring-[1.5px] ring-theme-surface shadow-xs`}
        >
          <X size={8} strokeWidth={3} />
        </span>
      );
    }

    return (
      <span
        title="জন্ম নিবন্ধন: যাচাই অপেক্ষমাণ (Waiting)"
        className={`absolute bottom-0 right-0 ${badgeSizeClass} rounded-full bg-amber-500 text-white flex items-center justify-center ring-[1.5px] ring-theme-surface shadow-xs`}
      >
        <AlertTriangle size={8} strokeWidth={2.75} />
      </span>
    );
  };

  return (
    <div className={`relative inline-flex shrink-0 select-none ${sizeClass}`}>
      <div
        className={`w-full h-full rounded-full overflow-hidden bg-theme-surface-subtle border border-theme-border-strong flex items-center justify-center ${className}`}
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
              onErrorChangeRef.current?.(true);
            }}
          />
        ) : (
          <GenderFallbackAvatar gender={gender} />
        )}
      </div>
      {renderBrnBadge()}
    </div>
  );
};
