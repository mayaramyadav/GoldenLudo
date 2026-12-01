'use client';

import React from 'react';

interface RoyalCrestLogoProps {
  compact?: boolean;
  accentColor?: string;
}

export const RoyalCrestLogo: React.FC<RoyalCrestLogoProps> = ({
  compact = false,
  accentColor = '#C89B3C',
}) => {
  if (compact) {
    return (
      <div className="flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
        <svg
          width="30"
          height="30"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect
            x="3"
            y="3"
            width="42"
            height="42"
            rx="10"
            fill="#2B1D16"
            stroke={accentColor}
            strokeWidth="2.5"
          />
          <path
            d="M12 22L16.5 13L24 19L31.5 13L36 22H12Z"
            fill={accentColor}
          />
          <rect x="16" y="25" width="16" height="14" rx="3" fill="#F7F0E3" />
          <circle cx="20.5" cy="29.5" r="1.7" fill="#1A120E" />
          <circle cx="27.5" cy="29.5" r="1.7" fill="#1A120E" />
          <circle cx="20.5" cy="34.5" r="1.7" fill="#1A120E" />
          <circle cx="27.5" cy="34.5" r="1.7" fill="#1A120E" />
        </svg>
        <span className="hidden sm:inline font-display text-base sm:text-lg font-bold tracking-wide text-[#F7F0E3]">
          Loodu Royale
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start select-none">
      <svg
        width="56"
        height="34"
        viewBox="0 0 96 56"
        fill="none"
        aria-hidden="true"
        className="mb-2"
      >
        <path
          d="M10 42L18 14L38 30L48 8L58 30L78 14L86 42H10Z"
          fill={accentColor}
          fillOpacity="0.95"
        />
        <rect x="12" y="46" width="72" height="5" rx="2.5" fill={accentColor} />
        <circle cx="18" cy="11" r="3.5" fill="#F7F0E3" />
        <circle cx="48" cy="5" r="4" fill="#F7F0E3" />
        <circle cx="78" cy="11" r="3.5" fill="#F7F0E3" />
        <circle cx="32" cy="37" r="3" fill="#C83232" />
        <circle cx="43" cy="37" r="3" fill="#1E7A50" />
        <circle cx="53" cy="37" r="3" fill="#2359A8" />
        <circle cx="64" cy="37" r="3" fill="#F7F0E3" />
      </svg>
      <h1
        className="font-display font-bold tracking-tight text-[#F7F0E3] leading-[1.05]"
        style={{
          fontSize: 'clamp(2.35rem, 5.2vw, 4.1rem)',
          textWrap: 'balance',
        }}
      >
        Loodu Royale
      </h1>
      <div
        className="mt-2 h-[2px] w-24 rounded-full"
        style={{ background: `linear-gradient(90deg, ${accentColor}, transparent)` }}
      />
    </div>
  );
};
