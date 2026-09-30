import React from 'react';

export function NovaTechLogo({ className = 'h-5' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 font-bold tracking-[0.12em] text-ink-primary text-[13px] ${className}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-ink-primary" fill="currentColor" aria-hidden="true">
        <path d="M12 2L17 7L12 12L7 7L12 2Z" />
        <path d="M17 12L22 17L17 22L12 17L17 12Z" opacity="0.8" />
        <path d="M7 12L12 17L7 22L2 17L7 12Z" opacity="0.8" />
      </svg>
      <span>NOVA TECH</span>
    </div>
  );
}

export function PixelForgeLogo({ className = 'h-5' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 font-bold tracking-[0.14em] text-ink-primary text-[13px] ${className}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-ink-primary" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" />
        <path d="M12 12L21 7" />
        <path d="M12 12L3 7" />
        <path d="M12 12V22" />
      </svg>
      <span>PIXELFORGE</span>
    </div>
  );
}

export function SkyLabsLogo({ className = 'h-5' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 font-bold tracking-[0.14em] text-ink-primary text-[13px] ${className}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-ink-primary" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" fill="currentColor" />
        <path d="M12 3V6" strokeLinecap="round" />
        <path d="M12 18V21" strokeLinecap="round" />
        <path d="M3 12H6" strokeLinecap="round" />
        <path d="M18 12H21" strokeLinecap="round" />
      </svg>
      <span>SKYLABS</span>
    </div>
  );
}
