/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        backdrop: '#E6E2D8',
        paper: '#F7F5F0',
        surface: '#FFFFFF',
        hairline: '#DCD7CC',
        frame: '#D5D0C5',
        pine: {
          DEFAULT: '#0F4C3A',
          hover: '#0A382A',
          soft: '#EEF5F2',
        },
        ink: {
          primary: '#161918',
          secondary: '#5B635F',
          tertiary: '#8A918D',
        },
        crimson: {
          DEFAULT: '#B42318',
          soft: '#FEF2F2',
          border: '#FECACA',
        },
        ochre: {
          DEFAULT: '#B54708',
          soft: '#FFFBEB',
          border: '#FDE68A',
        },
        sage: {
          DEFAULT: '#15803D',
          soft: '#F0FDF4',
          border: '#BBF7D0',
        },
        cat: {
          maternal: '#9D174D',
          child: '#1D4ED8',
          ncd: '#B45309',
          general: '#0F4C3A',
        },
      },
    },
  },
  plugins: [],
};
