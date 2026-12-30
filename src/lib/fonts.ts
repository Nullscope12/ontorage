import type { PageFontStyle } from '../types';

export interface FontOption {
  id: PageFontStyle;
  label: string;
  desc: string;
  category: 'Sans' | 'Serif' | 'Hand' | 'Mono' | 'Custom';
  className: string;
  cssFamily: string;
  isCustom?: boolean;
}

export const BUILTIN_FONT_OPTIONS: FontOption[] = [
  // Sans-Serif (offline bundled)
  { id: 'sans', label: 'Inter', desc: 'Clean Notion sans', category: 'Sans', className: '', cssFamily: "'Inter', sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta Sans', desc: 'Modern geometric', category: 'Sans', className: 'font-jakarta', cssFamily: "'Plus Jakarta Sans', sans-serif" },
  { id: 'grotesk', label: 'Space Grotesk', desc: 'Crisp tech feel', category: 'Sans', className: 'font-grotesk', cssFamily: "'Space Grotesk', sans-serif" },
  { id: 'outfit', label: 'Outfit', desc: 'Friendly rounded sans', category: 'Sans', className: 'font-outfit', cssFamily: "'Outfit', sans-serif" },
  { id: 'dmsans', label: 'DM Sans', desc: 'Balanced editorial UI', category: 'Sans', className: 'font-dmsans', cssFamily: "'DM Sans', sans-serif" },
  { id: 'poppins', label: 'Poppins', desc: 'Bold display geometric', category: 'Sans', className: 'font-poppins', cssFamily: "'Poppins', sans-serif" },

  // Serif (offline bundled)
  { id: 'serif', label: 'Instrument Serif', desc: 'Editorial display', category: 'Serif', className: 'font-editorial text-[19px]', cssFamily: "'Instrument Serif', Georgia, serif" },
  { id: 'lora', label: 'Lora', desc: 'Classic book serif', category: 'Serif', className: 'font-lora', cssFamily: "'Lora', Georgia, serif" },
  { id: 'playfair', label: 'Playfair Display', desc: 'High-contrast magazine', category: 'Serif', className: 'font-playfair', cssFamily: "'Playfair Display', Georgia, serif" },
  { id: 'merriweather', label: 'Merriweather', desc: 'Warm readable serif', category: 'Serif', className: 'font-merriweather', cssFamily: "'Merriweather', Georgia, serif" },

  // Handwriting (offline bundled)
  { id: 'hand', label: 'Caveat', desc: 'Casual handwritten notes', category: 'Hand', className: 'font-hand text-[20px]', cssFamily: "'Caveat', cursive" },
  { id: 'dancing', label: 'Dancing Script', desc: 'Expressive script', category: 'Hand', className: 'font-dancing text-[20px]', cssFamily: "'Dancing Script', cursive" },

  // Monospace (offline bundled)
  { id: 'mono', label: 'JetBrains Mono', desc: 'Developer mono', category: 'Mono', className: 'font-mono-ui text-[13.5px]', cssFamily: "'JetBrains Mono', monospace" },
  { id: 'fira', label: 'Fira Code', desc: 'Ligature coding mono', category: 'Mono', className: 'font-fira text-[13.5px]', cssFamily: "'Fira Code', monospace" },
];

// Keep backwards-compatible export name
export const FONT_OPTIONS: FontOption[] = BUILTIN_FONT_OPTIONS;

// Curated downloadable Google Fonts (1-click load & persist in localStorage)
export const CURATED_GOOGLE_FONTS: Array<{ name: string; category: 'Sans' | 'Serif' | 'Display' | 'Hand' | 'Mono'; desc: string }> = [
  { name: 'Montserrat', category: 'Sans', desc: 'Bold geometric classic' },
  { name: 'Raleway', category: 'Sans', desc: 'Elegant thin geometric' },
  { name: 'Work Sans', category: 'Sans', desc: 'Clean editorial UI' },
  { name: 'Manrope', category: 'Sans', desc: 'Modern tech startup' },
  { name: 'Urbanist', category: 'Sans', desc: 'Low-contrast geometric' },
  { name: 'Archivo', category: 'Sans', desc: 'Grotesque headline sans' },
  { name: 'Rubik', category: 'Sans', desc: 'Slightly rounded modern' },
  { name: 'Nunito', category: 'Sans', desc: 'Warm rounded humanist' },
  { name: 'Sora', category: 'Sans', desc: 'Futuristic sharp sans' },
  { name: 'IBM Plex Sans', category: 'Sans', desc: 'Corporate precision' },
  { name: 'Syne', category: 'Display', desc: 'Avant-garde poster display' },
  { name: 'Bebas Neue', category: 'Display', desc: 'Tall condensed impact' },
  { name: 'Oswald', category: 'Display', desc: 'Punchy condensed sans' },
  { name: 'Anton', category: 'Display', desc: 'Heavy YouTube thumbnail' },
  { name: 'Righteous', category: 'Display', desc: 'Retro curved display' },
  { name: 'Abril Fatface', category: 'Display', desc: 'Bold editorial title' },
  { name: 'Cinzel', category: 'Serif', desc: 'Classical carved serif' },
  { name: 'Cormorant Garamond', category: 'Serif', desc: 'Luxury magazine serif' },
  { name: 'Libre Baskerville', category: 'Serif', desc: 'Crisp book typography' },
  { name: 'Roboto Slab', category: 'Serif', desc: 'Strong mechanical slab' },
  { name: 'EB Garamond', category: 'Serif', desc: 'Timeless humanist serif' },
  { name: 'DM Serif Display', category: 'Serif', desc: 'High-contrast headline' },
  { name: 'Spectral', category: 'Serif', desc: 'Refined digital serif' },
  { name: 'Pacifico', category: 'Hand', desc: 'Brush retro script' },
  { name: 'Permanent Marker', category: 'Hand', desc: 'Sharpie marker lettering' },
  { name: 'Shadows Into Light', category: 'Hand', desc: 'Neat journal handwriting' },
  { name: 'Patrick Hand', category: 'Hand', desc: 'Friendly whiteboard notes' },
  { name: 'Satisfy', category: 'Hand', desc: 'Flowing cursive accent' },
  { name: 'Indie Flower', category: 'Hand', desc: 'Playful sketchy hand' },
  { name: 'Source Code Pro', category: 'Mono', desc: 'Adobe coding mono' },
  { name: 'IBM Plex Mono', category: 'Mono', desc: 'Engineering technical' },
  { name: 'Space Mono', category: 'Mono', desc: 'Editorial typewriter' },
  { name: 'Inconsolata', category: 'Mono', desc: 'Compact terminal mono' },
];

const CUSTOM_FONTS_KEY = 'ontorage:custom-fonts-v1';

export interface CustomFontRecord {
  id: string;
  label: string;
  family: string;
  source: 'google' | 'file';
  url?: string; // stylesheet or data/upload URL
}

export function loadCustomFonts(): CustomFontRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_FONTS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function getAllFontOptions(): FontOption[] {
  const custom = loadCustomFonts().map((cf) => ({
    id: cf.id as PageFontStyle,
    label: cf.label,
    desc: cf.source === 'google' ? 'Downloaded Google Font' : 'Local font file',
    category: 'Custom' as const,
    className: '',
    cssFamily: `'${cf.family}', sans-serif`,
    isCustom: true,
  }));
  return [...BUILTIN_FONT_OPTIONS, ...custom];
}

export function registerCustomFontsOnBoot() {
  const list = loadCustomFonts();
  for (const cf of list) {
    if (cf.source === 'google') {
      injectGoogleFontLink(cf.label);
    } else if (cf.source === 'file' && cf.url) {
      loadFontFaceUrl(cf.family, cf.url).catch(() => {});
    }
  }
}

function injectGoogleFontLink(fontName: string) {
  const id = `ont-gf-${fontName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(link);
}

async function loadFontFaceUrl(family: string, url: string) {
  const face = new FontFace(family, `url("${url}")`);
  await face.load();
  document.fonts.add(face);
}

export async function addGoogleFont(rawName: string): Promise<CustomFontRecord> {
  const label = rawName.trim();
  if (!label) throw new Error('Enter a Google Font name (e.g. Syne, Roboto Slab, Pacifico)');
  const id = `custom-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  injectGoogleFontLink(label);
  const rec: CustomFontRecord = { id, label, family: label, source: 'google' };
  const next = [...loadCustomFonts().filter((f) => f.id !== id), rec];
  localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(next));
  return rec;
}

export async function addLocalFontFile(file: File): Promise<CustomFontRecord> {
  const baseName = file.name.replace(/\.(ttf|otf|woff2?|eot)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Custom Font';
  const id = `custom-${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read font file'));
    reader.readAsDataURL(file);
  });
  await loadFontFaceUrl(baseName, dataUrl);
  const rec: CustomFontRecord = { id, label: baseName, family: baseName, source: 'file', url: dataUrl };
  const next = [...loadCustomFonts().filter((f) => f.id !== id), rec];
  localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(next));
  return rec;
}

export function removeCustomFont(id: string) {
  const next = loadCustomFonts().filter((f) => f.id !== id);
  localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(next));
}

export function getFontCssFamily(style?: PageFontStyle | string): string {
  return getAllFontOptions().find((f) => f.id === style)?.cssFamily || "'Inter', sans-serif";
}

export function getPageFontClass(style?: PageFontStyle | string): string {
  return BUILTIN_FONT_OPTIONS.find((f) => f.id === style)?.className || '';
}
