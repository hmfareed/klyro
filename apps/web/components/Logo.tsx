import React from 'react';
import Image from 'next/image';

interface LogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  theme?: 'dark' | 'light';
  className?: string;
}

export function Logo({
  size = 'md',
  showText = true,
  showTagline = false,
  theme = 'light',
  className = '',
}: LogoProps) {
  // Dimensions mapping for the official logo
  const heights = {
    xs: 20,
    sm: 26,
    md: 34,
    lg: 40,
    xl: 52,
  };

  const h = heights[size];

  // If icon only
  if (!showText) {
    const iconWidth = Math.round(h * 0.9);
    return (
      <div className={`relative inline-flex items-center ${className}`}>
        <Image
          src="/brand/klyro-icon.png"
          alt="Klyro"
          width={iconWidth}
          height={h}
          className="object-contain"
          priority
        />
      </div>
    );
  }

  // Header / Brand logo without tagline: ratio is 1012/289 ~= 3.5
  const logoSrc = theme === 'dark' ? '/brand/klyro-logo-dark.png' : '/brand/klyro-logo-header.png';
  const width = Math.round(h * 3.5);

  return (
    <div className={`relative inline-flex items-center overflow-visible ${className}`}>
      <Image
        src={logoSrc}
        alt="Klyro"
        width={width}
        height={h}
        className="object-contain"
        priority
      />
    </div>
  );
}
