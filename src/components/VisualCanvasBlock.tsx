import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Edit3,
  Plus,
  Trash2,
  FilePlus2,
  Copy,
  Check,
  Palette,
  LayoutGrid,
  Sparkles,
  PenTool,
  Loader2,
  Send,
} from 'lucide-react';
import type { VisualItem, VisualPalette, VisualSpec, VisualType } from '../types';
import { api } from '../lib/api';
import { OntSelect } from './OntSelect';

const PALETTES: Record<
  VisualPalette,
  {
    label: string;
    bg: string;
    surface: string;
    border: string;
    ink: string;
    muted: string;
    accents: string[];
  }
> = {
  amber: {
    label: 'Amber',
    bg: '#141418',
    surface: '#1f1f26',
    border: 'rgba(255,255,255,0.12)',
    ink: '#f3f3f6',
    muted: '#9b9ba8',
    accents: ['#e8a84b', '#60a5fa', '#4cc38a', '#f472b6', '#a78bfa', '#fb923c'],
  },
  midnight: {
    label: 'Midnight',
    bg: '#0c1322',
    surface: '#152038',
    border: 'rgba(148,197,255,0.18)',
    ink: '#e7f0ff',
    muted: '#8ea6cb',
    accents: ['#60a5fa', '#38bdf8', '#818cf8', '#34d399', '#f472b6', '#fbbf24'],
  },
  emerald: {
    label: 'Forest',
    bg: '#0c1713',
    surface: '#14261f',
    border: 'rgba(110,231,183,0.18)',
    ink: '#e6f5ee',
    muted: '#87b5a1',
    accents: ['#4cc38a', '#2dd4bf', '#a3e635', '#60a5fa', '#fbbf24', '#f472b6'],
  },
  sunset: {
    label: 'Sunset',
    bg: '#191016',
    surface: '#261822',
    border: 'rgba(244,114,182,0.2)',
    ink: '#faedf3',
    muted: '#b993a5',
    accents: ['#f472b6', '#fb923c', '#facc15', '#a78bfa', '#38bdf8', '#4ade80'],
  },
  ocean: {
    label: 'Ocean',
    bg: '#08151b',
    surface: '#10242e',
    border: 'rgba(56,189,248,0.2)',
    ink: '#e7f8ff',
    muted: '#7eb2c7',
    accents: ['#0ea5e9', '#14b8a6', '#22d3ee', '#3b82f6', '#34d399', '#818cf8'],
  },
  crimson: {
    label: 'Crimson',
    bg: '#190d11',
    surface: '#28151c',
    border: 'rgba(251,113,133,0.22)',
    ink: '#fff0f3',
    muted: '#c292a0',
    accents: ['#f43f5e', '#fb923c', '#facc15', '#e879f9', '#38bdf8', '#4ade80'],
  },
  mono: {
    label: 'Mono',
    bg: '#121214',
    surface: '#1d1d21',
    border: 'rgba(255,255,255,0.16)',
    ink: '#f5f5f7',
    muted: '#9b9ba5',
    accents: ['#e4e4e7', '#a1a1aa', '#71717a', '#d4d4d8', '#f4f4f5', '#52525b'],
  },
  pastel: {
    label: 'Pastel',
    bg: '#f7f5fb',
    surface: '#ffffff',
    border: 'rgba(99,102,241,0.14)',
    ink: '#222138',
    muted: '#6b6a84',
    accents: ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#3b82f6'],
  },
  light: {
    label: 'Paper',
    bg: '#faf8f4',
    surface: '#ffffff',
    border: 'rgba(24,24,27,0.14)',
    ink: '#18181b',
    muted: '#62626c',
    accents: ['#b87014', '#2563eb', '#059669', '#db2777', '#7c3aed', '#ea580c'],
  },
};

const VISUAL_TYPE_OPTIONS: Array<{ id: VisualType; label: string; group: string }> = [
  { id: 'infographic', label: 'Infographic', group: 'Diagram' },
  { id: 'flowchart', label: 'Flowchart', group: 'Diagram' },
  { id: 'process_chevron', label: 'Chevron Process', group: 'Diagram' },
  { id: 'roadmap', label: 'Roadmap Lanes', group: 'Diagram' },
  { id: 'timeline', label: 'Timeline', group: 'Diagram' },
  { id: 'mindmap', label: 'Mind Map', group: 'Diagram' },
  { id: 'swot', label: 'SWOT Matrix', group: 'Strategy' },
  { id: 'quadrant', label: '2×2 Matrix', group: 'Strategy' },
  { id: 'comparison', label: 'Comparison', group: 'Strategy' },
  { id: 'venn', label: 'Venn Overlap', group: 'Strategy' },
  { id: 'pyramid', label: 'Pyramid', group: 'Diagram' },
  { id: 'funnel', label: 'Funnel', group: 'Diagram' },
  { id: 'cycle', label: 'Cycle Ring', group: 'Diagram' },
  { id: 'radar', label: 'Radar Chart', group: 'Chart' },
  { id: 'scorecard', label: 'Scorecard Bars', group: 'Chart' },
  { id: 'bar', label: 'Bar Chart', group: 'Chart' },
  { id: 'horizontal_bar', label: 'Ranked Bars', group: 'Chart' },
  { id: 'line', label: 'Line / Area', group: 'Chart' },
  { id: 'donut', label: 'Donut Chart', group: 'Chart' },
  { id: 'kpi_grid', label: 'KPI Cards', group: 'Chart' },
  { id: 'data_table', label: 'Full Table', group: 'Data' },
];

const VISUAL_PRESETS: Array<{ id: string; label: string; apply: () => Partial<VisualSpec> }> = [
  {
    id: 'preset-swot',
    label: 'SWOT Matrix',
    apply: () => ({
      type: 'swot',
      palette: 'ocean',
      title: 'SWOT Strategic Analysis',
      subtitle: 'Strengths, weaknesses, opportunities & threats',
      items: [
        { id: 'sw1', label: 'Core Velocity', detail: 'Ship fast & locally', quadrant: 'tl', icon: 'bolt' },
        { id: 'sw2', label: 'Strong UX', detail: 'Cohesive workflow', quadrant: 'tl', icon: 'star' },
        { id: 'sw3', label: 'Small Team', detail: 'Bandwidth constraint', quadrant: 'tr', icon: 'users' },
        { id: 'sw4', label: 'AI Studio Growth', detail: 'Native charts & decks', quadrant: 'bl', icon: 'rocket' },
        { id: 'sw5', label: 'Market Noise', detail: 'Crowded productivity apps', quadrant: 'br', icon: 'shield' },
      ],
    }),
  },
  {
    id: 'preset-roadmap',
    label: 'Now / Next / Later Roadmap',
    apply: () => ({
      type: 'roadmap',
      palette: 'amber',
      title: 'Product Roadmap',
      subtitle: 'Three-horizon execution plan',
      items: [
        { id: 'rm1', label: 'Polish Core Editor', detail: 'Rich text & comments', group: 'Now', value: 90, icon: 'check' },
        { id: 'rm2', label: 'Visual Presets', detail: '20 diagram styles', group: 'Now', value: 80, icon: 'layers' },
        { id: 'rm3', label: 'Team Workspaces', detail: 'Shared collections', group: 'Next', value: 45, icon: 'users' },
        { id: 'rm4', label: 'Mobile Companion', detail: 'Capture anywhere', group: 'Later', value: 20, icon: 'rocket' },
      ],
    }),
  },
  {
    id: 'preset-chevron',
    label: '5-Step Chevron Flow',
    apply: () => ({
      type: 'process_chevron',
      palette: 'emerald',
      title: 'Execution Pipeline',
      subtitle: 'End-to-end delivery sequence',
      items: [
        { id: 'ch1', label: 'Discover', detail: 'Audit needs', icon: 'target' },
        { id: 'ch2', label: 'Architect', detail: 'Plan system', icon: 'layers' },
        { id: 'ch3', label: 'Build', detail: 'Ship MVP', icon: 'bolt' },
        { id: 'ch4', label: 'Validate', detail: 'QA & metrics', icon: 'check' },
        { id: 'ch5', label: 'Scale', detail: 'Grow adoption', icon: 'rocket' },
      ],
    }),
  },
  {
    id: 'preset-venn',
    label: '3-Circle Venn Overlap',
    apply: () => ({
      type: 'venn',
      palette: 'pastel',
      title: 'Product Sweet Spot',
      subtitle: 'Intersection of user value, craft & AI leverage',
      items: [
        { id: 'vn1', label: 'User Desire', detail: 'Solves daily pain' },
        { id: 'vn2', label: 'Engineering', detail: 'Fast local-first' },
        { id: 'vn3', label: 'AI Leverage', detail: 'Automated visuals' },
      ],
    }),
  },
  {
    id: 'preset-radar',
    label: '6-Axis Capability Radar',
    apply: () => ({
      type: 'radar',
      palette: 'midnight',
      title: 'Capability Benchmark',
      subtitle: 'Balanced score across six core dimensions',
      unit: '%',
      items: [
        { id: 'rd1', label: 'Speed', value: 94 },
        { id: 'rd2', label: 'UX', value: 90 },
        { id: 'rd3', label: 'AI', value: 92 },
        { id: 'rd4', label: 'Media', value: 96 },
        { id: 'rd5', label: 'Scale', value: 78 },
        { id: 'rd6', label: 'Docs', value: 86 },
      ],
    }),
  },
  {
    id: 'preset-scorecard',
    label: 'Executive Scorecard',
    apply: () => ({
      type: 'scorecard',
      palette: 'crimson',
      title: 'Quarterly Health Scorecard',
      subtitle: 'Target attainment by initiative',
      unit: '%',
      items: [
        { id: 'sc1', label: 'Activation Rate', detail: 'Goal: 70%', value: 76, delta: '+8%' },
        { id: 'sc2', label: 'Retention (D30)', detail: 'Goal: 60%', value: 64, delta: '+5%' },
        { id: 'sc3', label: 'Bug Resolution', detail: 'Goal: 90%', value: 88, delta: '-2%' },
        { id: 'sc4', label: 'NPS Score', detail: 'Goal: 50', value: 72, delta: '+11%' },
      ],
    }),
  },
];

// Minimal crisp 16x16 SVG icon paths for Napkin-like infographic cards
function renderGlyph(name: string | undefined, cx: number, cy: number, color: string) {
  const key = (name || '').toLowerCase();
  const common = { fill: 'none', stroke: color, strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const tx = `translate(${cx - 8}, ${cy - 8})`;
  if (key.includes('rocket') || key.includes('launch')) {
    return (
      <g transform={tx} {...common}>
        <path d="M8 1.5c2.2 1.8 3.2 4.5 3.2 7.5L8 12.2 4.8 9C4.8 6 5.8 3.3 8 1.5z" />
        <circle cx="8" cy="6.6" r="1.2" fill={color} />
        <path d="M6.2 12.2L8 14.5l1.8-2.3" />
      </g>
    );
  }
  if (key.includes('bolt') || key.includes('zap') || key.includes('fast')) {
    return <g transform={tx}><path d="M9.2 1.5L3 9h4.6l-1 5.5L13 7H8.4l.8-5.5z" fill={color} /></g>;
  }
  if (key.includes('target') || key.includes('goal')) {
    return (
      <g transform={tx} {...common}>
        <circle cx="8" cy="8" r="6" />
        <circle cx="8" cy="8" r="3" />
        <circle cx="8" cy="8" r="0.9" fill={color} />
      </g>
    );
  }
  if (key.includes('check') || key.includes('done')) {
    return <g transform={tx} {...common}><circle cx="8" cy="8" r="6" /><path d="M5.2 8.2l1.9 1.9 3.8-4" /></g>;
  }
  if (key.includes('trend') || key.includes('growth') || key.includes('chart')) {
    return <g transform={tx} {...common}><path d="M2.2 12l4-4 2.6 2.6 5-5.4" /><path d="M10.8 5.2h3v3" /></g>;
  }
  if (key.includes('user') || key.includes('team')) {
    return <g transform={tx} {...common}><circle cx="8" cy="5.5" r="2.5" /><path d="M3 13.5c0-2.6 2.2-4 5-4s5 1.4 5 4" /></g>;
  }
  if (key.includes('shield') || key.includes('lock') || key.includes('safe')) {
    return <g transform={tx} {...common}><path d="M8 1.8l5 2v4c0 3.2-2.2 5.4-5 6.4-2.8-1-5-3.2-5-6.4v-4l5-2z" /></g>;
  }
  if (key.includes('clock') || key.includes('time')) {
    return <g transform={tx} {...common}><circle cx="8" cy="8" r="6" /><path d="M8 4.6V8l2.4 1.8" /></g>;
  }
  if (key.includes('star') || key.includes('award')) {
    return <g transform={tx}><polygon points="8,1.8 9.9,5.8 14.3,6.3 11,9.3 11.9,13.6 8,11.5 4.1,13.6 5,9.3 1.7,6.3 6.1,5.8" fill={color} /></g>;
  }
  if (key.includes('light') || key.includes('bulb') || key.includes('idea')) {
    return <g transform={tx} {...common}><path d="M8 2a4 4 0 0 0-2.2 7.3V11h4.4V9.3A4 4 0 0 0 8 2z" /><path d="M6.2 13.2h3.6" /></g>;
  }
  if (key.includes('layer') || key.includes('stack')) {
    return <g transform={tx} {...common}><polygon points="8,2 14,5.2 8,8.4 2,5.2" /><path d="M2 8.2L8 11.4l6-3.2" /><path d="M2 11.2L8 14.4l6-3.2" /></g>;
  }
  return <g transform={tx} {...common}><circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="8" r="1.8" fill={color} /></g>;
}

function wrapText(text: string, maxChars: number, maxLines = 2): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function formatCompactNum(val: number, unit = ''): string {
  const abs = Math.abs(val);
  const numStr =
    abs >= 1_000_000
      ? `${(val / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`
      : abs >= 10_000
      ? `${(val / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}K`
      : Number.isInteger(val)
      ? val.toLocaleString()
      : val.toFixed(1);
  if (unit === '₹' || unit === '$' || unit === '€' || unit === '£') {
    return `${unit}${numStr}`;
  }
  return `${numStr}${unit}`;
}

function escapeXml(s: string) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function VisualCanvasBlock({
  data,
  compact = false,
  onChange,
  onInsertIntoPage,
  onConvertToCanvas,
  onRemove,
}: {
  data: VisualSpec;
  compact?: boolean;
  onChange?: (next: VisualSpec) => void;
  onInsertIntoPage?: (spec: VisualSpec) => void;
  onConvertToCanvas?: (spec: VisualSpec) => void;
  onRemove?: () => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inserted, setInserted] = useState(false);
  const [showSourceTable, setShowSourceTable] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineMsg, setRefineMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const runRefine = async (instOverride?: string) => {
    const inst = (instOverride ?? refineText).trim();
    if (!inst || !onChange || refining) return;
    setRefining(true);
    setRefineMsg(null);
    try {
      const res = await api.refineAiArtifact({
        mode: 'visual',
        currentSpec: data,
        instruction: inst,
      });
      if (res.artifact?.kind === 'visual' && res.artifact.data) {
        onChange(res.artifact.data as VisualSpec);
        setRefineText('');
        setRefineMsg({ kind: 'ok', text: res.modeUsed === 'instant' ? 'Updated instantly' : `Refined via ${res.modelName}` });
        window.setTimeout(() => setRefineMsg(null), 2200);
      }
    } catch (err) {
      setRefineMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Refine failed' });
    } finally {
      setRefining(false);
    }
  };

  const pal = PALETTES[data.palette] || PALETTES.amber;
  const fullHeaders = data.tableData?.headers?.length
    ? data.tableData.headers
    : ['Item', 'Detail', `Value${data.unit ? ` (${data.unit})` : ''}`];
  const fullRows = data.tableData?.rows?.length
    ? data.tableData.rows
    : data.items.map((it) => [it.label, it.detail || '', it.value !== undefined ? String(it.value) : '']);

  const triggerInsert = () => {
    if (!onInsertIntoPage) return;
    onInsertIntoPage(data);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  const handleDownloadCsv = () => {
    const csvCell = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [fullHeaders.map(csvCell).join(','), ...fullRows.map((r) => r.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(data.title || 'table').replace(/[^a-z0-9_-]+/gi, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const W = 820;
  const H = useMemo(() => {
    if (data.type === 'infographic') return Math.max(430, 185 + Math.ceil(data.items.length / 2) * 102);
    if (data.type === 'swot') return 470;
    if (data.type === 'roadmap') return 430;
    if (data.type === 'radar' || data.type === 'venn') return 460;
    if (data.type === 'scorecard') return Math.max(320, 128 + data.items.length * 60);
    if (data.type === 'process_chevron') return 360;
    if (data.type === 'timeline' && data.items.length > 5) return 440;
    if (data.type === 'quadrant') return 470;
    if (data.type === 'mindmap') return 460;
    if (data.type === 'cycle') return 460;
    if (data.type === 'horizontal_bar') return Math.max(320, 120 + data.items.length * 46);
    if (data.type === 'donut') return Math.max(410, 140 + data.items.length * 36);
    if (data.type === 'kpi_grid') return Math.max(280, 130 + Math.ceil(data.items.length / 3) * 124);
    if (data.type === 'comparison') return Math.max(340, 135 + Math.ceil(data.items.length / 2) * 74);
    return 410;
  }, [data.type, data.items.length]);

  const update = (patch: Partial<VisualSpec>) => {
    onChange?.({ ...data, ...patch });
  };

  const updateItem = (idx: number, patch: Partial<VisualItem>) => {
    const next = data.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    update({ items: next });
  };

  const exportSvgString = () => {
    if (!svgRef.current) return '';
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(clone);
  };

  const handleDownloadSvg = () => {
    const xml = exportSvgString();
    if (!xml) return;
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(data.title || 'visual').replace(/[^a-z0-9_-]+/gi, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleDownloadPng = () => {
    const xml = exportSvgString();
    if (!xml) return;
    const img = new Image();
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${(data.title || 'visual').replace(/[^a-z0-9_-]+/gi, '_')}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleCopySvg = () => {
    const xml = exportSvgString();
    if (!xml) return;
    navigator.clipboard.writeText(xml).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const renderGraphic = () => {
    const items = data.items;
    const topY = data.subtitle ? 92 : 76;
    const innerH = H - topY - 28;
    const padX = 40;
    const innerW = W - padX * 2;
    const maxVal = Math.max(1, ...items.map((it) => Number(it.value || 0)));

    // 0. INFOGRAPHIC (Napkin-grade hero strip + icon cards + mini proportion bars)
    if (data.type === 'infographic') {
      const stripH = 66;
      const topCardsY = topY + stripH + 22;
      const cols = 2;
      const gapX = 18;
      const gapY = 16;
      const cardW = (innerW - gapX) / cols;
      const cardH = 84;
      const numericVals = items.map((it) => Number(it.value || 0));
      const sumVal = numericVals.reduce((s, v) => s + Math.max(0, v), 0);
      return (
        <g>
          {/* Executive highlight strip */}
          <rect x={padX} y={topY} width={innerW} height={stripH} rx={16} fill={`url(#grad-hero-${data.id})`} stroke={pal.border} strokeWidth={1.2} />
          {items.slice(0, 4).map((it, i) => {
            const segW = innerW / Math.min(4, items.length);
            const sx = padX + i * segW;
            const acc = pal.accents[i % pal.accents.length];
            return (
              <g key={`stat-${it.id}`}>
                {i > 0 ? <line x1={sx} y1={topY + 14} x2={sx} y2={topY + stripH - 14} stroke={pal.border} /> : null}
                <text x={sx + 18} y={topY + 26} fontSize="10" fontWeight="600" fill={pal.muted} letterSpacing="0.06em">
                  {wrapText(it.label, 18, 1)[0].toUpperCase()}
                </text>
                <text x={sx + 18} y={topY + 50} fontSize="20" fontWeight="780" fill={acc}>
                  {it.value !== undefined ? `${it.value}${data.unit || ''}` : `0${i + 1}`}
                </text>
                {it.delta ? (
                  <text x={sx + segW - 14} y={topY + 48} textAnchor="end" fontSize="10.5" fontWeight="700" fill={pal.ink} opacity="0.82">
                    {it.delta}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Icon cards grid */}
          {items.map((it, i) => {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const x = padX + c * (cardW + gapX);
            const y = topCardsY + r * (cardH + gapY);
            const acc = pal.accents[i % pal.accents.length];
            const barPct = sumVal > 0 && it.value !== undefined ? Math.min(1, Math.max(0.08, Number(it.value) / maxVal)) : 0;
            return (
              <g key={it.id} filter={`url(#shadow-${data.id})`} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <rect x={x} y={y} width={cardW} height={cardH} rx={15} fill={pal.surface} stroke={hoverIdx === i ? acc : pal.border} strokeWidth={hoverIdx === i ? 1.8 : 1.1} />
                <circle cx={x + 28} cy={y + 34} r={18} fill={acc} opacity={0.18} />
                {renderGlyph(it.icon || it.label, x + 28, y + 34, acc)}
                <text x={x + 56} y={y + 28} fontSize="13.5" fontWeight="700" fill={pal.ink}>
                  {wrapText(it.label, 28, 1)[0]}
                </text>
                {it.detail ? (
                  <text x={x + 56} y={y + 47} fontSize="10.8" fill={pal.muted}>
                    {wrapText(it.detail, 40, 1)[0]}
                  </text>
                ) : null}
                {barPct > 0 ? (
                  <>
                    <rect x={x + 56} y={y + 62} width={cardW - 110} height={6} rx={3} fill={pal.bg} />
                    <rect x={x + 56} y={y + 62} width={(cardW - 110) * barPct} height={6} rx={3} fill={acc} opacity={0.9} />
                    <text x={x + cardW - 16} y={y + 68} textAnchor="end" fontSize="10.5" fontWeight="700" fill={acc}>
                      {it.value}{data.unit || ''}
                    </text>
                  </>
                ) : null}
              </g>
            );
          })}
        </g>
      );
    }

    // 0b. SWOT MATRIX
    if (data.type === 'swot') {
      const qW = (innerW - 18) / 2;
      const qH = (innerH - 18) / 2;
      const boxes: Array<{ key: 'tl' | 'tr' | 'bl' | 'br'; x: number; y: number; code: string; title: string; acc: string }> = [
        { key: 'tl', x: padX, y: topY, code: 'S', title: 'STRENGTHS', acc: '#4cc38a' },
        { key: 'tr', x: padX + qW + 18, y: topY, code: 'W', title: 'WEAKNESSES', acc: '#f472b6' },
        { key: 'bl', x: padX, y: topY + qH + 18, code: 'O', title: 'OPPORTUNITIES', acc: '#60a5fa' },
        { key: 'br', x: padX + qW + 18, y: topY + qH + 18, code: 'T', title: 'THREATS', acc: '#fb923c' },
      ];
      return (
        <g>
          {boxes.map((bx) => {
            const qItems = items.filter((it, idx) => (it.quadrant || (['tl', 'tr', 'bl', 'br'][idx % 4])) === bx.key);
            return (
              <g key={bx.key} filter={`url(#shadow-${data.id})`}>
                <rect x={bx.x} y={bx.y} width={qW} height={qH} rx={16} fill={pal.surface} stroke={bx.acc} strokeOpacity={0.35} strokeWidth={1.4} />
                <rect x={bx.x + 14} y={bx.y + 12} width={26} height={26} rx={8} fill={bx.acc} opacity={0.2} />
                <text x={bx.x + 27} y={bx.y + 30} textAnchor="middle" fontSize="14" fontWeight="800" fill={bx.acc}>{bx.code}</text>
                <text x={bx.x + 48} y={bx.y + 29} fontSize="11.5" fontWeight="750" fill={bx.acc} letterSpacing="0.08em">{bx.title}</text>
                {qItems.slice(0, 3).map((it, idx) => (
                  <g key={it.id}>
                    <circle cx={bx.x + 22} cy={bx.y + 58 + idx * 36} r={3.5} fill={bx.acc} />
                    <text x={bx.x + 34} y={bx.y + 62 + idx * 36} fontSize="12.2" fontWeight="650" fill={pal.ink}>
                      {wrapText(it.label, 34, 1)[0]}
                    </text>
                    {it.detail ? (
                      <text x={bx.x + 34} y={bx.y + 76 + idx * 36} fontSize="10" fill={pal.muted}>
                        {wrapText(it.detail, 40, 1)[0]}
                      </text>
                    ) : null}
                  </g>
                ))}
              </g>
            );
          })}
        </g>
      );
    }

    // 0c. ROADMAP SWIMLANES (Now / Next / Later)
    if (data.type === 'roadmap') {
      const lanes = ['Now', 'Next', 'Later'];
      const laneW = (innerW - 28) / 3;
      return (
        <g>
          {lanes.map((lane, li) => {
            const lx = padX + li * (laneW + 14);
            const acc = pal.accents[li % pal.accents.length];
            const laneItems = items.filter((it, idx) => {
              if (it.group) return it.group.toLowerCase().startsWith(lane.toLowerCase().slice(0, 3));
              return idx % 3 === li;
            });
            return (
              <g key={lane}>
                <rect x={lx} y={topY} width={laneW} height={innerH} rx={16} fill={pal.surface} stroke={pal.border} />
                <rect x={lx} y={topY} width={laneW} height={38} rx={16} fill={acc} opacity={0.18} />
                <text x={lx + 16} y={topY + 24} fontSize="12.5" fontWeight="750" fill={acc} letterSpacing="0.06em">{lane.toUpperCase()}</text>
                {laneItems.slice(0, 4).map((it, idx) => {
                  const cy = topY + 52 + idx * 66;
                  const pct = Math.min(1, Math.max(0.08, Number(it.value ?? (li === 0 ? 85 : li === 1 ? 50 : 20)) / 100));
                  return (
                    <g key={it.id} filter={`url(#shadow-${data.id})`}>
                      <rect x={lx + 12} y={cy} width={laneW - 24} height={54} rx={11} fill={pal.bg} stroke={pal.border} />
                      <text x={lx + 24} y={cy + 21} fontSize="12" fontWeight="650" fill={pal.ink}>{wrapText(it.label, 24, 1)[0]}</text>
                      {it.detail ? <text x={lx + 24} y={cy + 36} fontSize="9.8" fill={pal.muted}>{wrapText(it.detail, 29, 1)[0]}</text> : null}
                      <rect x={lx + 24} y={cy + 43} width={laneW - 48} height={4} rx={2} fill={pal.surface} />
                      <rect x={lx + 24} y={cy + 43} width={(laneW - 48) * pct} height={4} rx={2} fill={acc} />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      );
    }

    // 0d. CHEVRON PROCESS STEPS
    if (data.type === 'process_chevron') {
      const n = Math.min(6, items.length);
      const cw = (innerW - (n - 1) * 8) / n;
      const cy = topY + innerH / 2 - 58;
      const ch = 116;
      const notch = 16;
      return (
        <g>
          {items.slice(0, n).map((it, i) => {
            const x = padX + i * (cw + 8);
            const acc = pal.accents[i % pal.accents.length];
            const pts =
              i === 0
                ? `${x},${cy} ${x + cw - notch},${cy} ${x + cw},${cy + ch / 2} ${x + cw - notch},${cy + ch} ${x},${cy + ch}`
                : `${x},${cy} ${x + cw - notch},${cy} ${x + cw},${cy + ch / 2} ${x + cw - notch},${cy + ch} ${x},${cy + ch} ${x + notch},${cy + ch / 2}`;
            return (
              <g key={it.id} filter={`url(#shadow-${data.id})`}>
                <polygon points={pts} fill={acc} opacity={0.86} />
                <text x={x + cw / 2 + (i > 0 ? 4 : 0)} y={cy + 32} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={data.palette === 'light' || data.palette === 'pastel' ? '#fff' : '#121216'} opacity="0.72">
                  STEP 0{i + 1}
                </text>
                {wrapText(it.label, Math.max(9, Math.floor(cw / 10.5)), 2).map((ln, li) => (
                  <text key={li} x={x + cw / 2 + (i > 0 ? 4 : 0)} y={cy + 58 + li * 16} textAnchor="middle" fontSize="12.5" fontWeight="750" fill={data.palette === 'light' || data.palette === 'pastel' ? '#fff' : '#121216'}>
                    {ln}
                  </text>
                ))}
                {it.detail ? (
                  <text x={x + cw / 2 + (i > 0 ? 4 : 0)} y={cy + 96} textAnchor="middle" fontSize="9.8" fill={data.palette === 'light' || data.palette === 'pastel' ? '#fff' : '#121216'} opacity="0.82">
                    {wrapText(it.detail, 14, 1)[0]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );
    }

    // 0e. VENN OVERLAP (2 or 3 circles)
    if (data.type === 'venn') {
      const shown = items.slice(0, 3);
      const cx = W / 2;
      const cy = topY + innerH / 2 + 6;
      const r = 108;
      const centers =
        shown.length === 2
          ? [{ x: cx - 64, y: cy }, { x: cx + 64, y: cy }]
          : [{ x: cx, y: cy - 52 }, { x: cx - 72, y: cy + 44 }, { x: cx + 72, y: cy + 44 }];
      return (
        <g>
          {shown.map((it, i) => {
            const c = centers[i];
            const acc = pal.accents[i % pal.accents.length];
            const lx = c.x + (i === 0 ? 0 : i === 1 ? -40 : 40);
            const ly = c.y + (shown.length === 3 && i === 0 ? -42 : 16);
            return (
              <g key={it.id}>
                <circle cx={c.x} cy={c.y} r={r} fill={acc} fillOpacity={0.28} stroke={acc} strokeWidth={2.2} />
                <text x={lx} y={ly} textAnchor="middle" fontSize="13.5" fontWeight="750" fill={pal.ink}>{wrapText(it.label, 15, 1)[0]}</text>
                {it.detail ? <text x={lx} y={ly + 16} textAnchor="middle" fontSize="10.5" fill={pal.muted}>{wrapText(it.detail, 18, 1)[0]}</text> : null}
              </g>
            );
          })}
          <circle cx={cx} cy={cy + (shown.length === 3 ? 12 : 0)} r={22} fill={pal.bg} fillOpacity={0.78} stroke={pal.accents[0]} strokeWidth={1.5} />
          <text x={cx} y={cy + (shown.length === 3 ? 16 : 4)} textAnchor="middle" fontSize="10" fontWeight="750" fill={pal.accents[0]}>FIT</text>
        </g>
      );
    }

    // 0f. RADAR / SPIDER CHART
    if (data.type === 'radar') {
      const cx = W / 2;
      const cy = topY + innerH / 2 + 6;
      const R = Math.min(innerW, innerH) * 0.37;
      const n = Math.max(3, items.length);
      const polyFor = (frac: number) =>
        items
          .map((_, i) => {
            const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
            return `${cx + Math.cos(ang) * R * frac},${cy + Math.sin(ang) * R * frac}`;
          })
          .join(' ');
      const dataPts = items.map((it, i) => {
        const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
        const frac = Math.min(1, Math.max(0.08, Number(it.value || 50) / maxVal));
        return { x: cx + Math.cos(ang) * R * frac, y: cy + Math.sin(ang) * R * frac, ang, it };
      });
      return (
        <g>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <polygon key={f} points={polyFor(f)} fill="none" stroke={pal.border} strokeWidth={1} strokeDasharray={f < 1 ? '3 3' : undefined} />
          ))}
          {dataPts.map((p, i) => (
            <g key={i}>
              <line x1={cx} y1={cy} x2={cx + Math.cos(p.ang) * R} y2={cy + Math.sin(p.ang) * R} stroke={pal.border} />
              <text
                x={cx + Math.cos(p.ang) * (R + 28)}
                y={cy + Math.sin(p.ang) * (R + 22)}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="650"
                fill={pal.ink}
              >
                {wrapText(p.it.label, 14, 1)[0]} ({p.it.value ?? 50}{data.unit || ''})
              </text>
            </g>
          ))}
          <polygon points={dataPts.map((p) => `${p.x},${p.y}`).join(' ')} fill={pal.accents[0]} fillOpacity={0.28} stroke={pal.accents[0]} strokeWidth={2.5} />
          {dataPts.map((p, i) => (
            <circle key={`d-${i}`} cx={p.x} cy={p.y} r={5} fill={pal.bg} stroke={pal.accents[0]} strokeWidth={2.5} />
          ))}
        </g>
      );
    }

    // 0g. SCORECARD (Target attainment bars + deltas)
    if (data.type === 'scorecard') {
      const rowH = 54;
      return (
        <g>
          {items.map((it, i) => {
            const y = topY + 8 + i * rowH;
            const acc = pal.accents[i % pal.accents.length];
            const pct = Math.min(1, Math.max(0.06, Number(it.value || 50) / Math.max(100, maxVal)));
            return (
              <g key={it.id}>
                <rect x={padX} y={y} width={innerW} height={44} rx={12} fill={pal.surface} stroke={pal.border} />
                <text x={padX + 18} y={y + 20} fontSize="12.8" fontWeight="700" fill={pal.ink}>{wrapText(it.label, 28, 1)[0]}</text>
                {it.detail ? <text x={padX + 18} y={y + 35} fontSize="10" fill={pal.muted}>{wrapText(it.detail, 34, 1)[0]}</text> : null}
                <rect x={padX + 260} y={y + 16} width={innerW - 380} height={12} rx={6} fill={pal.bg} />
                <rect x={padX + 260} y={y + 16} width={(innerW - 380) * pct} height={12} rx={6} fill={acc} />
                <text x={W - padX - 66} y={y + 27} textAnchor="end" fontSize="13.5" fontWeight="750" fill={acc}>
                  {it.value ?? 0}{data.unit || ''}
                </text>
                {it.delta ? (
                  <text x={W - padX - 16} y={y + 26} textAnchor="end" fontSize="10.8" fontWeight="700" fill={it.delta.startsWith('-') ? '#f87171' : '#4cc38a'}>
                    {it.delta}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );
    }

    // 1. FLOWCHART
    if (data.type === 'flowchart') {
      const cols = Math.min(items.length, 4);
      const rows = Math.ceil(items.length / cols);
      const gapX = 28;
      const gapY = 38;
      const cardW = (innerW - gapX * (cols - 1)) / cols;
      const cardH = Math.min(120, (innerH - gapY * (rows - 1)) / rows);
      const startY = topY + (innerH - (rows * cardH + (rows - 1) * gapY)) / 2;

      const coords = items.map((_, i) => {
        const r = Math.floor(i / cols);
        const c = r % 2 === 0 ? i % cols : cols - 1 - (i % cols); // serpentine flow!
        return {
          x: padX + c * (cardW + gapX),
          y: startY + r * (cardH + gapY),
          r,
          c,
        };
      });

      return (
        <g>
          <defs>
            <marker id={`flow-arr-${data.id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 1 1 L 9 5 L 1 9 z" fill={pal.accents[0]} />
            </marker>
          </defs>
          {coords.map((pt, i) => {
            if (i === coords.length - 1) return null;
            const nx = coords[i + 1];
            let d = '';
            if (pt.r === nx.r) {
              const forward = nx.x > pt.x;
              const x1 = forward ? pt.x + cardW : pt.x;
              const x2 = forward ? nx.x : nx.x + cardW;
              const y = pt.y + cardH / 2;
              d = `M ${x1} ${y} L ${x2} ${y}`;
            } else {
              const x = pt.x + cardW / 2;
              d = `M ${x} ${pt.y + cardH} L ${x} ${nx.y}`;
            }
            return <path key={i} d={d} stroke={pal.accents[0]} strokeWidth="2.2" fill="none" opacity="0.7" markerEnd={`url(#flow-arr-${data.id})`} />;
          })}
          {items.map((it, i) => {
            const pt = coords[i];
            const acc = pal.accents[i % pal.accents.length];
            const titleLines = wrapText(it.label, Math.max(12, Math.floor(cardW / 9.2)), 2);
            const detLines = wrapText(it.detail || '', Math.max(16, Math.floor(cardW / 7)), 2);
            return (
              <g key={it.id} filter={`url(#shadow-${data.id})`} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <rect
                  x={pt.x}
                  y={pt.y}
                  width={cardW}
                  height={cardH}
                  rx={14}
                  fill={pal.surface}
                  stroke={hoverIdx === i ? acc : pal.border}
                  strokeWidth={hoverIdx === i ? 2 : 1.2}
                />
                <rect x={pt.x} y={pt.y} width={cardW} height={4.5} rx={2.2} fill={acc} opacity={0.95} />
                <circle cx={pt.x + 22} cy={pt.y + 25} r={11} fill={acc} opacity={0.18} />
                {it.icon ? (
                  renderGlyph(it.icon, pt.x + 22, pt.y + 25, acc)
                ) : (
                  <text x={pt.x + 22} y={pt.y + 29} textAnchor="middle" fontSize="11" fontWeight="700" fill={acc}>
                    {i + 1}
                  </text>
                )}
                {titleLines.map((ln, li) => (
                  <text key={li} x={pt.x + 36} y={pt.y + 28 + li * 16} fontSize="13.5" fontWeight="650" fill={pal.ink}>
                    {ln}
                  </text>
                ))}
                {detLines.map((ln, li) => (
                  <text key={li} x={pt.x + 14} y={pt.y + (titleLines.length > 1 ? 66 : 56) + li * 14} fontSize="11" fill={pal.muted}>
                    {ln}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
      );
    }

    // 2. TIMELINE
    if (data.type === 'timeline') {
      const cy = topY + innerH / 2;
      const step = items.length > 1 ? (innerW - 100) / (items.length - 1) : 0;
      return (
        <g>
          <line x1={padX + 20} y1={cy} x2={W - padX - 20} y2={cy} stroke={pal.accents[0]} strokeWidth="3" strokeLinecap="round" opacity="0.45" />
          {items.map((it, i) => {
            const cx = padX + 50 + (items.length > 1 ? i * step : innerW / 2 - 50);
            const up = i % 2 === 0;
            const acc = pal.accents[i % pal.accents.length];
            const cardW = Math.min(148, Math.max(108, step - 12));
            const cardH = 92;
            const cardY = up ? cy - cardH - 28 : cy + 28;
            const tLines = wrapText(it.label, 16, 2);
            const dLines = wrapText(it.detail || '', 21, 2);
            return (
              <g key={it.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <line x1={cx} y1={cy} x2={cx} y2={up ? cardY + cardH : cardY} stroke={acc} strokeWidth="2" strokeDasharray="3 3" />
                <circle cx={cx} cy={cy} r={hoverIdx === i ? 12 : 10} fill={pal.bg} stroke={acc} strokeWidth="3" />
                <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={acc}>
                  {i + 1}
                </text>
                <rect x={cx - cardW / 2} y={cardY} width={cardW} height={cardH} rx={12} fill={pal.surface} stroke={hoverIdx === i ? acc : pal.border} strokeWidth={1.3} />
                {tLines.map((ln, li) => (
                  <text key={li} x={cx} y={cardY + 24 + li * 15} textAnchor="middle" fontSize="12.5" fontWeight="650" fill={pal.ink}>
                    {ln}
                  </text>
                ))}
                {dLines.map((ln, li) => (
                  <text key={li} x={cx} y={cardY + (tLines.length > 1 ? 56 : 48) + li * 13} textAnchor="middle" fontSize="10.5" fill={pal.muted}>
                    {ln}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
      );
    }

    // 3. MINDMAP
    if (data.type === 'mindmap') {
      const cx = W / 2;
      const cy = topY + innerH / 2;
      const rx = innerW * 0.36;
      const ry = innerH * 0.38;
      return (
        <g>
          {items.map((it, i) => {
            const angle = (i / items.length) * Math.PI * 2 - Math.PI / 2;
            const nx = cx + Math.cos(angle) * rx;
            const ny = cy + Math.sin(angle) * ry;
            const acc = pal.accents[i % pal.accents.length];
            const c1x = cx + Math.cos(angle) * (rx * 0.42);
            const c1y = cy;
            const c2x = nx - Math.cos(angle) * 40;
            const c2y = ny;
            const boxW = 148;
            const boxH = 56;
            const tLines = wrapText(it.label, 18, 1);
            const dLines = wrapText(it.detail || '', 24, 1);
            return (
              <g key={it.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <path d={`M ${cx} ${cy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${nx} ${ny}`} fill="none" stroke={acc} strokeWidth="2.4" opacity="0.7" />
                <rect x={nx - boxW / 2} y={ny - boxH / 2} width={boxW} height={boxH} rx={14} fill={pal.surface} stroke={hoverIdx === i ? acc : pal.border} strokeWidth={1.6} />
                <circle cx={nx - boxW / 2 + 12} cy={ny} r={4} fill={acc} />
                <text x={nx + 4} y={ny - (dLines.length ? 4 : -4)} textAnchor="middle" fontSize="12.5" fontWeight="650" fill={pal.ink}>
                  {tLines[0] || it.label}
                </text>
                {dLines[0] ? (
                  <text x={nx + 4} y={ny + 14} textAnchor="middle" fontSize="10" fill={pal.muted}>
                    {dLines[0]}
                  </text>
                ) : null}
              </g>
            );
          })}
          {/* Center core node */}
          <rect x={cx - 86} y={cy - 34} width={172} height={68} rx={34} fill={pal.accents[0]} />
          <text x={cx} y={cy + 5} textAnchor="middle" fontSize="14.5" fontWeight="750" fill={data.palette === 'light' ? '#fff' : '#14110b'}>
            {wrapText(data.title, 18, 1)[0]}
          </text>
        </g>
      );
    }

    // 4. COMPARISON (Two columns)
    if (data.type === 'comparison') {
      const groups = Array.from(new Set(items.map((it) => it.group || 'Option A')));
      const leftName = groups[0] || 'Option A';
      const rightName = groups[1] || 'Option B';
      const leftItems = items.filter((it, idx) => (it.group ? it.group === leftName : idx % 2 === 0));
      const rightItems = items.filter((it, idx) => (it.group ? it.group !== leftName : idx % 2 === 1));
      const colW = (innerW - 28) / 2;

      const drawCol = (title: string, colItems: VisualItem[], x: number, acc: string) => (
        <g>
          <rect x={x} y={topY} width={colW} height={innerH} rx={16} fill={pal.surface} stroke={pal.border} />
          <rect x={x} y={topY} width={colW} height={42} rx={16} fill={acc} opacity={0.18} />
          <text x={x + 20} y={topY + 26} fontSize="14.5" fontWeight="700" fill={acc}>
            {title}
          </text>
          {colItems.map((it, idx) => {
            const iy = topY + 60 + idx * 58;
            return (
              <g key={it.id}>
                <circle cx={x + 22} cy={iy + 12} r={5} fill={acc} />
                <text x={x + 36} y={iy + 16} fontSize="13" fontWeight="650" fill={pal.ink}>
                  {it.label}
                </text>
                {it.detail ? (
                  <text x={x + 36} y={iy + 33} fontSize="11" fill={pal.muted}>
                    {wrapText(it.detail, 40, 1)[0]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );

      return (
        <g>
          {drawCol(leftName, leftItems, padX, pal.accents[0])}
          {drawCol(rightName, rightItems, padX + colW + 28, pal.accents[1])}
          <circle cx={W / 2} cy={topY + 22} r={16} fill={pal.bg} stroke={pal.border} strokeWidth={1.5} />
          <text x={W / 2} y={topY + 26} textAnchor="middle" fontSize="11" fontWeight="700" fill={pal.muted}>
            VS
          </text>
        </g>
      );
    }

    // 5. PYRAMID & 6. FUNNEL
    if (data.type === 'pyramid' || data.type === 'funnel') {
      const isFunnel = data.type === 'funnel';
      const n = items.length;
      const tierH = (innerH - (n - 1) * 8) / n;
      return (
        <g>
          {items.map((it, i) => {
            const acc = pal.accents[i % pal.accents.length];
            const ratioTop = isFunnel ? 1 - (i / n) * 0.56 : 0.34 + (i / n) * 0.66;
            const ratioBot = isFunnel ? 1 - ((i + 1) / n) * 0.56 : 0.34 + ((i + 1) / n) * 0.66;
            const maxW = 540;
            const y1 = topY + i * (tierH + 8);
            const y2 = y1 + tierH;
            const w1 = maxW * ratioTop;
            const w2 = maxW * ratioBot;
            const cx = W / 2;
            const pts = `${cx - w1 / 2},${y1} ${cx + w1 / 2},${y1} ${cx + w2 / 2},${y2} ${cx - w2 / 2},${y2}`;
            return (
              <g key={it.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <polygon points={pts} fill={acc} opacity={hoverIdx === i ? 0.95 : 0.78} rx={6} />
                <text x={cx} y={y1 + tierH / 2 - (it.detail ? 2 : -4)} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={data.palette === 'light' ? '#fff' : '#121216'}>
                  {it.label}{it.value !== undefined ? ` · ${it.value}${data.unit || ''}` : ''}
                </text>
                {it.detail ? (
                  <text x={cx} y={y1 + tierH / 2 + 14} textAnchor="middle" fontSize="10.5" fill={data.palette === 'light' ? 'rgba(255,255,255,0.9)' : 'rgba(18,18,22,0.82)'}>
                    {wrapText(it.detail, 42, 1)[0]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );
    }

    // 7. QUADRANT (2x2 Matrix)
    if (data.type === 'quadrant') {
      const qW = (innerW - 18) / 2;
      const qH = (innerH - 18) / 2;
      const boxes: Array<{ key: 'tl' | 'tr' | 'bl' | 'br'; x: number; y: number; title: string; acc: string }> = [
        { key: 'tl', x: padX, y: topY, title: 'Quick Wins', acc: pal.accents[2] },
        { key: 'tr', x: padX + qW + 18, y: topY, title: 'Major Bets', acc: pal.accents[0] },
        { key: 'bl', x: padX, y: topY + qH + 18, title: 'Fill-Ins', acc: pal.accents[1] },
        { key: 'br', x: padX + qW + 18, y: topY + qH + 18, title: 'Defer / Low', acc: pal.accents[3] },
      ];
      return (
        <g>
          {boxes.map((bx) => {
            const qItems = items.filter((it, idx) => (it.quadrant || (['tl', 'tr', 'bl', 'br'][idx % 4])) === bx.key);
            return (
              <g key={bx.key}>
                <rect x={bx.x} y={bx.y} width={qW} height={qH} rx={14} fill={pal.surface} stroke={pal.border} />
                <text x={bx.x + 16} y={bx.y + 24} fontSize="11.5" fontWeight="700" fill={bx.acc} letterSpacing="0.06em">
                  {bx.title.toUpperCase()}
                </text>
                {qItems.slice(0, 3).map((it, idx) => (
                  <g key={it.id}>
                    <rect x={bx.x + 14} y={bx.y + 38 + idx * 38} width={qW - 28} height={31} rx={8} fill={bx.acc} opacity={0.14} />
                    <text x={bx.x + 24} y={bx.y + 57 + idx * 38} fontSize="12" fontWeight="600" fill={pal.ink}>
                      {wrapText(it.label, 34, 1)[0]}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
          <text x={W / 2} y={topY - 6} textAnchor="middle" fontSize="10" fill={pal.muted}>{data.axisLabels?.top || 'HIGH IMPACT'}</text>
          <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10" fill={pal.muted}>{data.axisLabels?.bottom || 'LOW IMPACT'}</text>
        </g>
      );
    }

    // 8. CYCLE RING
    if (data.type === 'cycle') {
      const cx = W / 2;
      const cy = topY + innerH / 2;
      const r = Math.min(innerW, innerH) * 0.37;
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={pal.accents[0]} strokeWidth="4" strokeDasharray="10 8" opacity="0.4" />
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={pal.ink}>
            {wrapText(data.title, 18, 1)[0]}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10.5" fill={pal.muted}>
            Continuous Loop
          </text>
          {items.map((it, i) => {
            const ang = (i / items.length) * Math.PI * 2 - Math.PI / 2;
            const nx = cx + Math.cos(ang) * r;
            const ny = cy + Math.sin(ang) * r;
            const acc = pal.accents[i % pal.accents.length];
            return (
              <g key={it.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                <rect x={nx - 72} y={ny - 28} width={144} height={56} rx={14} fill={pal.surface} stroke={hoverIdx === i ? acc : pal.border} strokeWidth={1.8} />
                <text x={nx} y={ny - 4} textAnchor="middle" fontSize="12.5" fontWeight="650" fill={acc}>
                  {i + 1}. {wrapText(it.label, 14, 1)[0]}
                </text>
                {it.detail ? (
                  <text x={nx} y={ny + 14} textAnchor="middle" fontSize="10" fill={pal.muted}>
                    {wrapText(it.detail, 20, 1)[0]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );
    }

    // 9. BAR CHART (scales cleanly from 2 bars up to 50 rows without colliding!)
    if (data.type === 'bar') {
      const plotLeft = padX + 42;
      const plotW = W - plotLeft - padX;
      const dense = items.length > 12;
      const plotH = innerH - (dense ? 66 : 46);
      const baseY = topY + plotH;
      const hasPositive = items.some((it) => Number(it.value || 0) > 0);
      const step = plotW / Math.max(1, items.length);
      const bw = Math.min(72, Math.max(6, step * 0.68));
      return (
        <g>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gy = baseY - t * plotH;
            return (
              <g key={t}>
                <line x1={plotLeft} y1={gy} x2={W - padX} y2={gy} stroke={pal.border} strokeDasharray={t > 0 ? '4 4' : undefined} />
                <text x={plotLeft - 10} y={gy + 4} textAnchor="end" fontSize="10.5" fill={pal.muted}>
                  {formatCompactNum(Math.round(maxVal * t), data.unit)}
                </text>
              </g>
            );
          })}
          {!hasPositive ? (
            <text x={plotLeft + plotW / 2} y={topY + plotH / 2} textAnchor="middle" fontSize="12.5" fill={pal.muted}>
              No numeric values in this data — click Edit to add numbers or switch to Infographic / Full Table
            </text>
          ) : (
            items.map((it, i) => {
              const val = Number(it.value || 0);
              const h = val > 0 ? Math.max(4, (val / maxVal) * (plotH - 22)) : 2;
              const x = plotLeft + i * step + step / 2 - bw / 2;
              const cx = x + bw / 2;
              const acc = pal.accents[i % pal.accents.length];
              const lbl = wrapText(it.label, dense ? 10 : Math.max(9, Math.floor(step / 7.5)), 1)[0];
              return (
                <g key={it.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                  <rect x={x} y={baseY - h} width={bw} height={h} rx={dense ? 3 : 7} fill={acc} opacity={hoverIdx === i ? 1 : 0.88} />
                  {(!dense || hoverIdx === i || items.length <= 24) ? (
                    <text x={cx} y={baseY - h - 6} textAnchor="middle" fontSize={dense ? '8.5' : '11'} fontWeight="700" fill={pal.ink}>
                      {formatCompactNum(val, data.unit)}
                    </text>
                  ) : null}
                  {dense ? (
                    <text
                      x={cx}
                      y={baseY + 12}
                      textAnchor="end"
                      fontSize="9"
                      fill={pal.muted}
                      transform={`rotate(-35 ${cx} ${baseY + 12})`}
                    >
                      {lbl}
                    </text>
                  ) : (
                    <text x={cx} y={baseY + 20} textAnchor="middle" fontSize="10.8" fill={pal.muted}>
                      {lbl}
                    </text>
                  )}
                </g>
              );
            })
          )}
        </g>
      );
    }

    // 10. HORIZONTAL RANKED BARS
    if (data.type === 'horizontal_bar') {
      const sorted = [...items].sort((a, b) => Number(b.value || 0) - Number(a.value || 0));
      const rowH = Math.min(44, innerH / Math.max(1, sorted.length));
      const hasPositive = sorted.some((it) => Number(it.value || 0) > 0);
      const labelW = 152;
      const barMax = innerW - labelW - 104;
      if (!hasPositive) {
        return (
          <text x={W / 2} y={topY + innerH / 2} textAnchor="middle" fontSize="12.5" fill={pal.muted}>
            No numeric values in this data — click Edit to add numbers or switch to Infographic / Flowchart
          </text>
        );
      }
      return (
        <g>
          {sorted.map((it, i) => {
            const val = Number(it.value || 0);
            const w = val > 0 ? Math.max(8, (val / maxVal) * barMax) : 2;
            const y = topY + i * rowH + 8;
            const acc = pal.accents[i % pal.accents.length];
            return (
              <g key={it.id}>
                <text x={padX + labelW - 12} y={y + 18} textAnchor="end" fontSize="12" fontWeight="600" fill={pal.ink}>
                  {wrapText(it.label, 20, 1)[0]}
                </text>
                <rect x={padX + labelW} y={y + 4} width={barMax} height={22} rx={7} fill={pal.surface} />
                <rect x={padX + labelW} y={y + 4} width={w} height={22} rx={7} fill={acc} opacity={0.9} />
                <text x={padX + labelW + barMax + 12} y={y + 19} fontSize="11.5" fontWeight="700" fill={pal.ink}>
                  {formatCompactNum(val, data.unit)}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    // 11. LINE / AREA CHART
    if (data.type === 'line') {
      const plotLeft = padX + 42;
      const plotW = W - plotLeft - padX;
      const plotH = innerH - 46;
      const baseY = topY + plotH;
      const step = items.length > 1 ? (plotW - 44) / (items.length - 1) : 0;
      const pts = items.map((it, i) => ({
        x: plotLeft + 22 + i * step,
        y: baseY - (Number(it.value || 0) / maxVal) * (plotH - 22),
        it,
      }));
      const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const areaD = `${lineD} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`;
      const acc = pal.accents[0];
      return (
        <g>
          <defs>
            <linearGradient id={`area-${data.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={acc} stopOpacity="0.38" />
              <stop offset="100%" stopColor={acc} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={plotLeft} y1={baseY - t * plotH} x2={W - padX} y2={baseY - t * plotH} stroke={pal.border} strokeDasharray={t > 0 ? '4 4' : undefined} />
              <text x={plotLeft - 10} y={baseY - t * plotH + 4} textAnchor="end" fontSize="10.5" fill={pal.muted}>
                {formatCompactNum(Math.round(maxVal * t), data.unit)}
              </text>
            </g>
          ))}
          <path d={areaD} fill={`url(#area-${data.id})`} />
          <path d={lineD} fill="none" stroke={acc} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
          {pts.map((p) => (
            <g key={p.it.id}>
              <circle cx={p.x} cy={p.y} r={6} fill={pal.bg} stroke={acc} strokeWidth="3" />
              <text x={p.x} y={p.y - 12} textAnchor="middle" fontSize="11" fontWeight="700" fill={pal.ink}>
                {formatCompactNum(Number(p.it.value ?? 0), data.unit)}
              </text>
              <text x={p.x} y={baseY + 20} textAnchor="middle" fontSize="10.8" fill={pal.muted}>
                {wrapText(p.it.label, 12, 1)[0]}
              </text>
            </g>
          ))}
        </g>
      );
    }

    // 12. DONUT CHART
    if (data.type === 'donut') {
      const hasPositive = items.some((it) => Number(it.value || 0) > 0);
      if (!hasPositive) {
        return (
          <text x={W / 2} y={topY + innerH / 2} textAnchor="middle" fontSize="12.5" fill={pal.muted}>
            No numeric values in this data — click Edit to add numbers or switch to Infographic / Flowchart
          </text>
        );
      }
      const total = Math.max(1, items.reduce((s, it) => s + Math.max(0, Number(it.value || 0)), 0));
      const cx = 235;
      const cy = topY + innerH / 2;
      const r = 104;
      const circ = 2 * Math.PI * r;
      let offset = 0;
      return (
        <g>
          {items.map((it, i) => {
            const v = Math.max(0, Number(it.value || 0));
            const frac = v / total;
            const seg = frac * circ;
            const dash = `${seg} ${circ - seg}`;
            const curOffset = -offset;
            offset += seg;
            const acc = pal.accents[i % pal.accents.length];
            const ly = topY + 24 + i * 32;
            return (
              <g key={it.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={acc}
                  strokeWidth={hoverIdx === i ? 34 : 28}
                  strokeDasharray={dash}
                  strokeDashoffset={curOffset}
                  transform={`rotate(-90 ${cx} ${cy})`}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
                <rect x={425} y={ly} width={14} height={14} rx={4} fill={acc} />
                <text x={448} y={ly + 11.5} fontSize="12.5" fontWeight="600" fill={pal.ink}>
                  {wrapText(it.label, 20, 1)[0]}
                </text>
                <text x={W - 40} y={ly + 11.5} textAnchor="end" fontSize="12" fontWeight="700" fill={acc}>
                  {Math.round(frac * 100)}% ({formatCompactNum(v, data.unit)})
                </text>
              </g>
            );
          })}
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize="22" fontWeight="750" fill={pal.ink}>
            {formatCompactNum(Math.round(total), data.unit)}
          </text>
          <text x={cx} y={cy + 16} textAnchor="middle" fontSize="11" fill={pal.muted}>
            Total
          </text>
        </g>
      );
    }

    // 13. KPI GRID
    const cols = Math.min(3, Math.max(2, items.length));
    const cardW = (innerW - (cols - 1) * 18) / cols;
    const cardH = 104;
    return (
      <g>
        {items.map((it, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = padX + c * (cardW + 18);
          const y = topY + r * (cardH + 18);
          const acc = pal.accents[i % pal.accents.length];
          return (
            <g key={it.id}>
              <rect x={x} y={y} width={cardW} height={cardH} rx={14} fill={pal.surface} stroke={pal.border} />
              <rect x={x} y={y} width={5} height={cardH} rx={2.5} fill={acc} />
              <text x={x + 20} y={y + 28} fontSize="11.5" fontWeight="600" fill={pal.muted}>
                {wrapText(it.label, 26, 1)[0]}
              </text>
              <text x={x + 20} y={y + 66} fontSize="28" fontWeight="750" fill={pal.ink}>
                {it.value !== undefined ? `${it.value}${data.unit || ''}` : it.delta || '—'}
              </text>
              {it.delta && it.value !== undefined ? (
                <text x={x + cardW - 16} y={y + 64} textAnchor="end" fontSize="12" fontWeight="700" fill={acc}>
                  {it.delta}
                </text>
              ) : null}
              {it.detail ? (
                <text x={x + 20} y={y + 88} fontSize="10.5" fill={pal.muted}>
                  {wrapText(it.detail, 30, 1)[0]}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <div className={`my-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden ${compact ? '' : 'max-w-[860px]'}`}>
      {/* Studio Toolbar */}
      <div className="print-hide px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-secondary)]">
            <OntSelect
              value={data.type}
              disabled={!onChange}
              searchable
              searchPlaceholder="Search layouts…"
              menuWidth={210}
              icon={<LayoutGrid className="w-3.5 h-3.5 text-[var(--accent)]" />}
              onChange={(val) => update({ type: val as VisualType })}
              options={VISUAL_TYPE_OPTIONS.map((o) => ({
                value: o.id,
                label: o.label,
                group: o.group,
              }))}
            />
          </div>
          {onChange ? (
            <OntSelect
              value=""
              placeholder="Presets"
              menuWidth={230}
              icon={<Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
              onChange={(pid) => {
                const found = VISUAL_PRESETS.find((p) => p.id === pid);
                if (found) update(found.apply());
              }}
              options={VISUAL_PRESETS.map((p) => ({
                value: p.id,
                label: p.label,
              }))}
            />
          ) : null}
          {onChange ? (
            <div className="inline-flex items-center gap-1 pl-1">
              <Palette className="w-3 h-3 text-[var(--ink-muted)]" />
              {(Object.keys(PALETTES) as VisualPalette[]).map((pk) => (
                <button
                  key={pk}
                  type="button"
                  title={`Palette: ${PALETTES[pk].label}`}
                  onClick={() => update({ palette: pk })}
                  className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                    data.palette === pk ? 'ring-2 ring-[var(--accent)] scale-110' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: PALETTES[pk].accents[0] }}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          {onChange ? (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                editing ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <Edit3 className="w-3 h-3" /> Edit
            </button>
          ) : null}
          <button type="button" onClick={handleDownloadSvg} title="Download editable vector SVG" className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer">
            <Download className="w-3 h-3" /> SVG
          </button>
          <button type="button" onClick={handleDownloadPng} title="Download crisp 2× PNG image" className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer">
            <ImageIcon className="w-3 h-3" /> PNG
          </button>
          <button type="button" onClick={handleCopySvg} title="Copy raw SVG XML" className="p-1 rounded-md border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer">
            {copied ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
          </button>
          {onConvertToCanvas ? (
            <button
              type="button"
              onClick={() => onConvertToCanvas(data)}
              title="Convert this visual into editable Free Write vector shapes & arrows"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--border-strong)] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 cursor-pointer"
            >
              <PenTool className="w-3 h-3" /> Shapes
            </button>
          ) : null}
          {onInsertIntoPage ? (
            <button
              type="button"
              onClick={triggerInsert}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] btn-primary cursor-pointer"
            >
              {inserted ? <Check className="w-3 h-3" /> : <FilePlus2 className="w-3 h-3" />}
              {inserted ? 'Inserted' : 'Insert'}
            </button>
          ) : null}
          {onRemove ? (
            <button type="button" onClick={onRemove} title="Delete visual" className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer">
              <Trash2 className="w-3 h-3" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Quick Layout Morph Pill Strip (Napkin-style instant visual switch) */}
      {onChange && !compact ? (
        <div className="print-hide px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 flex items-center gap-1 overflow-x-auto">
          {(['infographic', 'data_table', 'flowchart', 'process_chevron', 'roadmap', 'timeline', 'mindmap', 'swot', 'venn', 'funnel', 'radar', 'scorecard', 'bar', 'horizontal_bar', 'line', 'donut', 'kpi_grid'] as VisualType[]).map((vt) => (
            <button
              key={vt}
              type="button"
              onClick={() => update({ type: vt })}
              className={`px-2 py-0.5 rounded-full text-[10.5px] whitespace-nowrap cursor-pointer border transition-colors ${
                data.type === vt
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {vt === 'kpi_grid' ? 'KPI' : vt === 'data_table' ? 'full table' : vt.replace('_', ' ')}
            </button>
          ))}
        </div>
      ) : null}

      {/* Full Data Table View (shows ALL rows & ALL columns with zero truncation) OR Crisp Vector SVG */}
      {data.type === 'data_table' ? (
        <div className="w-full p-4" style={{ backgroundColor: pal.bg }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <div className="text-[17px] font-bold" style={{ color: pal.ink }}>{data.title}</div>
              <div className="text-[11.5px]" style={{ color: pal.muted }}>
                {fullRows.length} row{fullRows.length === 1 ? '' : 's'} × {fullHeaders.length} column{fullHeaders.length === 1 ? '' : 's'}
                {data.subtitle && !data.subtitle.includes('rows ×') ? ` · ${data.subtitle}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="print-hide inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] border cursor-pointer"
              style={{ borderColor: pal.border, color: pal.ink, backgroundColor: pal.surface }}
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
          <div className="overflow-auto max-h-[520px] rounded-xl border" style={{ borderColor: pal.border }}>
            <table className="w-full border-collapse text-[12px]">
              <thead className="sticky top-0 z-10">
                <tr style={{ backgroundColor: pal.surface, borderBottom: `2px solid ${pal.accents[0]}` }}>
                  {fullHeaders.map((h, hi) => (
                    <th key={hi} className="px-3 py-2 text-left font-mono-ui text-[10.5px] uppercase tracking-wider whitespace-nowrap" style={{ color: pal.accents[0] }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fullRows.map((row, ri) => (
                  <tr key={ri} style={{ backgroundColor: ri % 2 === 1 ? pal.surface : 'transparent', borderBottom: `1px solid ${pal.border}` }}>
                    {fullHeaders.map((_, ci) => (
                      <td key={ci} className="px-3 py-2 whitespace-nowrap" style={{ color: ci === 0 ? pal.ink : pal.muted, fontWeight: ci === 0 ? 600 : 400 }}>
                        {row[ci] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div className="w-full overflow-x-auto" style={{ backgroundColor: pal.bg }}>
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block font-sans">
          <defs>
            <filter id={`shadow-${data.id}`} x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000000" floodOpacity={data.palette === 'light' ? '0.09' : '0.32'} />
            </filter>
            <linearGradient id={`grad-hero-${data.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.surface} />
              <stop offset="100%" stopColor={pal.accents[0]} stopOpacity="0.16" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width={W} height={H} fill={pal.bg} />
          <rect x="40" y="18" width="28" height="3.5" rx="2" fill={pal.accents[0]} />
          <text x="40" y="42" fontSize="20" fontWeight="780" fill={pal.ink}>
            {escapeXml(data.title)}
          </text>
          {data.subtitle ? (
            <text x="40" y="63" fontSize="12.5" fill={pal.muted}>
              {escapeXml(data.subtitle)}
            </text>
          ) : null}
          {renderGraphic()}
        </svg>
      </div>
      )}

      {/* Expandable Full Source Data Drawer when chart originated from a multi-column / large table */}
      {data.type !== 'data_table' && data.tableData && data.tableData.rows.length > 0 ? (
        <div className="print-hide border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60">
          <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span>
              Source table preserved: <strong>{data.tableData.rows.length} rows × {data.tableData.headers.length} columns</strong>
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleDownloadCsv} className="text-[11px] hover:text-[var(--ink)] cursor-pointer">
                CSV
              </button>
              <button
                type="button"
                onClick={() => setShowSourceTable((v) => !v)}
                className="text-[11px] text-[var(--accent)] font-medium hover:underline cursor-pointer"
              >
                {showSourceTable ? 'Hide table' : 'View all rows'}
              </button>
            </div>
          </div>
          {showSourceTable ? (
            <div className="px-3 pb-3 overflow-auto max-h-[260px]">
              <table className="w-full border-collapse text-[11px] rounded-lg overflow-hidden border border-[var(--border-subtle)]">
                <thead className="sticky top-0 bg-[var(--bg-elevated)]">
                  <tr>
                    {data.tableData.headers.map((h, hi) => (
                      <th key={hi} className="px-2 py-1.5 text-left font-mono-ui text-[10px] uppercase text-[var(--accent)] border-b border-[var(--border-subtle)] whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.tableData.rows.map((row, ri) => (
                    <tr key={ri} className={ri % 2 === 1 ? 'bg-[var(--bg-surface)]/70' : ''}>
                      {data.tableData!.headers.map((_, ci) => (
                        <td key={ci} className="px-2 py-1 border-b border-[var(--border-subtle)] text-[var(--ink-secondary)] whitespace-nowrap">
                          {row[ci] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* In-Place Refine Bar (instant sort/top-N/layout/palette + full AI natural-language edits) */}
      {onChange ? (
        <div className="print-hide px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <input
              type="text"
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runRefine();
                }
              }}
              placeholder="Refine in place… (e.g. sort descending, top 5, group by dept, switch to horizontal bar)"
              className="flex-1 input-field rounded-lg px-2.5 py-1 text-[11.5px] min-w-0"
            />
            <button
              type="button"
              disabled={refining || !refineText.trim()}
              onClick={() => runRefine()}
              className="px-2.5 py-1 rounded-lg text-[11px] btn-primary cursor-pointer disabled:opacity-45 shrink-0 inline-flex items-center gap-1"
            >
              {refining ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Refine
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {['Sort descending', 'Top 5', 'Full table', 'Show all rows'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={refining}
                  onClick={() => runRefine(chip)}
                  className="px-1.5 py-0.5 rounded-full text-[10px] border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/50 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
            {refineMsg ? (
              <span className={`text-[10.5px] font-medium ${refineMsg.kind === 'err' ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                {refineMsg.text}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Bottom Action Bar so Insert & Edit as Shapes are always unmistakable right beneath the prepared chart */}
      {(onInsertIntoPage || onConvertToCanvas) ? (
        <div className="print-hide px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--ink-muted)] truncate">
            {fullRows.length} {data.tableData ? 'rows preserved' : 'items'} · ready to edit or insert
          </span>
          <div className="flex items-center gap-1.5">
            {onConvertToCanvas ? (
              <button
                type="button"
                onClick={() => onConvertToCanvas(data)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                title="Drop editable Free Write vector shapes & arrows onto your canvas"
              >
                <PenTool className="w-3.5 h-3.5 text-[var(--accent)]" />
                Edit as Shapes
              </button>
            ) : null}
            {onInsertIntoPage ? (
              <button
                type="button"
                onClick={triggerInsert}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] cursor-pointer transition-colors ${
                  inserted
                    ? 'bg-emerald-500/20 border border-emerald-500/40 text-[var(--success)] font-semibold'
                    : 'btn-primary'
                }`}
              >
                {inserted ? <Check className="w-3.5 h-3.5" /> : <FilePlus2 className="w-3.5 h-3.5" />}
                {inserted ? 'Inserted into Page!' : 'Insert into Page'}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Inline Data Editor */}
      {editing && onChange ? (
        <div className="print-hide p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 flex flex-col gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={data.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder="Title"
              className="input-field rounded-lg px-2.5 py-1 text-[12px]"
            />
            <input
              type="text"
              value={data.subtitle || ''}
              onChange={(e) => update({ subtitle: e.target.value })}
              placeholder="Subtitle / takeaway"
              className="input-field rounded-lg px-2.5 py-1 text-[12px]"
            />
          </div>
          <div className="flex flex-col gap-1.5 max-h-[200px] overflow-y-auto">
            {data.items.map((it, idx) => (
              <div key={it.id} className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={it.label}
                  onChange={(e) => updateItem(idx, { label: e.target.value })}
                  placeholder="Label"
                  className="w-[140px] input-field rounded px-2 py-1 text-[11.5px]"
                />
                <input
                  type="text"
                  value={it.detail || ''}
                  onChange={(e) => updateItem(idx, { detail: e.target.value })}
                  placeholder="Detail"
                  className="flex-1 min-w-[120px] input-field rounded px-2 py-1 text-[11.5px]"
                />
                <input
                  type="number"
                  value={it.value ?? ''}
                  onChange={(e) => updateItem(idx, { value: e.target.value === '' ? undefined : Number(e.target.value) })}
                  placeholder="Val"
                  className="w-[64px] input-field rounded px-2 py-1 text-[11.5px]"
                />
                <button
                  type="button"
                  onClick={() => update({ items: data.items.filter((_, i) => i !== idx) })}
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              update({
                items: [
                  ...data.items,
                  { id: `vi_${Date.now()}`, label: `Step ${data.items.length + 1}`, detail: 'Key detail', value: 50, quadrant: 'tr' },
                ],
              })
            }
            className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[var(--border-strong)] text-[11.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Item
          </button>
        </div>
      ) : null}
    </div>
  );
}
