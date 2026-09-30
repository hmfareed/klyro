import React from 'react';

interface LogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  /**
   * Background the lockup sits on. 'auto' follows the active app theme
   * (the `dark` class on <html>) and is preferred for themed surfaces.
   */
  theme?: 'dark' | 'light' | 'auto';
  className?: string;
}

// Official K mark geometry — exact paths from /public/brand/klyro-icon.svg
// (viewBox 0 0 310 344). Rendered inline so curves stay smooth and padded;
// the header/lockup PNG exports are hard-clipped flat at the bottom row.
function KMark({ height }: { height: number }) {
  const width = height * (310 / 344);
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const stemId = `kStem-${uid}`;
  const upperId = `kUpper-${uid}`;
  const lowerId = `kLower-${uid}`;
  const shadowId = `kShadow-${uid}`;
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 310 344"
      fill="none"
      role="img"
      aria-label="Klyro — Plan • Collaborate • Build"
      className="block shrink-0"
    >
      <defs>
        <linearGradient id={stemId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E9BFD" />
          <stop offset="45%" stopColor="#1E75F6" />
          <stop offset="85%" stopColor="#285DEE" />
          <stop offset="100%" stopColor="#2D50E7" />
        </linearGradient>
        <linearGradient id={upperId} x1="0.15" y1="0.75" x2="0.85" y2="0.15">
          <stop offset="0%" stopColor="#2034B8" />
          <stop offset="30%" stopColor="#2B5BE2" />
          <stop offset="65%" stopColor="#287AF8" />
          <stop offset="100%" stopColor="#238CFD" />
        </linearGradient>
        <linearGradient id={lowerId} x1="0.2" y1="0.2" x2="0.9" y2="0.9">
          <stop offset="0%" stopColor="#5D68FD" />
          <stop offset="40%" stopColor="#6D5AFC" />
          <stop offset="75%" stopColor="#7343F4" />
          <stop offset="100%" stopColor="#8B33EE" />
        </linearGradient>
        <linearGradient id={shadowId} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#0B1340" stopOpacity="0.36" />
          <stop offset="50%" stopColor="#101D66" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#142177" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M 60 2 L 94 2 C 96 2 97 4 97 7 L 97 333 C 97 336 96 338 94 338 L 60 338 C 28 338 2 312 2 280 L 2 60 C 2 28 28 2 60 2 Z"
        fill={`url(#${stemId})`}
      />
      <path
        d="M 97 196 L 168 154 L 294 280 C 304 290 308 300 302 312 C 296 322 284 330 270 334 C 260 336 250 332 242 324 L 97 236 Z"
        fill={`url(#${lowerId})`}
      />
      <path
        d="M 97 114 L 214 10 C 226 2 240 2 256 5 C 272 8 290 14 302 24 C 310 32 310 40 302 50 L 168 154 L 112 216 C 92 236 68 222 64 196 C 62 178 74 150 97 114 Z"
        fill={`url(#${upperId})`}
      />
      <path
        d="M 168 154 L 112 216 C 92 236 68 222 64 196 C 62 178 74 150 97 114 L 97 142 C 84 166 78 182 80 190 C 82 204 92 210 108 198 L 168 154 Z"
        fill={`url(#${shadowId})`}
      />
    </svg>
  );
}

export function Logo({
  size = 'md',
  showText = true,
  showTagline = false,
  theme = 'auto',
  className = '',
}: LogoProps) {
  // Official Klyro lockup, rendered from vector geometry:
  // - K mark: exact paths from /public/brand/klyro-icon.svg (smooth, padded)
  // - Raster lockups in /public/brand/ (*-header.png, *-official-logo.png) are
  //   kept only as metadata/OG images; they are hard-clipped at the bottom row
  //   and no longer used for on-screen display.
  // Dimensions mapping for the official logo
  const heights = {
    xs: 20,
    sm: 26,
    md: 34,
    lg: 40,
    xl: 52,
  };

  const h = heights[size];

  // If icon only — official vector K mark (smooth, padded, unclipped)
  if (!showText) {
    return (
      <div className={`relative inline-flex items-center ${className}`}>
        <KMark height={h} />
      </div>
    );
  }

  // Full lockup: vector K + wordmark. Avoids the header/lockup PNGs whose
  // bottom row is hard-clipped flat (fully opaque pixels at y = h-1).
  // `slate` resolves through app/design-tokens.css, so 'auto' follows the active
  // theme with no extra dark: variant. 'dark' means a permanently dark backdrop
  // (auth panel, chat rail), so it must not depend on the theme at all.
  const textColor =
    theme === 'auto' ? 'text-slate-900' : theme === 'dark' ? 'text-white' : 'text-ink-primary';
  const gap = Math.max(6, Math.round(h * 0.28));
  const wordmarkSize = Math.round(h * 0.95);
  const taglineSize = Math.max(8, Math.round(h * 0.24));
  const taglineColor =
    theme === 'auto' ? 'text-slate-400' : theme === 'dark' ? 'text-[#94A3B8]' : 'text-slate-500';

  return (
    <div className={`relative inline-flex items-center overflow-visible ${className}`}>
      <div className="flex items-center" style={{ gap }}>
        <KMark height={h} />
        <div className="flex flex-col justify-center leading-none">
          <span
            className={`font-extrabold tracking-tight leading-none ${textColor}`}
            style={{ fontSize: wordmarkSize, letterSpacing: '-0.02em' }}
          >
            Klyro
          </span>
          {showTagline && (
            <span
              className={`mt-1 font-medium ${taglineColor}`}
              style={{ fontSize: taglineSize, letterSpacing: '0.08em' }}
            >
              Plan&nbsp;&nbsp;•&nbsp;&nbsp;Collaborate&nbsp;&nbsp;•&nbsp;&nbsp;Build
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
