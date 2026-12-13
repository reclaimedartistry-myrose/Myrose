import type { Config } from 'tailwindcss';

const unifiedSans = [
  'var(--font-ui)',
  'Inter Variable',
  'Inter',
  '-apple-system',
  'BlinkMacSystemFont',
  'SF Pro Display',
  'Segoe UI',
  'Roboto',
  'sans-serif',
];

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#0D0407',
          elevated: '#15060B',
          card: '#1F0710',
        },
        velvet: {
          glow: '#C81444',
          ruby: '#9E0E35',
          deep: '#570A1F',
          plum: '#26060F',
        },
        burgundy: {
          50: 'rgba(244, 63, 110, 0.12)',
          100: 'rgba(244, 63, 110, 0.20)',
          200: 'rgba(255, 138, 168, 0.24)',
          300: 'rgba(255, 138, 168, 0.40)',
          400: '#FB7185',
          500: '#F43F6E',
          600: '#E11D48',
          700: '#C81444',
          800: '#9E0E35',
          900: '#570A1F',
          950: '#1D040B',
        },
        rosepink: {
          50: '#FFF5F7',
          100: '#FFE4EC',
          200: '#FECDD9',
          300: '#FDA4BA',
          400: '#FB7196',
          500: '#F43F6E',
          600: '#E11D48',
        },
        dustyrose: {
          DEFAULT: '#E87A99',
          light: '#F7B2C4',
          dark: '#B84B6A',
        },
        warmwhite: {
          DEFAULT: '#0D0407',
          subtle: '#1A060D',
          muted: '#290914',
        },
        charcoal: {
          DEFAULT: '#FFF6F8',
          secondary: '#E2BEC8',
          muted: '#A97B89',
        },
      },
      fontFamily: {
        sans: unifiedSans,
        serif: unifiedSans,
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        rose: '0 14px 36px -8px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 160, 185, 0.16)',
        'rose-lg':
          '0 24px 60px -12px rgba(0, 0, 0, 0.72), 0 0 40px -10px rgba(200, 20, 68, 0.35), inset 0 1px 0 rgba(255, 175, 198, 0.22)',
        orb: '0 10px 30px rgba(225, 29, 72, 0.55), inset 0 2px 6px rgba(255, 210, 224, 0.45), inset 0 -6px 14px rgba(45, 4, 15, 0.8)',
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
    },
  },
  plugins: [],
};

export default config;
