import type { PageBlock } from '../types';
import { makeId } from './platforms';

export function markdownToPageBlocks(markdown: string, pageId: string, startOrder = 0): PageBlock[] {
  const out: PageBlock[] = [];
  const lines = markdown.replace(/\r/g, '').split('\n');
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push({
        id: makeId('blk'),
        pageId,
        type: 'code',
        content: codeLines.join('\n'),
        props: { language: lang },
        sortOrder: startOrder + out.length,
      });
      continue;
    }

    // Markdown pipe table -> real editable Notion table block!
    if (line.startsWith('|') && line.endsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const tblLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tblLines.push(lines[i].trim());
        i += 1;
      }
      const parseRow = (l: string) =>
        l
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
      const rows = [parseRow(tblLines[0]), ...tblLines.slice(2).map(parseRow)];
      out.push({
        id: makeId('blk'),
        pageId,
        type: 'table',
        content: '',
        props: { hasHeader: true, rows },
        sortOrder: startOrder + out.length,
      });
      continue;
    }

    if (line.startsWith('### ')) {
      out.push({ id: makeId('blk'), pageId, type: 'h3', content: line.slice(4), props: {}, sortOrder: startOrder + out.length });
    } else if (line.startsWith('## ')) {
      out.push({ id: makeId('blk'), pageId, type: 'h2', content: line.slice(3), props: {}, sortOrder: startOrder + out.length });
    } else if (line.startsWith('# ')) {
      out.push({ id: makeId('blk'), pageId, type: 'h1', content: line.slice(2), props: {}, sortOrder: startOrder + out.length });
    } else if (/^[-*]\s+\[([ xX])\]\s+/.test(line)) {
      const m = line.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
      out.push({
        id: makeId('blk'),
        pageId,
        type: 'todo',
        content: m?.[2] || '',
        props: { checked: m?.[1]?.toLowerCase() === 'x' },
        sortOrder: startOrder + out.length,
      });
    } else if (/^[-*]\s+/.test(line)) {
      out.push({
        id: makeId('blk'),
        pageId,
        type: 'bullet',
        content: line.replace(/^[-*]\s+/, ''),
        props: {},
        sortOrder: startOrder + out.length,
      });
    } else if (/^\d+\.\s+/.test(line)) {
      out.push({
        id: makeId('blk'),
        pageId,
        type: 'numbered',
        content: line.replace(/^\d+\.\s+/, ''),
        props: {},
        sortOrder: startOrder + out.length,
      });
    } else if (line.startsWith('> ')) {
      out.push({ id: makeId('blk'), pageId, type: 'quote', content: line.slice(2), props: {}, sortOrder: startOrder + out.length });
    } else if (line === '---') {
      out.push({ id: makeId('blk'), pageId, type: 'divider', content: '', props: {}, sortOrder: startOrder + out.length });
    } else {
      out.push({ id: makeId('blk'), pageId, type: 'paragraph', content: raw, props: {}, sortOrder: startOrder + out.length });
    }

    i += 1;
  }

  return out;
}
