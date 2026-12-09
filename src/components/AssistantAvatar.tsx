import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { AccentColor } from '../types/chat';
import { ACCENT_STYLES } from '../utils/theme';

export const ASSISTANT_AVATAR_SRC =
  '/src/assets/images/nexo_assistant_avatar_1796833926502.jpg';

interface AssistantAvatarProps {
  accent: AccentColor;
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
}

export const AssistantAvatar: React.FC<AssistantAvatarProps> = ({
  accent,
  size = 'md',
  alt = 'Avatar del asistente virtual',
}) => {
  const [imgError, setImgError] = useState(false);
  const accentStyle = ACCENT_STYLES[accent];

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 rounded-lg'
      : size === 'lg'
      ? 'h-11 w-11 rounded-xl'
      : 'h-9 w-9 rounded-xl';

  if (imgError) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center ${sizeClass} ${accentStyle.swatchClass} ${accentStyle.avatarRing} text-white shadow-xs`}
      >
        <Sparkles className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </div>
    );
  }

  return (
    <img
      src={ASSISTANT_AVATAR_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`shrink-0 object-cover ${sizeClass} ${accentStyle.avatarRing} shadow-xs`}
    />
  );
};
