import React from 'react';

export function SarahAvatar({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 rounded-full overflow-hidden bg-[#FED7AA] ring-1 ring-white ${className}`}
      title="Sarah Johnson"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        {/* Background skin */}
        <circle cx="50" cy="50" r="50" fill="#FDE68A" />
        {/* Torso / clothes */}
        <path d="M20 100 C20 75 35 68 50 68 C65 68 80 75 80 100 Z" fill="#2563EB" />
        <path d="M42 68 L50 78 L58 68 Z" fill="#FCD34D" />
        {/* Neck */}
        <rect x="44" y="55" width="12" height="15" fill="#FCD34D" rx="4" />
        {/* Head */}
        <ellipse cx="50" cy="45" rx="19" ry="22" fill="#FDE047" />
        {/* Hair back */}
        <path d="M26 42 C26 22 36 14 50 14 C64 14 74 22 74 42 C74 58 72 68 70 72 C68 62 67 48 67 48 C67 48 60 52 50 52 C40 52 33 48 33 48 C33 48 32 62 30 72 C28 68 26 58 26 42 Z" fill="#D97706" />
        {/* Face features */}
        {/* Eyes */}
        <ellipse cx="43" cy="44" rx="2" ry="2.5" fill="#1E293B" />
        <ellipse cx="57" cy="44" rx="2" ry="2.5" fill="#1E293B" />
        {/* Eyebrows */}
        <path d="M40 39 Q43 37 46 39" stroke="#92400E" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M54 39 Q57 37 60 39" stroke="#92400E" strokeWidth="1.5" strokeLinecap="round" />
        {/* Smile */}
        <path d="M45 52 Q50 56 55 52" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        {/* Hair front / bangs */}
        <path d="M29 36 C34 22 45 20 54 22 C63 24 70 30 72 38 C68 30 58 26 48 26 C38 26 31 30 29 36 Z" fill="#F59E0B" />
      </svg>
    </div>
  );
}

export function AhmedAvatar({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 rounded-full overflow-hidden bg-[#CBD5E1] ring-1 ring-white ${className}`}
      title="Ahmed Hassani"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        {/* Background */}
        <circle cx="50" cy="50" r="50" fill="#E2E8F0" />
        {/* Torso / Clothes */}
        <path d="M18 100 C18 74 34 66 50 66 C66 66 82 74 82 100 Z" fill="#0F172A" />
        {/* Neck */}
        <rect x="43" y="52" width="14" height="16" fill="#D4A373" rx="3" />
        {/* Head */}
        <ellipse cx="50" cy="44" rx="18" ry="21" fill="#E29578" />
        {/* Hair */}
        <path d="M30 38 C28 22 38 15 50 15 C62 15 72 22 70 38 C66 22 58 20 50 20 C42 20 34 22 30 38 Z" fill="#1E293B" />
        {/* Beard / Stubble */}
        <path d="M34 46 C34 58 40 64 50 64 C60 64 66 58 66 46 C66 52 60 59 50 59 C40 59 34 52 34 46 Z" fill="#1E293B" opacity="0.85" />
        {/* Eyes */}
        <ellipse cx="43" cy="41" rx="2" ry="2.2" fill="#0F172A" />
        <ellipse cx="57" cy="41" rx="2" ry="2.2" fill="#0F172A" />
        {/* Eyebrows */}
        <path d="M39 37 Q43 35 47 37" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        <path d="M53 37 Q57 35 61 37" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        {/* Smile */}
        <path d="M46 51 Q50 54 54 51" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}

export function EmilyAvatar({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 rounded-full overflow-hidden bg-[#FECDD3] ring-1 ring-white ${className}`}
      title="Emily Carter"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        {/* Background */}
        <circle cx="50" cy="50" r="50" fill="#FDE2E4" />
        {/* Hair back */}
        <path d="M25 44 C25 22 36 15 50 15 C64 15 75 22 75 44 C75 66 72 80 70 88 C65 72 66 56 66 56 C66 56 60 58 50 58 C40 58 34 56 34 56 C34 56 35 72 30 88 C28 80 25 66 25 44 Z" fill="#3E2723" />
        {/* Torso */}
        <path d="M20 100 C20 76 34 68 50 68 C66 68 80 76 80 100 Z" fill="#047857" />
        {/* Neck */}
        <rect x="44" y="55" width="12" height="15" fill="#FFDFC4" rx="4" />
        {/* Head */}
        <ellipse cx="50" cy="44" rx="18" ry="21" fill="#FFE5D9" />
        {/* Eyes */}
        <ellipse cx="43" cy="42" rx="2" ry="2.2" fill="#1C1917" />
        <ellipse cx="57" cy="42" rx="2" ry="2.2" fill="#1C1917" />
        {/* Eyebrows */}
        <path d="M40 38 Q43 36 46 38" stroke="#44403C" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M54 38 Q57 36 60 38" stroke="#44403C" strokeWidth="1.6" strokeLinecap="round" />
        {/* Smile */}
        <path d="M45 50 Q50 54 55 50" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        {/* Hair front */}
        <path d="M28 36 C34 22 45 19 54 22 C63 24 71 30 72 37 C67 28 58 24 48 24 C38 24 32 28 28 36 Z" fill="#4E342E" />
      </svg>
    </div>
  );
}

export function UserAvatar({
  name,
  size = 22,
  color = '#2563EB',
  bg = '#EFF6FF',
  className = '',
}: {
  name: string;
  size?: number;
  color?: string;
  bg?: string;
  className?: string;
}) {
  const initial = name.charAt(0).toUpperCase();
  return (
    <div
      style={{ width: size, height: size, backgroundColor: bg, color }}
      className={`relative shrink-0 rounded-full flex items-center justify-center font-bold text-[9px] ring-1.5 ring-white ${className}`}
      title={name}
    >
      {initial}
    </div>
  );
}
