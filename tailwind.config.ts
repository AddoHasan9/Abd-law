import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

/** لون من متغير CSS يدعم الشفافية (bg-primary/90 ...). بدونه Tailwind يتجاهل /NN بصمت */
const v = (name: string) => `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`

const config: Config = {
  // الـ hover يشتغل فقط على الأجهزة اللي بيها ماوس — يمنع بقاء الصف ملوّن بعد اللمس على الموبايل
  future: { hoverOnlyWhenSupported: true },
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    // ألوان النظام فقط: أي صنف مثل text-emerald-500 لا يعمل، حتى لا ترجع الألوان المتفرقة (التعريف في styles/tokens.css)
    colors: {
        transparent: 'transparent', current: 'currentColor', inherit: 'inherit', white: '#FFFFFF', black: '#000000',
        // Standard Semantic Tokens (Linear / Vercel design standards)
        background: v('--bg'),
        foreground: v('--text'),
        card: {
          DEFAULT: v('--surface'),
          foreground: v('--text'),
        },
        popover: {
          DEFAULT: v('--surface'),
          foreground: v('--text'),
        },
        primary: {
          DEFAULT: v('--accent'),
          foreground: v('--on-fill'),
          soft: v('--accent-soft'),
        },
        secondary: {
          DEFAULT: v('--surface-2'),
          foreground: v('--text'),
          soft: v('--surface-3'),
        },
        muted: {
          DEFAULT: v('--surface-2'),
          foreground: v('--text-3'),
        },
        accent: {
          DEFAULT: v('--accent'),
          foreground: v('--on-fill'),
          soft: v('--accent-soft'),
        },
        destructive: {
          DEFAULT: v('--bad'),
          foreground: v('--on-fill'),
          soft: v('--bad-soft'),
        },
        success: {
          DEFAULT: v('--ok'),
          foreground: v('--on-fill'),
          soft: v('--ok-soft'),
        },
        warning: {
          DEFAULT: v('--warn'),
          foreground: v('--on-fill'),
          soft: v('--warn-soft'),
        },
        border: v('--line'),
        'border-soft': v('--line-soft'),
        'border-glass': v('--glass-border'),
        input: v('--line'),
        ring: v('--accent'),

        // Backwards-Compatible Tokens
        bg: v('--bg'),
        surface: v('--surface'),
        surface2: v('--surface-2'),
        surface3: v('--surface-3'),
        line: v('--line'),
        lineSoft: v('--line-soft'),
        text: {
          DEFAULT: v('--text'),
          2: v('--text-2'),
          3: v('--text-3'),
        },
        'surface-2': v('--surface-2'),
        'surface-3': v('--surface-3'),
        'line-soft': v('--line-soft'),
        text2: v('--text-2'),
        text3: v('--text-3'),
        ok: v('--ok'),
        okSoft: v('--ok-soft'),
        warn: v('--warn'),
        warnSoft: v('--warn-soft'),
        bad: v('--bad'),
        badSoft: v('--bad-soft'),
        'accent-fill': v('--accent-solid'),
        'ok-fill': v('--ok-fill'),
        'bad-fill': v('--bad-fill'),
        'on-fill': v('--on-fill'),
    },
    // المقاييس نفسها في styles/tokens.css: أي قيمة خارجها لا تعمل
    borderRadius: { none: '0', sm: 'var(--r-xs)', md: 'var(--r-sm)', lg: 'var(--r-lg)', full: 'var(--r-full)' },
    boxShadow: { none: 'none', card: 'var(--sh-card)', modal: 'var(--sh-modal)' },
    fontSize: {
      xs: ['var(--fs-1)', '1.5'], ui: ['var(--fs-2)', '1.5'], sm: ['var(--fs-3)', '1.5'], base: ['var(--fs-4)', '1.5'],
      xl: ['var(--fs-5)', '1.35'], '2xl': ['var(--fs-6)', '1.2'],
    },
    fontWeight: { normal: '400', medium: '500', bold: '700' },
    extend: {
      fontFamily: {
        ui: ['var(--font-ui)'],
        display: ['var(--font-display)'],
        sans: ['var(--font-ui)'],
      },
      borderWidth: { 1.5: '1.5px', 3: '3px' },
      scale: { 98: '.98' },
      opacity: { 12: '.12' },
      keyframes: {
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%,60%': { transform: 'translateX(-4px)' },
          '40%,80%': { transform: 'translateX(4px)' },
        },
      },
      animation: { shake: 'shake .4s ease-in-out' },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(.32,.72,0,1)',
      },
    },
  },
  plugins: [animate],
}

export default config
