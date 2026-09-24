import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        'background-soft': 'var(--background-soft)',
        'background-blue': 'var(--background-blue)',
        ink: {
          primary: '#0B1730',
          secondary: '#42526B',
          muted: '#718096',
          nav: '#26354D',
        },
        line: {
          DEFAULT: '#E5EAF2',
          soft: '#EDF1F7',
          strong: '#DFE5EE',
          dashboard: '#E3E9F2',
        },
        primary: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
          soft: '#EFF6FF',
          border: '#DBEAFE',
        },
      },
      maxWidth: {
        enterprise: '1560px',
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'klyro-sm': '0 4px 12px rgba(15, 23, 42, 0.04)',
        'klyro-preview': '0 20px 60px rgba(15, 23, 42, 0.08)',
        'klyro-cta': '0 8px 20px rgba(37, 99, 235, 0.16)',
      },
      borderRadius: {
        btn: '12px',
        card: '16px',
        preview: '18px',
      },
    },
  },
  plugins: [],
};

export default config;
