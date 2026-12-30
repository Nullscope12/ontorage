import React from 'react';
import type { PlatformType } from '../types';
import { INLINE_VECTORS } from './EmojiVectorPicker';

interface RichPostTextProps {
  text: string;
  platform?: PlatformType;
  allowMarkdown?: boolean;
  className?: string;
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
  keyPrefix: string
): React.ReactNode[] {
  // Match URLs, t.co links, @mentions (including Bluesky handles), #hashtags, Reddit r/sub & u/user
  const tokenRe =
    /(https?:\/\/[^\s<>]+|www\.[^\s<>]+|t\.co\/[A-Za-z0-9]+|(?<![A-Za-z0-9._%+-])@[A-Za-z0-9_][A-Za-z0-9_.-]*|(?<![A-Za-z0-9&])#[A-Za-z0-9_]+|(?<![A-Za-z0-9/])\br\/[A-Za-z0-9_]+|(?<![A-Za-z0-9/])\bu\/[A-Za-z0-9_-]+)/g;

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

function parseMarkdownInline(
  text: string,
  platform: PlatformType | undefined,
  keyPrefix: string
): React.ReactNode[] {
  // Markdown inline tokens: [vec:key], [label](url), `code`, ==color:text== / ==highlight==, **bold**, ~~strike~~, *italic*
  const mdRe =
    /(\[vec:([a-z0-9_]+)\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|==(?:(amber|yellow|sky|emerald|rose|violet):)?([^=\n]+)==|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*\n]+)\*)/gi;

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
          `${keyPrefix}-p-${idx}`
        )
      );
    }

    if (match[2] !== undefined) {
      const vec = INLINE_VECTORS[match[2].toLowerCase()];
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
    } else if (match[3] && match[4] && isSafeHref(match[4])) {
      nodes.push(
        <a
          key={`${keyPrefix}-md-${idx}`}
          href={match[4]}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--accent)] underline decoration-[var(--accent)]/40 hover:decoration-[var(--accent)] underline-offset-2"
        >
          {match[3]}
        </a>
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="font-mono-ui text-[0.88em] px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--accent)]"
        >
          {match[5]}
        </code>
      );
    } else if (match[7] !== undefined) {
      const col = (match[6] || '').toLowerCase();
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
          {parsePlainWithLinks(match[7], platform, `${keyPrefix}-hlp-${idx}`)}
        </mark>
      );
    } else if (match[8] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--ink)]">
          {parsePlainWithLinks(match[8], platform, `${keyPrefix}-bp-${idx}`)}
        </strong>
      );
    } else if (match[9] !== undefined) {
      nodes.push(
        <del key={`${keyPrefix}-s-${idx}`} className="line-through text-[var(--ink-muted)]">
          {parsePlainWithLinks(match[9], platform, `${keyPrefix}-sp-${idx}`)}
        </del>
      );
    } else if (match[10] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {parsePlainWithLinks(match[10], platform, `${keyPrefix}-ip-${idx}`)}
        </em>
      );
    } else {
      nodes.push(match[0]);
    }

    lastIndex = mdRe.lastIndex;
    idx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(...parsePlainWithLinks(text.slice(lastIndex), platform, `${keyPrefix}-end`));
  }

  return nodes;
}

export function RichPostText({
  text,
  platform,
  allowMarkdown = false,
  className = '',
}: RichPostTextProps) {
  if (!text) return null;
  const content = allowMarkdown
    ? parseMarkdownInline(text, platform, 'md')
    : parsePlainWithLinks(text, platform, 'ln');
  return <span className={className}>{content}</span>;
}

export function hasRichSyntaxOrLink(text: string): boolean {
  return /(https?:\/\/|www\.|t\.co\/|\*\*[^*]+\*\*|~~[^~]+~~|==[^=\n]+==|\[vec:[a-z0-9_]+\]|`[^`]+`|\[[^\]]+\]\(https?:\/\/|\*[^*\n]+\*)/i.test(
    text
  );
}
