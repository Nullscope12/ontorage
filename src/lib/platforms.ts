import type { PlatformType, TaskStatus, TaskPriority, MediaStatus } from '../types';

export const PLATFORM_META: Record<
  PlatformType,
  { label: string; short: string; color: string; bg: string }
> = {
  x: { label: 'X / Twitter', short: 'X', color: 'var(--ink)', bg: 'var(--bg-active)' },
  youtube: { label: 'YouTube', short: 'YT', color: '#E14949', bg: 'rgba(225,73,73,0.14)' },
  tiktok: { label: 'TikTok', short: 'TT', color: '#14A39B', bg: 'rgba(20,163,155,0.13)' },
  instagram: { label: 'Instagram', short: 'IG', color: '#D94B8A', bg: 'rgba(217,75,138,0.14)' },
  reddit: { label: 'Reddit', short: 'RD', color: '#E05F31', bg: 'rgba(224,95,49,0.14)' },
  vimeo: { label: 'Vimeo', short: 'VM', color: '#1F99C4', bg: 'rgba(31,153,196,0.14)' },
  loom: { label: 'Loom', short: 'LM', color: '#6E69E8', bg: 'rgba(110,105,232,0.14)' },
  twitch: { label: 'Twitch', short: 'TW', color: '#8A52E8', bg: 'rgba(138,82,232,0.14)' },
  bluesky: { label: 'Bluesky', short: 'BS', color: '#2183DC', bg: 'rgba(33,131,220,0.14)' },
  threads: { label: 'Threads', short: 'TH', color: 'var(--ink-secondary)', bg: 'var(--bg-active)' },
  direct_video: { label: 'Direct Video', short: 'MP4', color: '#C68522', bg: 'rgba(198,133,34,0.14)' },
  direct_audio: { label: 'Audio', short: 'AUD', color: '#2E9E66', bg: 'rgba(46,158,102,0.14)' },
  direct_image: { label: 'Image', short: 'IMG', color: '#2591C4', bg: 'rgba(37,145,196,0.14)' },
  upload: { label: 'Local Video', short: 'FILE', color: '#C68522', bg: 'rgba(198,133,34,0.16)' },
  web: { label: 'Web Link', short: 'WEB', color: 'var(--ink-secondary)', bg: 'var(--bg-active)' },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; dot: string; bg: string; text: string }
> = {
  backlog: { label: 'Backlog', dot: '#7B828E', bg: 'rgba(123,130,142,0.14)', text: '#A5ACB8' },
  todo: { label: 'To Do', dot: '#60A5FA', bg: 'rgba(96,165,250,0.14)', text: '#7AB8FF' },
  in_progress: { label: 'In Progress', dot: '#F0B44C', bg: 'rgba(240,180,76,0.15)', text: '#F4C36A' },
  review: { label: 'Review', dot: '#B18CFF', bg: 'rgba(177,140,255,0.14)', text: '#C4A8FF' },
  done: { label: 'Done', dot: '#4CC38A', bg: 'rgba(76,195,138,0.14)', text: '#68D39E' },
};

export const TASK_STATUS_ORDER: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'review', 'done'];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; color: string; bg: string }
> = {
  low: { label: 'Low', color: '#9BA3AE', bg: 'rgba(155,163,174,0.12)' },
  medium: { label: 'Medium', color: '#60A5FA', bg: 'rgba(96,165,250,0.12)' },
  high: { label: 'High', color: '#F59E42', bg: 'rgba(245,158,66,0.14)' },
  urgent: { label: 'Urgent', color: '#F87171', bg: 'rgba(248,113,113,0.14)' },
};

export const MEDIA_STATUS_META: Record<
  MediaStatus,
  { label: string; dot: string }
> = {
  inbox: { label: 'Inbox', dot: '#60A5FA' },
  watching: { label: 'Studying', dot: '#F0B44C' },
  actionable: { label: 'Actionable', dot: '#4CC38A' },
  reference: { label: 'Reference', dot: '#B18CFF' },
  archived: { label: 'Archived', dot: '#7B828E' },
};

export const MEDIA_STATUS_ORDER: MediaStatus[] = [
  'inbox',
  'watching',
  'actionable',
  'reference',
  'archived',
];

export const COVER_PRESETS = [
  { id: 'cover-aurora', label: 'Slate Mist' },
  { id: 'cover-graphite', label: 'Graphite Grid' },
  { id: 'cover-amber', label: 'Warm Studio' },
  { id: 'cover-sage', label: 'Pine Calm' },
  { id: 'cover-dusk', label: 'Midnight Dusk' },
];

export function looksLikeUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) return true;
  if (
    /^(www\.)?(x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|youtu\.be|youtube\.com|tiktok\.com|instagram\.com|reddit\.com|redd\.it|bsky\.app|threads\.net|threads\.com|vimeo\.com|loom\.com|twitch\.tv)\//i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

export function normalizeUrl(text: string): string {
  const trimmed = text.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isRichVideoUrl(url: string): boolean {
  return /(x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|youtube\.com|youtu\.be|tiktok\.com|instagram\.com|reddit\.com|redd\.it|v\.redd\.it|bsky\.app|threads\.net|threads\.com|vimeo\.com|loom\.com|twitch\.tv|\.(mp4|webm|mov|m4v|mp3|wav)(\?|$))/i.test(
    url
  );
}

export function formatTimestamp(sec?: number | null): string {
  if (sec === null || sec === undefined || Number.isNaN(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatCompactCount(n?: number | null): string {
  if (n === null || n === undefined) return '';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function isOverdue(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dateStr < today;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function buildIframeSrc(
  platform: PlatformType,
  embedUrl: string,
  embedTheme: 'dark' | 'light' = 'dark'
): string {
  if (!embedUrl) return '';
  try {
    const u = new URL(embedUrl);
    if (platform === 'x') {
      u.searchParams.set('theme', embedTheme);
    } else if (platform === 'reddit') {
      u.searchParams.set('theme', embedTheme);
    } else if (platform === 'twitch') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      u.searchParams.set('parent', host || 'localhost');
    }
    return u.toString();
  } catch {
    return embedUrl;
  }
}
