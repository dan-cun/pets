/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bay: {
          ink: '#0b1220',
          ocean: '#0f3d5c',
          teal: '#0d9488',
          gold: '#f59e0b',
          mist: '#f6f8fb',
        },
        bb: {
          ink: 'var(--bb-ink)',
          muted: 'var(--bb-muted)',
          card: 'var(--bb-card)',
          line: 'var(--bb-line)',
          accent: 'var(--bb-accent)',
          danger: 'var(--bb-danger)',
          warning: 'var(--bb-warning)',
        },
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', '"Noto Sans HK"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        xs: ['11px', { lineHeight: '1.5' }],
        sm: ['13px', { lineHeight: '1.5' }],
        base: ['14px', { lineHeight: '1.6' }],
      },
      borderRadius: {
        bb: 'var(--bb-radius-lg)',
        'bb-sm': 'var(--bb-radius-sm)',
        'bb-md': 'var(--bb-radius-md)',
        'bb-xl': 'var(--bb-radius-xl)',
      },
      boxShadow: {
        card: 'var(--bb-shadow-card)',
        float: 'var(--bb-shadow-float)',
      },
      minHeight: {
        tap: 'var(--bb-tap)',
      },
    },
  },
  plugins: [],
};
