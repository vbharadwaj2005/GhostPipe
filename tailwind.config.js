/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        halloween: {
          // Deep blacks — the void
          void: '#050508',
          crypt: '#0d0d14',
          grave: '#13131e',
          shadow: '#1a1a2a',
          // Purples — magic & witchcraft
          purple: '#8a2be2',
          'purple-dark': '#5b1a9e',
          'purple-light': '#b06aff',
          glow: '#c084fc',
          // Oranges — jack-o-lanterns
          orange: '#ff6400',
          'orange-dim': '#c44d00',
          'orange-glow': '#ff8c42',
          // Accent reds — blood
          blood: '#cc0000',
          'blood-dark': '#8b0000',
          crimson: '#dc143c',
          // Greens — ectoplasm & slime
          slime: '#39ff14',
          'slime-dim': '#1a7a00',
          ectoplasm: '#7fff00',
          // Wire / data flow — cyan ectoplasm
          wire: '#00e5ff',
          'wire-dim': '#0097a7',
          'wire-glow': '#40ffff',
          // Neutrals — bone & ash
          bone: '#e8e0d0',
          ash: '#8a8a9a',
          dust: '#3a3a4a',
          // Legacy aliases kept for compatibility
          bg: '#050508',
          surface: '#0d0d14',
          border: '#1a1a2a',
          accent: '#8a2be2',
          text: '#e8e0d0',
          muted: '#8a8a9a',
          success: '#39ff14',
          warning: '#ff8c42',
          danger: '#cc0000',
        },
        // Keep ghost- prefix so existing code still works
        ghost: {
          bg: '#050508',
          surface: '#0d0d14',
          border: '#1a1a2a',
          accent: '#8a2be2',
          glow: '#c084fc',
          wire: '#00e5ff',
          'wire-active': '#40ffff',
          text: '#e8e0d0',
          muted: '#8a8a9a',
          success: '#39ff14',
          warning: '#ff8c42',
          danger: '#cc0000',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        spooky: ['Creepster', 'Chiller', 'cursive'],
      },
      boxShadow: {
        // Purple magic glow
        'glow-sm': '0 0 8px rgba(138,43,226,0.5)',
        glow: '0 0 18px rgba(138,43,226,0.6)',
        'glow-lg': '0 0 36px rgba(138,43,226,0.7)',
        // Orange jack-o-lantern glow
        'orange-sm': '0 0 8px rgba(255,100,0,0.5)',
        orange: '0 0 18px rgba(255,100,0,0.6)',
        'orange-lg': '0 0 36px rgba(255,100,0,0.8)',
        // Cyan wire glow
        'wire-glow': '0 0 10px rgba(0,229,255,0.7)',
        // Blood red
        'blood-glow': '0 0 12px rgba(204,0,0,0.6)',
        // Slime green
        'slime-glow': '0 0 10px rgba(57,255,20,0.5)',
        // Node card
        'node-idle': '0 2px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.03)',
        'node-selected': '0 0 0 2px rgba(192,132,252,0.8), 0 0 20px rgba(138,43,226,0.4)',
        'node-running': '0 0 20px rgba(0,229,255,0.5)',
        'node-error': '0 0 16px rgba(204,0,0,0.5)',
      },
      backgroundImage: {
        // Cobweb gradient for panels
        'cobweb': 'radial-gradient(ellipse at top left, rgba(138,43,226,0.08) 0%, transparent 60%)',
        // Fog effect
        'fog': 'linear-gradient(180deg, rgba(5,5,8,0) 0%, rgba(13,13,20,0.9) 100%)',
        // Candle flicker
        'candle': 'radial-gradient(ellipse at 50% 100%, rgba(255,100,0,0.15) 0%, transparent 70%)',
      },
      animation: {
        // GPU-composited opacity pulse — replaces box-shadow animation (paint-triggering)
        'pulse-glow': 'pulse-opacity 2s ease-in-out infinite',
        'wire-flow': 'wire-flow 1.5s linear infinite',
        'flicker': 'flicker 0.12s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'bat-fly': 'bat-fly 8s linear infinite',
        'ember': 'ember 2s ease-in-out infinite',
        'cauldron-bubble': 'cauldron-bubble 1.8s ease-in-out infinite',
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.25s ease-out',
      },
      keyframes: {
        // GPU-composited opacity pulse (transform + opacity only — no layout props)
        'pulse-opacity': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.65' },
        },
        'wire-flow': {
          '0%': { strokeDashoffset: '24' },
          '100%': { strokeDashoffset: '0' },
        },
        'flicker': {
          '0%, 100%': { opacity: '1' },
          '33%': { opacity: '0.88' },
          '66%': { opacity: '0.95' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'bat-fly': {
          '0%': { transform: 'translateX(-10%) translateY(0) scaleX(1)' },
          '25%': { transform: 'translateX(30%) translateY(-15%) scaleX(1)' },
          '50%': { transform: 'translateX(70%) translateY(5%) scaleX(-1)' },
          '75%': { transform: 'translateX(110%) translateY(-10%) scaleX(-1)' },
          '100%': { transform: 'translateX(-10%) translateY(0) scaleX(1)' },
        },
        'ember': {
          '0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.15)' },
        },
        'cauldron-bubble': {
          '0%, 100%': { transform: 'scaleY(1)' },
          '50%': { transform: 'scaleY(1.05)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
