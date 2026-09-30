import type { Config } from 'tailwindcss';

/**
 * Colors resolve to `rgb(var(--token) / <alpha-value>)` so the neutral scale,
 * brand and border tokens defined in app/globals.css can be swapped wholesale
 * by the `.dark` block. app/globals.css is the single source of truth — every
 * token referenced below MUST be declared in its `:root` and `.dark` blocks.
 */
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,md,tsx,mdx}',
    './components/**/*.{js,ts,jsx,md,tsx,mdx}',
    './app/**/*.{js,ts,jsx,md,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        'background-soft': 'var(--background-soft)',
        'background-blue': 'var(--background-blue)',
        surface: {
          DEFAULT: token('surface'),
          raised: token('surface-raised'),
          sunken: token('surface-sunken'),
          hover: token('surface-hover'),
        },
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          nav: 'var(--nav-text)',
        },
        line: {
          DEFAULT: 'var(--border)',
          soft: 'var(--border-soft)',
          strong: 'var(--border-strong)',
          dashboard: 'var(--dashboard-border)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          soft: 'var(--primary-soft)',
          border: 'var(--primary-border)',
          on: 'var(--on-primary)',
        },
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        overlay: token('overlay'),
        accent: {
          blue: 'var(--accent-blue)',
          indigo: 'var(--accent-indigo)',
        },
        // Re-mapped through variables so `.dark` can invert the neutral scale.
        slate: {
          50: token('slate-50'),
          100: token('slate-100'),
          200: token('slate-200'),
          300: token('slate-300'),
          400: token('slate-400'),
          500: token('slate-500'),
          600: token('slate-600'),
          700: token('slate-700'),
          800: token('slate-800'),
          900: token('slate-900'),
          950: token('slate-950'),
        },
      },
      maxWidth: {
        enterprise: '1560px',
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'klyro-sm': 'var(--shadow-sm)',
        'klyro-preview': 'var(--shadow-preview)',
        'klyro-cta': 'var(--shadow-cta)',
        card: 'var(--shadow-card)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      borderRadius: {
        input: 'var(--radius-input)',
        btn: '12px',
        card: '16px',
        preview: '18px',
      },
    },
  },
  plugins: [],
};

export default config;
