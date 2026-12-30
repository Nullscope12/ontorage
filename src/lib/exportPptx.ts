import PptxGenJS from 'pptxgenjs';
import type { DeckSpec, DeckThemeId } from '../types';

const PPT_THEMES: Record<DeckThemeId, { bg: string; card: string; ink: string; muted: string; accent: string; accentSoft: string }> = {
  dark_studio: { bg: '141418', card: '202028', ink: 'F2F2F5', muted: '9B9BA8', accent: 'E8A84B', accentSoft: '2B2317' },
  warm_editorial: { bg: 'FAF6EE', card: 'EFE8D9', ink: '261E14', muted: '6C5D48', accent: 'B87014', accentSoft: 'F2E5CF' },
  midnight_pitch: { bg: '0C1322', card: '16223C', ink: 'E7F0FF', muted: '92A9CD', accent: '60A5FA', accentSoft: '1A2D4F' },
  clean_light: { bg: 'FFFFFF', card: 'F4F4F6', ink: '18181B', muted: '63636D', accent: '2563EB', accentSoft: 'E8EFFD' },
  emerald_exec: { bg: '0B1612', card: '132720', ink: 'E6F5EE', muted: '84B5A0', accent: '34D399', accentSoft: '16352A' },
  sunset_creator: { bg: '1B0F17', card: '2C1925', ink: 'FBEFF4', muted: 'BE93A8', accent: 'F472B6', accentSoft: '3D1D31' },
};

/**
 * Generates a real, native editable 16:9 PowerPoint (.pptx) file compatible with
 * Microsoft PowerPoint, Apple Keynote, AND Google Slides (File -> Open -> Upload).
 */
export async function exportDeckToPptx(deck: DeckSpec): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'Ontorage Ont Ai';
  pptx.title = deck.title || 'Presentation';

  const t = PPT_THEMES[deck.theme] || PPT_THEMES.dark_studio;

  for (const s of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: t.bg };
    if (s.speakerNotes) slide.addNotes(s.speakerNotes);

    // Top accent rule
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.08,
      fill: { color: t.accent },
    });

    if (s.layout === 'title') {
      if (s.kicker) {
        slide.addText(s.kicker.toUpperCase(), {
          x: 0.9,
          y: 2.0,
          w: 11.5,
          h: 0.4,
          fontSize: 13,
          bold: true,
          color: t.accent,
          charSpacing: 3,
        });
      }
      slide.addText(s.title, {
        x: 0.9,
        y: 2.55,
        w: 11.5,
        h: 1.8,
        fontSize: 44,
        bold: true,
        color: t.ink,
        valign: 'top',
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.9,
          y: 4.5,
          w: 10.5,
          h: 0.9,
          fontSize: 20,
          color: t.muted,
        });
      }
      continue;
    }

    // Standard header
    if (s.kicker) {
      slide.addText(s.kicker.toUpperCase(), {
        x: 0.75,
        y: 0.45,
        w: 10,
        h: 0.3,
        fontSize: 10.5,
        bold: true,
        color: t.accent,
        charSpacing: 2.5,
      });
    }
    slide.addText(s.title, {
      x: 0.75,
      y: s.kicker ? 0.78 : 0.55,
      w: 11.8,
      h: 0.85,
      fontSize: 30,
      bold: true,
      color: t.ink,
    });
    if (s.subtitle) {
      slide.addText(s.subtitle, {
        x: 0.75,
        y: 1.55,
        w: 11.5,
        h: 0.45,
        fontSize: 15,
        color: t.muted,
      });
    }

    if (s.layout === 'two_column' && s.columns?.length) {
      const colW = 5.65;
      s.columns.slice(0, 2).forEach((col, ci) => {
        const cx = 0.75 + ci * (colW + 0.5);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: 2.1,
          w: colW,
          h: 4.6,
          fill: { color: t.card },
          rectRadius: 0.14,
        });
        slide.addText(col.heading, {
          x: cx + 0.35,
          y: 2.38,
          w: colW - 0.7,
          h: 0.5,
          fontSize: 19,
          bold: true,
          color: t.accent,
        });
        const items = (col.items || []).map((txt) => ({
          text: txt,
          options: { bullet: { code: '2022', color: t.accent }, breakLine: true, paraSpaceAfter: 10 },
        }));
        slide.addText(items, {
          x: cx + 0.35,
          y: 3.0,
          w: colW - 0.7,
          h: 3.4,
          fontSize: 15.5,
          color: t.ink,
          valign: 'top',
        });
      });
    } else if (s.layout === 'stats' && s.stats?.length) {
      const stats = s.stats.slice(0, 4);
      const cw = (11.83 - (stats.length - 1) * 0.35) / stats.length;
      stats.forEach((st, i) => {
        const cx = 0.75 + i * (cw + 0.35);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: 2.45,
          w: cw,
          h: 3.2,
          fill: { color: t.card },
          rectRadius: 0.14,
        });
        slide.addText(st.label, {
          x: cx + 0.25,
          y: 2.8,
          w: cw - 0.5,
          h: 0.5,
          fontSize: 13.5,
          color: t.muted,
        });
        slide.addText(st.value, {
          x: cx + 0.25,
          y: 3.55,
          w: cw - 0.5,
          h: 1.0,
          fontSize: 36,
          bold: true,
          color: t.accent,
        });
        if (st.delta) {
          slide.addText(st.delta, {
            x: cx + 0.25,
            y: 4.75,
            w: cw - 0.5,
            h: 0.45,
            fontSize: 14,
            bold: true,
            color: t.ink,
          });
        }
      });
    } else if (s.layout === 'table' && s.table?.length) {
      const rows = s.table.map((row, ri) =>
        row.map((cell) => ({
          text: cell,
          options: {
            fill: { color: ri === 0 ? t.accentSoft : t.card },
            color: ri === 0 ? t.accent : t.ink,
            bold: ri === 0,
            fontSize: 13.5,
            border: { pt: 0.75, color: t.muted },
          },
        }))
      );
      slide.addTable(rows, { x: 0.75, y: 2.2, w: 11.83, h: 4.1 });
    } else if (s.layout === 'quote' && s.quote) {
      slide.addText(`“${s.quote.text}”`, {
        x: 1.1,
        y: 2.45,
        w: 11.1,
        h: 2.6,
        fontSize: 28,
        italic: true,
        color: t.ink,
        valign: 'middle',
      });
      if (s.quote.author) {
        slide.addText(`— ${s.quote.author}`, {
          x: 1.1,
          y: 5.2,
          w: 11.1,
          h: 0.5,
          fontSize: 16,
          bold: true,
          color: t.accent,
        });
      }
    } else if (s.layout === 'timeline' && s.bullets?.length) {
      const n = Math.min(5, s.bullets.length);
      const cw = (11.83 - (n - 1) * 0.28) / n;
      slide.addShape(pptx.ShapeType.line, { x: 0.9, y: 3.0, w: 11.5, h: 0, line: { color: t.accent, width: 2.5 } });
      s.bullets.slice(0, n).forEach((b, i) => {
        const cx = 0.75 + i * (cw + 0.28);
        slide.addShape(pptx.ShapeType.ellipse, { x: cx + cw / 2 - 0.22, y: 2.78, w: 0.44, h: 0.44, fill: { color: t.accent } });
        slide.addText(`${i + 1}`, { x: cx + cw / 2 - 0.22, y: 2.78, w: 0.44, h: 0.44, fontSize: 13, bold: true, color: t.bg, align: 'center', valign: 'middle' });
        slide.addShape(pptx.ShapeType.roundRect, { x: cx, y: 3.55, w: cw, h: 2.6, fill: { color: t.card }, rectRadius: 0.12 });
        slide.addText(b, { x: cx + 0.18, y: 3.8, w: cw - 0.36, h: 2.1, fontSize: 13.5, color: t.ink, valign: 'top' });
      });
    } else if (s.layout === 'visual' && s.visual?.items?.length) {
      const items = s.visual.items.slice(0, 6);
      const cols = Math.min(3, Math.max(2, items.length));
      const cw = (11.83 - (cols - 1) * 0.3) / cols;
      items.forEach((it, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const cx = 0.75 + c * (cw + 0.3);
        const cy = 2.15 + r * 2.15;
        slide.addShape(pptx.ShapeType.roundRect, { x: cx, y: cy, w: cw, h: 1.9, fill: { color: t.card }, rectRadius: 0.14 });
        slide.addShape(pptx.ShapeType.rect, { x: cx, y: cy, w: cw, h: 0.08, fill: { color: t.accent } });
        slide.addText(it.label, { x: cx + 0.25, y: cy + 0.22, w: cw - 0.5, h: 0.45, fontSize: 16, bold: true, color: t.ink });
        if (it.value !== undefined) {
          slide.addText(`${it.value}${s.visual?.unit || ''}${it.delta ? ` (${it.delta})` : ''}`, { x: cx + 0.25, y: cy + 0.7, w: cw - 0.5, h: 0.5, fontSize: 24, bold: true, color: t.accent });
        }
        if (it.detail) {
          slide.addText(it.detail, { x: cx + 0.25, y: it.value !== undefined ? cy + 1.25 : cy + 0.78, w: cw - 0.5, h: 0.6, fontSize: 12.5, color: t.muted });
        }
      });
    } else {
      const items = (s.bullets || []).map((txt) => ({
        text: txt,
        options: { bullet: { code: '2022', color: t.accent }, breakLine: true, paraSpaceAfter: 12 },
      }));
      slide.addText(items, {
        x: 0.85,
        y: 2.2,
        w: 11.5,
        h: 4.5,
        fontSize: 18,
        color: t.ink,
        valign: 'top',
      });
    }
  }

  const safeName = (deck.title || 'Ontorage_Presentation').replace(/[^a-z0-9_-]+/gi, '_');
  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}

export function deckToMarkdown(deck: DeckSpec): string {
  const lines = [`# ${deck.title}`, deck.subtitle ? `*${deck.subtitle}*` : '', ''];
  deck.slides.forEach((s, i) => {
    lines.push(`## Slide ${i + 1}: ${s.title}`);
    if (s.subtitle) lines.push(s.subtitle);
    if (s.bullets?.length) s.bullets.forEach((b) => lines.push(`- ${b}`));
    if (s.stats?.length) s.stats.forEach((st) => lines.push(`- **${st.label}**: ${st.value}${st.delta ? ` (${st.delta})` : ''}`));
    if (s.columns?.length) {
      s.columns.forEach((c) => {
        lines.push(`### ${c.heading}`);
        c.items.forEach((x) => lines.push(`- ${x}`));
      });
    }
    if (s.table?.length) {
      lines.push('');
      s.table.forEach((r, ri) => {
        lines.push(`| ${r.join(' | ')} |`);
        if (ri === 0) lines.push(`| ${r.map(() => '---').join(' | ')} |`);
      });
    }
    if (s.quote) lines.push(`> "${s.quote.text}" — ${s.quote.author || ''}`);
    if (s.speakerNotes) lines.push('', `> **Speaker Notes:** ${s.speakerNotes}`);
    lines.push('', '---', '');
  });
  return lines.join('\n');
}
