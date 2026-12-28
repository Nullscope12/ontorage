import type { PageFontStyle } from '../types';

export const FONT_OPTIONS: Array<{
  id: PageFontStyle;
  label: string;
  desc: string;
  className: string;
  cssFamily: string;
}> = [
  { id: 'sans', label: 'Inter', desc: 'Clean Notion sans', className: '', cssFamily: "'Inter', sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta', desc: 'Modern geometric', className: 'font-jakarta', cssFamily: "'Plus Jakarta Sans', sans-serif" },
  { id: 'grotesk', label: 'Space Grotesk', desc: 'Crisp tech feel', className: 'font-grotesk', cssFamily: "'Space Grotesk', sans-serif" },
  { id: 'serif', label: 'Instrument Serif', desc: 'Editorial display', className: 'font-editorial text-[19px]', cssFamily: "'Instrument Serif', Georgia, serif" },
  { id: 'lora', label: 'Lora', desc: 'Classic book serif', className: 'font-lora', cssFamily: "'Lora', Georgia, serif" },
  { id: 'hand', label: 'Caveat', desc: 'Handwritten notes', className: 'font-hand text-[20px]', cssFamily: "'Caveat', cursive" },
  { id: 'mono', label: 'JetBrains Mono', desc: 'Developer mono', className: 'font-mono-ui text-[13.5px]', cssFamily: "'JetBrains Mono', monospace" },
];

export function getPageFontClass(style?: PageFontStyle | string): string {
  return FONT_OPTIONS.find((f) => f.id === style)?.className || '';
}
