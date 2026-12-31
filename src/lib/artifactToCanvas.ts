import type { CanvasColor, CanvasEdge, CanvasNode, PortSide, VisualSpec } from '../types';
import { makeId } from './platforms';

const PALETTE_TO_COLORS: Record<string, CanvasColor[]> = {
  amber: ['amber', 'sky', 'emerald', 'rose', 'violet'],
  midnight: ['sky', 'violet', 'emerald', 'amber', 'rose'],
  emerald: ['emerald', 'sky', 'amber', 'violet', 'rose'],
  sunset: ['rose', 'amber', 'violet', 'sky', 'emerald'],
  ocean: ['sky', 'emerald', 'violet', 'amber', 'rose'],
  crimson: ['rose', 'amber', 'violet', 'sky', 'emerald'],
  mono: ['ink', 'sky', 'amber', 'emerald', 'rose'],
  pastel: ['violet', 'rose', 'emerald', 'amber', 'sky'],
  light: ['amber', 'sky', 'emerald', 'rose', 'violet'],
};

function makeNode(
  partial: Partial<CanvasNode> & { type: CanvasNode['type']; x: number; y: number; w: number; h: number; color: CanvasColor }
): CanvasNode {
  return {
    id: makeId('cn'),
    fill: true,
    strokeWidth: 2,
    opacity: 1,
    fontSize: 13,
    ...partial,
  };
}

function makeEdge(
  fromId: string,
  toId: string,
  fromSide: PortSide,
  toSide: PortSide,
  color: CanvasColor,
  style: CanvasEdge['style'] = 'curved'
): CanvasEdge {
  return {
    id: makeId('ce'),
    fromId,
    toId,
    fromSide,
    toSide,
    style,
    arrowEnd: true,
    color,
    strokeWidth: 2,
  };
}

/**
 * Converts any AI-generated VisualSpec (Flowchart, Mind Map, SWOT, Roadmap,
 * Timeline, Comparison, Funnel, Pyramid, Cycle, Venn, Bar, KPI Grid, etc.)
 * into native, draggable Free Write canvas nodes & connected arrows.
 */
export function convertVisualToCanvas(
  spec: VisualSpec,
  originX = 80,
  originY = 120
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const colors = PALETTE_TO_COLORS[spec.palette] || PALETTE_TO_COLORS.amber;
  const items = spec.items || [];
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];

  // Title banner node
  nodes.push(
    makeNode({
      type: 'pill',
      x: originX,
      y: originY,
      w: Math.max(240, Math.min(480, spec.title.length * 10 + 60)),
      h: 44,
      text: spec.title + (spec.subtitle ? ` — ${spec.subtitle}` : ''),
      color: colors[0],
      fontWeight: 'bold',
      fontSize: 14,
    })
  );

  const startY = originY + 68;

  if (spec.type === 'mindmap') {
    const cx = originX + 340;
    const cy = startY + 210;
    const center = makeNode({
      type: 'pill',
      x: cx - 95,
      y: cy - 32,
      w: 190,
      h: 64,
      text: spec.title,
      color: colors[0],
      fontWeight: 'bold',
      fontSize: 14,
    });
    nodes.push(center);
    const rx = 250;
    const ry = 175;
    items.slice(0, 12).forEach((it, i) => {
      const ang = (i / Math.min(12, Math.max(1, items.length))) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(ang) * rx - 82;
      const ny = cy + Math.sin(ang) * ry - 30;
      const c = colors[(i + 1) % colors.length];
      const nd = makeNode({
        type: 'rect',
        x: Math.round(nx),
        y: Math.round(ny),
        w: 164,
        h: it.detail ? 68 : 50,
        text: it.detail ? `${it.label}\n${it.detail}` : it.label,
        color: c,
        cornerRadius: 12,
      });
      nodes.push(nd);
      const fromSide: PortSide = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))
        ? Math.cos(ang) >= 0 ? 'right' : 'left'
        : Math.sin(ang) >= 0 ? 'bottom' : 'top';
      const toSide: PortSide =
        fromSide === 'right' ? 'left' : fromSide === 'left' ? 'right' : fromSide === 'bottom' ? 'top' : 'bottom';
      edges.push(makeEdge(center.id, nd.id, fromSide, toSide, c, 'curved'));
    });
    return { nodes, edges };
  }

  if (spec.type === 'swot' || spec.type === 'quadrant') {
    const labels: Record<'tl' | 'tr' | 'bl' | 'br', { title: string; color: CanvasColor }> =
      spec.type === 'swot'
        ? {
            tl: { title: 'Strengths', color: 'emerald' },
            tr: { title: 'Weaknesses', color: 'rose' },
            bl: { title: 'Opportunities', color: 'sky' },
            br: { title: 'Threats', color: 'amber' },
          }
        : {
            tl: { title: 'Quick Wins', color: 'emerald' },
            tr: { title: 'Major Bets', color: 'amber' },
            bl: { title: 'Fill-Ins', color: 'sky' },
            br: { title: 'Defer / Low', color: 'rose' },
          };
    const qW = 320;
    const qH = 220;
    (['tl', 'tr', 'bl', 'br'] as const).forEach((qk, qi) => {
      const qx = originX + (qi % 2) * (qW + 24);
      const qy = startY + Math.floor(qi / 2) * (qH + 24);
      nodes.push(
        makeNode({
          type: 'frame',
          x: qx,
          y: qy,
          w: qW,
          h: qH,
          text: labels[qk].title.toUpperCase(),
          color: labels[qk].color,
          fill: true,
          opacity: 0.9,
        })
      );
      const qItems = items.filter((it, idx) => (it.quadrant || (['tl', 'tr', 'bl', 'br'][idx % 4])) === qk);
      qItems.slice(0, 3).forEach((it, idx) => {
        nodes.push(
          makeNode({
            type: 'sticky',
            x: qx + 16,
            y: qy + 38 + idx * 56,
            w: qW - 32,
            h: 48,
            text: it.detail ? `${it.label}: ${it.detail}` : it.label,
            color: labels[qk].color,
            fontSize: 12,
          })
        );
      });
    });
    return { nodes, edges };
  }

  if (spec.type === 'roadmap' || spec.type === 'comparison') {
    const laneNames =
      spec.type === 'roadmap'
        ? ['Now', 'Next', 'Later']
        : Array.from(new Set(items.map((it) => it.group || 'Option A'))).slice(0, 2);
    if (spec.type === 'comparison' && laneNames.length < 2) laneNames.push('Option B');
    const laneW = spec.type === 'roadmap' ? 230 : 310;
    laneNames.forEach((lane, li) => {
      const lx = originX + li * (laneW + 24);
      const c = colors[li % colors.length];
      const laneItems =
        spec.type === 'roadmap'
          ? items.filter((it, idx) => (it.group ? it.group.toLowerCase().startsWith(lane.toLowerCase().slice(0, 3)) : idx % 3 === li))
          : items.filter((it, idx) => (it.group ? it.group === lane : idx % 2 === li));
      const frameH = Math.max(210, 62 + laneItems.slice(0, 6).length * 70);
      nodes.push(
        makeNode({
          type: 'frame',
          x: lx,
          y: startY,
          w: laneW,
          h: frameH,
          text: lane.toUpperCase(),
          color: c,
        })
      );
      laneItems.slice(0, 6).forEach((it, idx) => {
        nodes.push(
          makeNode({
            type: 'rect',
            x: lx + 14,
            y: startY + 42 + idx * 66,
            w: laneW - 28,
            h: 56,
            text: it.detail ? `${it.label}\n${it.detail}` : it.label,
            color: c,
            cornerRadius: 10,
            fontSize: 12,
          })
        );
      });
    });
    return { nodes, edges };
  }

  if (spec.type === 'cycle') {
    const cx = originX + 320;
    const cy = startY + 210;
    const r = 185;
    const cycleNodes: CanvasNode[] = [];
    items.slice(0, 10).forEach((it, i) => {
      const n = Math.min(10, items.length);
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      const c = colors[i % colors.length];
      const nd = makeNode({
        type: 'pill',
        x: Math.round(cx + Math.cos(ang) * r - 76),
        y: Math.round(cy + Math.sin(ang) * r - 28),
        w: 152,
        h: 56,
        text: `${i + 1}. ${it.label}`,
        color: c,
        fontSize: 12.5,
        fontWeight: 'semibold',
      });
      cycleNodes.push(nd);
      nodes.push(nd);
    });
    cycleNodes.forEach((nd, i) => {
      const next = cycleNodes[(i + 1) % cycleNodes.length];
      if (next.id !== nd.id) edges.push(makeEdge(nd.id, next.id, 'right', 'left', colors[i % colors.length], 'bendable'));
    });
    return { nodes, edges };
  }

  if (spec.type === 'venn') {
    const shown = items.slice(0, 3);
    const coords =
      shown.length === 2
        ? [{ x: originX + 80, y: startY + 30 }, { x: originX + 250, y: startY + 30 }]
        : [
            { x: originX + 165, y: startY + 10 },
            { x: originX + 60, y: startY + 150 },
            { x: originX + 270, y: startY + 150 },
          ];
    shown.forEach((it, i) => {
      nodes.push(
        makeNode({
          type: 'ellipse',
          x: coords[i].x,
          y: coords[i].y,
          w: 240,
          h: 240,
          text: it.detail ? `${it.label}\n${it.detail}` : it.label,
          color: colors[i % colors.length],
          opacity: 0.55,
          fontWeight: 'semibold',
        })
      );
    });
    return { nodes, edges };
  }

  if (spec.type === 'pyramid' || spec.type === 'funnel') {
    const isFunnel = spec.type === 'funnel';
    const n = Math.min(8, items.length);
    const maxW = 460;
    const cx = originX + maxW / 2 + 40;
    items.slice(0, n).forEach((it, i) => {
      const frac = isFunnel ? 1 - (i / Math.max(1, n)) * 0.55 : 0.42 + (i / Math.max(1, n)) * 0.58;
      const w = Math.round(maxW * frac);
      nodes.push(
        makeNode({
          type: 'rect',
          x: Math.round(cx - w / 2),
          y: startY + i * 64,
          w,
          h: 54,
          text: `${it.label}${it.value !== undefined ? ` · ${it.value}${spec.unit || ''}` : ''}${it.detail ? `\n${it.detail}` : ''}`,
          color: colors[i % colors.length],
          cornerRadius: 10,
          fontSize: 12,
        })
      );
    });
    return { nodes, edges };
  }

  if (spec.type === 'bar' || spec.type === 'horizontal_bar' || spec.type === 'scorecard') {
    const shown = items.slice(0, 18);
    const maxVal = Math.max(1, ...shown.map((it) => Number(it.value || 0)));
    shown.forEach((it, i) => {
      const val = Number(it.value || 0);
      const y = startY + i * 44;
      const c = colors[i % colors.length];
      nodes.push(
        makeNode({
          type: 'text',
          x: originX,
          y: y + 6,
          w: 170,
          h: 28,
          text: it.label,
          color: 'ink',
          fill: false,
          strokeWidth: 0,
          textAlign: 'right',
          fontSize: 12.5,
          fontWeight: 'semibold',
        })
      );
      const barW = Math.max(24, Math.round((Math.max(0, val) / maxVal) * 380));
      nodes.push(
        makeNode({
          type: 'rect',
          x: originX + 184,
          y,
          w: barW,
          h: 32,
          text: val > 0 ? `${spec.unit === '₹' || spec.unit === '$' || spec.unit === '€' || spec.unit === '£' ? spec.unit : ''}${val.toLocaleString()}${!['₹', '$', '€', '£'].includes(spec.unit || '') ? spec.unit || '' : ''}` : it.detail || '',
          color: c,
          cornerRadius: 8,
          fontSize: 11.5,
          fontWeight: 'bold',
        })
      );
    });
    return { nodes, edges };
  }

  // Default: Serpentine Flowchart (covers flowchart, process_chevron, timeline, infographic, kpi_grid, radar, data_table, etc.)
  const isLinear = spec.type === 'timeline' || spec.type === 'process_chevron';
  const cols = isLinear ? Math.min(5, Math.max(1, items.length)) : Math.min(4, Math.max(2, Math.ceil(Math.sqrt(items.length))));
  const boxW = isLinear ? 168 : 196;
  const boxH = 82;
  const gapX = 36;
  const gapY = 44;
  const created: CanvasNode[] = [];

  items.slice(0, 20).forEach((it, i) => {
    const r = Math.floor(i / cols);
    const cIdx = !isLinear && r % 2 === 1 ? cols - 1 - (i % cols) : i % cols;
    const x = originX + cIdx * (boxW + gapX);
    const y = startY + r * (boxH + gapY);
    const c = colors[i % colors.length];
    const labelText = [
      it.label,
      it.value !== undefined ? `${spec.unit === '₹' || spec.unit === '$' || spec.unit === '€' || spec.unit === '£' ? spec.unit : ''}${it.value.toLocaleString()}${!['₹', '$', '€', '£'].includes(spec.unit || '') ? spec.unit || '' : ''}` : '',
      it.detail || '',
    ]
      .filter(Boolean)
      .join('\n');
    const nd = makeNode({
      type: spec.type === 'timeline' ? 'pill' : 'rect',
      x,
      y,
      w: boxW,
      h: boxH,
      text: labelText.slice(0, 140),
      color: c,
      cornerRadius: spec.type === 'timeline' ? 40 : 12,
      fontSize: 12,
    });
    created.push(nd);
    nodes.push(nd);
  });

  if (['flowchart', 'process_chevron', 'timeline'].includes(spec.type)) {
    for (let i = 0; i < created.length - 1; i += 1) {
      const a = created[i];
      const b = created[i + 1];
      if (a.y === b.y) {
        const right = b.x > a.x;
        edges.push(makeEdge(a.id, b.id, right ? 'right' : 'left', right ? 'left' : 'right', colors[i % colors.length], 'straight'));
      } else {
        edges.push(makeEdge(a.id, b.id, 'bottom', 'top', colors[i % colors.length], 'elbow'));
      }
    }
  }

  return { nodes, edges };
}
