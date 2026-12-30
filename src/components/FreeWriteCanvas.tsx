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
  Grid3X3,
  Undo2,
  Trash2,
  Copy,
  Shapes,
  Spline,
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
  CanvasStroke,
  PageCanvasData,
  PortSide,
} from '../types';
import { makeId } from '../lib/platforms';

type Tool =
  | 'select'
  | 'text'
  | 'sticky'
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'arrow'
  | 'bend_arrow'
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
    label: 'Circle / Oval',
    preview: <svg viewBox="0 0 32 24" className="w-6 h-5"><ellipse cx="16" cy="12" rx="13" ry="8" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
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
}

export function FreeWriteCanvas({
  active,
  data,
  onChange,
  hiddenHeadingIds,
  resolveHeadingId,
}: FreeWriteCanvasProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<Tool>('select');
  const [defaultColor, setDefaultColor] = useState<CanvasColor>('amber');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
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

  const dataRef = useRef(data);
  dataRef.current = data;

  const nodeMap = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data.nodes]);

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
      setEditingNodeId(null);
      setIconPickerOpen(false);
      setShapePickerOpen(false);
      setConnecting(null);
      setDragBend(null);
      setActiveStroke(null);
      setPendingIcon(null);
      setPendingShape(null);
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId) {
          e.preventDefault();
          deleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          deleteEdge(selectedEdgeId);
        }
        return;
      }
      if (e.key === 'Escape') {
        setTool('select');
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        setIconPickerOpen(false);
        setShapePickerOpen(false);
        setPendingIcon(null);
        setPendingShape(null);
        setConnecting(null);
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
          await uploadCanvasImage(file, 220, 220);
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
      linkedHeadingId: resolveHeadingId ? resolveHeadingId(y) : null,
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
      ellipse: { w: 140, h: 86, text: 'Node', fill: true },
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
      linkedHeadingId: resolveHeadingId ? resolveHeadingId(nodeY) : null,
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
    if (tool === 'pen') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveStroke({ id: makeId('st'), points: [[pt.x, pt.y]], color: defaultColor, width: 2.5 });
      return;
    }
    if (tool === 'arrow' || tool === 'bend_arrow') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setConnecting({
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        bendable: tool === 'bend_arrow',
      });
      return;
    }
    if (tool !== 'select') {
      createShapeAt(tool, pt.x, pt.y);
    }
  };

  const handleGlobalPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active) return;
    const pt = getLocalCoords(e.clientX, e.clientY);

    if (dragBend) {
      updateEdge(dragBend.edgeId, { style: 'bendable', bendX: Math.round(pt.x), bendY: Math.round(pt.y) }, false);
      return;
    }

    if (dragNode) {
      const nx = Math.max(4, Math.round(dragNode.origX + (pt.x - dragNode.startX)));
      const ny = Math.max(4, Math.round(dragNode.origY + (pt.y - dragNode.startY)));
      updateNode(dragNode.id, { x: nx, y: ny }, false);
      return;
    }

    if (resizeNode) {
      const nw = Math.max(44, Math.round(resizeNode.origW + (pt.x - resizeNode.startX)));
      const nh = Math.max(32, Math.round(resizeNode.origH + (pt.y - resizeNode.startY)));
      updateNode(resizeNode.id, { w: nw, h: nh }, false);
      return;
    }

    if (activeStroke) {
      setActiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, [Math.round(pt.x), Math.round(pt.y)]] } : null
      );
      return;
    }

    if (connecting) {
      let hoverNodeId: string | undefined;
      let hoverSide: PortSide | undefined;
      let tx = pt.x;
      let ty = pt.y;
      for (const n of data.nodes) {
        if (n.id === connecting.fromId) continue;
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

  const handleGlobalPointerUp = () => {
    if (dragBend) setDragBend(null);
    if (dragNode) {
      if (resolveHeadingId) {
        const curNode = dataRef.current.nodes.find((n) => n.id === dragNode.id);
        if (curNode) {
          const nextHeadingId = resolveHeadingId(curNode.y);
          if (curNode.linkedHeadingId !== nextHeadingId) {
            updateNode(curNode.id, { linkedHeadingId: nextHeadingId }, false);
          }
        }
      }
      setDragNode(null);
    }
    if (resizeNode) setResizeNode(null);

    if (activeStroke) {
      if (activeStroke.points.length >= 2) {
        commit({ ...dataRef.current, strokes: [...dataRef.current.strokes, activeStroke] });
      }
      setActiveStroke(null);
    }

    if (connecting) {
      const dist = Math.hypot(connecting.x2 - connecting.x1, connecting.y2 - connecting.y1);
      const midX = Math.round((connecting.x1 + connecting.x2) / 2);
      const midY = Math.round((connecting.y1 + connecting.y2) / 2);
      const isBend = Boolean(connecting.bendable);

      if (connecting.fromId && connecting.hoverNodeId && connecting.hoverNodeId !== connecting.fromId) {
        const edge: CanvasEdge = {
          id: makeId('ed'),
          fromId: connecting.fromId,
          fromSide: connecting.fromSide || 'right',
          toId: connecting.hoverNodeId,
          toSide: connecting.hoverSide || 'left',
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
        const edge: CanvasEdge = {
          id: makeId('ed'),
          x1: connecting.x1,
          y1: connecting.y1,
          x2: connecting.x2,
          y2: connecting.y2,
          style: isBend ? 'bendable' : 'straight',
          bendX: isBend ? midX : undefined,
          bendY: isBend ? midY - 65 : undefined,
          arrowEnd: true,
          color: defaultColor,
          strokeWidth: 2,
        };
        commit({ ...dataRef.current, edges: [...dataRef.current.edges, edge] });
        setSelectedEdgeId(edge.id);
        setSelectedNodeId(null);
      }
      setConnecting(null);
    }
  };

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
        if (e.fromId && !visibleNodeIds.has(e.fromId)) return false;
        if (e.toId && !visibleNodeIds.has(e.toId)) return false;
        return true;
      }),
    [data.edges, visibleNodeIds]
  );

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
  const selectedEdge = selectedEdgeId ? data.edges.find((e) => e.id === selectedEdgeId) : undefined;

  const cursorClass =
    !active
      ? ''
      : tool === 'pen' || tool === 'arrow' || tool === 'bend_arrow'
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
        onPointerMove={handleGlobalPointerMove}
        onPointerUp={handleGlobalPointerUp}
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
          active ? 'pointer-events-auto' : 'pointer-events-none'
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
            {COLOR_KEYS.map((ck) => (
              <marker
                key={ck}
                id={`arrow-end-${ck}`}
                viewBox="0 0 12 12"
                refX="10"
                refY="6"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 1 1.5 L 10.5 6 L 1 10.5 L 3.2 6 z" fill={COLOR_STYLES[ck].stroke} />
              </marker>
            ))}
          </defs>

          {data.strokes.map((st) => (
            <path
              key={st.id}
              d={strokeToPath(st.points)}
              fill="none"
              stroke={COLOR_STYLES[st.color]?.stroke || '#E8A84B'}
              strokeWidth={st.width || 2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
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

          {visibleEdges.map((edge) => {
            let p1 = { x: edge.x1 || 0, y: edge.y1 || 0, nx: 1, ny: 0 };
            let p2 = { x: edge.x2 || 0, y: edge.y2 || 0, nx: -1, ny: 0 };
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
              edge.bendY
            );
            const cKey = edge.color === 'none' ? 'ink' : edge.color || 'amber';
            const strokeColor = COLOR_STYLES[cKey]?.stroke || '#E8A84B';
            const isSel = active && selectedEdgeId === edge.id;

            return (
              <g key={edge.id}>
                {active ? (
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    className="pointer-events-auto cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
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
                  markerEnd={edge.arrowEnd !== false ? `url(#arrow-end-${cKey})` : undefined}
                  markerStart={edge.arrowStart ? `url(#arrow-end-${cKey})` : undefined}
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
                        e.stopPropagation();
                        setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                        setDragBend({ edgeId: edge.id });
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
              stroke={COLOR_STYLES[defaultColor].stroke}
              strokeWidth={2}
              strokeDasharray="5 4"
              markerEnd={`url(#arrow-end-${defaultColor === 'none' ? 'ink' : defaultColor})`}
            />
          ) : null}
        </svg>

        {/* Nodes */}
        {visibleNodes.map((node) => {
          const isSel = active && selectedNodeId === node.id;
          const isEditing = active && editingNodeId === node.id;
          const isHoverTarget = connecting?.hoverNodeId === node.id;
          const cs = COLOR_STYLES[node.color] || COLOR_STYLES.amber;
          const IconComp =
            node.type === 'icon'
              ? VECTOR_ICONS.find((i) => i.name === node.iconName)?.Icon || Star
              : null;

          return (
            <div
              key={node.id}
              onPointerDown={(e) => {
                if (!active || isEditing) return;
                e.stopPropagation();
                if (isArrowTool) {
                  const pt = getLocalCoords(e.clientX, e.clientY);
                  startPortConnect(e, node, nearestPort(node, pt.x, pt.y));
                  return;
                }
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
                const pt = getLocalCoords(e.clientX, e.clientY);
                setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                setDragNode({
                  id: node.id,
                  startX: pt.x,
                  startY: pt.y,
                  origX: node.x,
                  origY: node.y,
                });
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
              className={`absolute group/node select-none ${
                active ? 'pointer-events-auto' : 'pointer-events-none'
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
                        e.stopPropagation();
                        const pt = getLocalCoords(e.clientX, e.clientY);
                        setHistory((prev) => [...prev.slice(-24), dataRef.current]);
                        setResizeNode({
                          id: node.id,
                          startX: pt.x,
                          startY: pt.y,
                          origW: node.w,
                          origH: node.h,
                        });
                      }}
                      title="Drag to resize"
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
          {selectedNode ? (
            <div className="px-3 py-1.5 rounded-xl surface-elevated flex flex-wrap items-center gap-2 text-[12px]">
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
            <div className="px-3 py-1.5 rounded-xl surface-elevated flex flex-wrap items-center gap-2 text-[12px]">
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
          <div className="px-2 py-1.5 rounded-2xl surface-elevated flex items-center gap-0.5 overflow-x-auto max-w-[96vw]">
            <ToolBtn active={tool === 'select' && !pendingIcon && !pendingShape} onClick={() => { setTool('select'); setPendingIcon(null); setPendingShape(null); }} title="Select / Move (V)" icon={<MousePointer2 className="w-4 h-4" />} />
            <ToolBtn active={tool === 'text'} onClick={() => { setTool('text'); setPendingIcon(null); setPendingShape(null); }} title="Free Text (T)" icon={<Type className="w-4 h-4" />} />
            <ToolBtn active={tool === 'sticky'} onClick={() => { setTool('sticky'); setPendingIcon(null); setPendingShape(null); }} title="Sticky Note (N)" icon={<StickyNote className="w-4 h-4" />} />

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={tool === 'rect'} onClick={() => { setTool('rect'); setPendingIcon(null); setPendingShape(null); }} title="Rectangle (R)" icon={<Square className="w-4 h-4" />} />
            <ToolBtn active={tool === 'ellipse'} onClick={() => { setTool('ellipse'); setPendingIcon(null); setPendingShape(null); }} title="Circle (O)" icon={<Circle className="w-4 h-4" />} />
            <ToolBtn active={tool === 'diamond'} onClick={() => { setTool('diamond'); setPendingIcon(null); setPendingShape(null); }} title="Diamond (D)" icon={<Diamond className="w-4 h-4" />} />
            <ToolBtn active={shapePickerOpen || Boolean(pendingShape)} onClick={() => { setShapePickerOpen((v) => !v); setIconPickerOpen(false); }} title="More Vector Shapes (Database, Cloud, Hexagon, Parallelogram, Star, Bubble, Frame…)" icon={<Shapes className="w-4 h-4" />} />

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={tool === 'arrow'} onClick={() => { setTool('arrow'); setPendingIcon(null); setPendingShape(null); }} title="Arrow / Connect (A)" icon={<ArrowUpRight className="w-4 h-4" />} />
            <ToolBtn active={tool === 'bend_arrow'} onClick={() => { setTool('bend_arrow'); setPendingIcon(null); setPendingShape(null); }} title="Bendable Curved Arrow (B) — drag midpoint handle to bend" icon={<Spline className="w-4 h-4" />} />
            <ToolBtn active={tool === 'pen'} onClick={() => { setTool('pen'); setPendingIcon(null); setPendingShape(null); }} title="Freehand Pen (P)" icon={<PenTool className="w-4 h-4" />} />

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
            </div>

            <div className="w-px h-5 bg-[var(--border-strong)] mx-1" />

            <ToolBtn active={data.showDotGrid !== false} onClick={() => commit({ ...dataRef.current, showDotGrid: data.showDotGrid === false ? true : false }, false)} title="Show subtle dotted grid pattern when Free Write is off" icon={<Grid3X3 className="w-4 h-4" />} />
            <ToolBtn active={false} disabled={!history.length} onClick={handleUndo} title="Undo (Ctrl+Z)" icon={<Undo2 className="w-4 h-4" />} />
            <ToolBtn active={false} disabled={!data.nodes.length && !data.edges.length && !data.strokes.length} onClick={() => { commit({ nodes: [], edges: [], strokes: [], showDotGrid: data.showDotGrid }); setSelectedNodeId(null); setSelectedEdgeId(null); }} title="Clear Free Write layer" icon={<Trash2 className="w-4 h-4 text-[var(--danger)]" />} />
          </div>

          {pendingIcon || pendingShape ? (
            <div className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-medium">
              Click anywhere on canvas to place {pendingShape || pendingIcon} · Esc to cancel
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
          className={`w-full h-full rounded-2xl p-2.5 flex items-start ${isSel ? 'ring-2 ring-[var(--accent)]' : ''}`}
          style={{ border: `${sw}px dashed ${cs.stroke}`, backgroundColor: node.fill ? cs.fillBg : 'rgba(255,255,255,0.015)' }}
        >
          {isEditing ? (
            <input autoFocus type="text" value={node.text || ''} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} className="bg-transparent border-0 outline-none text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: cs.text }} />
          ) : (
            <span className="text-[11.5px] font-semibold uppercase tracking-wider px-1" style={{ color: cs.text }}>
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
