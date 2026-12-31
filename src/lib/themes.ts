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
    label: 'Default',
    desc: 'Obsidian carbon with luminous amber',
    mode: 'dark',
    swatchBg: '#121316',
    swatchSurface: '#1c1e24',
    swatchAccent: '#f5a641',
  },
  {
    id: 'light',
    label: 'Warm Paper',
    desc: 'Alabaster studio with crisp bronze',
    mode: 'light',
    swatchBg: '#fcfbf8',
    swatchSurface: '#f2f0ea',
    swatchAccent: '#c06c14',
  },
  {
    id: 'midnight',
    label: 'Midnight Blue',
    desc: 'Deep indigo ink with electric sky',
    mode: 'dark',
    swatchBg: '#090f1c',
    swatchSurface: '#121d33',
    swatchAccent: '#58a6ff',
  },
  {
    id: 'forest',
    label: 'Pine Forest',
    desc: 'Alpine spruce dark with jade mint',
    mode: 'dark',
    swatchBg: '#0a1410',
    swatchSurface: '#13241d',
    swatchAccent: '#38d39f',
  },
  {
    id: 'sunset',
    label: 'Espresso Dusk',
    desc: 'Velvet plum-charcoal with coral rose',
    mode: 'dark',
    swatchBg: '#160f14',
    swatchSurface: '#241821',
    swatchAccent: '#f66f9d',
  },
  {
    id: 'paper',
    label: 'Sepia Reader',
    desc: 'Warm linen book paper & burnt sienna',
    mode: 'light',
    swatchBg: '#f5efe2',
    swatchSurface: '#ebe2cf',
    swatchAccent: '#9c4e18',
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
