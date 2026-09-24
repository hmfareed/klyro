import React from 'react';

export function GitHubLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#181717" aria-label="GitHub">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export function GitLabLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="GitLab">
      <path fill="#E24329" d="M12 21.42l4.16-12.8H7.84L12 21.42z" />
      <path fill="#FC6D26" d="M12 21.42L7.84 8.62H1.54L12 21.42z" />
      <path fill="#FCA326" d="M1.54 8.62l-.96 2.94a1.05 1.05 0 00.38 1.17L12 21.42 1.54 8.62z" />
      <path fill="#E24329" d="M1.54 8.62h6.3L5.35 1.02a.53.53 0 00-1 0L1.54 8.62z" />
      <path fill="#FC6D26" d="M12 21.42l4.16-12.8h6.3L12 21.42z" />
      <path fill="#FCA326" d="M22.46 8.62l.96 2.94a1.05 1.05 0 01-.38 1.17L12 21.42l10.46-12.8z" />
      <path fill="#E24329" d="M22.46 8.62h-6.3l2.49-7.6a.53.53 0 011 0l2.81 7.6z" />
    </svg>
  );
}

export function BitbucketLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Bitbucket">
      <path
        fill="#2684FF"
        d="M2.44 2h19.12c.5 0 .9.37.96.86L20.8 19.34a1.88 1.88 0 01-1.87 1.66H5.07c-.96 0-1.76-.72-1.87-1.66L1.48 2.86c.06-.49.46-.86.96-.86z"
      />
      <path fill="#0052CC" d="M14.62 14.5H9.38l-1.2-6.5h7.64l-1.2 6.5z" />
    </svg>
  );
}

export function VercelLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#000000" aria-label="Vercel">
      <path d="M12 1L24 22H0L12 1z" />
    </svg>
  );
}

export function NetlifyLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Netlify">
      <path
        fill="#05BDAB"
        d="M19.12 10.97l-3.32-3.32a.66.66 0 00-.94 0L12 10.51 9.14 7.65a.66.66 0 00-.94 0L4.88 10.97a.66.66 0 000 .94l3.32 3.32a.66.66 0 00.94 0L12 12.37l2.86 2.86a.66.66 0 00.94 0l3.32-3.32a.66.66 0 000-.94z"
      />
      <path
        fill="#00C7B7"
        d="M12 2L2 12l10 10 10-10L12 2zm0 2.83L19.17 12 12 19.17 4.83 12 12 4.83z"
      />
    </svg>
  );
}

export function CloudflareLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Cloudflare">
      <path
        fill="#F38020"
        d="M18.28 10.3a5.5 5.5 0 00-10.42-1.5A4.5 4.5 0 004 13.1c0 .3.03.6.09.9A3.5 3.5 0 006.5 20h11.75a4.25 4.25 0 00.03-8.5v-.2c0-.34 0-.67-.03-1z"
      />
      <path
        fill="#FAAD3F"
        d="M18.25 15.5a2.75 2.75 0 000-5.5h-.45a3.5 3.5 0 00-6.8-1 2.9 2.9 0 00-2.8 2.8c0 .2.02.4.06.6A2.25 2.25 0 006.5 15.5h11.75z"
      />
    </svg>
  );
}

export function FigmaLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Figma">
      <path fill="#0ACF83" d="M8 24a4 4 0 01-4-4v-4h4a4 4 0 010 8z" />
      <path fill="#A259FF" d="M4 12a4 4 0 014-4h4v8H8a4 4 0 01-4-4z" />
      <path fill="#F24E1E" d="M4 4a4 4 0 014-4h4v8H8a4 4 0 01-4-4z" />
      <path fill="#FF7262" d="M12 0h4a4 4 0 014 4 4 4 0 01-4 4h-4V0z" />
      <path fill="#1ABCFE" d="M20 12a4 4 0 01-4 4 4 4 0 01-4-4 4 4 0 014-4 4 4 0 014 4z" />
    </svg>
  );
}

export function SlackLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Slack">
      <path fill="#E01E5A" d="M5.04 14.5a2.5 2.5 0 11-2.5-2.5h2.5v2.5zm1.26 0a2.5 2.5 0 015 0v6.25a2.5 2.5 0 01-5 0V14.5z" />
      <path fill="#36C5F0" d="M9.5 5.04a2.5 2.5 0 112.5-2.5v2.5H9.5zm0 1.26a2.5 2.5 0 010 5H3.25a2.5 2.5 0 010-5H9.5z" />
      <path fill="#2EB67D" d="M18.96 9.5a2.5 2.5 0 112.5 2.5h-2.5V9.5zm-1.26 0a2.5 2.5 0 01-5 0V3.25a2.5 2.5 0 015 0V9.5z" />
      <path fill="#ECB22E" d="M14.5 18.96a2.5 2.5 0 11-2.5 2.5v-2.5h2.5zm0-1.26a2.5 2.5 0 010-5h6.25a2.5 2.5 0 010 5H14.5z" />
    </svg>
  );
}

export function TeamsLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Microsoft Teams">
      <path fill="#464EB8" d="M16.5 6a2 2 0 11-4 0 2 2 0 014 0zm2 4h-4a1.5 1.5 0 00-1.5 1.5V17a3 3 0 003 3h1a3 3 0 003-3v-5.5a1.5 1.5 0 00-1.5-1.5z" />
      <path fill="#5B5FC7" d="M9 4.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm3 5H3A1.5 1.5 0 001.5 11v6.5A3.5 3.5 0 005 21h4a3.5 3.5 0 003.5-3.5V11A1.5 1.5 0 0012 9.5z" />
      <circle cx="8" cy="14" r="3.5" fill="#7B83EB" />
      <path fill="#FFFFFF" d="M9.5 12.5H6.5v1h1v3h1v-3h1v-1z" />
    </svg>
  );
}
