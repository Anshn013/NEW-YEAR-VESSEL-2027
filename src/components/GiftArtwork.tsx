import React from 'react';
import { MOOD_COLORS, MoodKey, WrapStyle } from '../types/vessel';

interface GiftArtworkProps {
  wrapStyle: WrapStyle;
  mood: MoodKey;
  isSealed?: boolean;
  isOpened?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const GiftArtwork: React.FC<GiftArtworkProps> = ({
  wrapStyle,
  mood,
  isSealed = false,
  isOpened = false,
  size = 'md',
}) => {
  const palette = MOOD_COLORS[mood] || MOOD_COLORS.slate;
  const dimension = size === 'sm' ? 'w-11 h-11' : size === 'lg' ? 'w-24 h-24' : 'w-16 h-16';

  if (wrapStyle === 'wax') {
    return (
      <div className={`${dimension} relative flex items-center justify-center gift-art select-none`}>
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <rect
            x="10"
            y="20"
            width="60"
            height="42"
            rx="8"
            fill="#FFFDF9"
            stroke={palette.hex}
            strokeOpacity="0.35"
            strokeWidth="2"
          />
          <path
            d="M12 24 L40 45 L68 24"
            fill={palette.soft}
            stroke={palette.hex}
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="44" r="9" fill={isSealed ? '#92400E' : palette.hex} />
          <circle cx="40" cy="44" r="6" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
          {isOpened && (
            <path d="M36 44 L39 47 L45 41" fill="none" stroke="#FFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      </div>
    );
  }

  if (wrapStyle === 'lantern') {
    return (
      <div className={`${dimension} relative flex items-center justify-center gift-art select-none`}>
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <rect x="33" y="10" width="14" height="7" rx="2.5" fill={palette.hex} />
          <path d="M37 10 Q40 4 43 10" fill="none" stroke={palette.hex} strokeWidth="2" />
          <circle cx="40" cy="43" r="26" fill={palette.soft} stroke={palette.hex} strokeWidth="2" strokeOpacity="0.45" />
          <circle cx="40" cy="43" r="18" fill={palette.hex} fillOpacity={isOpened ? '0.18' : '0.32'} />
          <ellipse cx="31" cy="33" rx="6" ry="3.5" transform="rotate(-28 31 33)" fill="rgba(255,255,255,0.75)" />
          {isSealed ? (
            <rect x="35" y="42" width="10" height="8" rx="2" fill="#92400E" />
          ) : (
            <path
              d="M40 31 L42.8 39.2 L51 42 L42.8 44.8 L40 53 L37.2 44.8 L29 42 L37.2 39.2 Z"
              fill={palette.hex}
              fillOpacity="0.85"
            />
          )}
        </svg>
      </div>
    );
  }

  if (wrapStyle === 'origami') {
    return (
      <div className={`${dimension} relative flex items-center justify-center gift-art select-none`}>
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <polygon
            points="40,10 66,30 56,64 24,64 14,30"
            fill={palette.soft}
            stroke={palette.hex}
            strokeOpacity="0.4"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="40,10 56,64 40,46" fill={palette.hex} fillOpacity="0.22" />
          <polygon points="40,10 24,64 40,46" fill="#FFFFFF" fillOpacity="0.6" />
          <circle cx="40" cy="40" r="6.5" fill={isSealed ? '#92400E' : palette.hex} />
        </svg>
      </div>
    );
  }

  // Default: 'ribbon' — Silk Ribbon Parcel
  return (
    <div className={`${dimension} relative flex items-center justify-center gift-art select-none`}>
      <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
        <rect
          x="14"
          y="26"
          width="52"
          height="40"
          rx="7"
          fill={palette.soft}
          stroke={palette.hex}
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <rect
          x="10"
          y="20"
          width="60"
          height="13"
          rx="5"
          fill="#FFFDF9"
          stroke={palette.hex}
          strokeOpacity="0.4"
          strokeWidth="2"
        />
        <rect x="35" y="20" width="10" height="46" fill={isSealed ? '#92400E' : palette.hex} fillOpacity="0.88" />
        <rect x="14" y="42" width="52" height="7" fill={isSealed ? '#92400E' : palette.hex} fillOpacity="0.32" />
        <path
          d="M40 20 C31 7, 19 13, 27 20 C31 23, 37 21, 40 20 Z"
          fill={isSealed ? '#B45309' : palette.hex}
        />
        <path
          d="M40 20 C49 7, 61 13, 53 20 C49 23, 43 21, 40 20 Z"
          fill={isSealed ? '#92400E' : palette.hex}
        />
        <circle cx="40" cy="20" r="4" fill="#FFFDF9" />
      </svg>
    </div>
  );
};
