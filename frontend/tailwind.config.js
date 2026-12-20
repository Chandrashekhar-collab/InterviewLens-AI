/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#FFFFFF',
        surface: {
          card: '#FFFFFF',
          elevated: '#FFFFFF',
          subtle: '#F5F6F7',
        },
        ink: {
          DEFAULT: '#171717',
          hover: '#262626',
          secondary: '#6B7280',
          muted: '#6B7280',
        },
        line: {
          DEFAULT: '#E5E7EB',
          strong: '#D1D5DB',
        },
        accent: {
          DEFAULT: '#16A34A',
          dark: '#15803D',
          darker: '#166534',
          tint: '#F0FDF4',
          border: '#BBF7D0',
        },
        slate: {
          850: '#151f32',
          900: '#0f172a',
          950: '#020617',
        },
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Oxygen',
          'Ubuntu',
          'Cantarell',
          'sans-serif',
        ],
      },
      boxShadow: {
        'card': '0 1px 2px 0 rgba(16, 24, 40, 0.04)',
        'card-hover': '0 6px 16px -4px rgba(16, 24, 40, 0.07), 0 2px 6px -2px rgba(16, 24, 40, 0.03)',
        'subtle-glow': '0 0 0 1px rgba(22, 163, 74, 0.14), 0 4px 14px -4px rgba(22, 163, 74, 0.12)',
        'card-lift': '0 8px 20px -6px rgba(16, 24, 40, 0.08), 0 2px 6px -2px rgba(16, 24, 40, 0.04)',
        'surface-highlight': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.8)',
      },
      borderRadius: {
        'sm': '4px',
        'md': '6px',
        'lg': '8px',
        'xl': '12px',
        '2xl': '16px',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'hero-visual-in': {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(14px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'slide-fade': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'modal-in': {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'orbit-cw': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'orbit-ccw': {
          '0%': { transform: 'rotate(360deg)' },
          '100%': { transform: 'rotate(0deg)' },
        },
        'float-gentle': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-up': 'fade-up 360ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'hero-visual': 'hero-visual-in 520ms cubic-bezier(0.16, 1, 0.3, 1) 100ms both',
        'slide-fade': 'slide-fade 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'modal-in': 'modal-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'orbit-cw': 'orbit-cw 28s linear infinite',
        'orbit-ccw': 'orbit-ccw 38s linear infinite',
        'float-gentle': 'float-gentle 5.5s ease-in-out infinite',
        'gradient-pan': 'gradient-pan 8s ease infinite',
      },
    },
  },
  plugins: [],
}
