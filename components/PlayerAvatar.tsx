'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  AvatarSelectionId,
  getDisplayInitials,
  getRoyalAvatarPreset,
  sanitizeAvatarPhotoUrl,
} from '@/lib/avatars';

export type PlayerAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface PlayerAvatarProps {
  name: string;
  avatarId?: AvatarSelectionId;
  avatarUrl?: string;
  size?: PlayerAvatarSize;
  ringColor?: string;
  accentColor?: string;
  isActive?: boolean;
  cornerBadge?: string;
  cornerBadgeBg?: string;
  cornerBadgeColor?: string;
  className?: string;
}

const SIZE_CONFIG: Record<
  PlayerAvatarSize,
  { box: string; px: number; radius: string; text: string; badge: string }
> = {
  xs: {
    box: 'w-6 h-6',
    px: 24,
    radius: 'rounded-lg',
    text: 'text-[10px]',
    badge: 'w-3.5 h-3.5 text-[8px] -bottom-0.5 -right-0.5',
  },
  sm: {
    box: 'w-8 h-8',
    px: 32,
    radius: 'rounded-xl',
    text: 'text-xs',
    badge: 'w-4 h-4 text-[9px] -bottom-1 -right-1',
  },
  md: {
    box: 'w-10 h-10',
    px: 40,
    radius: 'rounded-xl',
    text: 'text-sm',
    badge: 'w-[18px] h-[18px] text-[9px] -bottom-1 -right-1',
  },
  lg: {
    box: 'w-14 h-14',
    px: 56,
    radius: 'rounded-2xl',
    text: 'text-lg',
    badge: 'w-5 h-5 text-[10px] -bottom-1 -right-1',
  },
  xl: {
    box: 'w-16 h-16',
    px: 64,
    radius: 'rounded-2xl',
    text: 'text-xl',
    badge: 'w-6 h-6 text-[11px] -bottom-1 -right-1',
  },
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  name,
  avatarId,
  avatarUrl,
  size = 'sm',
  ringColor,
  accentColor = '#C89B3C',
  isActive = false,
  cornerBadge,
  cornerBadgeBg,
  cornerBadgeColor = '#FFFDF8',
  className = '',
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const dims = SIZE_CONFIG[size];
  const safeGoogleUrl = sanitizeAvatarPhotoUrl(avatarUrl);
  const wantsGoogle = avatarId === 'google' && Boolean(safeGoogleUrl);
  const googleFailed = wantsGoogle && failedSrc === safeGoogleUrl;
  const useGooglePhoto = wantsGoogle && !googleFailed;

  const preset = getRoyalAvatarPreset(avatarId === 'google' ? undefined : avatarId);
  const presetFailed = failedSrc === preset.id;
  const initials = getDisplayInitials(name);

  const borderStroke = isActive
    ? accentColor
    : ringColor || `${accentColor}88`;

  return (
    <span
      className={`relative inline-flex shrink-0 select-none ${dims.box} ${className}`}
    >
      <span
        className={`relative w-full h-full ${dims.radius} overflow-hidden border-[1.5px] flex items-center justify-center bg-[#241812]`}
        style={{
          borderColor: borderStroke,
          boxShadow: isActive
            ? `0 0 0 2px ${accentColor}44, 0 4px 12px rgba(0, 0, 0, 0.45)`
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        }}
      >
        {useGooglePhoto ? (
          <Image
            src={safeGoogleUrl}
            alt={`${name} profile picture`}
            fill
            sizes={`${dims.px}px`}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(safeGoogleUrl)}
            className="object-cover object-center"
          />
        ) : !presetFailed ? (
          <Image
            src={preset.image}
            alt={`${name} — ${preset.name} royal portrait`}
            fill
            sizes={`${dims.px}px`}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(preset.id)}
            className="object-cover object-top"
          />
        ) : (
          <span
            className={`font-display font-bold ${dims.text}`}
            style={{ color: accentColor }}
            aria-hidden="true"
          >
            {initials}
          </span>
        )}
      </span>

      {cornerBadge && (
        <span
          aria-hidden="true"
          className={`absolute ${dims.badge} rounded-md flex items-center justify-center font-bold leading-none shadow-md border border-black/50`}
          style={{
            backgroundColor: cornerBadgeBg || ringColor || accentColor,
            color: cornerBadgeColor,
          }}
        >
          {cornerBadge}
        </span>
      )}
    </span>
  );
};
