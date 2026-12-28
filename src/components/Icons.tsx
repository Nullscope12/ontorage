import {
  Sparkles,
  Calendar,
  Film,
  Layers,
  FileText,
  Target,
  Lightbulb,
  BookOpen,
  Rocket,
  Folder,
  Hash,
  Flame,
  Compass,
  PenTool,
  Code2,
  Bookmark,
} from 'lucide-react';
import type { PlatformType } from '../types';
import { PLATFORM_META } from '../lib/platforms';

export function PageIcon({ name, className = 'w-4 h-4' }: { name: string; className?: string }) {
  switch (name) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'lightbulb':
      return <Lightbulb className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'folder':
      return <Folder className={className} />;
    case 'hash':
      return <Hash className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'bookmark':
      return <Bookmark className={className} />;
    case 'file':
    default:
      if (name && name.length <= 2 && !/^[a-z]+$/i.test(name)) {
        return <span className="leading-none text-[15px]">{name}</span>;
      }
      return <FileText className={className} />;
  }
}

export const PAGE_ICON_CHOICES = [
  'file',
  'sparkles',
  'calendar',
  'film',
  'layers',
  'target',
  'lightbulb',
  'book',
  'rocket',
  'folder',
  'hash',
  'flame',
  'compass',
  'pen',
  'code',
  'bookmark',
];

export function OntorageLogo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-label="Ontorage"
    >
      <rect width="28" height="28" rx="8" fill="var(--accent)" />
      <rect x="6.5" y="7" width="9" height="9" rx="2.2" fill="var(--accent-ink)" />
      <path
        d="M17.5 11.2L22 14L17.5 16.8V11.2Z"
        fill="var(--accent-ink)"
        fillOpacity="0.92"
      />
      <rect
        x="6.5"
        y="18.2"
        width="15"
        height="2.8"
        rx="1.4"
        fill="var(--accent-ink)"
        fillOpacity="0.58"
      />
    </svg>
  );
}

export function PlatformGlyph({
  platform,
  className = 'w-3.5 h-3.5',
}: {
  platform: PlatformType;
  className?: string;
}) {
  if (platform === 'x') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  const meta = PLATFORM_META[platform] || PLATFORM_META.web;
  return <span className="font-mono-ui text-[9px] font-semibold tracking-tight leading-none">{meta.short}</span>;
}

export function PlatformBadge({ platform }: { platform: PlatformType }) {
  const meta = PLATFORM_META[platform] || PLATFORM_META.web;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap"
      style={{ backgroundColor: meta.bg, color: meta.color }}
    >
      <PlatformGlyph platform={platform} className="w-3 h-3" />
      <span>{meta.label}</span>
    </span>
  );
}
