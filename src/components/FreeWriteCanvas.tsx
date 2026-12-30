import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MousePointer2,
  Type,
  StickyNote,
  Square,
  Circle,
  Diamond,
  Triangle,
  ArrowUpRight,
  PenTool,
  Smile,
  Image as ImageIcon,
  Undo2,
  Trash2,
  Copy,
  Shapes,
  Spline,
  Pencil,
  Check,
  Star,
  Flag,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Heart,
  Target,
  Lightbulb,
  Flame,
  Rocket,
  Lock,
  Pin,
  Bookmark,
  Compass,
  Clock,
  Eye,
  Sparkles,
  ThumbsUp,
  Server,
  Database,
  Cpu,
  Globe,
  Cloud,
  Users,
  Layers,
  Code,
  Terminal,
  Shield,
  Key,
  Search,
  Mail,
  Calendar,
  DollarSign,
  TrendingUp,
  Award,
  Wrench,
} from 'lucide-react';
import type {
  CanvasColor,
  CanvasEdge,
  CanvasNode,
  CanvasNodeType,
  CanvasPathPoint,
  CanvasStroke,
  CanvasVectorPath,
  PageCanvasData,
  PortSide,
} from '../types';
import { makeId } from '../lib/platforms';
import { HoverHint } from './HoverPreview';
import { ColorSpectrumPicker } from './ColorSpectrumPicker';

type Tool =
  | 'select'
  | 'text'
  | 'sticky'
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'arrow'
  | 'bend_arrow'
  | 'pencil'
  | 'pen';

const COLOR_STYLES: Record<
  CanvasColor,
  { label: string; stroke: string; fillBg: string; stickyBg: string; text: string }
> = {
  amber: {
    label: 'Amber',
    stroke: '#E8A84B',
    fillBg: 'rgba(232, 168, 75, 0.16)',
    stickyBg: 'rgba(232, 168, 75, 0.22)',
    text: '#F5CB84',
  },
  sky: {
    label: 'Sky',
    stroke: '#60A5FA',
    fillBg: 'rgba(96, 165, 250, 0.16)',
    stickyBg: 'rgba(96, 165, 250, 0.22)',
    text: '#93C5FD',
  },
  emerald: {
    label: 'Emerald',
    stroke: '#4CC38A',
    fillBg: 'rgba(76, 195, 138, 0.16)',
    stickyBg: 'rgba(76, 195, 138, 0.22)',
    text: '#7EE0B1',
  },
  rose: {
    label: 'Rose',
    stroke: '#F472B6',
    fillBg: 'rgba(244, 114, 182, 0.16)',
    stickyBg: 'rgba(244, 114, 182, 0.22)',
    text: '#F9A8D4',
  },
  violet: {
    label: 'Violet',
    stroke: '#A78BFA',
    fillBg: 'rgba(167, 139, 250, 0.16)',
    stickyBg: 'rgba(167, 139, 250, 0.22)',
    text: '#C4B5FD',
  },
  ink: {
    label: 'Ink',
    stroke: 'var(--ink)',
    fillBg: 'var(--bg-surface)',
    stickyBg: 'var(--bg-elevated)',
    text: 'var(--ink)',
  },
  none: {
    label: 'Clear',
    stroke: 'var(--ink-muted)',
    fillBg: 'transparent',
    stickyBg: 'transparent',
    text: 'var(--ink)',
  },
};

const COLOR_KEYS: CanvasColor[] = ['amber', 'sky', 'emerald', 'rose', 'violet', 'ink'];

function hexToRgba(hex: string, alpha: number): string {
  const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return `rgba(232,168,75,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function resolveCanvasColor(color?: CanvasColor): {
  label: string;
  stroke: string;
  fillBg: string;
  stickyBg: string;
  text: string;
} {
  if (!color) return COLOR_STYLES.amber;
  if (COLOR_STYLES[color]) return COLOR_STYLES[color];
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return {
      label: color,
      stroke: color,
      fillBg: hexToRgba(color, 0.16),
      stickyBg: hexToRgba(color, 0.24),
      text: color,
    };
  }
  return COLOR_STYLES.amber;
}

function markerIdForColor(color?: CanvasColor): string {
  const ck = color === 'none' ? 'ink' : color || 'amber';
  return `arrow-end-${ck.replace(/[^a-zA-Z0-9]/g, '')}`;
}

const VECTOR_SHAPES: Array<{ type: CanvasNodeType; label: string; preview: React.ReactNode }> = [
  {
    type: 'rect',
    label: 'Rectangle',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><rect x="3" y="4" width="26" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'pill',
    label: 'Capsule / Pill',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><rect x="2" y="5" width="28" height="14" rx="7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'ellipse',
    label: 'Circle',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><circle cx="16" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'diamond',
    label: 'Diamond',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="16,2 30,12 16,22 2,12" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'triangle',
    label: 'Triangle',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="16,2 30,22 2,22" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'parallelogram',
    label: 'Data (I/O)',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="8,4 30,4 24,20 2,20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'hexagon',
    label: 'Hexagon',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="8,3 24,3 30,12 24,21 8,21 2,12" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    type: 'cylinder',
    label: 'Database',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><ellipse cx="16" cy="6" rx="11" ry="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M5 6v12c0 2 5 3.5 11 3.5s11-1.5 11-3.5V6" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    type: 'cloud',
    label: 'Cloud',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><path d="M8 19h16a5 5 0 0 0 .5-9.97A7 7 0 0 0 11 8a5.5 5.5 0 0 0-3 11z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    type: 'star_shape',
    label: 'Star Badge',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="16,2 19.6,9 27.5,9.6 21.5,14.5 23.4,22 16,18 8.6,22 10.5,14.5 4.5,9.6 12.4,9" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    type: 'pentagon',
    label: 'Pentagon',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><polygon points="16,2 29,10 24,22 8,22 3,10" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    type: 'callout_bubble',
    label: 'Speech Bubble',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><path d="M4 4h24a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H13l-6 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    type: 'frame',
    label: 'Group Frame',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><rect x="3" y="4" width="26" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2" /></svg>,
  },
];

const VECTOR_ICONS: Array<{ name: string; label: string; Icon: React.FC<{ className?: string }> }> = [
  { name: 'star', label: 'Star', Icon: Star },
  { name: 'flag', label: 'Flag', Icon: Flag },
  { name: 'zap', label: 'Zap', Icon: Zap },
  { name: 'check', label: 'Check', Icon: CheckCircle2 },
  { name: 'alert', label: 'Alert', Icon: AlertTriangle },
  { name: 'heart', label: 'Heart', Icon: Heart },
  { name: 'target', label: 'Target', Icon: Target },
  { name: 'bulb', label: 'Idea', Icon: Lightbulb },
  { name: 'flame', label: 'Flame', Icon: Flame },
  { name: 'rocket', label: 'Rocket', Icon: Rocket },
  { name: 'lock', label: 'Lock', Icon: Lock },
  { name: 'pin', label: 'Pin', Icon: Pin },
  { name: 'bookmark', label: 'Bookmark', Icon: Bookmark },
  { name: 'compass', label: 'Compass', Icon: Compass },
  { name: 'clock', label: 'Clock', Icon: Clock },
  { name: 'eye', label: 'Eye', Icon: Eye },
  { name: 'sparkles', label: 'Sparkles', Icon: Sparkles },
  { name: 'thumbs', label: 'Like', Icon: ThumbsUp },
  { name: 'server', label: 'Server', Icon: Server },
  { name: 'database', label: 'Database', Icon: Database },
  { name: 'cpu', label: 'CPU / AI', Icon: Cpu },
  { name: 'globe', label: 'Globe', Icon: Globe },
  { name: 'cloud', label: 'Cloud', Icon: Cloud },
  { name: 'users', label: 'Users', Icon: Users },
  { name: 'layers', label: 'Layers', Icon: Layers },
  { name: 'code', label: 'Code', Icon: Code },
  { name: 'terminal', label: 'Terminal', Icon: Terminal },
  { name: 'shield', label: 'Shield', Icon: Shield },
  { name: 'key', label: 'Key', Icon: Key },
  { name: 'search', label: 'Search', Icon: Search },
  { name: 'mail', label: 'Mail', Icon: Mail },
  { name: 'calendar', label: 'Calendar', Icon: Calendar },
  { name: 'dollar', label: 'Money', Icon: DollarSign },
  { name: 'trending', label: 'Growth', Icon: TrendingUp },
  { name: 'award', label: 'Award', Icon: Award },
  { name: 'wrench', label: 'Tools', Icon: Wrench },
];

const SIDES: PortSide[] = ['top', 'right', 'bottom', 'left'];

function getPortPoint(node: CanvasNode, side: PortSide): { x: number; y: number; nx: number; ny: number } {
  switch (side) {
    case 'top':
      return { x: node.x + node.w / 2, y: node.y, nx: 0, ny: -1 };
    case 'right':
      return { x: node.x + node.w, y: node.y + node.h / 2, nx: 1, ny: 0 };
    case 'bottom':
      return { x: node.x + node.w / 2, y: node.y + node.h, nx: 0, ny: 1 };
    case 'left':
      return { x: node.x, y: node.y + node.h / 2, nx: -1, ny: 0 };
  }
}

function nearestPort(node: CanvasNode, px: number, py: number): PortSide {
  let best: PortSide = 'top';
  let bestDist = Infinity;
  for (const s of SIDES) {
    const pt = getPortPoint(node, s);
    const d = Math.hypot(pt.x - px, pt.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function pickBestSides(a: CanvasNode, b: CanvasNode): [PortSide, PortSide] {
  const dx = b.x + b.w / 2 - (a.x + a.w / 2);
  const dy = b.y + b.h / 2 - (a.y + a.h / 2);
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  }
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

function buildEdgePath(
  p1: { x: number; y: number; nx: number; ny: number },
  p2: { x: number; y: number; nx: number; ny: number },
  style: CanvasEdge['style'],
  bendX?: number,
  bendY?: number
): { d: string; midX: number; midY: number; ctrlX: number; ctrlY: number } {
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;

  if (style === 'bendable') {
    // Quadratic Bezier passing near user-dragged control handle
    const cx = bendX ?? midX;
    const cy = bendY ?? midY - 48;
    // Point on quadratic curve at t=0.5 (for label & handle)
    const onCurveX = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
    const onCurveY = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;
    return {
      d: `M ${p1.x} ${p1.y} Q ${cx} ${cy}, ${p2.x} ${p2.y}`,
      midX: onCurveX,
      midY: onCurveY,
      ctrlX: cx,
      ctrlY: cy,
    };
  }

  if (style === 'straight') {
    return { d: `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`, midX, midY, ctrlX: midX, ctrlY: midY };
  }

  if (style === 'elbow') {
    if (Math.abs(p1.nx) > 0 && Math.abs(p2.nx) > 0) {
      return {
        d: `M ${p1.x} ${p1.y} L ${midX} ${p1.y} L ${midX} ${p2.y} L ${p2.x} ${p2.y}`,
        midX,
        midY,
        ctrlX: midX,
        ctrlY: midY,
      };
    }
    if (Math.abs(p1.ny) > 0 && Math.abs(p2.ny) > 0) {
      return {
        d: `M ${p1.x} ${p1.y} L ${p1.x} ${midY} L ${p2.x} ${midY} L ${p2.x} ${p2.y}`,
        midX,
        midY,
        ctrlX: midX,
        ctrlY: midY,
      };
    }
    if (Math.abs(p1.nx) > 0) {
      return {
        d: `M ${p1.x} ${p1.y} L ${p2.x} ${p1.y} L ${p2.x} ${p2.y}`,
        midX: p2.x,
        midY: p1.y,
        ctrlX: p2.x,
        ctrlY: p1.y,
      };
    }
    return {
      d: `M ${p1.x} ${p1.y} L ${p1.x} ${p2.y} L ${p2.x} ${p2.y}`,
      midX: p1.x,
      midY: p2.y,
      ctrlX: p1.x,
      ctrlY: p2.y,
    };
  }

  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const handle = Math.min(140, Math.max(40, dist * 0.42));
  const c1x = p1.x + p1.nx * handle;
  const c1y = p1.y + p1.ny * handle;
  const c2x = p2.x + p2.nx * handle;
  const c2y = p2.y + p2.ny * handle;
  return {
    d: `M ${p1.x} ${p1.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`,
    midX,
    midY,
    ctrlX: midX,
    ctrlY: midY,
  };
}

function vectorPathToD(path: CanvasVectorPath): string {
  const pts = path.points;
  if (!pts || pts.length === 0) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const c1x = prev.outX ?? prev.x;
    const c1y = prev.outY ?? prev.y;
    const c2x = curr.inX ?? curr.x;
    const c2y = curr.inY ?? curr.y;
    if (c1x === prev.x && c1y === prev.y && c2x === curr.x && c2y === curr.y) {
      d += ` L ${curr.x} ${curr.y}`;
    } else {
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${curr.x} ${curr.y}`;
    }
  }
  if (path.closed && pts.length > 1) {
    const prev = pts[pts.length - 1];
    const curr = pts[0];
    const c1x = prev.outX ?? prev.x;
    const c1y = prev.outY ?? prev.y;
    const c2x = curr.inX ?? curr.x;
    const c2y = curr.inY ?? curr.y;
    if (c1x === prev.x && c1y === prev.y && c2x === curr.x && c2y === curr.y) {
      d += ' Z';
    } else {
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${curr.x} ${curr.y} Z`;
    }
  }
  return d;
}

function strokeToPath(points: Array<[number, number]>): string {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]} l 0.1 0.1`;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q ${points[i][0]} ${points[i][1]}, ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

interface FreeWriteCanvasProps {
  active: boolean;
  data: PageCanvasData;
  onChange: (next: PageCanvasData) => void;
  onExit: () => void;
  hiddenHeadingIds?: Set<string>;
  resolveHeadingId?: (y: number) => string | null;
  headingTops?: Record<string, number>;
}

export function FreeWriteCanvas({
  active,
  data,
  onChange,
  hiddenHeadingIds,
  resolveHeadingId,
  headingTops,
}: FreeWriteCanvasProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<Tool>('select');
  const [defaultColor, setDefaultColor] = useState<CanvasColor>('amber');
  const [pencilWidth, setPencilWidth] = useState<number>(2.5);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [shapePickerOpen, setShapePickerOpen] = useState(false);
  const [pendingShape, setPendingShape] = useState<CanvasNodeType | null>(null);
  const [pendingIcon, setPendingIcon] = useState<string | null>(null);
  const [history, setHistory] = useState<PageCanvasData[]>([]);

  const [dragNode, setDragNode] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [resizeNode, setResizeNode] = useState<{
    id: string;
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const [dragBend, setDragBend] = useState<{ edgeId: string } | null>(null);
  const [dragStroke, setDragStroke] = useState<{
    id: string;
    startX: number;
    startY: number;
    origPoints: Array<[number, number]>;
  } | null>(null);
  const [dragPath, setDragPath] = useState<{
    id: string;
    startX: number;
    startY: number;
    origPoints: CanvasPathPoint[];
  } | null>(null);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [selectedMultiIds, setSelectedMultiIds] = useState<string[]>([]);
  const marqueeRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const selectedMultiRef = useRef<string[]>([]);
  selectedMultiRef.current = selectedMultiIds;
  const multiDragSnapshotRef = useRef<{
    startX: number;
    startY: number;
    nodes: Record<string, { x: number; y: number }>;
    strokes: Record<string, Array<[number, number]>>;
    paths: Record<string, CanvasPathPoint[]>;
  } | null>(null);
  const [connecting, setConnecting] = useState<{
    fromId?: string;
    fromSide?: PortSide;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    hoverNodeId?: string;
    hoverSide?: PortSide;
    bendable?: boolean;
  } | null>(null);
  const [activeStroke, setActiveStroke] = useState<CanvasStroke | null>(null);
  const [activePenPath, setActivePenPath] = useState<CanvasVectorPath | null>(null);
  const [penCursorPt, setPenCursorPt] = useState<{ x: number; y: number } | null>(null);
  const [draggingPenHandle, setDraggingPenHandle] = useState<{
    mode: 'new' | 'anchor' | 'in' | 'out';
    pathId?: string;
    idx: number;
  } | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const headingTopsRef = useRef(headingTops);
  headingTopsRef.current = headingTops;
  const resolveHeadingIdRef = useRef(resolveHeadingId);
  resolveHeadingIdRef.current = resolveHeadingId;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const dragNodeRef = useRef(dragNode);
  dragNodeRef.current = dragNode;
  const resizeNodeRef = useRef(resizeNode);
  resizeNodeRef.current = resizeNode;
  const dragBendRef = useRef(dragBend);
  dragBendRef.current = dragBend;
  const dragStrokeRef = useRef(dragStroke);
  dragStrokeRef.current = dragStroke;
  const dragPathRef = useRef(dragPath);
  dragPathRef.current = dragPath;
  const connectingRef = useRef(connecting);
  connectingRef.current = connecting;
  const activeStrokeRef = useRef(activeStroke);
  activeStrokeRef.current = activeStroke;
  const activePenPathRef = useRef(activePenPath);
  activePenPathRef.current = activePenPath;
  const draggingPenHandleRef = useRef(draggingPenHandle);
  draggingPenHandleRef.current = draggingPenHandle;

  // Bind an item's vertical position to its enclosing heading so it moves with heading expand/collapse & text growth
  const bindHeadingAtY = (y: number): { linkedHeadingId: string | null; headingOffsetY: number | null } => {
    const fn = resolveHeadingIdRef.current;
    const hId = fn ? fn(y) : null;
    if (!hId) return { linkedHeadingId: null, headingOffsetY: null };
    const tops = headingTopsRef.current;
    const hTop = tops && tops[hId] !== undefined ? tops[hId] : undefined;
    return {
      linkedHeadingId: hId,
      headingOffsetY: hTop !== undefined ? Math.round(y - hTop) : null,
    };
  };

  const getNodeDeltaY = (n: CanvasNode): number => {
    if (!n.linkedHeadingId || n.headingOffsetY === undefined || n.headingOffsetY === null) return 0;
    const hTop = headingTops?.[n.linkedHeadingId];
    if (hTop === undefined) return 0;
    return hTop + n.headingOffsetY - n.y;
  };

  const getStrokeDeltaY = (st: CanvasStroke): number => {
    if (!st.linkedHeadingId || st.headingOffsetY === undefined || st.headingOffsetY === null || !st.points.length) return 0;
    const hTop = headingTops?.[st.linkedHeadingId];
    if (hTop === undefined) return 0;
    return hTop + st.headingOffsetY - st.points[0][1];
  };

  const getPathDeltaY = (vp: CanvasVectorPath): number => {
    if (!vp.linkedHeadingId || vp.headingOffsetY === undefined || vp.headingOffsetY === null || !vp.points.length) return 0;
    const hTop = headingTops?.[vp.linkedHeadingId];
    if (hTop === undefined) return 0;
    return hTop + vp.headingOffsetY - vp.points[0].y;
  };

  const getEdgeDeltaY = (edge: CanvasEdge): number => {
    if (edge.fromId || edge.toId) return 0; // connected edges follow node positions automatically
    if (!edge.linkedHeadingId || edge.headingOffsetY === undefined || edge.headingOffsetY === null) return 0;
    const hTop = headingTops?.[edge.linkedHeadingId];
    if (hTop === undefined) return 0;
    const anchorY = Math.min(edge.y1 || 0, edge.y2 || 0);
    return hTop + edge.headingOffsetY - anchorY;
  };

  const effectiveNode = (n: CanvasNode): CanvasNode => {
    const dy = getNodeDeltaY(n);
    return dy ? { ...n, y: n.y + dy } : n;
  };

  const effectiveNodeMap = useMemo(() => {
    const map = new Map<string, CanvasNode>();
    for (const n of data.nodes) {
      map.set(n.id, effectiveNode(n));
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.nodes, headingTops]);

  const nodeMap = effectiveNodeMap;

  const commit = (next: PageCanvasData, pushUndo = true) => {
    if (pushUndo) setHistory((prev) => [...prev.slice(-24), dataRef.current]);
    onChange(next);
  };

  const handleUndo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onChange(prev);
  };

  const getLocalCoords = (clientX: number, clientY: number) => {
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  useEffect(() => {
    if (!active) {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedPathId(null);
      setSelectedStrokeId(null);
      setEditingNodeId(null);
      setIconPickerOpen(false);
      setShapePickerOpen(false);
      setConnecting(null);
      setDragBend(null);
      setDragStroke(null);
      setDragPath(null);
      setMarquee(null);
      marqueeRef.current = null;
      setSelectedMultiIds([]);
      multiDragSnapshotRef.current = null;
      setActiveStroke(null);
      setActivePenPath(null);
      setDraggingPenHandle(null);
      setPendingIcon(null);
      setPendingShape(null);
    }
  }, [active]);

  const finishPenPath = (closed = false) => {
    const curPen = activePenPathRef.current;
    if (!curPen || curPen.points.length < 2) {
      setActivePenPath(null);
      setDraggingPenHandle(null);
      return;
    }
    const binding = bindHeadingAtY(curPen.points[0].y);
    const completed: CanvasVectorPath = {
      ...curPen,
      closed,
      ...binding,
    };
    const existingPaths = dataRef.current.paths || [];
    commit({ ...dataRef.current, paths: [...existingPaths, completed] });
    setSelectedPathId(completed.id);
    setActivePenPath(null);
    setDraggingPenHandle(null);
  };

  const undoPenPoint = () => {
    setActivePenPath((prev) => {
      if (!prev) return null;
      if (prev.points.length <= 1) return null;
      return { ...prev, points: prev.points.slice(0, -1) };
    });
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        target?.isContentEditable ||
        Boolean(target?.closest?.('[contenteditable="true"]'))
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.key === 'Enter' && activePenPath) {
        e.preventDefault();
        finishPenPath(false);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedMultiRef.current.length > 0) {
          e.preventDefault();
          const delSet = new Set(selectedMultiRef.current);
          const cur = dataRef.current;
          commit({
            ...cur,
            nodes: cur.nodes.filter((n) => !delSet.has(n.id)),
            edges: cur.edges.filter((ed) => !delSet.has(ed.id) && (!ed.fromId || !delSet.has(ed.fromId)) && (!ed.toId || !delSet.has(ed.toId))),
            strokes: cur.strokes.filter((st) => !delSet.has(st.id)),
            paths: (cur.paths || []).filter((vp) => !delSet.has(vp.id)),
          });
          setSelectedMultiIds([]);
        } else if (selectedNodeId) {
          e.preventDefault();
          deleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          deleteEdge(selectedEdgeId);
        } else if (selectedPathId) {
          e.preventDefault();
          deleteVectorPath(selectedPathId);
        } else if (selectedStrokeId) {
          e.preventDefault();
          deleteStroke(selectedStrokeId);
        }
        return;
      }
      if (e.key === 'Escape') {
        setTool('select');
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        setSelectedPathId(null);
        setSelectedStrokeId(null);
        setSelectedMultiIds([]);
        setMarquee(null);
        marqueeRef.current = null;
        setIconPickerOpen(false);
        setShapePickerOpen(false);
        setPendingIcon(null);
        setPendingShape(null);
        setConnecting(null);
        setActivePenPath(null);
        setDraggingPenHandle(null);
        return;
      }
      const k = e.key.toLowerCase();
      if (!mod) {
        if (k === 'v') setTool('select');
        else if (k === 't') setTool('text');
        else if (k === 'n') setTool('sticky');
        else if (k === 'r') setTool('rect');
        else if (k === 'o') setTool('ellipse');
        else if (k === 'd') setTool('diamond');
        else if (k === 'a') setTool('arrow');
        else if (k === 'b') setTool('bend_arrow');
        else if (k === 'p') setTool('pen');
        else if (k === 'l') setTool('pencil');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!active) return;
    const onPaste = async (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith('image/'));
      if (imgItem) {
        const file = imgItem.getAsFile();
        if (file) {
          e.preventDefault();
          // Place pasted image cleanly inside current viewport rather than always at top y=220
          const rect = layerRef.current?.getBoundingClientRect();
          const dropY = rect ? Math.max(40, Math.round(window.innerHeight * 0.35 - rect.top)) : 220;
          const dropX = rect ? Math.max(40, Math.round(Math.min(260, Math.max(40, rect.width * 0.25)))) : 180;
          await uploadCanvasImage(file, dropX, dropY);
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const uploadCanvasImage = async (file: File, x = 220, y = 220) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('saveToVault', 'false');
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const json = await res.json();
    if (!json?.url) return;
    const binding = bindHeadingAtY(y);
    const newNode: CanvasNode = {
      id: makeId('cn'),
      type: 'image',
      x,
      y,
      w: 280,
      h: 200,
      imageUrl: json.url,
      color: 'ink',
      zIndex: dataRef.current.nodes.length + 1,
      ...binding,
    };
    commit({ ...dataRef.current, nodes: [...dataRef.current.nodes, newNode] });
    setSelectedNodeId(newNode.id);
    setTool('select');
  };

  const deleteNode = (id: string) => {
    const cur = dataRef.current;
    commit({
      ...cur,
      nodes: cur.nodes.filter((n) => n.id !== id),
      edges: cur.edges.filter((e) => e.fromId !== id && e.toId !== id),
    });
    setSelectedNodeId(null);
  };

  const deleteEdge = (id: string) => {
    const cur = dataRef.current;
    commit({ ...cur, edges: cur.edges.filter((e) => e.id !== id) });
    setSelectedEdgeId(null);
  };

  const deleteVectorPath = (id: string) => {
    const cur = dataRef.current;
    commit({ ...cur, paths: (cur.paths || []).filter((p) => p.id !== id) });
    setSelectedPathId(null);
  };

  const updateVectorPath = (id: string, patch: Partial<CanvasVectorPath>, pushUndo = true) => {
    const cur = dataRef.current;
    commit(
      { ...cur, paths: (cur.paths || []).map((p) => (p.id === id ? { ...p, ...patch } : p)) },
      pushUndo
    );
  };

  const duplicateVectorPath = (id: string) => {
    const cur = dataRef.current;
    const orig = (cur.paths || []).find((p) => p.id === id);
    if (!orig) return;
    const clone: CanvasVectorPath = {
      ...orig,
      id: makeId('vp'),
      points: orig.points.map((pt) => ({
        x: pt.x + 26,
        y: pt.y + 26,
        inX: pt.inX !== undefined ? pt.inX + 26 : undefined,
        inY: pt.inY !== undefined ? pt.inY + 26 : undefined,
        outX: pt.outX !== undefined ? pt.outX + 26 : undefined,
        outY: pt.outY !== undefined ? pt.outY + 26 : undefined,
      })),
    };
    commit({ ...cur, paths: [...(cur.paths || []), clone] });
    setSelectedPathId(clone.id);
  };

  const deleteStroke = (id: string) => {
    const cur = dataRef.current;
    commit({ ...cur, strokes: cur.strokes.filter((st) => st.id !== id) });
    setSelectedStrokeId(null);
  };

  const updateStroke = (id: string, patch: Partial<CanvasStroke>, pushUndo = true) => {
    const cur = dataRef.current;
    commit(
      { ...cur, strokes: cur.strokes.map((st) => (st.id === id ? { ...st, ...patch } : st)) },
      pushUndo
    );
  };

  const duplicateStroke = (id: string) => {
    const cur = dataRef.current;
    const orig = cur.strokes.find((st) => st.id === id);
    if (!orig) return;
    const clone: CanvasStroke = {
      ...orig,
      id: makeId('st'),
      points: orig.points.map(([px, py]) => [px + 24, py + 24] as [number, number]),
    };
    commit({ ...cur, strokes: [...cur.strokes, clone] });
    setSelectedStrokeId(clone.id);
  };

  const duplicateNode = (id: string) => {
    const cur = dataRef.current;
    const orig = cur.nodes.find((n) => n.id === id);
    if (!orig) return;
    const clone: CanvasNode = { ...orig, id: makeId('cn'), x: orig.x + 28, y: orig.y + 28 };
    commit({ ...cur, nodes: [...cur.nodes, clone] });
    setSelectedNodeId(clone.id);
  };

  const updateNode = (id: string, patch: Partial<CanvasNode>, pushUndo = false) => {
    const cur = dataRef.current;
    commit(
      { ...cur, nodes: cur.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) },
      pushUndo
    );
  };

  const updateEdge = (id: string, patch: Partial<CanvasEdge>, pushUndo = true) => {
    const cur = dataRef.current;
    commit(
      { ...cur, edges: cur.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) },
      pushUndo
    );
  };

  const createShapeAt = (type: CanvasNodeType, x: number, y: number, iconName?: string) => {
    const defaults: Record<CanvasNodeType, { w: number; h: number; text: string; fill?: boolean; dashed?: boolean }> = {
      text: { w: 190, h: 42, text: 'Type here…', fill: false },
      sticky: { w: 185, h: 120, text: 'Note…', fill: true },
      rect: { w: 164, h: 78, text: 'Box', fill: true },
      pill: { w: 164, h: 64, text: 'Start / End', fill: true },
      ellipse: { w: 112, h: 112, text: 'Node', fill: true },
      diamond: { w: 136, h: 102, text: 'Decision?', fill: true },
      triangle: { w: 136, h: 108, text: 'Step', fill: true },
      parallelogram: { w: 176, h: 76, text: 'Input / Output', fill: true },
      hexagon: { w: 164, h: 84, text: 'Process', fill: true },
      cylinder: { w: 132, h: 112, text: 'Database', fill: true },
      cloud: { w: 184, h: 110, text: 'Cloud', fill: true },
      star_shape: { w: 120, h: 116, text: 'Key', fill: true },
      pentagon: { w: 126, h: 112, text: 'Badge', fill: true },
      callout_bubble: { w: 190, h: 104, text: 'Comment…', fill: true },
      frame: { w: 340, h: 220, text: 'Section Frame', fill: false, dashed: true },
      icon: { w: 64, h: 64, text: '', fill: false },
      image: { w: 260, h: 180, text: '', fill: false },
    };
    const cfg = defaults[type];
    const nodeY = Math.max(12, Math.round(y - cfg.h / 2));
    const binding = bindHeadingAtY(nodeY);
    const node: CanvasNode = {
      id: makeId('cn'),
      type,
      x: Math.max(12, Math.round(x - cfg.w / 2)),
      y: nodeY,
      w: cfg.w,
      h: cfg.h,
      text: cfg.text,
      iconName,
      color: defaultColor,
      fill: cfg.fill,
      dashed: cfg.dashed,
      strokeWidth: 2,
      zIndex: type === 'frame' ? 2 : dataRef.current.nodes.length + 10,
      ...binding,
    };
    commit({ ...dataRef.current, nodes: [...dataRef.current.nodes, node] });
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    if (type !== 'icon' && type !== 'image') {
      setEditingNodeId(node.id);
    }
    setTool('select');
    setPendingIcon(null);
    setPendingShape(null);
  };

  const handleLayerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active) return;
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;

    const pt = getLocalCoords(e.clientX, e.clientY);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedPathId(null);
    setSelectedStrokeId(null);
    setEditingNodeId(null);
    setIconPickerOpen(false);
    setShapePickerOpen(false);

    if (pendingIcon) {
      createShapeAt('icon', pt.x, pt.y, pendingIcon);
      return;
    }
    if (pendingShape) {
      createShapeAt(pendingShape, pt.x, pt.y);
      return;
    }
    if (tool === 'pencil') {
      const binding = bindHeadingAtY(pt.y);
      setActiveStroke({
        id: makeId('st'),
        points: [[Math.round(pt.x), Math.round(pt.y)]],
        color: defaultColor,
        width: pencilWidth,
        ...binding,
      });
      return;
    }
    if (tool === 'pen') {
      const rx = Math.round(pt.x);
      const ry = Math.round(pt.y);
      setPenCursorPt({ x: rx, y: ry });
      const curPen = activePenPathRef.current;
      if (curPen && curPen.points.length >= 2) {
        const first = curPen.points[0];
        if (Math.hypot(rx - first.x, ry - first.y) <= 18) {
          finishPenPath(true);
          return;
        }
      }
      if (curPen && curPen.points.length >= 1) {
        const nextIdx = curPen.points.length;
        const nextPath: CanvasVectorPath = {
          ...curPen,
          points: [...curPen.points, { x: rx, y: ry }],
        };
        activePenPathRef.current = nextPath;
        setActivePenPath(nextPath);
        draggingPenHandleRef.current = { mode: 'new', idx: nextIdx };
        setDraggingPenHandle({ mode: 'new', idx: nextIdx });
      } else {
        const binding = bindHeadingAtY(ry);
        const startPath: CanvasVectorPath = {
          id: makeId('vp'),
          points: [{ x: rx, y: ry }],
          closed: false,
          color: defaultColor,
          fill: false,
          strokeWidth: pencilWidth,
          ...binding,
        };
        activePenPathRef.current = startPath;
        setActivePenPath(startPath);
        draggingPenHandleRef.current = { mode: 'new', idx: 0 };
        setDraggingPenHandle({ mode: 'new', idx: 0 });
      }
      return;
    }
    if (tool === 'arrow' || tool === 'bend_arrow') {
      e.preventDefault();
      const conn = {
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        bendable: tool === 'bend_arrow',
      };
      connectingRef.current = conn;
      setConnecting(conn);
      return;
    }
    if (tool !== 'select') {
      createShapeAt(tool, pt.x, pt.y);
      return;
    }
    e.preventDefault();
    setSelectedMultiIds([]);
    const mq = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
    marqueeRef.current = mq;
    setMarquee(mq);
  };

  // Hold-click-drag marquee box selection works anywhere inside the canvas wrapper when tool === 'select'
  useEffect(() => {
    if (!active) return;
    const onWinDown = (e: PointerEvent) => {
      if (e.button !== 0 || toolRef.current !== 'select' || !layerRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const parentWrap = layerRef.current.parentElement;
      if (!parentWrap || !parentWrap.contains(target)) return;
      if (
        target.closest(
          'button, a, input, textarea, select, [contenteditable="true"], [data-block-row="true"], [role="button"], .ont-dropdown, .surface-elevated, [data-node-card="true"]'
        )
      ) {
        return;
      }
      const rect = layerRef.current.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedPathId(null);
      setSelectedStrokeId(null);
      setEditingNodeId(null);
      setSelectedMultiIds([]);
      const mq = { x1: x, y1: y, x2: x, y2: y };
      marqueeRef.current = mq;
      setMarquee(mq);
    };
    window.addEventListener('pointerdown', onWinDown);
    return () => window.removeEventListener('pointerdown', onWinDown);
  }, [active]);

  // CRITICAL: Window-level pointer listeners so dragging Pen Bezier handles, anchors, arrows,
  // shapes, or nodes NEVER drops events when moving outside the 9px handle or div layer!
  useEffect(() => {
    if (!active) return;

    const onWinMove = (e: PointerEvent) => {
      const pt = getLocalCoords(e.clientX, e.clientY);
      const rx = Math.round(pt.x);
      const ry = Math.round(pt.y);

      if (toolRef.current === 'pen') {
        setPenCursorPt({ x: rx, y: ry });
      }

      const dph = draggingPenHandleRef.current;
      if (dph) {
        if (dph.mode === 'new' && activePenPathRef.current) {
          setActivePenPath((prev) => {
            if (!prev) return null;
            const pts = prev.points.map((p, i) => {
              if (i !== dph.idx) return p;
              const dx = rx - p.x;
              const dy = ry - p.y;
              if (Math.hypot(dx, dy) < 3) return { x: p.x, y: p.y };
              return { ...p, outX: rx, outY: ry, inX: p.x - dx, inY: p.y - dy };
            });
            const updated = { ...prev, points: pts };
            activePenPathRef.current = updated;
            return updated;
          });
        } else if (dph.pathId) {
          const curPath = (dataRef.current.paths || []).find((p) => p.id === dph.pathId);
          if (curPath) {
            const dyShift = getPathDeltaY(curPath);
            const adjY = ry - dyShift;
            const pts: CanvasPathPoint[] = curPath.points.map((p, i) => {
              if (i !== dph.idx) return p;
              if (dph.mode === 'anchor') {
                const dx = rx - p.x;
                const dy = adjY - p.y;
                return {
                  x: rx,
                  y: adjY,
                  inX: p.inX !== undefined ? p.inX + dx : undefined,
                  inY: p.inY !== undefined ? p.inY + dy : undefined,
                  outX: p.outX !== undefined ? p.outX + dx : undefined,
                  outY: p.outY !== undefined ? p.outY + dy : undefined,
                };
              }
              if (dph.mode === 'in') return { ...p, inX: rx, inY: adjY };
              return { ...p, outX: rx, outY: adjY };
            });
            updateVectorPath(curPath.id, { points: pts }, false);
          }
        }
        return;
      }

      const db = dragBendRef.current;
      if (db) {
        updateEdge(db.edgeId, { style: 'bendable', bendX: rx, bendY: ry }, false);
        return;
      }

      const mq = marqueeRef.current;
      if (mq) {
        const nextMq = { ...mq, x2: pt.x, y2: pt.y };
        marqueeRef.current = nextMq;
        setMarquee(nextMq);
        const minX = Math.min(nextMq.x1, nextMq.x2);
        const maxX = Math.max(nextMq.x1, nextMq.x2);
        const minY = Math.min(nextMq.y1, nextMq.y2);
        const maxY = Math.max(nextMq.y1, nextMq.y2);
        if (maxX - minX > 6 || maxY - minY > 6) {
          const hits: string[] = [];
          const cur = dataRef.current;
          for (const n of cur.nodes) {
            if (n.x + n.w >= minX && n.x <= maxX && n.y + n.h >= minY && n.y <= maxY) hits.push(n.id);
          }
          for (const st of cur.strokes) {
            if (st.points.some(([px, py]) => px >= minX && px <= maxX && py >= minY && py <= maxY)) hits.push(st.id);
          }
          for (const vp of cur.paths || []) {
            if (vp.points.some((p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY)) hits.push(vp.id);
          }
          for (const ed of cur.edges) {
            const ex1 = ed.x1 ?? 0, ey1 = ed.y1 ?? 0, ex2 = ed.x2 ?? 0, ey2 = ed.y2 ?? 0;
            if (!ed.fromId && Math.max(ex1, ex2) >= minX && Math.min(ex1, ex2) <= maxX && Math.max(ey1, ey2) >= minY && Math.min(ey1, ey2) <= maxY) {
              hits.push(ed.id);
            }
          }
          setSelectedMultiIds(hits);
        }
        return;
      }

      const mds = multiDragSnapshotRef.current;
      if (mds) {
        const dx = Math.round(pt.x - mds.startX);
        const dy = Math.round(pt.y - mds.startY);
        const cur = dataRef.current;
        commit(
          {
            ...cur,
            nodes: cur.nodes.map((n) =>
              mds.nodes[n.id] ? { ...n, x: Math.max(4, mds.nodes[n.id].x + dx), y: Math.max(4, mds.nodes[n.id].y + dy) } : n
            ),
            strokes: cur.strokes.map((st) =>
              mds.strokes[st.id] ? { ...st, points: mds.strokes[st.id].map(([px, py]) => [px + dx, py + dy] as [number, number]) } : st
            ),
            paths: (cur.paths || []).map((vp) =>
              mds.paths[vp.id]
                ? {
                    ...vp,
                    points: mds.paths[vp.id].map((p) => ({
                      x: p.x + dx,
                      y: p.y + dy,
                      inX: p.inX !== undefined ? p.inX + dx : undefined,
                      inY: p.inY !== undefined ? p.inY + dy : undefined,
                      outX: p.outX !== undefined ? p.outX + dx : undefined,
                      outY: p.outY !== undefined ? p.outY + dy : undefined,
                    })),
                  }
                : vp
            ),
          },
          false
        );
        return;
      }

      const dn = dragNodeRef.current;
      if (dn) {
        const nx = Math.max(4, Math.round(dn.origX + (pt.x - dn.startX)));
        const ny = Math.max(4, Math.round(dn.origY + (pt.y - dn.startY)));
        updateNode(dn.id, { x: nx, y: ny }, false);
        return;
      }

      const ds = dragStrokeRef.current;
      if (ds) {
        const dx = Math.round(pt.x - ds.startX);
        const dy = Math.round(pt.y - ds.startY);
        const movedPts = ds.origPoints.map(([px, py]) => [px + dx, py + dy] as [number, number]);
        updateStroke(ds.id, { points: movedPts }, false);
        return;
      }

      const dp = dragPathRef.current;
      if (dp) {
        const dx = Math.round(pt.x - dp.startX);
        const dy = Math.round(pt.y - dp.startY);
        const movedPts: CanvasPathPoint[] = dp.origPoints.map((p) => ({
          x: p.x + dx,
          y: p.y + dy,
          inX: p.inX !== undefined ? p.inX + dx : undefined,
          inY: p.inY !== undefined ? p.inY + dy : undefined,
          outX: p.outX !== undefined ? p.outX + dx : undefined,
          outY: p.outY !== undefined ? p.outY + dy : undefined,
        }));
        updateVectorPath(dp.id, { points: movedPts }, false);
        return;
      }

      const rn = resizeNodeRef.current;
      if (rn) {
        const rawW = Math.max(40, Math.round(rn.origW + (pt.x - rn.startX)));
        const rawH = Math.max(32, Math.round(rn.origH + (pt.y - rn.startY)));
        const target = dataRef.current.nodes.find((n) => n.id === rn.id);
        if (target?.type === 'ellipse' && !e.shiftKey) {
          const side = Math.max(rawW, rawH);
          updateNode(rn.id, { w: side, h: side }, false);
        } else {
          updateNode(rn.id, { w: rawW, h: rawH }, false);
        }
        return;
      }

      if (activeStrokeRef.current) {
        setActiveStroke((prev) =>
          prev ? { ...prev, points: [...prev.points, [rx, ry]] } : null
        );
        return;
      }

      const conn = connectingRef.current;
      if (conn) {
        let hoverNodeId: string | undefined;
        let hoverSide: PortSide | undefined;
        let tx = pt.x;
        let ty = pt.y;
        const tops = headingTopsRef.current;
        for (const rawNode of dataRef.current.nodes) {
          if (rawNode.id === conn.fromId) continue;
          const dy =
            rawNode.linkedHeadingId && rawNode.headingOffsetY != null && tops && tops[rawNode.linkedHeadingId] !== undefined
              ? tops[rawNode.linkedHeadingId] + rawNode.headingOffsetY - rawNode.y
              : 0;
          const n = dy ? { ...rawNode, y: rawNode.y + dy } : rawNode;
          if (pt.x >= n.x - 16 && pt.x <= n.x + n.w + 16 && pt.y >= n.y - 16 && pt.y <= n.y + n.h + 16) {
            hoverNodeId = n.id;
            hoverSide = nearestPort(n, pt.x, pt.y);
            const snap = getPortPoint(n, hoverSide);
            tx = snap.x;
            ty = snap.y;
            break;
          }
        }
        setConnecting((prev) =>
          prev ? { ...prev, x2: tx, y2: ty, hoverNodeId, hoverSide } : null
        );
      }
    };

    const onWinUp = () => {
      if (draggingPenHandleRef.current) {
        const dph = draggingPenHandleRef.current;
        if (dph.pathId) {
          const curPath = (dataRef.current.paths || []).find((p) => p.id === dph.pathId);
          if (curPath && curPath.points[0]) {
            const binding = bindHeadingAtY(curPath.points[0].y);
            updateVectorPath(curPath.id, binding, false);
          }
        }
        draggingPenHandleRef.current = null;
        setDraggingPenHandle(null);
      }
      if (dragBendRef.current) {
        dragBendRef.current = null;
        setDragBend(null);
      }
      if (marqueeRef.current) {
        marqueeRef.current = null;
        setMarquee(null);
      }
      if (multiDragSnapshotRef.current) {
        multiDragSnapshotRef.current = null;
      }
      if (dragNodeRef.current) {
        const curNode = dataRef.current.nodes.find((n) => n.id === dragNodeRef.current!.id);
        if (curNode) {
          const binding = bindHeadingAtY(curNode.y);
          updateNode(curNode.id, binding, false);
        }
        dragNodeRef.current = null;
        setDragNode(null);
      }
      if (dragStrokeRef.current) {
        const curStroke = dataRef.current.strokes.find((st) => st.id === dragStrokeRef.current!.id);
        if (curStroke && curStroke.points.length) {
          const binding = bindHeadingAtY(curStroke.points[0][1]);
          updateStroke(curStroke.id, binding, false);
        }
        dragStrokeRef.current = null;
        setDragStroke(null);
      }
      if (dragPathRef.current) {
        const curPath = (dataRef.current.paths || []).find((p) => p.id === dragPathRef.current!.id);
        if (curPath && curPath.points.length) {
          const binding = bindHeadingAtY(curPath.points[0].y);
          updateVectorPath(curPath.id, binding, false);
        }
        dragPathRef.current = null;
        setDragPath(null);
      }
      if (resizeNodeRef.current) {
        resizeNodeRef.current = null;
        setResizeNode(null);
      }

      if (activeStrokeRef.current) {
        const finished = activeStrokeRef.current;
        if (finished.points.length >= 2) {
          const binding = bindHeadingAtY(finished.points[0][1]);
          const savedStroke = { ...finished, ...binding };
          commit({
            ...dataRef.current,
            strokes: [...dataRef.current.strokes, savedStroke],
          });
          setSelectedStrokeId(savedStroke.id);
        }
        activeStrokeRef.current = null;
        setActiveStroke(null);
      }

      if (connectingRef.current) {
        const conn = connectingRef.current;
        const dist = Math.hypot(conn.x2 - conn.x1, conn.y2 - conn.y1);
        const midX = Math.round((conn.x1 + conn.x2) / 2);
        const midY = Math.round((conn.y1 + conn.y2) / 2);
        const isBend = Boolean(conn.bendable);

        if (conn.fromId && conn.hoverNodeId && conn.hoverNodeId !== conn.fromId) {
          const edge: CanvasEdge = {
            id: makeId('ed'),
            fromId: conn.fromId,
            fromSide: conn.fromSide || 'right',
            toId: conn.hoverNodeId,
            toSide: conn.hoverSide || 'left',
            style: isBend ? 'bendable' : 'curved',
            bendX: isBend ? midX : undefined,
            bendY: isBend ? midY - 65 : undefined,
            arrowEnd: true,
            color: defaultColor,
            strokeWidth: 2,
          };
          commit({ ...dataRef.current, edges: [...dataRef.current.edges, edge] });
          setSelectedEdgeId(edge.id);
          setSelectedNodeId(null);
        } else if (dist > 18) {
          const binding = bindHeadingAtY(Math.min(conn.y1, conn.y2));
          const edge: CanvasEdge = {
            id: makeId('ed'),
            x1: conn.x1,
            y1: conn.y1,
            x2: conn.x2,
            y2: conn.y2,
            style: isBend ? 'bendable' : 'straight',
            bendX: isBend ? midX : undefined,
            bendY: isBend ? midY - 65 : undefined,
            arrowEnd: true,
            color: defaultColor,
            strokeWidth: 2,
            ...binding,
          };
          commit({ ...dataRef.current, edges: [...dataRef.current.edges, edge] });
          setSelectedEdgeId(edge.id);
          setSelectedNodeId(null);
        }
        connectingRef.current = null;
        setConnecting(null);
      }
    };

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, defaultColor]);

  const startPortConnect = (e: React.PointerEvent, node: CanvasNode, side: PortSide) => {
    e.stopPropagation();
    const p = getPortPoint(node, side);
    setHistory((prev) => [...prev.slice(-24), dataRef.current]);
    setConnecting({
      fromId: node.id,
      fromSide: side,
      x1: p.x,
      y1: p.y,
      x2: p.x,
      y2: p.y,
      bendable: tool === 'bend_arrow',
    });
  };

  const canvasExtent = useMemo(() => {
    let maxW = 1200;
    let maxH = 800;
    for (const n of data.nodes) {
      maxW = Math.max(maxW, n.x + n.w + 160);
      maxH = Math.max(maxH, n.y + n.h + 220);
    }
    for (const e of data.edges) {
      maxW = Math.max(maxW, (e.x1 || 0) + 120, (e.x2 || 0) + 120, (e.bendX || 0) + 80);
      maxH = Math.max(maxH, (e.y1 || 0) + 120, (e.y2 || 0) + 120, (e.bendY || 0) + 80);
    }
    return { w: maxW, h: maxH };
  }, [data.nodes, data.edges]);

  const visibleNodeIds = useMemo(() => {
    const s = new Set<string>();
    for (const n of data.nodes) {
      if (n.linkedHeadingId && hiddenHeadingIds?.has(n.linkedHeadingId)) continue;
      s.add(n.id);
    }
    return s;
  }, [data.nodes, hiddenHeadingIds]);

  const visibleNodes = useMemo(
    () => data.nodes.filter((n) => visibleNodeIds.has(n.id)),
    [data.nodes, visibleNodeIds]
  );

  const visibleEdges = useMemo(
    () =>
      data.edges.filter((e) => {
        if (e.linkedHeadingId && hiddenHeadingIds?.has(e.linkedHeadingId)) return false;
        if (e.fromId && !visibleNodeIds.has(e.fromId)) return false;
        if (e.toId && !visibleNodeIds.has(e.toId)) return false;
        return true;
      }),
    [data.edges, visibleNodeIds, hiddenHeadingIds]
  );

  const visibleStrokes = useMemo(
    () => data.strokes.filter((st) => !(st.linkedHeadingId && hiddenHeadingIds?.has(st.linkedHeadingId))),
    [data.strokes, hiddenHeadingIds]
  );

  const visiblePaths = useMemo(
    () => (data.paths || []).filter((p) => !(p.linkedHeadingId && hiddenHeadingIds?.has(p.linkedHeadingId))),
    [data.paths, hiddenHeadingIds]
  );

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
  const selectedEdge = selectedEdgeId ? data.edges.find((e) => e.id === selectedEdgeId) : undefined;
  const selectedPath = selectedPathId ? (data.paths || []).find((p) => p.id === selectedPathId) : undefined;
  const selectedStroke = selectedStrokeId ? data.strokes.find((st) => st.id === selectedStrokeId) : undefined;

  const isDrawToolActive =
    active &&
    (tool !== 'select' ||
      Boolean(pendingIcon) ||
      Boolean(pendingShape) ||
      Boolean(connecting) ||
      Boolean(activePenPath) ||
      Boolean(draggingPenHandle));

  const cursorClass =
    !active
      ? ''
      : tool === 'pen' || tool === 'pencil' || tool === 'arrow' || tool === 'bend_arrow'
      ? 'cursor-crosshair'
      : tool !== 'select' || pendingIcon || pendingShape
      ? 'cursor-cell'
      : 'cursor-default';

  const isArrowTool = tool === 'arrow' || tool === 'bend_arrow';

  return (
    <>
      <div
        ref={layerRef}
        data-canvas-bg="true"
        onPointerDown={handleLayerPointerDown}
        onDoubleClick={() => {
          if (tool === 'pen' && activePenPath && activePenPath.points.length >= 2) {
            finishPenPath(false);
          }
        }}
        onDragOver={(e) => {
          if (active) e.preventDefault();
        }}
        onDrop={async (e) => {
          if (!active) return;
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith('image/')) {
            e.preventDefault();
            const pt = getLocalCoords(e.clientX, e.clientY);
            await uploadCanvasImage(file, pt.x - 120, pt.y - 80);
          }
        }}
        className={`absolute inset-0 z-10 overflow-visible ${cursorClass} ${
          isDrawToolActive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{ minHeight: `${Math.max(820, canvasExtent.h)}px` }}
      >
        {/* SVG layer: Strokes + Draw.io Connectors + Bendable Arrows */}
        <svg
          width="100%"
          height="100%"
          className="absolute inset-0 overflow-visible pointer-events-none"
          style={{ minWidth: '100%', minHeight: `${Math.max(820, canvasExtent.h)}px` }}
        >
          <defs>
            {Array.from(
              new Set([
                ...COLOR_KEYS,
                defaultColor,
                ...data.edges.map((ed) => ed.color || 'amber'),
              ])
            ).map((ck) => {
              const resolved = resolveCanvasColor(ck === 'none' ? 'ink' : ck);
              return (
                <marker
                  key={ck}
                  id={markerIdForColor(ck)}
                  viewBox="0 0 12 12"
                  refX="10"
                  refY="6"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 1 1.5 L 10.5 6 L 1 10.5 L 3.2 6 z" fill={resolved.stroke} />
                </marker>
              );
            })}
          </defs>

          {visibleStrokes.map((st) => {
            const dy = getStrokeDeltaY(st);
            const pts = dy ? st.points.map(([px, py]) => [px, py + dy] as [number, number]) : st.points;
            const d = strokeToPath(pts);
            const isSel = active && (selectedStrokeId === st.id || selectedMultiIds.includes(st.id));
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            if (isSel && pts.length) {
              for (const [px, py] of pts) {
                if (px < minX) minX = px;
                if (py < minY) minY = py;
                if (px > maxX) maxX = px;
                if (py > maxY) maxY = py;
              }
            }
            const startMove = (e: React.PointerEvent) => {
              e.preventDefault();
              e.stopPropagation();
              const pt = getLocalCoords(e.clientX, e.clientY);
              if (selectedMultiRef.current.includes(st.id) && selectedMultiRef.current.length > 1) {
                const cur = dataRef.current;
                const nodesMap: Record<string, { x: number; y: number }> = {};
                const strokesMap: Record<string, Array<[number, number]>> = {};
                const pathsMap: Record<string, CanvasPathPoint[]> = {};
                for (const id of selectedMultiRef.current) {
                  const n = cur.nodes.find((x) => x.id === id);
                  if (n) nodesMap[id] = { x: n.x, y: n.y };
                  const s = cur.strokes.find((x) => x.id === id);
                  if (s) strokesMap[id] = s.points.map(([px, py]) => [px, py] as [number, number]);
                  const p = (cur.paths || []).find((x) => x.id === id);
                  if (p) pathsMap[id] = p.points.map((pp) => ({ ...pp }));
                }
                multiDragSnapshotRef.current = { startX: pt.x, startY: pt.y, nodes: nodesMap, strokes: strokesMap, paths: pathsMap };
                setHistory((prev) => [...prev.slice(-24), cur]);
                return;
              }
              setSelectedMultiIds([]);
              setSelectedStrokeId(st.id);
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              setSelectedPathId(null);
              setHistory((prev) => [...prev.slice(-24), dataRef.current]);
              const ds = {
                id: st.id,
                startX: pt.x,
                startY: pt.y,
                origPoints: st.points.map(([px, py]) => [px, py] as [number, number]),
              };
              dragStrokeRef.current = ds;
              setDragStroke(ds);
            };
            return (
              <g key={st.id}>
                {active ? (
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(0,0,0,0.001)"
                    strokeWidth={Math.max(22, (st.width || 2.5) + 16)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="stroke"
                    className="pointer-events-auto cursor-move touch-none"
                    onPointerDown={startMove}
                  />
                ) : null}
                <path
                  d={d}
                  fill="none"
                  stroke={resolveCanvasColor(st.color).stroke}
                  strokeWidth={(st.width || 2.5) + (isSel ? 0.8 : 0)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                  className={isSel ? 'drop-shadow-[0_0_8px_rgba(232,168,75,0.45)]' : ''}
                />
                {isSel && Number.isFinite(minX) ? (
                  <rect
                    x={minX - 8}
                    y={minY - 8}
                    width={Math.max(20, maxX - minX + 16)}
                    height={Math.max(20, maxY - minY + 16)}
                    rx={8}
                    fill="rgba(232,168,75,0.06)"
                    stroke="var(--accent)"
                    strokeWidth={1.4}
                    strokeDasharray="5 4"
                    className="print-hide pointer-events-auto cursor-move"
                    onPointerDown={startMove}
                  />
                ) : null}
              </g>
            );
          })}
          {activeStroke ? (
            <path
              d={strokeToPath(activeStroke.points)}
              fill="none"
              stroke={COLOR_STYLES[activeStroke.color]?.stroke || '#E8A84B'}
              strokeWidth={activeStroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Bezier Vector Paths (Adobe Illustrator-style Pen Tool) */}
          {visiblePaths.map((vp) => {
            const cs = resolveCanvasColor(vp.color === 'none' ? 'ink' : vp.color || 'amber');
            const dy = getPathDeltaY(vp);
            const shiftedVp: CanvasVectorPath = dy
              ? {
                  ...vp,
                  points: vp.points.map((pt) => ({
                    x: pt.x,
                    y: pt.y + dy,
                    inX: pt.inX,
                    inY: pt.inY !== undefined ? pt.inY + dy : undefined,
                    outX: pt.outX,
                    outY: pt.outY !== undefined ? pt.outY + dy : undefined,
                  })),
                }
              : vp;
            const d = vectorPathToD(shiftedVp);
            const isSel = active && (selectedPathId === vp.id || selectedMultiIds.includes(vp.id));
            let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
            if (isSel && shiftedVp.points.length) {
              for (const pt of shiftedVp.points) {
                for (const [cx, cy] of [
                  [pt.x, pt.y],
                  ...(pt.inX !== undefined && pt.inY !== undefined ? [[pt.inX, pt.inY]] : []),
                  ...(pt.outX !== undefined && pt.outY !== undefined ? [[pt.outX, pt.outY]] : []),
                ]) {
                  if (cx < pMinX) pMinX = cx;
                  if (cy < pMinY) pMinY = cy;
                  if (cx > pMaxX) pMaxX = cx;
                  if (cy > pMaxY) pMaxY = cy;
                }
              }
            }
            const startMovePath = (e: React.PointerEvent) => {
              e.preventDefault();
              e.stopPropagation();
              const pt = getLocalCoords(e.clientX, e.clientY);
              if (selectedMultiRef.current.includes(vp.id) && selectedMultiRef.current.length > 1) {
                const cur = dataRef.current;
                const nodesMap: Record<string, { x: number; y: number }> = {};
                const strokesMap: Record<string, Array<[number, number]>> = {};
                const pathsMap: Record<string, CanvasPathPoint[]> = {};
                for (const id of selectedMultiRef.current) {
                  const n = cur.nodes.find((x) => x.id === id);
                  if (n) nodesMap[id] = { x: n.x, y: n.y };
                  const s = cur.strokes.find((x) => x.id === id);
                  if (s) strokesMap[id] = s.points.map(([px, py]) => [px, py] as [number, number]);
                  const p = (cur.paths || []).find((x) => x.id === id);
                  if (p) pathsMap[id] = p.points.map((pp) => ({ ...pp }));
                }
                multiDragSnapshotRef.current = { startX: pt.x, startY: pt.y, nodes: nodesMap, strokes: strokesMap, paths: pathsMap };
                setHistory((prev) => [...prev.slice(-24), cur]);
                return;
              }
              setSelectedMultiIds([]);
              setSelectedPathId(vp.id);
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              setSelectedStrokeId(null);
              setHistory((prev) => [...prev.slice(-24), dataRef.current]);
              const dp = {
                id: vp.id,
                startX: pt.x,
                startY: pt.y,
                origPoints: vp.points.map((p) => ({ ...p })),
              };
              dragPathRef.current = dp;
              setDragPath(dp);
            };
            return (
              <g key={vp.id}>
                {active ? (
                  <path
                    d={d}
                    fill={vp.fill || vp.closed ? 'rgba(0,0,0,0.001)' : 'none'}
                    stroke="rgba(0,0,0,0.001)"
                    strokeWidth={Math.max(28, (vp.strokeWidth || 2) + 22)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="all"
                    className="pointer-events-auto cursor-move"
                    onPointerDown={startMovePath}
                  />
                ) : null}
                <path
                  d={d}
                  fill={vp.fill ? cs.fillBg : 'none'}
                  stroke={cs.stroke}
                  strokeWidth={(vp.strokeWidth || 2) + (isSel ? 0.6 : 0)}
                  strokeDasharray={vp.dashed ? '6 5' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
                {isSel && Number.isFinite(pMinX) ? (
                  <rect
                    x={pMinX - 10}
                    y={pMinY - 10}
                    width={Math.max(24, pMaxX - pMinX + 20)}
                    height={Math.max(24, pMaxY - pMinY + 20)}
                    rx={8}
                    fill="rgba(232,168,75,0.045)"
                    stroke="var(--accent)"
                    strokeWidth={1.3}
                    strokeDasharray="5 4"
                    pointerEvents="all"
                    className="print-hide pointer-events-auto cursor-move"
                    onPointerDown={startMovePath}
                  />
                ) : null}
                {isSel
                  ? shiftedVp.points.map((pt, i) => (
                      <g key={i} className="print-hide">
                        {pt.inX !== undefined && pt.inY !== undefined ? (
                          <>
                            <line x1={pt.x} y1={pt.y} x2={pt.inX} y2={pt.inY} stroke="var(--accent)" strokeWidth={1.25} opacity={0.85} />
                            <circle
                              cx={pt.inX}
                              cy={pt.inY}
                              r={6}
                              fill="var(--bg-canvas)"
                              stroke="var(--accent)"
                              strokeWidth={2}
                              className="pointer-events-auto cursor-grab active:cursor-grabbing"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                                const h = { mode: 'in' as const, pathId: vp.id, idx: i };
                                draggingPenHandleRef.current = h;
                                setDraggingPenHandle(h);
                              }}
                            />
                          </>
                        ) : null}
                        {pt.outX !== undefined && pt.outY !== undefined ? (
                          <>
                            <line x1={pt.x} y1={pt.y} x2={pt.outX} y2={pt.outY} stroke="var(--accent)" strokeWidth={1.25} opacity={0.85} />
                            <circle
                              cx={pt.outX}
                              cy={pt.outY}
                              r={6}
                              fill="var(--bg-canvas)"
                              stroke="var(--accent)"
                              strokeWidth={2}
                              className="pointer-events-auto cursor-grab active:cursor-grabbing"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                                const h = { mode: 'out' as const, pathId: vp.id, idx: i };
                                draggingPenHandleRef.current = h;
                                setDraggingPenHandle(h);
                              }}
                            />
                          </>
                        ) : null}
                        <rect
                          x={pt.x - 6}
                          y={pt.y - 6}
                          width={12}
                          height={12}
                          rx={2}
                          fill="var(--bg-canvas)"
                          stroke="var(--accent)"
                          strokeWidth={2}
                          className="pointer-events-auto cursor-move"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                            const h = { mode: 'anchor' as const, pathId: vp.id, idx: i };
                            draggingPenHandleRef.current = h;
                            setDraggingPenHandle(h);
                          }}
                        />
                      </g>
                    ))
                  : null}
              </g>
            );
          })}

          {active && tool === 'pen' && penCursorPt && !activePenPath ? (
            <g className="print-hide pointer-events-none">
              <circle cx={penCursorPt.x} cy={penCursorPt.y} r={5} fill="var(--accent)" opacity={0.8} />
              <circle cx={penCursorPt.x} cy={penCursorPt.y} r={10} fill="none" stroke="var(--accent)" strokeWidth={1.2} opacity={0.5} />
            </g>
          ) : null}

          {activePenPath ? (
            <g className="print-hide">
              <path
                d={vectorPathToD(activePenPath)}
                fill="none"
                stroke={COLOR_STYLES[activePenPath.color]?.stroke || '#E8A84B'}
                strokeWidth={Math.max(2, activePenPath.strokeWidth)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Live rubber-band cubic Bezier preview from last anchor to cursor */}
              {penCursorPt && activePenPath.points.length > 0 && !draggingPenHandle ? (() => {
                const last = activePenPath.points[activePenPath.points.length - 1];
                const c1x = last.outX ?? last.x;
                const c1y = last.outY ?? last.y;
                const first = activePenPath.points[0];
                const snapClose = activePenPath.points.length >= 2 && Math.hypot(penCursorPt.x - first.x, penCursorPt.y - first.y) <= 18;
                const tx = snapClose ? first.x : penCursorPt.x;
                const ty = snapClose ? first.y : penCursorPt.y;
                const c2x = snapClose ? (first.inX ?? first.x) : tx;
                const c2y = snapClose ? (first.inY ?? first.y) : ty;
                return (
                  <path
                    d={`M ${last.x} ${last.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`}
                    fill="none"
                    stroke={COLOR_STYLES[activePenPath.color]?.stroke || '#E8A84B'}
                    strokeWidth={Math.max(1.8, activePenPath.strokeWidth - 0.3)}
                    strokeDasharray="6 4"
                    opacity={0.85}
                  />
                );
              })() : null}
              {activePenPath.points.map((pt, i) => (
                <g key={i}>
                  {pt.inX !== undefined && pt.inY !== undefined ? (
                    <>
                      <line x1={pt.x} y1={pt.y} x2={pt.inX} y2={pt.inY} stroke="var(--accent)" strokeWidth={1.3} opacity={0.85} />
                      <circle cx={pt.inX} cy={pt.inY} r={5.5} fill="var(--bg-canvas)" stroke="var(--accent)" strokeWidth={2} />
                    </>
                  ) : null}
                  {pt.outX !== undefined && pt.outY !== undefined ? (
                    <>
                      <line x1={pt.x} y1={pt.y} x2={pt.outX} y2={pt.outY} stroke="var(--accent)" strokeWidth={1.3} opacity={0.85} />
                      <circle cx={pt.outX} cy={pt.outY} r={5.5} fill="var(--bg-canvas)" stroke="var(--accent)" strokeWidth={2} />
                    </>
                  ) : null}
                  {i === 0 ? (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={13}
                      fill="var(--accent)"
                      fillOpacity={0.14}
                      stroke="var(--accent)"
                      strokeWidth={1.2}
                      strokeDasharray="3 2"
                    />
                  ) : null}
                  <rect
                    x={pt.x - 6}
                    y={pt.y - 6}
                    width={12}
                    height={12}
                    rx={2}
                    fill={i === 0 ? 'var(--accent)' : 'var(--bg-canvas)'}
                    stroke="var(--accent)"
                    strokeWidth={2}
                    className={i === 0 && activePenPath.points.length >= 2 ? 'pointer-events-auto cursor-pointer' : ''}
                    onPointerDown={(e) => {
                      if (i === 0 && activePenPath.points.length >= 2) {
                        e.stopPropagation();
                        finishPenPath(true);
                      }
                    }}
                  />
                  {i === 0 && activePenPath.points.length === 1 ? (
                    <text x={pt.x + 14} y={pt.y + 4} fontSize="11" fill="var(--accent)" fontWeight={600}>
                      Anchor 1 — click next or drag curve
                    </text>
                  ) : null}
                </g>
              ))}
            </g>
          ) : null}

          {visibleEdges.map((edge) => {
            const edy = getEdgeDeltaY(edge);
            let p1 = { x: edge.x1 || 0, y: (edge.y1 || 0) + edy, nx: 1, ny: 0 };
            let p2 = { x: edge.x2 || 0, y: (edge.y2 || 0) + edy, nx: -1, ny: 0 };
            if (edge.fromId && edge.toId) {
              const a = nodeMap.get(edge.fromId);
              const b = nodeMap.get(edge.toId);
              if (!a || !b) return null;
              const [autoA, autoB] = pickBestSides(a, b);
              p1 = getPortPoint(a, edge.fromSide || autoA);
              p2 = getPortPoint(b, edge.toSide || autoB);
            }
            const { d, midX, midY, ctrlX, ctrlY } = buildEdgePath(
              p1,
              p2,
              edge.style || 'curved',
              edge.bendX,
              edge.bendY !== undefined ? edge.bendY + edy : undefined
            );
            const strokeColor = resolveCanvasColor(edge.color === 'none' ? 'ink' : edge.color || 'amber').stroke;
            const isSel = active && (selectedEdgeId === edge.id || selectedMultiIds.includes(edge.id));
            const mkId = markerIdForColor(edge.color);

            return (
              <g key={edge.id}>
                {active ? (
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(0,0,0,0.001)"
                    strokeWidth={18}
                    pointerEvents="stroke"
                    className="pointer-events-auto cursor-pointer touch-none"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedMultiIds([]);
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                      setEditingNodeId(null);
                    }}
                  />
                ) : null}
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={(edge.strokeWidth || 2) + (isSel ? 1 : 0)}
                  strokeDasharray={edge.dashed ? '6 5' : undefined}
                  strokeLinecap="round"
                  pointerEvents="none"
                  markerEnd={edge.arrowEnd !== false ? `url(#${mkId})` : undefined}
                  markerStart={edge.arrowStart ? `url(#${mkId})` : undefined}
                />
                {edge.label ? (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-(edge.label.length * 3.8 + 10)}
                      y={-11}
                      width={edge.label.length * 7.6 + 20}
                      height={22}
                      rx={6}
                      fill="var(--bg-elevated)"
                      stroke="var(--border-strong)"
                      strokeWidth={1}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11.5"
                      fill="var(--ink)"
                    >
                      {edge.label}
                    </text>
                  </g>
                ) : null}

                {/* Draggable Bend Handle on ANY selected arrow! */}
                {isSel ? (
                  <g className="print-hide">
                    {edge.style === 'bendable' ? (
                      <>
                        <line x1={p1.x} y1={p1.y} x2={ctrlX} y2={ctrlY} stroke="var(--ink-muted)" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
                        <line x1={p2.x} y1={p2.y} x2={ctrlX} y2={ctrlY} stroke="var(--ink-muted)" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
                      </>
                    ) : null}
                    <circle
                      cx={ctrlX}
                      cy={ctrlY}
                      r={7}
                      fill="var(--accent)"
                      stroke="var(--bg-canvas)"
                      strokeWidth={2}
                      className="pointer-events-auto cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                        const bd = { edgeId: edge.id };
                        dragBendRef.current = bd;
                        setDragBend(bd);
                      }}
                    >
                      <title>Drag to bend arrow in any direction</title>
                    </circle>
                  </g>
                ) : null}
              </g>
            );
          })}

          {connecting ? (
            <path
              d={
                connecting.bendable
                  ? `M ${connecting.x1} ${connecting.y1} Q ${(connecting.x1 + connecting.x2) / 2} ${(connecting.y1 + connecting.y2) / 2 - 65}, ${connecting.x2} ${connecting.y2}`
                  : `M ${connecting.x1} ${connecting.y1} L ${connecting.x2} ${connecting.y2}`
              }
              fill="none"
              stroke={resolveCanvasColor(defaultColor).stroke}
              strokeWidth={2}
              strokeDasharray="5 4"
              markerEnd={`url(#${markerIdForColor(defaultColor)})`}
            />
          ) : null}
          {marquee ? (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              rx={6}
              fill="rgba(232,168,75,0.10)"
              stroke="var(--accent)"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              pointerEvents="none"
            />
          ) : null}
        </svg>

        {/* Nodes */}
        {visibleNodes.map((rawNode) => {
          const node = effectiveNode(rawNode);
          const isSel = active && (selectedNodeId === node.id || selectedMultiIds.includes(node.id));
          const isEditing = active && editingNodeId === node.id;
          const isHoverTarget = connecting?.hoverNodeId === node.id;
          const cs = resolveCanvasColor(node.color);
          const IconComp =
            node.type === 'icon'
              ? VECTOR_ICONS.find((i) => i.name === node.iconName)?.Icon || Star
              : null;

          return (
            <div
              key={node.id}
              data-node-card="true"
              onPointerDown={(e) => {
                if (!active || isEditing) return;
                e.preventDefault();
                e.stopPropagation();
                if (isArrowTool) {
                  const pt = getLocalCoords(e.clientX, e.clientY);
                  startPortConnect(e, node, nearestPort(node, pt.x, pt.y));
                  return;
                }
                const pt = getLocalCoords(e.clientX, e.clientY);
                if (selectedMultiRef.current.includes(rawNode.id) && selectedMultiRef.current.length > 1) {
                  const cur = dataRef.current;
                  const nodesMap: Record<string, { x: number; y: number }> = {};
                  const strokesMap: Record<string, Array<[number, number]>> = {};
                  const pathsMap: Record<string, CanvasPathPoint[]> = {};
                  for (const id of selectedMultiRef.current) {
                    const n = cur.nodes.find((x) => x.id === id);
                    if (n) nodesMap[id] = { x: n.x, y: n.y };
                    const s = cur.strokes.find((x) => x.id === id);
                    if (s) strokesMap[id] = s.points.map(([px, py]) => [px, py] as [number, number]);
                    const p = (cur.paths || []).find((x) => x.id === id);
                    if (p) pathsMap[id] = p.points.map((pp) => ({ ...pp }));
                  }
                  multiDragSnapshotRef.current = { startX: pt.x, startY: pt.y, nodes: nodesMap, strokes: strokesMap, paths: pathsMap };
                  setHistory((prev) => [...prev.slice(-24), cur]);
                  return;
                }
                setSelectedMultiIds([]);
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
                setSelectedPathId(null);
                setSelectedStrokeId(null);
                setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                const dn = {
                  id: rawNode.id,
                  startX: pt.x,
                  startY: pt.y,
                  origX: rawNode.x,
                  origY: rawNode.y,
                };
                dragNodeRef.current = dn;
                setDragNode(dn);
              }}
              onDoubleClick={(e) => {
                if (!active) return;
                e.stopPropagation();
                if (node.type !== 'icon' && node.type !== 'image') setEditingNodeId(node.id);
              }}
              style={{
                left: `${node.x}px`,
                top: `${node.y}px`,
                width: `${node.w}px`,
                height: `${node.h}px`,
                zIndex: isSel ? 30 : node.zIndex || 12,
              }}
              className={`absolute group/node select-none touch-none ${
                active && node.type !== 'frame'
                  ? 'pointer-events-auto'
                  : 'pointer-events-none'
              } ${active && !isEditing ? 'cursor-move' : ''}`}
            >
              {renderNodeVisual(node, cs, isSel, isEditing, IconComp, (t) => updateNode(node.id, { text: t }), () => setEditingNodeId(null))}

              {/* Ports & Resize Handle */}
              {active ? (
                <>
                  {SIDES.map((side) => {
                    const isSnapPort = isHoverTarget && connecting?.hoverSide === side;
                    const posCls =
                      side === 'top'
                        ? 'left-1/2 -top-2 -translate-x-1/2'
                        : side === 'right'
                        ? '-right-2 top-1/2 -translate-y-1/2'
                        : side === 'bottom'
                        ? 'left-1/2 -bottom-2 -translate-x-1/2'
                        : '-left-2 top-1/2 -translate-y-1/2';
                    return (
                      <button
                        key={side}
                        type="button"
                        onPointerDown={(e) => startPortConnect(e, node, side)}
                        title="Drag to connect arrow"
                        className={`print-hide absolute ${posCls} w-3.5 h-3.5 rounded-full border-2 border-[var(--bg-canvas)] cursor-crosshair transition-opacity z-20 ${
                          isSnapPort
                            ? 'opacity-100 scale-125 bg-[var(--accent)]'
                            : isSel || connecting
                            ? 'opacity-90 bg-[var(--accent)]'
                            : 'opacity-0 group-hover/node:opacity-90 bg-[var(--accent)]/85'
                        }`}
                      />
                    );
                  })}
                  {isSel ? (
                    <div
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const pt = getLocalCoords(e.clientX, e.clientY);
                        setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                        const rn = {
                          id: rawNode.id,
                          startX: pt.x,
                          startY: pt.y,
                          origW: rawNode.w,
                          origH: rawNode.h,
                        };
                        resizeNodeRef.current = rn;
                        setResizeNode(rn);
                      }}
                      title={node.type === 'ellipse' ? 'Drag to resize circle (hold Shift for oval)' : 'Drag to resize'}
                      className="print-hide absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-sm bg-[var(--ink)] border-2 border-[var(--accent)] cursor-nwse-resize z-30"
                    />
                  ) : null}
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Floating Tool Dock */}
      {active ? (
        <div className="print-hide fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 max-w-[96vw]">
          {selectedMultiIds.length > 1 ? (
            <div className="px-3 py-1.5 rounded-xl ont-dropdown flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-[11px] font-mono-ui text-[var(--accent)]">
                {selectedMultiIds.length} selected
              </span>
              <div className="flex items-center gap-1">
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => {
                      const set = new Set(selectedMultiIds);
                      const cur = dataRef.current;
                      commit({
                        ...cur,
                        nodes: cur.nodes.map((n) => (set.has(n.id) ? { ...n, color: ck } : n)),
                        edges: cur.edges.map((ed) => (set.has(ed.id) ? { ...ed, color: ck } : ed)),
                        strokes: cur.strokes.map((st) => (set.has(st.id) ? { ...st, color: ck } : st)),
                        paths: (cur.paths || []).map((vp) => (set.has(vp.id) ? { ...vp, color: ck } : vp)),
                      });
                    }}
                    className="w-4 h-4 rounded-full cursor-pointer border border-white/25"
                    style={{ backgroundColor: ck === 'ink' ? 'var(--ink)' : COLOR_STYLES[ck].stroke }}
                  />
                ))}
                <ColorSpectrumPicker
                  value="#e8a84b"
                  title="Custom spectrum color for all selected items"
                  onChange={(hex) => {
                    const set = new Set(selectedMultiIds);
                    const cur = dataRef.current;
                    commit({
                      ...cur,
                      nodes: cur.nodes.map((n) => (set.has(n.id) ? { ...n, color: hex } : n)),
                      edges: cur.edges.map((ed) => (set.has(ed.id) ? { ...ed, color: hex } : ed)),
                      strokes: cur.strokes.map((st) => (set.has(st.id) ? { ...st, color: hex } : st)),
                      paths: (cur.paths || []).map((vp) => (set.has(vp.id) ? { ...vp, color: hex } : vp)),
                    }, false);
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const delSet = new Set(selectedMultiIds);
                  const cur = dataRef.current;
                  commit({
                    ...cur,
                    nodes: cur.nodes.filter((n) => !delSet.has(n.id)),
                    edges: cur.edges.filter((ed) => !delSet.has(ed.id)),
                    strokes: cur.strokes.filter((st) => !delSet.has(st.id)),
                    paths: (cur.paths || []).filter((vp) => !delSet.has(vp.id)),
                  });
                  setSelectedMultiIds([]);
                }}
                className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] cursor-pointer"
                title="Delete all selected"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {selectedNode ? (
            <div className="px-3 py-1.5 rounded-xl ont-dropdown flex flex-wrap items-center gap-2 text-[12px]">
              <div className="flex items-center gap-1">
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => updateNode(selectedNode.id, { color: ck }, true)}
                    title={COLOR_STYLES[ck].label}
                    className={`w-4.5 h-4.5 rounded-full cursor-pointer border ${
                      selectedNode.color === ck ? 'ring-2 ring-[var(--accent)] scale-110' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: ck === 'ink' ? 'var(--ink)' : COLOR_STYLES[ck].stroke }}
                  />
                ))}
                <ColorSpectrumPicker
                  value={resolveCanvasColor(selectedNode.color).stroke}
                  title="Pick any color from spectrum"
                  onChange={(hex) => updateNode(selectedNode.id, { color: hex }, false)}
                />
              </div>
              {selectedNode.type !== 'text' && selectedNode.type !== 'icon' && selectedNode.type !== 'image' ? (
                <button
                  type="button"
                  onClick={() => updateNode(selectedNode.id, { fill: !selectedNode.fill }, true)}
                  className={`px-2 py-0.5 rounded border cursor-pointer text-[11px] ${
                    selectedNode.fill ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  Fill
                </button>
              ) : null}
              {selectedNode.type !== 'icon' && selectedNode.type !== 'image' && selectedNode.type !== 'text' ? (
                <button
                  type="button"
                  onClick={() => updateNode(selectedNode.id, { dashed: !selectedNode.dashed }, true)}
                  className={`px-2 py-0.5 rounded border cursor-pointer text-[11px] ${
                    selectedNode.dashed ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  Dashed
                </button>
              ) : null}
              {selectedNode.type === 'text' ? (
                <div className="inline-flex items-center gap-0.5 border border-[var(--border-subtle)] rounded px-1">
                  {[14, 18, 26].map((fs, i) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => updateNode(selectedNode.id, { fontSize: fs }, true)}
                      className={`px-1.5 py-0.5 text-[11px] cursor-pointer ${
                        (selectedNode.fontSize || 16) === fs ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {['S', 'M', 'L'][i]}
                    </button>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => duplicateNode(selectedNode.id)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Duplicate"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteNode(selectedNode.id)}
                className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] cursor-pointer"
                title="Delete (Del)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {selectedEdge ? (
            <div className="px-3 py-1.5 rounded-xl ont-dropdown flex flex-wrap items-center gap-2 text-[12px]">
              <div className="flex items-center gap-1">
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => updateEdge(selectedEdge.id, { color: ck })}
                    className={`w-4 h-4 rounded-full cursor-pointer border ${
                      selectedEdge.color === ck ? 'ring-2 ring-[var(--accent)]' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: ck === 'ink' ? 'var(--ink)' : COLOR_STYLES[ck].stroke }}
                  />
                ))}
                <ColorSpectrumPicker
                  value={resolveCanvasColor(selectedEdge.color).stroke}
                  title="Pick arrow color from spectrum"
                  onChange={(hex) => updateEdge(selectedEdge.id, { color: hex }, false)}
                />
              </div>
              {(['bendable', 'curved', 'elbow', 'straight'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    updateEdge(selectedEdge.id, {
                      style: st,
                      ...(st === 'bendable' ? {} : { bendX: undefined, bendY: undefined }),
                    })
                  }
                  className={`px-2 py-0.5 rounded border text-[11px] capitalize cursor-pointer ${
                    selectedEdge.style === st
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {st}
                </button>
              ))}
              {selectedEdge.style === 'bendable' ? (
                <button
                  type="button"
                  onClick={() => updateEdge(selectedEdge.id, { bendX: undefined, bendY: undefined })}
                  className="px-2 py-0.5 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                  title="Reset curve"
                >
                  Reset
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => updateEdge(selectedEdge.id, { dashed: !selectedEdge.dashed })}
                className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                  selectedEdge.dashed ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                Dashed
              </button>
              <button
                type="button"
                onClick={() => updateEdge(selectedEdge.id, { arrowStart: !selectedEdge.arrowStart, arrowEnd: true })}
                className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                  selectedEdge.arrowStart ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
                title="Double-headed arrow"
              >
                ↔
              </button>
              <input
                type="text"
                value={selectedEdge.label || ''}
                onChange={(e) => updateEdge(selectedEdge.id, { label: e.target.value }, false)}
                placeholder="Label…"
                className="w-[84px] input-field rounded px-2 py-0.5 text-[11px]"
              />
              <button
                type="button"
                onClick={() => deleteEdge(selectedEdge.id)}
                className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] cursor-pointer"
                title="Delete arrow"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {/* More Shapes Popover */}
          {shapePickerOpen ? (
            <div className="p-2.5 rounded-xl surface-elevated grid grid-cols-5 sm:grid-cols-7 gap-1.5 max-w-[430px]">
              {VECTOR_SHAPES.map((s) => (
                <button
                  key={s.type}
                  type="button"
                  title={s.label}
                  onClick={() => {
                    setPendingShape(s.type);
                    setShapePickerOpen(false);
                    setPendingIcon(null);
                    setTool('select');
                  }}
                  className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer flex flex-col items-center gap-1"
                >
                  {s.preview}
                  <span className="text-[9.5px] text-[var(--ink-muted)] truncate max-w-[54px]">
                    {s.label.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {/* Vector Icons Popover (36 icons) */}
          {iconPickerOpen ? (
            <div className="p-2.5 rounded-xl surface-elevated grid grid-cols-6 sm:grid-cols-9 gap-1.5 max-h-[240px] overflow-y-auto">
              {VECTOR_ICONS.map(({ name, label, Icon }) => (
                <button
                  key={name}
                  type="button"
                  title={label}
                  onClick={() => {
                    setPendingIcon(name);
                    setIconPickerOpen(false);
                    setPendingShape(null);
                    setTool('select');
                  }}
                  className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer flex items-center justify-center"
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          ) : null}

          {/* Main Dock */}
          {selectedStroke ? (
            <div className="px-3 py-1.5 rounded-xl ont-dropdown flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-[10.5px] font-mono-ui uppercase text-[var(--accent)]">Drawing</span>
              <div className="flex items-center gap-1">
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => updateStroke(selectedStroke.id, { color: ck })}
                    className={`w-4 h-4 rounded-full cursor-pointer border ${
                      selectedStroke.color === ck ? 'ring-2 ring-[var(--accent)]' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: ck === 'ink' ? 'var(--ink)' : COLOR_STYLES[ck].stroke }}
                  />
                ))}
                <ColorSpectrumPicker
                  value={resolveCanvasColor(selectedStroke.color).stroke}
                  title="Pick drawing color from spectrum"
                  onChange={(hex) => updateStroke(selectedStroke.id, { color: hex }, false)}
                />
              </div>
              {[1.5, 2.5, 4, 7, 12].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateStroke(selectedStroke.id, { width: w })}
                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-mono-ui border cursor-pointer ${
                    selectedStroke.width === w
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {w}px
                </button>
              ))}
              <button
                type="button"
                onClick={() => duplicateStroke(selectedStroke.id)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Duplicate drawing"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteStroke(selectedStroke.id)}
                className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] cursor-pointer"
                title="Delete drawing (Del)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {selectedPath ? (
            <div className="px-3 py-1.5 rounded-xl ont-dropdown flex flex-wrap items-center gap-2 text-[12px]">
              <div className="flex items-center gap-1">
                {COLOR_KEYS.map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => updateVectorPath(selectedPath.id, { color: ck })}
                    className={`w-4 h-4 rounded-full cursor-pointer border ${
                      selectedPath.color === ck ? 'ring-2 ring-[var(--accent)]' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: ck === 'ink' ? 'var(--ink)' : COLOR_STYLES[ck].stroke }}
                  />
                ))}
                <ColorSpectrumPicker
                  value={resolveCanvasColor(selectedPath.color).stroke}
                  title="Pick vector path color from spectrum"
                  onChange={(hex) => updateVectorPath(selectedPath.id, { color: hex }, false)}
                />
              </div>
              {[1.5, 2.5, 4, 7].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateVectorPath(selectedPath.id, { strokeWidth: w })}
                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-mono-ui border cursor-pointer ${
                    selectedPath.strokeWidth === w
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {w}px
                </button>
              ))}
              <button
                type="button"
                onClick={() => updateVectorPath(selectedPath.id, { fill: !selectedPath.fill })}
                className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                  selectedPath.fill ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                Fill
              </button>
              <button
                type="button"
                onClick={() => updateVectorPath(selectedPath.id, { closed: !selectedPath.closed })}
                className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                  selectedPath.closed ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                Closed
              </button>
              <button
                type="button"
                onClick={() => duplicateVectorPath(selectedPath.id)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Duplicate vector"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteVectorPath(selectedPath.id)}
                className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] cursor-pointer"
                title="Delete vector path"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {tool === 'pencil' || tool === 'pen' ? (
            <div className="px-3 py-1 rounded-xl surface-elevated flex items-center gap-2 text-[11.5px]">
              <span className="text-[var(--ink-muted)] font-mono-ui text-[10.5px] uppercase">
                {tool === 'pencil' ? 'Pencil Width:' : 'Pen Stroke:'}
              </span>
              {[1.5, 2.5, 4, 7, 12].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPencilWidth(w)}
                  className={`px-2 py-0.5 rounded border font-mono-ui text-[10.5px] cursor-pointer flex items-center gap-1 ${
                    pencilWidth === w
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <span className="rounded-full bg-current" style={{ width: `${Math.min(10, w + 2)}px`, height: `${Math.min(10, w + 2)}px` }} />
                  {w}px
                </button>
              ))}
              {tool === 'pen' && activePenPath ? (
                <div className="ml-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={undoPenPoint}
                    className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] text-[11px] cursor-pointer"
                  >
                    Undo Point
                  </button>
                  {activePenPath.points.length >= 2 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => finishPenPath(true)}
                        className="px-2 py-0.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] cursor-pointer"
                      >
                        Close Shape
                      </button>
                      <button
                        type="button"
                        onClick={() => finishPenPath(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg btn-primary text-[11px] cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Finish Open (Enter)
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      activePenPathRef.current = null;
                      draggingPenHandleRef.current = null;
                      setActivePenPath(null);
                      setDraggingPenHandle(null);
                    }}
                    className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)] text-[var(--danger)] text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="px-2 py-1.5 rounded-2xl surface-elevated flex items-center gap-0.5 overflow-x-auto max-w-[96vw]">
            <HoverHint title="Select / Edit Blocks" desc="Move shapes, edit Bezier handles, or click directly through to edit Notion text blocks" shortcut="V" side="top">
              <ToolBtn active={tool === 'select' && !pendingIcon && !pendingShape} onClick={() => { setTool('select'); setPendingIcon(null); setPendingShape(null); }} title="Select / Move (V)" icon={<MousePointer2 className="w-4 h-4" />} />
            </HoverHint>
            <HoverHint title="Free Text" desc="Click anywhere on canvas to place floating text" shortcut="T" side="top">
              <ToolBtn active={tool === 'text'} onClick={() => { setTool('text'); setPendingIcon(null); setPendingShape(null); }} title="Free Text (T)" icon={<Type className="w-4 h-4" />} />
            </HoverHint>
            <HoverHint title="Sticky Note" desc="Place a colored sticky note card" shortcut="N" side="top">
              <ToolBtn active={tool === 'sticky'} onClick={() => { setTool('sticky'); setPendingIcon(null); setPendingShape(null); }} title="Sticky Note (N)" icon={<StickyNote className="w-4 h-4" />} />
            </HoverHint>

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={tool === 'rect'} onClick={() => { setTool('rect'); setPendingIcon(null); setPendingShape(null); }} title="Rectangle (R)" icon={<Square className="w-4 h-4" />} />
            <ToolBtn active={tool === 'ellipse'} onClick={() => { setTool('ellipse'); setPendingIcon(null); setPendingShape(null); }} title="Circle (O) — hold Shift while resizing for oval" icon={<Circle className="w-4 h-4" />} />
            <ToolBtn active={tool === 'diamond'} onClick={() => { setTool('diamond'); setPendingIcon(null); setPendingShape(null); }} title="Diamond / Decision (D)" icon={<Diamond className="w-4 h-4" />} />
            <ToolBtn active={shapePickerOpen || Boolean(pendingShape)} onClick={() => { setShapePickerOpen((v) => !v); setIconPickerOpen(false); }} title="More Vector Shapes (Database, Cloud, Hexagon, Star, Bubble, Frame…)" icon={<Shapes className="w-4 h-4" />} />

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={tool === 'arrow'} onClick={() => { setTool('arrow'); setPendingIcon(null); setPendingShape(null); }} title="Connect Arrow (A)" icon={<ArrowUpRight className="w-4 h-4" />} />
            <ToolBtn active={tool === 'bend_arrow'} onClick={() => { setTool('bend_arrow'); setPendingIcon(null); setPendingShape(null); }} title="Bendable Arrow (B) — drag midpoint handle" icon={<Spline className="w-4 h-4" />} />
            <HoverHint title="Pencil (Freehand)" desc="Sketch freehand strokes with selectable width" shortcut="L" side="top">
              <ToolBtn active={tool === 'pencil'} onClick={() => { setTool('pencil'); setPendingIcon(null); setPendingShape(null); }} title="Pencil Freehand (L)" icon={<Pencil className="w-4 h-4" />} />
            </HoverHint>
            <HoverHint title="Bezier Pen Tool" desc="Adobe Illustrator-style vector tool: click anchors, drag to pull Bezier handles, click start point to close, Enter to finish" shortcut="P" side="top">
              <ToolBtn active={tool === 'pen'} onClick={() => { setTool('pen'); setPendingIcon(null); setPendingShape(null); }} title="Bezier Pen Tool (P)" icon={<PenTool className="w-4 h-4" />} />
            </HoverHint>

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={iconPickerOpen || Boolean(pendingIcon)} onClick={() => { setIconPickerOpen((v) => !v); setShapePickerOpen(false); }} title="Vector Icon Stamps (36 icons)" icon={<Smile className="w-4 h-4" />} />
            <ToolBtn active={false} onClick={() => fileInputRef.current?.click()} title="Insert Image (or Ctrl+V)" icon={<ImageIcon className="w-4 h-4" />} />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadCanvasImage(file, 200, 180);
                e.target.value = '';
              }}
            />

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <div className="flex items-center gap-1 px-1">
              {(['amber', 'sky', 'emerald', 'rose', 'violet'] as CanvasColor[]).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => setDefaultColor(ck)}
                  title={`Color: ${COLOR_STYLES[ck].label}`}
                  className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                    defaultColor === ck ? 'ring-2 ring-[var(--ink)] scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: COLOR_STYLES[ck].stroke }}
                />
              ))}
              <ColorSpectrumPicker
                value={resolveCanvasColor(defaultColor).stroke}
                title="Pick custom drawing color from spectrum"
                onChange={(hex) => setDefaultColor(hex)}
              />
            </div>

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={false} disabled={!history.length} onClick={handleUndo} title="Undo (Ctrl+Z)" icon={<Undo2 className="w-4 h-4" />} />
            <ToolBtn active={false} disabled={!data.nodes.length && !data.edges.length && !data.strokes.length && !(data.paths || []).length} onClick={() => { commit({ nodes: [], edges: [], strokes: [], paths: [], showDotGrid: true }); setSelectedNodeId(null); setSelectedEdgeId(null); setSelectedPathId(null); }} title="Clear Free Write layer" icon={<Trash2 className="w-4 h-4 text-[var(--danger)]" />} />
          </div>

          {pendingIcon || pendingShape ? (
            <div className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-medium">
              Click anywhere on canvas to place {pendingShape || pendingIcon} · Esc to cancel
            </div>
          ) : tool === 'pen' ? (
            <div className="px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--accent)]/45 text-[var(--ink)] text-[11px]">
              Pen Tool: click points · drag for curves · click first square to close · Enter to finish · Esc to cancel
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function renderNodeVisual(
  node: CanvasNode,
  cs: (typeof COLOR_STYLES)[CanvasColor],
  isSel: boolean,
  isEditing: boolean,
  IconComp: React.FC<{ className?: string }> | null,
  onChange: (val: string) => void,
  onBlur: () => void
) {
  const dash = node.dashed ? '5 4' : undefined;
  const sw = node.strokeWidth || 2;
  const fill = node.fill ? cs.fillBg : 'transparent';

  switch (node.type) {
    case 'text':
      return (
        <div className={`w-full h-full flex items-start px-1 py-0.5 rounded ${isSel ? 'ring-1 ring-[var(--accent)]' : ''}`}>
          {isEditing ? (
            <textarea autoFocus value={node.text || ''} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} className="w-full h-full bg-transparent border-0 outline-none resize-none font-medium" style={{ color: cs.text, fontSize: `${node.fontSize || 16}px` }} />
          ) : (
            <div className="w-full h-full whitespace-pre-wrap break-words font-medium leading-snug" style={{ color: cs.text, fontSize: `${node.fontSize || 16}px` }}>
              {node.text || 'Text'}
            </div>
          )}
        </div>
      );
    case 'sticky':
      return (
        <div
          className={`w-full h-full rounded-xl p-3 border shadow-sm flex items-start ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`}
          style={{ backgroundColor: cs.stickyBg, borderColor: cs.stroke, borderStyle: node.dashed ? 'dashed' : 'solid', borderWidth: `${sw}px`, backdropFilter: 'blur(6px)' }}
        >
          {isEditing ? (
            <textarea autoFocus value={node.text || ''} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} className="w-full h-full bg-transparent border-0 outline-none resize-none text-[13.5px] leading-snug text-[var(--ink)]" />
          ) : (
            <div className="w-full h-full whitespace-pre-wrap break-words text-[13.5px] leading-snug text-[var(--ink)]">{node.text}</div>
          )}
        </div>
      );
    case 'frame':
      return (
        <div
          className={`w-full h-full rounded-2xl p-2.5 flex items-start pointer-events-none ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`}
          style={{ border: `${sw}px dashed ${cs.stroke}`, backgroundColor: node.fill ? cs.fillBg : 'rgba(255,255,255,0.015)' }}
        >
          {isEditing ? (
            <input autoFocus type="text" value={node.text || ''} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} className="bg-transparent border-0 outline-none text-[11.5px] font-semibold uppercase tracking-wider pointer-events-auto" style={{ color: cs.text }} />
          ) : (
            <span className="text-[11.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-canvas)]/80 pointer-events-auto cursor-move" style={{ color: cs.text }}>
              {node.text || 'Frame'}
            </span>
          )}
        </div>
      );
    case 'rect':
      return (
        <div className={`w-full h-full rounded-xl flex items-center justify-center px-3 ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`} style={{ backgroundColor: fill, border: `${sw}px ${node.dashed ? 'dashed' : 'solid'} ${cs.stroke}` }}>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} />
        </div>
      );
    case 'pill':
      return (
        <div className={`w-full h-full rounded-full flex items-center justify-center px-4 ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`} style={{ backgroundColor: fill, border: `${sw}px ${node.dashed ? 'dashed' : 'solid'} ${cs.stroke}` }}>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} />
        </div>
      );
    case 'ellipse':
      return (
        <div className={`w-full h-full rounded-full flex items-center justify-center px-3 ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`} style={{ backgroundColor: fill, border: `${sw}px ${node.dashed ? 'dashed' : 'solid'} ${cs.stroke}` }}>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} />
        </div>
      );
    case 'diamond':
      return (
        <div className="w-full h-full relative flex items-center justify-center">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="50,3 97,50 50,97 3,50" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="70%" />
        </div>
      );
    case 'triangle':
      return (
        <div className="w-full h-full relative flex items-end justify-center pb-3">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="50,4 97,95 3,95" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="65%" />
        </div>
      );
    case 'parallelogram':
      return (
        <div className="w-full h-full relative flex items-center justify-center">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="18,4 97,4 82,96 3,96" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="68%" />
        </div>
      );
    case 'hexagon':
      return (
        <div className="w-full h-full relative flex items-center justify-center">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="22,4 78,4 97,50 78,96 22,96 3,50" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="72%" />
        </div>
      );
    case 'cylinder':
      return (
        <div className="w-full h-full relative flex items-center justify-center pt-3">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <path d="M 6,16 v 68 c 0,8 20,13 44,13 s 44,-5 44,-13 v -68" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeDasharray={dash} />
            <ellipse cx="50" cy="16" rx="44" ry="12" fill={node.fill ? cs.stickyBg : 'var(--bg-canvas)'} stroke={cs.stroke} strokeWidth={sw} strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="80%" />
        </div>
      );
    case 'cloud':
      return (
        <div className="w-full h-full relative flex items-center justify-center pt-2">
          <svg viewBox="0 0 120 80" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <path d="M 28,66 H 92 A 20,20 0 0 0 96,26 A 26,26 0 0 0 46,20 A 20,20 0 0 0 28,66 Z" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="70%" />
        </div>
      );
    case 'star_shape':
      return (
        <div className="w-full h-full relative flex items-center justify-center pt-1">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="50,3 63,34 97,36 71,58 79,92 50,74 21,92 29,58 3,36 37,34" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="54%" />
        </div>
      );
    case 'pentagon':
      return (
        <div className="w-full h-full relative flex items-center justify-center pt-2">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <polygon points="50,3 97,37 79,95 21,95 3,37" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="65%" />
        </div>
      );
    case 'callout_bubble':
      return (
        <div className="w-full h-full relative flex items-center justify-center pb-4 px-3">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <path d="M 10,6 H 90 Q 96,6 96,12 V 68 Q 96,74 90,74 H 42 L 22,94 V 74 H 10 Q 4,74 4,68 V 12 Q 4,6 10,6 Z" fill={fill} stroke={cs.stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
          </svg>
          <ShapeLabel editing={isEditing} text={node.text || ''} onChange={onChange} onBlur={onBlur} maxWidth="84%" />
        </div>
      );
    case 'icon':
      return IconComp ? (
        <div className={`w-full h-full flex items-center justify-center rounded-xl ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`} style={{ color: cs.stroke }}>
          <IconComp className="w-[74%] h-[74%]" />
        </div>
      ) : null;
    case 'image':
      return node.imageUrl ? (
        <div className={`w-full h-full rounded-xl overflow-hidden border border-[var(--border-strong)] bg-black/20 ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`}>
          <img src={node.imageUrl} alt="Canvas asset" className="w-full h-full object-contain pointer-events-none" draggable={false} />
        </div>
      ) : null;
  }
}

function ToolBtn({
  active,
  disabled,
  title,
  icon,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`p-2 rounded-xl cursor-pointer transition-colors shrink-0 disabled:opacity-35 ${
        active
          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)]'
      }`}
    >
      {icon}
    </button>
  );
}

function ShapeLabel({
  editing,
  text,
  onChange,
  onBlur,
  maxWidth = '92%',
}: {
  editing: boolean;
  text: string;
  onChange: (val: string) => void;
  onBlur: () => void;
  maxWidth?: string;
}) {
  if (editing) {
    return (
      <input
        autoFocus
        type="text"
        value={text}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') onBlur();
        }}
        onChange={(e) => onChange(e.target.value)}
        style={{ maxWidth }}
        className="relative z-10 w-full bg-transparent border-0 outline-none text-center text-[13px] font-medium text-[var(--ink)]"
      />
    );
  }
  return (
    <span style={{ maxWidth }} className="relative z-10 text-center text-[13px] font-medium text-[var(--ink)] truncate px-1">
      {text}
    </span>
  );
}

/* Keep Triangle icon import clean */
void Triangle;
