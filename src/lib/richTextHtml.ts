import { getFontCssFamily } from './fonts';

const COLOR_HEX_MAP: Record<string, string> = {
  amber: '#e8a84b',
  sky: '#60a5fa',
  emerald: '#4cc38a',
  rose: '#f472b6',
  violet: '#a78bfa',
  red: '#f87171',
  lime: '#a3e635',
  orange: '#fb923c',
  default: 'inherit',
};

export function resolveColorHex(name: string): string {
  const key = name.trim().toLowerCase();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  if (/^#[0-9a-f]{3,8}$/i.test(key)) return key;
  return key;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function isHtmlContent(raw: string): boolean {
  return /<(?:span|strong|b|em|i|s|del|code|mark|a|br|u)\b[^>]*>/i.test(raw || '');
}

/**
 * Strips raw HTML comments (<!--comp-->, <!--for-->, <!--it-->, <!--if-->, etc.)
 * AND HTML-escaped comments (&lt;!--comp--&gt;) left by ChatGPT/web rich clipboard copies!
 */
export function stripHtmlComments(raw: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&lt;!--[\s\S]*?--&gt;/gi, '');
}

/**
 * Converts legacy inline tokens ([color:...], [font:...], **bold**, ==hl==, [label](url), etc.)
 * into clean WYSIWYG HTML so users NEVER see raw bracket tags when editing a block!
 */
export function toEditorHtml(raw: string): string {
  if (!raw) return '';
  const cleaned = stripHtmlComments(raw);
  if (isHtmlContent(cleaned)) return cleaned;

  let html = escapeHtml(cleaned);

  // Nested/repeated [color:x]...[/color] and [font:x]...[/font]
  for (let pass = 0; pass < 4; pass += 1) {
    html = html.replace(
      /\[color:([#a-z0-9]+)\]([\s\S]*?)\[\/color\]/gi,
      (_m, col, inner) => `<span style="color:${resolveColorHex(col)}">${inner}</span>`
    );
    html = html.replace(
      /\[font:([a-z0-9_-]+)\]([\s\S]*?)\[\/font\]/gi,
      (_m, fnt, inner) => `<span style="font-family:${getFontCssFamily(fnt)}">${inner}</span>`
    );
  }

  // Highlight ==color:text== or ==text==
  html = html.replace(/==(?:(amber|yellow|sky|emerald|rose|violet):)?([^=\n]+)==/gi, (_m, col, inner) => {
    const c = (col || '').toLowerCase();
    const cls = c && c !== 'amber' && c !== 'yellow' ? `ont-hl ont-hl-${c}` : 'ont-hl';
    return `<mark class="${cls}">${inner}</mark>`;
  });

  // Markdown links [label](https://...)
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent)] underline">${label}</a>`;
  });

  // Inline code, bold, strike, italic
  html = html.replace(/`([^`]+)`/g, '<code class="font-mono-ui text-[0.88em] px-1 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--accent)]">$1</code>');
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

  // Auto-link bare URLs not already inside href="..."
  html = html.replace(/(?<!href=")(https?:\/\/[^\s<"]+)/gi, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent)] underline">${url}</a>`;
  });

  // Preserve newlines
  html = html.replace(/\n/g, '<br>');
  return html;
}

export function stripHtml(raw: string): string {
  if (!raw) return '';
  const noComments = stripHtmlComments(raw);
  if (!/<[a-z][\s\S]*>/i.test(noComments)) {
    return noComments
      .replace(/\[color:[#a-z0-9]+\]|\[\/color\]/gi, '')
      .replace(/\[font:[a-z0-9_-]+\]|\[\/font\]/gi, '');
  }
  return noComments
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/(?:td|th)>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:div|p|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n');
}

export function sanitizeRichHtml(dirty: string): string {
  if (!dirty) return '';
  const preCleaned = stripHtmlComments(dirty);
  const tpl = document.createElement('template');
  tpl.innerHTML = preCleaned;
  const ALLOWED = new Set(['SPAN', 'STRONG', 'B', 'EM', 'I', 'S', 'DEL', 'STRIKE', 'CODE', 'MARK', 'A', 'BR', 'U', 'FONT']);

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        node.removeChild(child);
        continue;
      }
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED.has(el.tagName)) {
          // Unwrap disallowed element but keep its children
          walk(el);
          while (el.firstChild) node.insertBefore(el.firstChild, el);
          node.removeChild(el);
          continue;
        }
        // Strip unsafe attrs (on*, etc.)
        for (const attr of Array.from(el.attributes)) {
          const n = attr.name.toLowerCase();
          if (n === 'href' && el.tagName === 'A') {
            if (!/^https?:\/\//i.test(attr.value.trim())) el.removeAttribute(attr.name);
          } else if (!['style', 'class', 'data-comment-id', 'data-active', 'data-ont-spec', 'target', 'rel', 'title', 'face', 'color'].includes(n)) {
            el.removeAttribute(attr.name);
          }
        }
        if (el.tagName === 'A') {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
        walk(el);
      }
    }
  };

  walk(tpl.content);
  return stripHtmlComments(tpl.innerHTML);
}
