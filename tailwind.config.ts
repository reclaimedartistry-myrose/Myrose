import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        burgundy: {
          50: '#FDF4F6',
          100: '#F9E5EA',
          200: '#F2CCD6',
          300: '#E6A3B5',
          400: '#D46E8A',
          500: '#B53E60',
          600: '#8F2242',
          700: '#6B1229', // Primary Deep Burgundy
          800: '#560E21',
          900: '#420B19',
          950: '#29050E',
        },
        rosepink: {
          50: '#FEF7F9',
          100: '#FDECF1',
          200: '#FAD9E3',
          300: '#F5BCCE',
          400: '#EB97B1', // Secondary Rose Pink
          500: '#DE7395',
          600: '#C95278',
        },
        dustyrose: {
          DEFAULT: '#C47D8E', // Accent Dusty Rose
          light: '#DFB1BC',
          dark: '#9E596A',
        },
        warmwhite: {
          DEFAULT: '#FCF9F8', // Background Warm White
          subtle: '#F6F0EE',
          muted: '#EFE6E3',
        },
        charcoal: {
          DEFAULT: '#1E191B', // Text Dark Charcoal
          secondary: '#594E52',
          muted: '#85777C',
        },
      },
      fontFamily: {
        serif: ['var(--font-cormorant)', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['var(--font-jakarta)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        rose: '0 8px 30px -6px rgba(107, 18, 41, 0.08)',
        'rose-lg': '0 18px 42px -10px rgba(107, 18, 41, 0.14)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.375rem',
      },
    },
  },
  plugins: [],
};

export default config;
