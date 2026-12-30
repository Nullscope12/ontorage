import type { MediaItem, PageBlock, PageMeta } from '../types';
import { stripHtml } from './richTextHtml';

export function pageToMarkdown(
  page: PageMeta,
  blocks: PageBlock[],
  mediaById: Map<string, MediaItem>
): string {
  const lines: string[] = [`# ${page.title || 'Untitled'}`, ''];
  let num = 0;

  for (const b of blocks) {
    const plain = stripHtml(b.content || '');
    if (b.type === 'numbered') num += 1;
    else num = 0;

    switch (b.type) {
      case 'h1':
        lines.push(`# ${plain}`, '');
        break;
      case 'h2':
        lines.push(`## ${plain}`, '');
        break;
      case 'h3':
        lines.push(`### ${plain}`, '');
        break;
      case 'todo':
        lines.push(`- [${b.props.checked ? 'x' : ' '}] ${plain}`);
        break;
      case 'bullet':
        lines.push(`- ${plain}`);
        break;
      case 'numbered':
        lines.push(`${num}. ${plain}`);
        break;
      case 'quote':
        lines.push(`> ${plain}`, '');
        break;
      case 'callout':
        lines.push(`> **Note:** ${plain}`, '');
        break;
      case 'toggle':
        lines.push(`<details><summary>${plain}</summary>`, '', stripHtml(b.props.body || ''), '', '</details>', '');
        break;
      case 'code':
        lines.push(`\`\`\`${b.props.language || ''}`, b.content, '```', '');
        break;
      case 'divider':
        lines.push('---', '');
        break;
      case 'table': {
        const rows = b.props.rows || [];
        if (rows.length > 0) {
          const head = rows[0].map((c) => c.replace(/\|/g, '\\|'));
          lines.push(`| ${head.join(' | ')} |`);
          lines.push(`| ${head.map(() => '---').join(' | ')} |`);
          for (let i = 1; i < rows.length; i += 1) {
            lines.push(`| ${rows[i].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`);
          }
          lines.push('');
        }
        break;
      }
      case 'columns': {
        for (const col of b.props.cols || []) {
          if (col.title) lines.push(`### ${col.title}`);
          if (col.text) lines.push(col.text, '');
        }
        break;
      }
      case 'bookmark':
        if (b.props.bookmark?.url) {
          lines.push(`[${b.props.bookmark.title || b.props.bookmark.url}](${b.props.bookmark.url})`, '');
        }
        break;
      case 'image':
        if (b.props.imageUrl) {
          lines.push(`![${plain || 'image'}](${b.props.imageUrl})`, '');
        }
        break;
      case 'embed': {
        const m = b.props.mediaId ? mediaById.get(b.props.mediaId) : undefined;
        if (m) {
          lines.push(`[${m.title || m.url}](${m.canonicalUrl || m.url})`, '');
        }
        break;
      }
      case 'toc':
      case 'board_ref':
      case 'subpage':
        break;
      case 'paragraph':
      default:
        lines.push(plain, '');
        break;
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

export function downloadMarkdown(filename: string, content: string) {
  const safe = filename.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'page';
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safe}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
