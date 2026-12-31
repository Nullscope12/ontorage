import React from 'react';
import type { PlatformType } from '../types';
import { INLINE_VECTORS } from './EmojiVectorPicker';

interface RichPostTextProps {
  text: string;
  platform?: PlatformType;
  allowMarkdown?: boolean;
  className?: string;
  onTimestampClick?: (sec: number) => void;
}

function parseTimestampSec(raw: string): number | null {
  const parts = raw.split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2 && parts[1] < 60) return parts[0] * 60 + parts[1];
  if (parts.length === 3 && parts[1] < 60 && parts[2] < 60) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function isSafeHref(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function mentionUrl(handle: string, platform?: PlatformType): string {
  const clean = handle.replace(/^@/, '');
  switch (platform) {
    case 'bluesky':
      return `https://bsky.app/profile/${encodeURIComponent(clean)}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${encodeURIComponent(clean)}`;
    case 'instagram':
      return `https://www.instagram.com/${encodeURIComponent(clean)}/`;
    case 'threads':
      return `https://www.threads.net/@${encodeURIComponent(clean)}`;
    case 'x':
    default:
      return `https://x.com/${encodeURIComponent(clean)}`;
  }
}

function hashtagUrl(tag: string, platform?: PlatformType): string {
  const clean = tag.replace(/^#/, '');
  switch (platform) {
    case 'bluesky':
      return `https://bsky.app/hashtag/${encodeURIComponent(clean)}`;
    case 'instagram':
      return `https://www.instagram.com/explore/tags/${encodeURIComponent(clean)}/`;
    case 'x':
    default:
      return `https://x.com/hashtag/${encodeURIComponent(clean)}`;
  }
}

function splitTrailingPunctuation(url: string): [string, string] {
  let clean = url;
  let trailing = '';
  while (clean.length > 0 && /[.,!?;:'"’”)\]]$/.test(clean)) {
    const ch = clean.slice(-1);
    // Keep balanced closing parens in wiki-style URLs like https://en.wikipedia.org/wiki/Foo_(bar)
    if (ch === ')' && (clean.match(/\(/g)?.length || 0) >= (clean.match(/\)/g)?.length || 0)) {
      break;
    }
    trailing = ch + trailing;
    clean = clean.slice(0, -1);
  }
  return [clean, trailing];
}

function parsePlainWithLinks(
  text: string,
  platform: PlatformType | undefined,
  keyPrefix: string,
  onTimestampClick?: (sec: number) => void
): React.ReactNode[] {
  // Match URLs, t.co links, @mentions (including Bluesky handles), #hashtags, Reddit r/sub & u/user, and clickable timestamps (e.g. 01:42 or 1:05:12)
  const tokenRe =
    /(https?:\/\/[^\s<>]+|www\.[^\s<>]+|t\.co\/[A-Za-z0-9]+|(?<![A-Za-z0-9._%+-])@[A-Za-z0-9_][A-Za-z0-9_.-]*|(?<![A-Za-z0-9&])#[A-Za-z0-9_]+|(?<![A-Za-z0-9/])\br\/[A-Za-z0-9_]+|(?<![A-Za-z0-9/])\bu\/[A-Za-z0-9_-]+|\b(?:\d{1,2}:)?[0-5]?\d:[0-5]\d\b)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const rawToken = match[0];

    if (
      rawToken.startsWith('http://') ||
      rawToken.startsWith('https://') ||
      rawToken.startsWith('www.') ||
      rawToken.startsWith('t.co/')
    ) {
      const [cleanUrl, trailing] = splitTrailingPunctuation(rawToken);
      const href =
        cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')
          ? cleanUrl
          : `https://${cleanUrl}`;
      if (isSafeHref(href)) {
        const display = cleanUrl.replace(/^https?:\/\/(www\.)?/, '');
        nodes.push(
          <a
            key={`${keyPrefix}-u-${idx}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[var(--accent)] hover:underline break-all"
          >
            {display.length > 52 ? `${display.slice(0, 49)}…` : display}
          </a>
        );
        if (trailing) nodes.push(trailing);
      } else {
        nodes.push(rawToken);
      }
    } else if (rawToken.startsWith('@')) {
      const [cleanHandle, trailing] = splitTrailingPunctuation(rawToken);
      nodes.push(
        <a
          key={`${keyPrefix}-m-${idx}`}
          href={mentionUrl(cleanHandle, platform)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] hover:underline font-medium"
        >
          {cleanHandle}
        </a>
      );
      if (trailing) nodes.push(trailing);
    } else if (rawToken.startsWith('#')) {
      nodes.push(
        <a
          key={`${keyPrefix}-h-${idx}`}
          href={hashtagUrl(rawToken, platform)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] hover:underline"
        >
          {rawToken}
        </a>
      );
    } else if (rawToken.startsWith('r/')) {
      nodes.push(
        <a
          key={`${keyPrefix}-r-${idx}`}
          href={`https://www.reddit.com/${rawToken}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] hover:underline"
        >
          {rawToken}
        </a>
      );
    } else if (rawToken.startsWith('u/')) {
      nodes.push(
        <a
          key={`${keyPrefix}-ru-${idx}`}
          href={`https://www.reddit.com/${rawToken}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] hover:underline"
        >
          {rawToken}
        </a>
      );
    } else if (/^\d{1,2}:[0-5]\d(?::[0-5]\d)?$/.test(rawToken) && onTimestampClick) {
      const sec = parseTimestampSec(rawToken);
      if (sec !== null) {
        nodes.push(
          <button
            key={`${keyPrefix}-ts-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTimestampClick(sec);
            }}
            title={`Jump video to ${rawToken}`}
            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-ui text-[0.88em] tabular-nums hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer align-baseline"
          >
            {rawToken}
          </button>
        );
      } else {
        nodes.push(rawToken);
      }
    } else {
      nodes.push(rawToken);
    }

    lastIndex = tokenRe.lastIndex;
    idx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const NAMED_COLORS: Record<string, string> = {
  amber: '#e8a84b',
  sky: '#60a5fa',
  emerald: '#4cc38a',
  rose: '#f472b6',
  violet: '#a78bfa',
  red: '#f87171',
  lime: '#a3e635',
  orange: '#fb923c',
  muted: 'var(--ink-muted)',
};

const FONT_CLASS_MAP: Record<string, string> = {
  sans: "font-['Inter',sans-serif]",
  jakarta: 'font-jakarta',
  grotesk: 'font-grotesk',
  serif: 'font-editorial text-[1.12em]',
  lora: 'font-lora',
  hand: 'font-hand text-[1.18em]',
  mono: 'font-mono-ui text-[0.92em]',
};

function parseMarkdownInline(
  text: string,
  platform: PlatformType | undefined,
  keyPrefix: string,
  onTimestampClick?: (sec: number) => void
): React.ReactNode[] {
  // Markdown inline tokens: [color:x]...[/color], [font:x]...[/font], [vec:key], [label](url), `code`, ==color:text==, **bold**, ~~strike~~, *italic*
  const mdRe =
    /(\[color:([#a-z0-9]+)\]([\s\S]*?)\[\/color\]|\[font:([a-z]+)\]([\s\S]*?)\[\/font\]|\[vec:([a-z0-9_]+)\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|==(?:(amber|yellow|sky|emerald|rose|violet):)?([^=\n]+)==|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*\n]+)\*)/gi;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = mdRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        ...parsePlainWithLinks(
          text.slice(lastIndex, match.index),
          platform,
          `${keyPrefix}-p-${idx}`,
          onTimestampClick
        )
      );
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      const col = NAMED_COLORS[match[2].toLowerCase()] || (match[2].startsWith('#') ? match[2] : undefined);
      nodes.push(
        <span key={`${keyPrefix}-col-${idx}`} style={col ? { color: col } : undefined}>
          {parseMarkdownInline(match[3], platform, `${keyPrefix}-ci-${idx}`, onTimestampClick)}
        </span>
      );
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const cls = FONT_CLASS_MAP[match[4].toLowerCase()] || '';
      nodes.push(
        <span key={`${keyPrefix}-fnt-${idx}`} className={cls}>
          {parseMarkdownInline(match[5], platform, `${keyPrefix}-fi-${idx}`, onTimestampClick)}
        </span>
      );
    } else if (match[6] !== undefined) {
      const vec = INLINE_VECTORS[match[6].toLowerCase()];
      if (vec) {
        const Icon = vec.Icon;
        nodes.push(
          <span
            key={`${keyPrefix}-v-${idx}`}
            title={vec.label}
            className="inline-flex items-center align-text-bottom mx-0.5 text-[var(--accent)]"
          >
            <Icon className="w-[1em] h-[1em]" />
          </span>
        );
      } else {
        nodes.push(match[0]);
      }
    } else if (match[7] && match[8] && isSafeHref(match[8])) {
      nodes.push(
        <a
          key={`${keyPrefix}-md-${idx}`}
          href={match[8]}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] underline decoration-[var(--accent)]/40 hover:decoration-[var(--accent)] underline-offset-2"
        >
          {match[7]}
        </a>
      );
    } else if (match[9] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="font-mono-ui text-[0.88em] px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--accent)]"
        >
          {match[9]}
        </code>
      );
    } else if (match[11] !== undefined) {
      const col = (match[10] || '').toLowerCase();
      const cls =
        col === 'sky'
          ? 'ont-hl ont-hl-sky'
          : col === 'emerald'
          ? 'ont-hl ont-hl-emerald'
          : col === 'rose'
          ? 'ont-hl ont-hl-rose'
          : col === 'violet'
          ? 'ont-hl ont-hl-violet'
          : 'ont-hl';
      nodes.push(
        <mark key={`${keyPrefix}-hl-${idx}`} className={cls}>
          {parsePlainWithLinks(match[11], platform, `${keyPrefix}-hlp-${idx}`, onTimestampClick)}
        </mark>
      );
    } else if (match[12] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--ink)]">
          {parsePlainWithLinks(match[12], platform, `${keyPrefix}-bp-${idx}`, onTimestampClick)}
        </strong>
      );
    } else if (match[13] !== undefined) {
      nodes.push(
        <del key={`${keyPrefix}-s-${idx}`} className="line-through text-[var(--ink-muted)]">
          {parsePlainWithLinks(match[13], platform, `${keyPrefix}-sp-${idx}`, onTimestampClick)}
        </del>
      );
    } else if (match[14] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {parsePlainWithLinks(match[14], platform, `${keyPrefix}-ip-${idx}`, onTimestampClick)}
        </em>
      );
    } else {
      nodes.push(match[0]);
    }

    lastIndex = mdRe.lastIndex;
    idx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(...parsePlainWithLinks(text.slice(lastIndex), platform, `${keyPrefix}-end`, onTimestampClick));
  }

  return nodes;
}

export function RichPostText({
  text,
  platform,
  allowMarkdown = false,
  className = '',
  onTimestampClick,
}: RichPostTextProps) {
  if (!text) return null;
  const content = allowMarkdown
    ? parseMarkdownInline(text, platform, 'md', onTimestampClick)
    : parsePlainWithLinks(text, platform, 'ln', onTimestampClick);
  return <span className={className}>{content}</span>;
}

export function extractUrls(text: string): string[] {
  const re = /(https?:\/\/[^\s<>)\]]+)/gi;
  const seen = new Set<string>();
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text || '')) !== null) {
    const [clean] = splitTrailingPunctuation(m[1]);
    if (isSafeHref(clean) && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function hasRichSyntaxOrLink(text: string): boolean {
  return /(https?:\/\/|www\.|t\.co\/|\*\*[^*]+\*\*|~~[^~]+~~|==[^=\n]+==|\[vec:[a-z0-9_]+\]|\[color:[#a-z0-9]+\]|\[font:[a-z]+\]|`[^`]+`|\[[^\]]+\]\(https?:\/\/|\*[^*\n]+\*)/i.test(
    text
  );
}
