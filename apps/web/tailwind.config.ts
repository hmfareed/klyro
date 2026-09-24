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
        klyro: {
          bg: '#0B0E14',
          sidebar: '#080A0F',
          card: '#12151F',
          'card-hover': '#181C2A',
          border: '#1E2435',
          'border-light': '#2A324B',
          primary: {
            DEFAULT: '#6366F1',
            hover: '#4F46E5',
            light: '#818CF8',
          },
          accent: {
            purple: '#8B5CF6',
            blue: '#3B82F6',
            cyan: '#06B6D4',
            green: '#10B981',
            yellow: '#F59E0B',
            red: '#EF4444',
            pink: '#EC4899',
          },
          text: {
            primary: '#F8FAFC',
            secondary: '#94A3B8',
            muted: '#64748B',
          }
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'klyro-gradient': 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
        'card-gradient': 'linear-gradient(180deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0) 100%)',
      },
      boxShadow: {
        'glow-primary': '0 0 25px -5px rgba(99, 102, 241, 0.4)',
        'glow-blue': '0 0 25px -5px rgba(37, 99, 235, 0.35)',
      }
    },
  },
  plugins: [],
};

export default config;
