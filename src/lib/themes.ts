import type { ThemeId } from '../types';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  desc: string;
  mode: 'dark' | 'light';
  swatchBg: string;
  swatchAccent: string;
  swatchSurface: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'dark',
    label: 'Obsidian',
    desc: 'Graphite dark with warm amber',
    mode: 'dark',
    swatchBg: '#151518',
    swatchSurface: '#1b1b1f',
    swatchAccent: '#e8a84b',
  },
  {
    id: 'light',
    label: 'Warm Paper',
    desc: 'Crisp Notion daylight stone',
    mode: 'light',
    swatchBg: '#ffffff',
    swatchSurface: '#f5f4f0',
    swatchAccent: '#b87014',
  },
  {
    id: 'midnight',
    label: 'Midnight Blue',
    desc: 'Deep navy slate with ice sky',
    mode: 'dark',
    swatchBg: '#0d1422',
    swatchSurface: '#131d31',
    swatchAccent: '#60a5fa',
  },
  {
    id: 'forest',
    label: 'Pine Forest',
    desc: 'Calm moss dark with emerald',
    mode: 'dark',
    swatchBg: '#0e1713',
    swatchSurface: '#14221c',
    swatchAccent: '#4cc38a',
  },
  {
    id: 'sunset',
    label: 'Espresso Dusk',
    desc: 'Warm plum-cocoa with rose gold',
    mode: 'dark',
    swatchBg: '#1a1216',
    swatchSurface: '#24191f',
    swatchAccent: '#f472b6',
  },
  {
    id: 'paper',
    label: 'Sepia Reader',
    desc: 'Soft antique cream notebook',
    mode: 'light',
    swatchBg: '#f6f0e4',
    swatchSurface: '#ede5d4',
    swatchAccent: '#a15c1b',
  },
];

export function isLightTheme(id?: string): boolean {
  return id === 'light' || id === 'paper';
}

export function applyThemeWithRipple(
  nextTheme: ThemeId,
  commitFn: () => void,
  origin?: { x: number; y: number }
) {
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
  };

  const applyAttr = () => {
    document.documentElement.setAttribute('data-theme', nextTheme);
    commitFn();
  };

  if (typeof doc.startViewTransition === 'function') {
    try {
      const transition = doc.startViewTransition(applyAttr);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 520,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});
      return;
    } catch {
      // fall through to overlay ripple
    }
  }

  // Graceful ripple ring fallback for browsers without View Transitions
  const targetMeta = THEMES.find((t) => t.id === nextTheme) || THEMES[0];
  const ring = document.createElement('div');
  ring.style.position = 'fixed';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = `${endRadius * 2}px`;
  ring.style.height = `${endRadius * 2}px`;
  ring.style.marginLeft = `${-endRadius}px`;
  ring.style.marginTop = `${-endRadius}px`;
  ring.style.borderRadius = '9999px';
  ring.style.pointerEvents = 'none';
  ring.style.zIndex = '9999';
  ring.style.background = targetMeta.swatchBg;
  ring.style.opacity = '0.55';
  ring.style.transform = 'scale(0)';
  ring.style.transition = 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 460ms ease';
  document.body.appendChild(ring);
  applyAttr();
  requestAnimationFrame(() => {
    ring.style.transform = 'scale(1)';
    ring.style.opacity = '0';
  });
  setTimeout(() => ring.remove(), 500);
}
