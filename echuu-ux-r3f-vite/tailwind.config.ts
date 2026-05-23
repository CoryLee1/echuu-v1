import type { Config } from 'tailwindcss';

const config: Config = {
  // Scope tailwind to the lab/ subtree only — do NOT scan the rest of the app
  // to avoid conflicting with existing global.css for App/Onboarding/Live pages.
  content: [
    './src/components/lab/**/*.{ts,tsx}',
    './src/components/lab/**/*.css',
  ],
  prefix: '', // no prefix; we'll keep tailwind classes local to lab/
  theme: {
    extend: {
      colors: {
        'lab-bg': 'var(--lab-bg)',
        'lab-panel': 'var(--lab-panel)',
        'lab-panel-2': 'var(--lab-panel-2)',
        'lab-border': 'var(--lab-border)',
        'lab-border-strong': 'var(--lab-border-strong)',
        'lab-text': 'var(--lab-text)',
        'lab-text-mute': 'var(--lab-text-mute)',
        'lab-text-dim': 'var(--lab-text-dim)',
        'lab-cyan': 'var(--lab-cyan)',
        'lab-purple': 'var(--lab-purple)',
        'lab-amber': 'var(--lab-amber)',
        'lab-violet': 'var(--lab-violet)',
        'lab-red': 'var(--lab-red)',
      },
      borderRadius: {
        'clip': 'var(--clip-radius)',
      },
      transitionDuration: {
        'fast': '120ms',
      },
    },
  },
  plugins: [],
};

export default config;
