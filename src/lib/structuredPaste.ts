import type { PageBlock } from '../types';
import { makeId } from './platforms';
import { sanitizeRichHtml, stripHtmlComments, toEditorHtml } from './richTextHtml';

export type StructuredPasteResult =
  | { kind: 'blocks'; blocks: PageBlock[] }
  | { kind: 'inline'; html: string }
  | { kind: 'plain'; text: string };

function mkBlock(pageId: string, type: PageBlock['type'], content = '', props: PageBlock['props'] = {}): PageBlock {
  return {
    id: makeId('blk'),
    pageId,
    type,
    content,
    props,
    sortOrder: 0,
  };
}

function normalizeTableRows(rawRows: string[][]): string[][] {
  if (!rawRows.length) return [];
  const maxCols = Math.max(...rawRows.map((r) => r.length), 1);
  return rawRows.map((r) => {
    const out = r.slice(0, maxCols);
    while (out.length < maxCols) out.push('');
    return out;
  });
}

function extractInlineHtmlFromNode(el: HTMLElement): string {
  return stripHtmlComments(sanitizeRichHtml(el.innerHTML || '')).replace(/\n+/g, '<br>').trim();
}

function rgbToHex(raw: string): string | undefined {
  const s = raw.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return s;
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!m) return undefined;
  const h = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
}

function parseHtmlTable(table: HTMLTableElement, pageId: string): PageBlock | null {
  const trs = Array.from(table.querySelectorAll('tr'));
  if (!trs.length) return null;
  const hasThead = table.querySelector('thead') !== null || Array.from(trs[0].children).every((c) => c.tagName === 'TH');
  const rows: string[][] = [];
  const cellHeadings: Record<string, 'h1' | 'h2' | 'h3' | 'h4'> = {};

  trs.forEach((tr, ri) => {
    const cells = Array.from(tr.querySelectorAll(':scope > th, :scope > td'));
    if (!cells.length) return;
    const rowVals: string[] = [];
    cells.forEach((cell, ci) => {
      const hEl = cell.querySelector('h1, h2, h3, h4');
      if (hEl) {
        const tag = hEl.tagName.toLowerCase() as 'h1' | 'h2' | 'h3' | 'h4';
        cellHeadings[`${ri}-${ci}`] = tag;
      }
      const txt = (cell as HTMLElement).innerText?.replace(/\r/g, '').trim() || cell.textContent?.trim() || '';
      rowVals.push(txt);
    });
    rows.push(rowVals);
  });

  if (!rows.length) return null;
  const headerCell = trs[0]?.querySelector('th, td') as HTMLElement | null;
  const headerBg = headerCell?.style?.backgroundColor ? rgbToHex(headerCell.style.backgroundColor) : undefined;
  const headerText = headerCell?.style?.color ? rgbToHex(headerCell.style.color) : undefined;

  return mkBlock(pageId, 'table', '', {
    hasHeader: hasThead || rows.length > 1,
    tableStyle: 'editorial',
    rows: normalizeTableRows(rows),
    ...(headerBg ? { tableHeaderBg: headerBg } : {}),
    ...(headerText ? { tableHeaderText: headerText } : {}),
    ...(Object.keys(cellHeadings).length ? { cellHeadings } : {}),
  });
}

function parseHtmlToBlocks(html: string, pageId: string): PageBlock[] | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(stripHtmlComments(html), 'text/html');
  const body = doc.body;
  if (!body) return null;

  const hasBlockElements = Boolean(
    body.querySelector('table, h1, h2, h3, h4, pre, blockquote, ul, ol, hr, p, div')
  );
  if (!hasBlockElements) return null;

  const blocks: PageBlock[] = [];
  const walk = (container: ParentNode) => {
    const children = Array.from(container.childNodes);
    for (const node of children) {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent?.trim() || '';
        if (t) blocks.push(mkBlock(pageId, 'paragraph', toEditorHtml(t)));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();

      if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'META' || tag === 'LINK' || tag === 'TITLE') {
        continue;
      }
      if (tag === 'TABLE') {
        const tb = parseHtmlTable(el as HTMLTableElement, pageId);
        if (tb) blocks.push(tb);
        continue;
      }
      if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
        const c = extractInlineHtmlFromNode(el);
        if (c) blocks.push(mkBlock(pageId, tag.toLowerCase() as 'h1' | 'h2' | 'h3' | 'h4', c));
        continue;
      }
      if (tag === 'PRE') {
        const codeEl = el.querySelector('code');
        const cls = codeEl?.className || el.className || '';
        const langMatch = cls.match(/language-([a-z0-9_-]+)/i);
        const text = (codeEl || el).textContent || '';
        blocks.push(
          mkBlock(pageId, 'code', text.replace(/\n$/, ''), {
            language: langMatch ? langMatch[1].toLowerCase() : 'text',
          })
        );
        continue;
      }
      if (tag === 'BLOCKQUOTE') {
        const c = extractInlineHtmlFromNode(el);
        if (c) blocks.push(mkBlock(pageId, 'quote', c));
        continue;
      }
      if (tag === 'HR') {
        blocks.push(mkBlock(pageId, 'divider', ''));
        continue;
      }
      if (tag === 'UL' || tag === 'OL') {
        const lis = Array.from(el.querySelectorAll(':scope > li'));
        for (const li of lis) {
          const chk = li.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
          if (chk) {
            chk.remove();
            blocks.push(mkBlock(pageId, 'todo', extractInlineHtmlFromNode(li as HTMLElement), { checked: chk.checked }));
          } else {
            const c = extractInlineHtmlFromNode(li as HTMLElement);
            if (c) blocks.push(mkBlock(pageId, tag === 'OL' ? 'numbered' : 'bullet', c));
          }
        }
        continue;
      }
      if (tag === 'P') {
        const c = extractInlineHtmlFromNode(el);
        if (c) blocks.push(mkBlock(pageId, 'paragraph', c));
        continue;
      }
      if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'ASIDE' || tag === 'MAIN') {
        // Detect callout-like banner boxes with a colored left border
        const borderLeft = el.style?.borderLeftColor || '';
        const hasChildBlocks = Boolean(
          el.querySelector(':scope > table, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > pre, :scope > blockquote, :scope > ul, :scope > ol, :scope > p, :scope > div, :scope > hr')
        );
        if (borderLeft && el.textContent?.trim()) {
          const accent = rgbToHex(borderLeft) || '#f43f5e';
          const bg = el.style?.backgroundColor ? rgbToHex(el.style.backgroundColor) : undefined;
          blocks.push(
            mkBlock(pageId, 'callout', extractInlineHtmlFromNode(el), {
              calloutStyle: 'banner',
              calloutAccent: accent,
              ...(bg ? { calloutBg: bg } : {}),
            })
          );
          continue;
        }
        if (hasChildBlocks) {
          walk(el);
        } else {
          const c = extractInlineHtmlFromNode(el);
          if (c) blocks.push(mkBlock(pageId, 'paragraph', c));
        }
        continue;
      }

      const inline = extractInlineHtmlFromNode(el);
      if (inline) blocks.push(mkBlock(pageId, 'paragraph', inline));
    }
  };

  walk(body);
  return blocks.length > 0 ? blocks : null;
}

function parsePlainStructuredToBlocks(plain: string, pageId: string): PageBlock[] | null {
  const norm = plain.replace(/\r/g, '');
  const lines = norm.split('\n');

  // 1. Check TSV spreadsheet/table paste (e.g. Excel, Google Sheets, Notion table rows)
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  if (
    nonEmptyLines.length >= 2 &&
    !norm.includes('```') &&
    nonEmptyLines.every((l) => l.includes('\t'))
  ) {
    const rows = normalizeTableRows(nonEmptyLines.map((l) => l.split('\t').map((c) => c.trim())));
    if (rows[0].length >= 2) {
      return [
        mkBlock(pageId, 'table', '', {
          hasHeader: true,
          tableStyle: 'editorial',
          rows,
        }),
      ];
    }
  }

  // 2. Check structured Markdown (multi-line headings, tables, fenced code blocks, lists, quotes)
  const hasMdStructure =
    /(^|\n)```/.test(norm) ||
    /(^|\n)#{1,4}\s+/.test(norm) ||
    /(^|\n)\|.+\|\s*\n\s*\|[\s\-:|]+\|/.test(norm) ||
    (nonEmptyLines.length >= 2 &&
      nonEmptyLines.some((l) => /^(?:[-*•]\s+|\d+[.)]\s+|>\s+|-\s*\[[ xX]\]\s*|---\s*$)/.test(l.trim())));

  if (!hasMdStructure) return null;

  const blocks: PageBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const trim = raw.trim();

    if (!trim) {
      i += 1;
      continue;
    }

    // Fenced code block ```lang
    if (trim.startsWith('```')) {
      const lang = trim.slice(3).trim().toLowerCase() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(mkBlock(pageId, 'code', codeLines.join('\n'), { language: lang }));
      continue;
    }

    // Markdown pipe table
    if (trim.startsWith('|') && trim.endsWith('|') && i + 1 < lines.length && /^\|[\s\-:|]+\|$/.test(lines[i + 1].trim())) {
      const tableRows: string[][] = [];
      const parsePipe = (ln: string) =>
        ln.trim().slice(1, -1).split('|').map((c) => c.trim());
      tableRows.push(parsePipe(trim));
      i += 2; // skip header + separator
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableRows.push(parsePipe(lines[i]));
        i += 1;
      }
      blocks.push(
        mkBlock(pageId, 'table', '', {
          hasHeader: true,
          tableStyle: 'editorial',
          rows: normalizeTableRows(tableRows),
        })
      );
      continue;
    }

    // Headings # .. ####
    const hm = trim.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const lvl = `h${hm[1].length}` as 'h1' | 'h2' | 'h3' | 'h4';
      blocks.push(mkBlock(pageId, lvl, toEditorHtml(hm[2])));
      i += 1;
      continue;
    }

    if (/^-{3,}$/.test(trim) || /^\*{3,}$/.test(trim)) {
      blocks.push(mkBlock(pageId, 'divider', ''));
      i += 1;
      continue;
    }

    const todoMatch = trim.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (todoMatch) {
      blocks.push(mkBlock(pageId, 'todo', toEditorHtml(todoMatch[2]), { checked: todoMatch[1].toLowerCase() === 'x' }));
      i += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trim)) {
      blocks.push(mkBlock(pageId, 'bullet', toEditorHtml(trim.replace(/^[-*•]\s+/, ''))));
      i += 1;
      continue;
    }

    if (/^\d+[.)]\s+/.test(trim)) {
      blocks.push(mkBlock(pageId, 'numbered', toEditorHtml(trim.replace(/^\d+[.)]\s+/, ''))));
      i += 1;
      continue;
    }

    if (/^>\s+/.test(trim)) {
      blocks.push(mkBlock(pageId, 'quote', toEditorHtml(trim.replace(/^>\s+/, ''))));
      i += 1;
      continue;
    }

    blocks.push(mkBlock(pageId, 'paragraph', toEditorHtml(raw)));
    i += 1;
  }

  return blocks.length > 0 ? blocks : null;
}

export function parseClipboardToPasteResult(
  clipboard: DataTransfer | null,
  pageId: string
): StructuredPasteResult {
  if (!clipboard) return { kind: 'plain', text: '' };
  const html = stripHtmlComments(clipboard.getData('text/html') || '');
  const plain = stripHtmlComments(clipboard.getData('text/plain') || '');

  // 1. Prefer HTML structure when pasting tables, rich articles, Notion/Docs/web content
  if (html.trim()) {
    const hasRichBlock = /<(?:table|h[1-4]|pre|blockquote|ul|ol|hr)\b/i.test(html);
    if (hasRichBlock) {
      const blocks = parseHtmlToBlocks(html, pageId);
      if (blocks && blocks.length > 0) {
        return { kind: 'blocks', blocks };
      }
    }
    // Single-line styled snippet (bold/italic/link/code/mark)
    const stripped = html.replace(/<!--[\s\S]*?-->/g, '').trim();
    const doc = new DOMParser().parseFromString(stripped, 'text/html');
    const multiP = doc.body.querySelectorAll('p, div').length;
    if (multiP >= 2) {
      const blocks = parseHtmlToBlocks(html, pageId);
      if (blocks && blocks.length > 1) return { kind: 'blocks', blocks };
    }
    if (doc.body.querySelector('strong, b, em, i, u, s, del, code, mark, a')) {
      return { kind: 'inline', html: sanitizeRichHtml(doc.body.innerHTML) };
    }
  }

  // 2. Check structured plain text (TSV tables, markdown tables, code fences, headings, lists)
  const plainBlocks = parsePlainStructuredToBlocks(plain, pageId);
  if (plainBlocks && plainBlocks.length > 0) {
    return { kind: 'blocks', blocks: plainBlocks };
  }

  // 3. Multi-line plain text → separate clean paragraph blocks (NOT smashed into one block!)
  if (plain.includes('\n')) {
    const paras = plain.replace(/\r/g, '').split(/\n+/).filter((l) => l.length > 0);
    if (paras.length >= 2) {
      return { kind: 'blocks', blocks: paras.map((p) => mkBlock(pageId, 'paragraph', toEditorHtml(p))) };
    }
  }

  return { kind: 'plain', text: plain };
}
