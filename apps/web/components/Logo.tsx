import React from 'react';
import Image from 'next/image';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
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
    sm: 28,
    md: 36,
    lg: 44,
    xl: 60,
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

  // Full logo with tagline
  if (showTagline) {
    const fullWidth = Math.round(h * 2.9);
    return (
      <div className={`relative inline-flex items-center ${className}`}>
        <Image
          src="/brand/klyro-logo-full.png"
          alt="Klyro — Code • Collaborate • Build"
          width={fullWidth}
          height={h}
          className="object-contain"
          priority
        />
      </div>
    );
  }

  // Header / Brand logo without tagline
  const logoSrc = theme === 'dark' ? '/brand/klyro-logo-dark.png' : '/brand/klyro-logo-header.png';
  const width = Math.round(h * 3.0);

  return (
    <div className={`relative inline-flex items-center ${className}`}>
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
