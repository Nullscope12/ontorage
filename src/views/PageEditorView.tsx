import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  GripVertical,
  Plus,
  Trash2,
  Star,
  Image as ImageIcon,
  ChevronRight,
  ChevronDown,
  Check,
  Sparkles,
  Type,
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  Lightbulb,
  Link2,
  KanbanSquare,
  Loader2,
  Maximize2,
  Minimize2,
  Table2,
  Columns2,
  ListTree,
  Globe,
  FilePlus2,
  Calendar,
  MoreHorizontal,
  Copy,
  Download,
  ArrowUp,
  ArrowDown,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  PenLine,
  MessageSquare,
  Highlighter,
  Smile,
  LayoutTemplate,
  ClipboardList,
  FileCode2,
  X,
  Upload,
  Palette,
  BarChart3,
  Presentation,
  Search,
  Send,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import type {
  BlockBgColor,
  BlockType,
  DeckSpec,
  MediaItem,
  PageBlock,
  PageCanvasData,
  PageComment,
  PageDetail,
  PageMeta,
  TaskItem,
  VisualSpec,
  WorkspaceSettings,
} from '../types';
import { api } from '../lib/api';
import {
  COVER_PRESETS,
  formatTimestamp,
  looksLikeUrl,
  makeId,
  normalizeUrl,
} from '../lib/platforms';
import { convertVisualToCanvas } from '../lib/artifactToCanvas';
import { downloadMarkdown, pageToMarkdown } from '../lib/markdownExport';
import { CURATED_GOOGLE_FONTS, addGoogleFont, getAllFontOptions, getFontCssFamily, getPageFontClass } from '../lib/fonts';
import { sanitizeRichHtml, stripHtml, stripHtmlComments, toEditorHtml } from '../lib/richTextHtml';
import { TEMPLATES, type BlockTemplate } from '../lib/templates';
import { beautifyTableToHtml } from '../lib/beautifyTable';
import { parseClipboardToPasteResult } from '../lib/structuredPaste';
import { PAGE_ICON_CHOICES, PageIcon } from '../components/Icons';
import { MediaPlayerCard } from '../components/MediaPlayerCard';
import { RichPostText, extractUrls } from '../components/RichPostText';
import {
  BookmarkBlockView,
  CodeBlockChrome,
  ColumnsBlockEditor,
  ImageBlockView,
  SubpageBlockView,
  TableBlockEditor,
  TocBlockView,
} from '../components/NotionBlocks';
import { HtmlBlockView, FormBlockView } from '../components/RichBlocks';
import { VisualCanvasBlock } from '../components/VisualCanvasBlock';
import { DeckBlockView } from '../components/DeckBlockView';
import { EmojiVectorPicker } from '../components/EmojiVectorPicker';
import { CommentsPane } from '../components/CommentsPane';
import { HoverHint } from '../components/HoverPreview';
import { OntSelect } from '../components/OntSelect';
import { TemplateIcon } from '../components/TemplateIcon';
import { ColorSpectrumPicker } from '../components/ColorSpectrumPicker';
import { PlannerView } from './PlannerView';
import { FreeWriteCanvas } from '../components/FreeWriteCanvas';

export interface PageEditorActions {
  insertBlock: (type: BlockType) => void;
  insertArtifactBlock: (kind: 'visual' | 'deck', data: VisualSpec | DeckSpec) => void;
  convertVisualToCanvas: (spec: VisualSpec) => void;
  insertTemplate: (tpl: BlockTemplate) => void;
  toggleFreeWrite: () => void;
  toggleComments: () => void;
  exportPdf: () => void;
  exportMd: () => void;
  getCursorInfo: () => {
    activeBlockId: string | null;
    canvasPos: { x: number; y: number } | null;
  };
}

interface PageEditorViewProps {
  page: PageDetail;
  allPages: PageMeta[];
  tasks: TaskItem[];
  media: MediaItem[];
  settings: WorkspaceSettings;
  onUpdatePage: (id: string, patch: Partial<PageMeta>) => Promise<void>;
  onSaveBlocks: (id: string, blocks: PageBlock[]) => Promise<void>;
  onTrashPage: (id: string) => void;
  onCreateSubpage: (parentId: string, title?: string) => Promise<PageMeta>;
  onDuplicatePage: (page: PageDetail, blocks: PageBlock[]) => Promise<void>;
  onOpenPaste: () => void;
  onResolveUrlToMedia: (url: string, pageId: string) => Promise<MediaItem>;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => Promise<void>;
  onRefreshMedia: (item: MediaItem) => Promise<void>;
  onOpenTheatre: (item: MediaItem) => void;
  onCreateTask: (data: Partial<TaskItem>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onOpenPage: (pageId: string) => void;
  onAskAi?: (seed: { mode: 'visual' | 'deck' | 'chat'; prompt?: string; contextText?: string }) => void;
  externalSyncVersion?: number;
  canvasSyncVersion?: number;
  onRegisterActions?: (actions: PageEditorActions | null) => void;
}

type SlashAction =
  | BlockType
  | 'highlight_banner'
  | 'link_embed'
  | 'date_stamp'
  | 'template_picker'
  | 'emoji_picker'
  | 'vector_picker';

const SLASH_ITEMS: Array<{
  type: SlashAction;
  group: 'Basic' | 'Layout & Media' | 'Advanced';
  label: string;
  desc: string;
  cmd: string;
  keywords: string;
  icon: React.ReactNode;
}> = [
  // Basic Notion blocks
  { type: 'paragraph', group: 'Basic', label: 'Text', desc: 'Start writing with plain text', cmd: '/text', keywords: 'text paragraph plain', icon: <Type className="w-4 h-4" /> },
  { type: 'h1', group: 'Basic', label: 'Heading 1', desc: 'Big section heading', cmd: '/h1', keywords: 'h1 heading title large', icon: <Heading1 className="w-4 h-4" /> },
  { type: 'h2', group: 'Basic', label: 'Heading 2', desc: 'Medium section heading', cmd: '/h2', keywords: 'h2 heading section', icon: <Heading2 className="w-4 h-4" /> },
  { type: 'h3', group: 'Basic', label: 'Heading 3', desc: 'Small subheading', cmd: '/h3', keywords: 'h3 heading small', icon: <Heading3 className="w-4 h-4" /> },
  { type: 'h4', group: 'Basic', label: 'Heading 4', desc: 'Compact uppercase-ready subheading', cmd: '/h4', keywords: 'h4 heading micro subheading small', icon: <Heading3 className="w-3.5 h-3.5 opacity-80" /> },
  { type: 'todo', group: 'Basic', label: 'To-do list', desc: 'Track tasks with a checkbox', cmd: '/todo', keywords: 'todo check task checkbox', icon: <CheckSquare className="w-4 h-4" /> },
  { type: 'bullet', group: 'Basic', label: 'Bulleted list', desc: 'Create a simple bulleted list', cmd: '/bullet', keywords: 'bullet list ul', icon: <List className="w-4 h-4" /> },
  { type: 'numbered', group: 'Basic', label: 'Numbered list', desc: 'Create a list with numbering', cmd: '/numbered', keywords: 'numbered list ol step', icon: <ListOrdered className="w-4 h-4" /> },
  { type: 'toggle', group: 'Basic', label: 'Toggle list', desc: 'Hide and show details inside', cmd: '/toggle', keywords: 'toggle collapse dropdown', icon: <ChevronRight className="w-4 h-4" /> },
  { type: 'highlight_banner', group: 'Basic', label: 'Highlight Banner', desc: 'Left-bar tinted rule card with editable uppercase label', cmd: '/highlight', keywords: 'highlight banner rule callout card rose pink accent note', icon: <Highlighter className="w-4 h-4 text-[#f43f5e]" /> },
  { type: 'callout', group: 'Basic', label: 'Callout', desc: 'Make writing stand out', cmd: '/callout', keywords: 'callout note highlight tip', icon: <Lightbulb className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'quote', group: 'Basic', label: 'Quote', desc: 'Capture a quote', cmd: '/quote', keywords: 'quote blockquote', icon: <Quote className="w-4 h-4" /> },
  { type: 'code', group: 'Basic', label: 'Code', desc: 'Snippet with language & copy', cmd: '/code', keywords: 'code snippet mono', icon: <Code2 className="w-4 h-4" /> },
  { type: 'divider', group: 'Basic', label: 'Divider', desc: 'Visually divide blocks', cmd: '/divider', keywords: 'divider hr line separator', icon: <Minus className="w-4 h-4" /> },

  // Layout & Media blocks
  { type: 'table', group: 'Layout & Media', label: 'Table', desc: 'Editable spreadsheet-style table', cmd: '/table', keywords: 'table grid spreadsheet rows columns sheet', icon: <Table2 className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'columns', group: 'Layout & Media', label: 'Columns', desc: '2 or 3 side-by-side columns', cmd: '/columns', keywords: 'columns 2col 3col layout side split', icon: <Columns2 className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'link_embed', group: 'Layout & Media', label: 'Link Embed', desc: 'Playable X.com, YouTube, TikTok, Reel, MP4', cmd: '/link', keywords: 'link embed video post x twitter youtube tiktok instagram reel reddit bluesky mp4 media', icon: <Link2 className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'image', group: 'Layout & Media', label: 'Image', desc: 'Upload or embed an image', cmd: '/image', keywords: 'image img photo picture upload', icon: <ImageIcon className="w-4 h-4" /> },
  { type: 'bookmark', group: 'Layout & Media', label: 'Web Bookmark', desc: 'Compact link preview card', cmd: '/bookmark', keywords: 'bookmark web url card preview', icon: <Globe className="w-4 h-4" /> },

  // Advanced Notion blocks
  { type: 'html', group: 'Advanced', label: 'HTML Widget', desc: 'Sandboxed live HTML, CSS & JS block', cmd: '/html', keywords: 'html css js widget embed code iframe', icon: <FileCode2 className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'visual', group: 'Advanced', label: 'Visual / Diagram', desc: 'Napkin AI flowchart, timeline, mind map, charts', cmd: '/visual', keywords: 'visual diagram napkin chart flowchart timeline mindmap bar donut kpi', icon: <BarChart3 className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'deck', group: 'Advanced', label: 'Slide Deck (PPT)', desc: 'Interactive 16:9 deck with .pptx & Google Slides export', cmd: '/deck', keywords: 'deck slides ppt pptx powerpoint google presentation', icon: <Presentation className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'form', group: 'Advanced', label: 'Form', desc: 'Interactive form saving responses + CSV export', cmd: '/form', keywords: 'form survey feedback intake responses csv', icon: <ClipboardList className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'template_picker', group: 'Advanced', label: 'Templates', desc: 'Table, Form, Page & HTML widget templates', cmd: '/template', keywords: 'template templates table form page preset starter', icon: <LayoutTemplate className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'emoji_picker', group: 'Advanced', label: 'Emoji', desc: 'Insert an emoji inline', cmd: '/emoji', keywords: 'emoji icon face reaction', icon: <Smile className="w-4 h-4" /> },
  { type: 'vector_picker', group: 'Advanced', label: 'Inline Vector', desc: 'Insert a crisp vector icon inside text', cmd: '/vector', keywords: 'vector icon svg badge inline', icon: <Sparkles className="w-4 h-4 text-[var(--accent)]" /> },
  { type: 'toc', group: 'Advanced', label: 'Table of Contents', desc: 'Auto outline of page headings', cmd: '/toc', keywords: 'toc contents outline index headings', icon: <ListTree className="w-4 h-4" /> },
  { type: 'subpage', group: 'Advanced', label: 'Sub-page', desc: 'Create a nested page inside', cmd: '/page', keywords: 'page subpage child nested', icon: <FilePlus2 className="w-4 h-4" /> },
  { type: 'date_stamp', group: 'Advanced', label: 'Today’s Date', desc: 'Insert formatted date pill', cmd: '/date', keywords: 'date today calendar time', icon: <Calendar className="w-4 h-4" /> },
  { type: 'board_ref', group: 'Advanced', label: 'Planner Board', desc: 'Embed your live Kanban board', cmd: '/board', keywords: 'board kanban planner tasks database', icon: <KanbanSquare className="w-4 h-4 text-[var(--accent)]" /> },
];

const BLOCK_BG_COLORS: Array<{
  id: BlockBgColor;
  label: string;
  bg: string;
  swatch: string;
}> = [
  { id: 'none', label: 'None', bg: 'transparent', swatch: 'transparent' },
  { id: 'amber', label: 'Amber', bg: 'rgba(232, 168, 75, 0.12)', swatch: '#E8A84B' },
  { id: 'sky', label: 'Sky', bg: 'rgba(96, 165, 250, 0.12)', swatch: '#60A5FA' },
  { id: 'emerald', label: 'Emerald', bg: 'rgba(76, 195, 138, 0.12)', swatch: '#4CC38A' },
  { id: 'rose', label: 'Rose', bg: 'rgba(244, 114, 182, 0.12)', swatch: '#F472B6' },
  { id: 'violet', label: 'Violet', bg: 'rgba(167, 139, 250, 0.13)', swatch: '#A78BFA' },
  { id: 'slate', label: 'Slate', bg: 'rgba(148, 163, 184, 0.13)', swatch: '#94A3B8' },
  { id: 'lime', label: 'Lime', bg: 'rgba(163, 230, 53, 0.12)', swatch: '#A3E635' },
];

const TURN_INTO_TYPES: Array<{ type: BlockType; label: string }> = [
  { type: 'paragraph', label: 'Text' },
  { type: 'h1', label: 'Heading 1' },
  { type: 'h2', label: 'Heading 2' },
  { type: 'h3', label: 'Heading 3' },
  { type: 'h4', label: 'Heading 4' },
  { type: 'todo', label: 'To-do list' },
  { type: 'bullet', label: 'Bulleted list' },
  { type: 'numbered', label: 'Numbered list' },
  { type: 'toggle', label: 'Toggle list' },
  { type: 'callout', label: 'Callout / Highlight' },
  { type: 'quote', label: 'Quote' },
  { type: 'code', label: 'Code' },
];

const CALLOUT_COLORS: Array<{
  id: 'amber' | 'sky' | 'emerald' | 'rose' | 'neutral';
  label: string;
  bg: string;
  border: string;
  dot: string;
}> = [
  { id: 'amber', label: 'Amber', bg: 'var(--accent-soft)', border: 'rgba(232,168,75,0.28)', dot: '#E8A84B' },
  { id: 'sky', label: 'Sky', bg: 'rgba(96,165,250,0.1)', border: 'rgba(96,165,250,0.28)', dot: '#60A5FA' },
  { id: 'emerald', label: 'Emerald', bg: 'rgba(76,195,138,0.1)', border: 'rgba(76,195,138,0.28)', dot: '#4CC38A' },
  { id: 'rose', label: 'Rose', bg: 'rgba(244,114,182,0.1)', border: 'rgba(244,114,182,0.28)', dot: '#F472B6' },
  { id: 'neutral', label: 'Gray', bg: 'var(--bg-surface)', border: 'var(--border-strong)', dot: '#9BA3AE' },
];

export function PageEditorView({
  page,
  allPages,
  tasks,
  media,
  settings,
  onUpdatePage,
  onSaveBlocks,
  onTrashPage,
  onCreateSubpage,
  onDuplicatePage,
  onResolveUrlToMedia,
  onUpdateMedia,
  onRefreshMedia,
  onOpenTheatre,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onOpenPage,
  onAskAi,
  externalSyncVersion = 0,
  canvasSyncVersion = 0,
  onRegisterActions,
}: PageEditorViewProps) {
  const [title, setTitle] = useState(page.title);
  const [blocks, setBlocks] = useState<PageBlock[]>(page.blocks || []);
  const [history, setHistory] = useState<PageBlock[][]>([]);
  const [redoStack, setRedoStack] = useState<PageBlock[][]>([]);
  const historyRef = useRef<PageBlock[][]>([]);
  historyRef.current = history;
  const redoStackRef = useRef<PageBlock[][]>([]);
  redoStackRef.current = redoStack;
  const lastTypingSnapRef = useRef<{ blockId: string; ts: number }>({ blockId: '', ts: 0 });
  const [calloutStyleBlockId, setCalloutStyleBlockId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIdx, setSlashIdx] = useState(0);
  const [actionMenuBlockId, setActionMenuBlockId] = useState<string | null>(null);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [resolvingBlockId, setResolvingBlockId] = useState<string | null>(null);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const [freeWrite, setFreeWrite] = useState(false);
  const [canvasData, setCanvasData] = useState<PageCanvasData>({
    nodes: [],
    edges: [],
    strokes: [],
    paths: [],
    showDotGrid: true,
  });
  const [comments, setComments] = useState<PageComment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [activeCommentBlockId, setActiveCommentBlockId] = useState<string | null>(null);
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);
  const [commentInitialDraft, setCommentInitialDraft] = useState<string>('');
  const [inlinePopover, setInlinePopover] = useState<{
    mode: 'new' | 'view';
    commentId: string; // temp id when mode==='new', real comment id when mode==='view'
    blockId: string;
    quote: string;
    rect: { top: number; left: number; bottom: number; right: number };
  } | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');
  const [inlineReplyDraft, setInlineReplyDraft] = useState('');
  const [headingTops, setHeadingTops] = useState<Record<string, number>>({});
  const [coverUrlDraft, setCoverUrlDraft] = useState<string>('');
  const [coverUploading, setCoverUploading] = useState(false);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const [templateModal, setTemplateModal] = useState<{ open: boolean; targetBlockId: string | null }>({
    open: false,
    targetBlockId: null,
  });
  const [templateTab, setTemplateTab] = useState<'all' | 'table' | 'form' | 'page' | 'visual' | 'deck' | 'html'>('all');
  const [previewTplId, setPreviewTplId] = useState<string>(TEMPLATES[0]?.id || '');
  const [pickerBlockId, setPickerBlockId] = useState<string | null>(null);
  const [multiSel, setMultiSel] = useState<{
    text: string;
    top: number;
    left: number;
    blockIds: string[];
  } | null>(null);
  const [multiBgOpen, setMultiBgOpen] = useState(false);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [isCrossDragging, setIsCrossDragging] = useState(false);

  const saveTimer = useRef<number | null>(null);
  const canvasSaveTimer = useRef<number | null>(null);
  const loadedPageIdRef = useRef<string>(page.id);
  const freeWriteRef = useRef<boolean>(freeWrite);
  freeWriteRef.current = freeWrite;
  const undoRef = useRef<() => void>(() => {});
  const redoRef = useRef<() => void>(() => {});
  const commitBlocksRef = useRef<(next: PageBlock[], pushUndo?: boolean) => void>(() => {});
  const canvasDataRef = useRef<PageCanvasData>(canvasData);
  canvasDataRef.current = canvasData;
  const handleCanvasChangeRef = useRef<(next: PageCanvasData) => void>(() => {});
  const blocksRef = useRef<PageBlock[]>(blocks);
  blocksRef.current = blocks;
  const blockEls = useRef<Record<string, HTMLDivElement | null>>({});
  const blocksContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeBlockIdRef = useRef<string | null>(null);
  const lastCanvasPosRef = useRef<{ x: number; y: number } | null>(null);
  const selectedBlockIdsRef = useRef<string[]>([]);
  selectedBlockIdsRef.current = selectedBlockIds;
  const hiddenBlockIdsRef = useRef<Set<string>>(new Set());
  const dragSelectRef = useRef<{
    active: boolean;
    anchorIdx: number;
    startX: number;
    startY: number;
    crossed: boolean;
  } | null>(null);
  const lastBlockClickIdxRef = useRef<number | null>(null);
  const ctrlACountRef = useRef<{ blockId: string | null; ts: number }>({ blockId: null, ts: 0 });
  const suppressNextClickRef = useRef(false);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  const getVisibleBlocks = useCallback(
    () => blocksRef.current.filter((b) => !hiddenBlockIdsRef.current.has(b.id)),
    []
  );

  const serializeBlocksText = useCallback((ids: string[], withIds = false): string => {
    const idSet = new Set(ids);
    return blocksRef.current
      .filter((b) => idSet.has(b.id))
      .map((b) => {
        const prefix = withIds ? `[id:${b.id}] ` : '';
        if (b.type === 'table') {
          const rows = (b.props.rows || []).map((r) => `| ${r.join(' | ')} |`).join('\n');
          return `${prefix}${withIds ? 'TABLE:\n' : ''}${rows}`;
        }
        if (b.type === 'columns') {
          return `${prefix}${(b.props.cols || []).map((c) => `[${c.title || 'Col'}] ${c.text || ''}`).join('\n')}`;
        }
        if (b.type === 'html') {
          return `${prefix}${withIds ? 'HTML:\n' : ''}${(b.content || '').slice(0, withIds ? 2400 : 800)}`;
        }
        if (b.type === 'todo') {
          return `${prefix}[${b.props.checked ? 'x' : ' '}] ${stripHtml(b.content || '')}`;
        }
        if (b.type === 'bullet') {
          return `${prefix}- ${stripHtml(b.content || '')}`;
        }
        if (b.type === 'divider') return `${prefix}---`;
        const body = stripHtml(b.props.body || '');
        const main = stripHtml(b.content || '');
        return `${prefix}${withIds ? `${b.type.toUpperCase()}: ` : ''}${main}${body ? `\n${body}` : ''}`.trim();
      })
      .filter(Boolean)
      .join('\n\n');
  }, []);

  const showToolbarForBlockIds = useCallback(
    (ids: string[]) => {
      if (ids.length < 2) {
        setMultiSel(null);
        return;
      }
      let minTop = Infinity;
      let maxBottom = -Infinity;
      let minLeft = Infinity;
      let maxRight = -Infinity;
      let found = 0;
      for (const id of ids) {
        const el = blockEls.current[id];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        minTop = Math.min(minTop, r.top);
        maxBottom = Math.max(maxBottom, r.bottom);
        minLeft = Math.min(minLeft, r.left);
        maxRight = Math.max(maxRight, r.right);
        found += 1;
      }
      if (!found) return;
      const text = serializeBlocksText(ids);
      const tbWidth = 560;
      const cx = (minLeft + maxRight) / 2;
      const left = Math.max(12, Math.min(window.innerWidth - tbWidth - 12, cx - tbWidth / 2));
      const clampedTop = minTop < 110 ? Math.min(window.innerHeight - 64, Math.max(58, maxBottom + 8)) : Math.max(58, minTop - 52);
      setMultiSel({ text, top: clampedTop, left, blockIds: ids });
    },
    [serializeBlocksText]
  );

  // Seamless Notion-style cross-block selection: drag vertically across sibling contentEditable blocks,
  // double Ctrl+A, Ctrl+C copy, Backspace/Delete removal, and Escape clear.
  useEffect(() => {
    const findBlockIdxForY = (clientY: number, vis: PageBlock[]): number => {
      if (vis.length === 0) return -1;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < vis.length; i += 1) {
        const el = blockEls.current[vis[i].id];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (clientY >= r.top && clientY <= r.bottom) return i;
        const dist = clientY < r.top ? r.top - clientY : clientY - r.bottom;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const onWinMove = (e: PointerEvent) => {
      const ds = dragSelectRef.current;
      if (!ds || !ds.active) return;
      if ((e.buttons & 1) === 0) {
        if (ds.crossed && selectedBlockIdsRef.current.length > 1) {
          showToolbarForBlockIds(selectedBlockIdsRef.current);
          suppressNextClickRef.current = true;
        }
        dragSelectRef.current = null;
        setIsCrossDragging(false);
        return;
      }

      const vis = getVisibleBlocks();
      const anchorBlock = vis[ds.anchorIdx];
      if (!anchorBlock) return;
      const anchorEl = blockEls.current[anchorBlock.id];
      if (!anchorEl) return;
      const anchorRect = anchorEl.getBoundingClientRect();

      if (!ds.crossed) {
        // Stay 100% native while dragging inside the single starting block
        if (e.clientY >= anchorRect.top - 5 && e.clientY <= anchorRect.bottom + 5) return;
        const curIdx = findBlockIdxForY(e.clientY, vis);
        if (curIdx === -1 || curIdx === ds.anchorIdx) return;
        ds.crossed = true;
        setIsCrossDragging(true);
        setMultiSel(null);
        setMultiBgOpen(false);
        window.getSelection()?.removeAllRanges();
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && blocksContainerRef.current?.contains(activeEl)) {
          activeEl.blur();
        }
        const lo = Math.min(ds.anchorIdx, curIdx);
        const hi = Math.max(ds.anchorIdx, curIdx);
        const ids = vis.slice(lo, hi + 1).map((b) => b.id);
        setSelectedBlockIds(ids);
        return;
      }

      // Already cross-block dragging: keep native selection cleared, update range, and auto-scroll!
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      const scroller = scrollContainerRef.current;
      if (scroller) {
        const sr = scroller.getBoundingClientRect();
        if (e.clientY < sr.top + 56) scroller.scrollTop -= 14;
        else if (e.clientY > sr.bottom - 56) scroller.scrollTop += 14;
      }
      const curIdx = findBlockIdxForY(e.clientY, vis);
      if (curIdx !== -1) {
        const lo = Math.min(ds.anchorIdx, curIdx);
        const hi = Math.max(ds.anchorIdx, curIdx);
        const ids = vis.slice(lo, hi + 1).map((b) => b.id);
        const prev = selectedBlockIdsRef.current;
        if (ids.length !== prev.length || ids[0] !== prev[0] || ids[ids.length - 1] !== prev[prev.length - 1]) {
          setSelectedBlockIds(ids);
        }
      }
    };

    const onWinUp = () => {
      const ds = dragSelectRef.current;
      if (!ds) return;
      const crossed = ds.crossed;
      dragSelectRef.current = null;
      setIsCrossDragging(false);
      if (crossed && selectedBlockIdsRef.current.length > 1) {
        window.getSelection()?.removeAllRanges();
        suppressNextClickRef.current = true;
        setTimeout(() => showToolbarForBlockIds(selectedBlockIdsRef.current), 0);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      );
      const isEditable = Boolean(target && (target.isContentEditable || target.closest('[contenteditable="true"]')));
      const inOurEditor = Boolean(target && blocksContainerRef.current?.contains(target));

      // Double Ctrl+A inside a block (or once on empty/selected block) selects ALL visible blocks!
      if (mod && e.key.toLowerCase() === 'a' && !isTextInput) {
        const curSelected = selectedBlockIdsRef.current;
        if (curSelected.length > 1 || (inOurEditor && !isEditable)) {
          e.preventDefault();
          const allIds = getVisibleBlocks().map((b) => b.id);
          setSelectedBlockIds(allIds);
          showToolbarForBlockIds(allIds);
          return;
        }
        if (isEditable && inOurEditor) {
          const rowEl = target?.closest('[data-block-id]') as HTMLElement | null;
          const bId = rowEl?.getAttribute('data-block-id') || null;
          const edEl = (target?.closest('[contenteditable="true"]') as HTMLElement | null) || target;
          const sel = window.getSelection();
          const edLen = (edEl?.innerText || '').trim().length;
          const selLen = (sel?.toString() || '').trim().length;
          const isSecondPress = ctrlACountRef.current.blockId === bId && Date.now() - ctrlACountRef.current.ts < 1200;
          if (edLen === 0 || (selLen > 0 && selLen >= edLen) || isSecondPress) {
            e.preventDefault();
            const allIds = getVisibleBlocks().map((b) => b.id);
            if (allIds.length > 1) {
              sel?.removeAllRanges();
              (document.activeElement as HTMLElement | null)?.blur?.();
              setSelectedBlockIds(allIds);
              showToolbarForBlockIds(allIds);
              ctrlACountRef.current = { blockId: null, ts: 0 };
            }
          } else {
            ctrlACountRef.current = { blockId: bId, ts: Date.now() };
          }
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        // When Free Write canvas is active and focus is outside block text inputs, let FreeWriteCanvas handle undo exclusively!
        if (freeWriteRef.current && !inOurEditor && !isEditable && !isTextInput) return;
        if (!isTextInput || inOurEditor) {
          e.preventDefault();
          undoRef.current();
          return;
        }
      }
      if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        if (freeWriteRef.current && !inOurEditor && !isEditable && !isTextInput) return;
        if (!isTextInput || inOurEditor) {
          e.preventDefault();
          redoRef.current();
          return;
        }
      }

      if (e.key === 'Escape' && selectedBlockIdsRef.current.length > 0) {
        setSelectedBlockIds([]);
        setMultiSel(null);
        setMultiBgOpen(false);
        return;
      }

      if (selectedBlockIdsRef.current.length > 1 && !isTextInput && !isEditable) {
        if (mod && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          navigator.clipboard?.writeText(serializeBlocksText(selectedBlockIdsRef.current)).catch(() => {});
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          const idSet = new Set(selectedBlockIdsRef.current);
          const remaining = blocksRef.current.filter((b) => !idSet.has(b.id));
          if (remaining.length === 0) {
            remaining.push({
              id: makeId('blk'),
              pageId: loadedPageIdRef.current,
              type: 'paragraph',
              content: '',
              props: {},
              sortOrder: 0,
            });
          }
          setSelectedBlockIds([]);
          setMultiSel(null);
          setMultiBgOpen(false);
          commitBlocksRef.current(remaining, true);
        }
      }
    };

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getVisibleBlocks, serializeBlocksText, showToolbarForBlockIds]);

  // Global multi-block selection listener: fires for native non-editable selections (tables/embeds/etc.)
  useEffect(() => {
    const checkMultiSelection = () => {
      if (selectedBlockIdsRef.current.length > 1 || dragSelectRef.current?.crossed) return;
      const container = blocksContainerRef.current;
      if (!container) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        if (!multiBgOpen) setMultiSel(null);
        return;
      }
      const r = sel.getRangeAt(0);
      if (!container.contains(r.commonAncestorContainer)) {
        if (!multiBgOpen) setMultiSel(null);
        return;
      }
      // If selection is strictly inside a single contentEditable block, let RichEditableText handle it
      const ancestorEl =
        r.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (r.commonAncestorContainer as HTMLElement)
          : r.commonAncestorContainer.parentElement;
      if (ancestorEl?.closest('[contenteditable="true"]')) {
        setMultiSel(null);
        return;
      }
      const text = sel.toString().trim();
      if (!text) {
        if (!multiBgOpen) setMultiSel(null);
        return;
      }
      const rect = r.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      const hitBlockIds: string[] = [];
      for (const b of blocksRef.current) {
        const el = blockEls.current[b.id];
        if (!el) continue;
        try {
          if (r.intersectsNode(el)) hitBlockIds.push(b.id);
        } catch {
          // ignore
        }
      }
      const tbWidth = 560;
      const left = Math.max(12, Math.min(window.innerWidth - tbWidth - 12, rect.left + rect.width / 2 - tbWidth / 2));
      const top = rect.top < 110 ? rect.bottom + 8 : rect.top - 52;
      setMultiSel({ text, top, left, blockIds: hitBlockIds });
    };
    document.addEventListener('selectionchange', checkMultiSelection);
    return () => document.removeEventListener('selectionchange', checkMultiSelection);
  }, [multiBgOpen]);

  // Reset editor state ONLY when switching pages or on explicit external block sync (NEVER on page.updatedAt from icon/cover/font edits!)
  useEffect(() => {
    const prevId = loadedPageIdRef.current;
    if (prevId !== page.id && saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      onSaveBlocks(prevId, blocksRef.current).catch(() => {});
    }
    loadedPageIdRef.current = page.id;
    setTitle(page.title);
    setBlocks(page.blocks || []);
    setHistory([]);
    setRedoStack([]);
    lastTypingSnapRef.current = { blockId: '', ts: 0 };
    setSlashBlockId(null);
    setActionMenuBlockId(null);
    setPageMenuOpen(false);
    setIconMenuOpen(false);
    setCoverMenuOpen(false);
    setSelectedBlockIds([]);
    setMultiSel(null);
    setMultiBgOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id, externalSyncVersion]);

  // Keep title synced if renamed externally without clobbering blocks
  useEffect(() => {
    setTitle(page.title);
  }, [page.title]);

  // Load Free Write canvas layer when switching pages OR when Ont Ai mutates the canvas!
  useEffect(() => {
    let cancelled = false;
    if (canvasSyncVersion === 0) setFreeWrite(false);
    api
      .getPageCanvas(page.id)
      .then((cd) => {
        if (!cancelled) {
          setCanvasData({
            nodes: cd.nodes || [],
            edges: cd.edges || [],
            strokes: cd.strokes || [],
            paths: cd.paths || [],
            showDotGrid: cd.showDotGrid !== false,
          });
          if (canvasSyncVersion > 0 && (cd.nodes?.length || cd.edges?.length)) {
            setFreeWrite(true);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setCanvasData({ nodes: [], edges: [], strokes: [], paths: [], showDotGrid: true });
      });
    return () => {
      cancelled = true;
    };
  }, [page.id, canvasSyncVersion]);

  // Load page notes & comments when switching pages
  useEffect(() => {
    let cancelled = false;
    api
      .listComments(page.id)
      .then((rows) => {
        if (!cancelled) setComments(rows || []);
      })
      .catch(() => {
        if (!cancelled) setComments([]);
      });
    setActiveCommentBlockId(null);
    return () => {
      cancelled = true;
    };
  }, [page.id]);

  const handleCanvasChange = useCallback(
    (next: PageCanvasData) => {
      canvasDataRef.current = next;
      setCanvasData(next);
      setSaveState('saving');
      if (canvasSaveTimer.current) window.clearTimeout(canvasSaveTimer.current);
      const targetPageId = loadedPageIdRef.current;
      canvasSaveTimer.current = window.setTimeout(async () => {
        await api.savePageCanvas(targetPageId, next);
        setSaveState('saved');
      }, 360);
    },
    []
  );
  handleCanvasChangeRef.current = handleCanvasChange;

  // Close ALL popups/menus/popovers cleanly whenever the user clicks empty space outside!
  useEffect(() => {
    const anyOpen =
      Boolean(actionMenuBlockId) ||
      pageMenuOpen ||
      Boolean(calloutStyleBlockId) ||
      iconMenuOpen ||
      coverMenuOpen ||
      Boolean(slashBlockId) ||
      Boolean(pickerBlockId) ||
      Boolean(inlinePopover);
    if (!anyOpen) return;
    const close = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-ont-popup="true"], [data-color-spectrum-portal="true"], .ont-dropdown')) {
        return;
      }
      setActionMenuBlockId(null);
      setPageMenuOpen(false);
      setCalloutStyleBlockId(null);
      setIconMenuOpen(false);
      setCoverMenuOpen(false);
      setSlashBlockId(null);
      setPickerBlockId(null);
      if (inlinePopover) {
        if (inlinePopover.mode === 'new') {
          unwrapTempCommentMark(inlinePopover.blockId, inlinePopover.commentId);
        }
        setInlinePopover(null);
      }
    };
    const timer = window.setTimeout(() => document.addEventListener('pointerdown', close), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', close);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    actionMenuBlockId,
    pageMenuOpen,
    calloutStyleBlockId,
    iconMenuOpen,
    coverMenuOpen,
    slashBlockId,
    pickerBlockId,
    inlinePopover,
  ]);

  // Breadcrumb ancestors
  const breadcrumbs = useMemo(() => {
    const chain: PageMeta[] = [];
    const byId = new Map(allPages.map((p) => [p.id, p]));
    let cur = page.parentId ? byId.get(page.parentId) : undefined;
    let guard = 0;
    while (cur && guard < 8) {
      chain.unshift(cur);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
      guard += 1;
    }
    return chain;
  }, [allPages, page.parentId]);

  const wordCount = useMemo(() => {
    const txt = [
      title,
      ...blocks.map((b) => {
        if (b.type === 'table') return (b.props.rows || []).flat().join(' ');
        if (b.type === 'columns') return (b.props.cols || []).map((c) => `${c.title || ''} ${c.text || ''}`).join(' ');
        return `${stripHtml(b.content || '')} ${stripHtml(b.props.body || '')}`;
      }),
    ]
      .join(' ')
      .trim();
    return txt ? txt.split(/\s+/).length : 0;
  }, [title, blocks]);

  const scheduleSave = useCallback(
    (nextBlocks: PageBlock[]) => {
      const targetPageId = loadedPageIdRef.current;
      setSaveState('saving');
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(async () => {
        await onSaveBlocks(targetPageId, nextBlocks);
        setSaveState('saved');
      }, 360);
    },
    [onSaveBlocks]
  );

  const cloneBlocksSnapshot = (arr: PageBlock[]) =>
    arr.map((b, i) => ({
      ...b,
      sortOrder: i,
      props: JSON.parse(JSON.stringify(b.props || {})),
    }));

  const commitBlocks = (next: PageBlock[], pushUndo = false) => {
    const indexed = next.map((b, i) => ({ ...b, sortOrder: i }));
    if (pushUndo) {
      const snap = cloneBlocksSnapshot(blocksRef.current);
      setHistory((prev) => {
        const updated = [...prev.slice(-49), snap];
        historyRef.current = updated;
        return updated;
      });
      setRedoStack([]);
      redoStackRef.current = [];
    }
    blocksRef.current = indexed;
    setBlocks(indexed);
    scheduleSave(indexed);
  };
  commitBlocksRef.current = commitBlocks;

  const handleUndo = () => {
    const curHist = historyRef.current;
    if (curHist.length === 0) return;
    const prevSnap = curHist[curHist.length - 1];
    const currentSnap = cloneBlocksSnapshot(blocksRef.current);
    const nextHist = curHist.slice(0, -1);
    const nextRedo = [...redoStackRef.current.slice(-49), currentSnap];
    historyRef.current = nextHist;
    redoStackRef.current = nextRedo;
    setHistory(nextHist);
    setRedoStack(nextRedo);
    blocksRef.current = prevSnap;
    setBlocks(prevSnap);
    setFocusBlockId(null);
    lastTypingSnapRef.current = { blockId: '', ts: 0 };
    scheduleSave(prevSnap);
  };
  undoRef.current = handleUndo;

  const handleRedo = () => {
    const curRedo = redoStackRef.current;
    if (curRedo.length === 0) return;
    const nextSnap = curRedo[curRedo.length - 1];
    const currentSnap = cloneBlocksSnapshot(blocksRef.current);
    const nextRedo = curRedo.slice(0, -1);
    const nextHist = [...historyRef.current.slice(-49), currentSnap];
    redoStackRef.current = nextRedo;
    historyRef.current = nextHist;
    setRedoStack(nextRedo);
    setHistory(nextHist);
    blocksRef.current = nextSnap;
    setBlocks(nextSnap);
    setFocusBlockId(null);
    lastTypingSnapRef.current = { blockId: '', ts: 0 };
    scheduleSave(nextSnap);
  };
  redoRef.current = handleRedo;

  const updateBlock = (id: string, patch: Partial<PageBlock>, pushUndo = false) => {
    commitBlocks(
      blocksRef.current.map((b) =>
        b.id === id
          ? {
              ...b,
              ...patch,
              props: patch.props ? { ...b.props, ...patch.props } : b.props,
            }
          : b
      ),
      pushUndo
    );
  };

  const updateBlockAutoSnap = (id: string, patch: Partial<PageBlock>, explicitPushUndo?: boolean) => {
    if (explicitPushUndo === true) {
      lastTypingSnapRef.current = { blockId: '', ts: 0 };
      updateBlock(id, patch, true);
      return;
    }
    const now = Date.now();
    const shouldSnap =
      lastTypingSnapRef.current.blockId !== id ||
      now - lastTypingSnapRef.current.ts > 700;
    if (shouldSnap) {
      lastTypingSnapRef.current = { blockId: id, ts: now };
    }
    updateBlock(id, patch, shouldSnap);
  };

  const insertBlockAfter = (
    afterId: string | null,
    type: BlockType = 'paragraph',
    extra?: Partial<PageBlock>
  ) => {
    const newBlock: PageBlock = {
      id: makeId('blk'),
      pageId: page.id,
      type,
      content: extra?.content ?? '',
      props: extra?.props ?? {},
      sortOrder: 0,
    };
    const current = blocksRef.current;
    let next: PageBlock[];
    if (!afterId) {
      next = [...current, newBlock];
    } else {
      const idx = current.findIndex((b) => b.id === afterId);
      next = [...current.slice(0, idx + 1), newBlock, ...current.slice(idx + 1)];
    }
    commitBlocks(next, true);
    setFocusBlockId(newBlock.id);
    return newBlock;
  };

  const removeBlock = (id: string) => {
    const current = blocksRef.current;
    const idx = current.findIndex((b) => b.id === id);
    const next = current.filter((b) => b.id !== id);
    if (next.length === 0) {
      next.push({
        id: makeId('blk'),
        pageId: page.id,
        type: 'paragraph',
        content: '',
        props: {},
        sortOrder: 0,
      });
    }
    commitBlocks(next, true);
    const focusTarget = next[Math.max(0, idx - 1)];
    if (focusTarget) setFocusBlockId(focusTarget.id);
  };

  const duplicateBlock = (id: string) => {
    const current = blocksRef.current;
    const idx = current.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const orig = current[idx];
    const clone: PageBlock = {
      ...orig,
      id: makeId('blk'),
      props: JSON.parse(JSON.stringify(orig.props || {})),
    };
    commitBlocks([...current.slice(0, idx + 1), clone, ...current.slice(idx + 1)], true);
  };

  const moveBlock = (id: string, dir: -1 | 1) => {
    const current = blocksRef.current;
    const idx = current.findIndex((b) => b.id === id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= current.length) return;
    const next = [...current];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    commitBlocks(next, true);
  };

  const handlePasteUrlIntoBlock = async (blockId: string, rawUrl: string) => {
    setResolvingBlockId(blockId);
    try {
      const saved = await onResolveUrlToMedia(normalizeUrl(rawUrl), page.id);
      const width: 'compact' | 'wide' = saved.aspectRatio === '9:16' ? 'compact' : 'wide';
      const next: PageBlock[] = blocksRef.current.map((b) =>
        b.id === blockId
          ? {
              ...b,
              type: 'embed' as BlockType,
              content: '',
              props: { mediaId: saved.id, width },
            }
          : b
      );
      if (next[next.length - 1]?.type === 'embed') {
        next.push({
          id: makeId('blk'),
          pageId: page.id,
          type: 'paragraph',
          content: '',
          props: {},
          sortOrder: next.length,
        });
      }
      commitBlocks(next, true);
    } finally {
      setResolvingBlockId(null);
    }
  };

  const applySlashSelection = async (blockId: string, action: SlashAction) => {
    setSlashBlockId(null);
    setSlashQuery('');

    if (action === 'link_embed') {
      updateBlock(blockId, { type: 'embed', content: '', props: { width: 'wide' } }, true);
      return;
    }

    if (action === 'date_stamp') {
      const today = new Date().toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      updateBlock(blockId, { type: 'paragraph', content: `${today} ` }, true);
      setFocusBlockId(blockId);
      return;
    }

    if (action === 'subpage') {
      const child = await onCreateSubpage(page.id, 'Untitled sub-page');
      updateBlock(blockId, { type: 'subpage', content: child.title, props: { subpageId: child.id } }, true);
      return;
    }

    if (action === 'highlight_banner') {
      updateBlock(
        blockId,
        {
          type: 'callout',
          content: '',
          props: {
            calloutStyle: 'banner',
            calloutTitle: 'GOLDEN RULE',
            calloutAccent: '#f43f5e',
            color: 'rose',
          },
        },
        true
      );
      setFocusBlockId(blockId);
      return;
    }

    if (action === 'table') {
      updateBlock(
        blockId,
        {
          type: 'table',
          content: '',
          props: {
            hasHeader: true,
            tableStyle: 'editorial',
            rows: [
              ['CLIP', 'TIME', 'DUR', 'NOTES'],
              ['1', '0:00-0:04', '4s', ''],
              ['2', '0:04-0:10', '6s', ''],
            ],
          },
        },
        true
      );
      return;
    }

    if (action === 'columns') {
      updateBlock(
        blockId,
        {
          type: 'columns',
          content: '',
          props: {
            cols: [
              { title: 'Column 1', text: '' },
              { title: 'Column 2', text: '' },
            ],
          },
        },
        true
      );
      return;
    }

    if (action === 'bookmark') {
      updateBlock(blockId, { type: 'bookmark', content: '', props: {} }, true);
      return;
    }

    if (action === 'image') {
      updateBlock(blockId, { type: 'image', content: '', props: { width: 'wide' } }, true);
      return;
    }

    if (action === 'toc') {
      updateBlock(blockId, { type: 'toc', content: '', props: {} }, true);
      return;
    }

    if (action === 'html') {
      updateBlock(
        blockId,
        {
          type: 'html',
          content: `<div style="padding:18px;border-radius:12px;background:rgba(232,168,75,0.12);border:1px solid rgba(232,168,75,0.35);font-family:Inter,sans-serif;color:#ececef">\n  <h3 style="margin:0 0 6px;color:#e8a84b">Hello from HTML</h3>\n  <p style="margin:0;font-size:13px;opacity:.85">Edit HTML, CSS, or JavaScript inline.</p>\n</div>`,
          props: { htmlMode: 'split', htmlHeight: 'medium' },
        },
        true
      );
      return;
    }

    if (action === 'visual') {
      updateBlock(
        blockId,
        {
          type: 'visual',
          content: '',
          props: {
            visualData: {
              id: makeId('vis'),
              title: 'Workflow Overview',
              subtitle: 'Edit nodes inline, switch diagram/chart type, or export SVG / PNG',
              type: 'flowchart',
              palette: 'amber',
              items: [
                { id: 'v1', label: 'Research', detail: 'Gather context & goals', value: 35, quadrant: 'tl' },
                { id: 'v2', label: 'Design', detail: 'Sketch architecture & flow', value: 65, quadrant: 'tr' },
                { id: 'v3', label: 'Build', detail: 'Implement core milestones', value: 88, quadrant: 'bl' },
                { id: 'v4', label: 'Launch', detail: 'Ship & measure impact', value: 96, quadrant: 'br' },
              ],
            },
          },
        },
        true
      );
      return;
    }

    if (action === 'deck') {
      updateBlock(
        blockId,
        {
          type: 'deck',
          content: '',
          props: {
            deckData: {
              id: makeId('dck'),
              title: page.title || 'Project Deck',
              subtitle: 'Editable 16:9 presentation — export PPTX or open in Google Slides',
              theme: 'dark_studio',
              slides: [
                { id: 's1', layout: 'title', kicker: 'PRESENTATION', title: page.title || 'Project Deck', subtitle: 'Created inside Ontorage', speakerNotes: 'Welcome and set agenda.' },
                { id: 's2', layout: 'bullets', title: 'Executive Summary', bullets: ['Core goal & context', 'Key insights from our workspace', 'Recommended next steps'], speakerNotes: 'Walk through the three core points.' },
                { id: 's3', layout: 'stats', title: 'Key Metrics', stats: [{ label: 'Progress', value: '82%', delta: '+14%' }, { label: 'Tasks Closed', value: '24', delta: 'This sprint' }, { label: 'Velocity', value: '1.4x', delta: 'vs last month' }], speakerNotes: 'Highlight momentum.' },
              ],
            },
          },
        },
        true
      );
      return;
    }

    if (action === 'form') {
      updateBlock(
        blockId,
        {
          type: 'form',
          content: '',
          props: {
            formTitle: 'Quick Form',
            formDescription: 'Submissions save locally inside this page.',
            formFields: [
              { id: 'name', label: 'Name', type: 'text', placeholder: 'Your name', required: true },
              { id: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
              { id: 'notes', label: 'Message', type: 'textarea', placeholder: 'Write here…' },
            ],
            formSubmissions: [],
          },
        },
        true
      );
      return;
    }

    if (action === 'template_picker') {
      updateBlock(blockId, { content: '' }, false);
      setTemplateModal({ open: true, targetBlockId: blockId });
      return;
    }

    if (action === 'emoji_picker' || action === 'vector_picker') {
      updateBlock(blockId, { content: '' }, false);
      setPickerBlockId(blockId);
      return;
    }

    updateBlock(
      blockId,
      {
        type: action,
        content: '',
        props:
          action === 'todo'
            ? { checked: false }
            : action === 'callout'
            ? { icon: 'lightbulb', color: 'amber' }
            : action === 'toggle'
            ? { open: true, body: '' }
            : action === 'code'
            ? { language: 'typescript' }
            : action === 'board_ref'
            ? { view: 'kanban' }
            : {},
      },
      true
    );
    setFocusBlockId(blockId);
  };

  const filteredSlash = (() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_ITEMS;
    return SLASH_ITEMS.filter((it) =>
      `${it.label} ${it.desc} ${it.cmd} ${it.keywords} ${it.type}`
        .toLowerCase()
        .includes(q)
    ).sort((a, b) => {
      const score = (it: (typeof SLASH_ITEMS)[number]) => {
        const cmd = it.cmd.slice(1).toLowerCase();
        const lbl = it.label.toLowerCase();
        if (cmd === q || lbl === q) return 0;
        if (cmd.startsWith(q)) return 1;
        if (lbl.startsWith(q)) return 2;
        if (lbl.includes(q)) return 3;
        return 4;
      };
      return score(a) - score(b);
    });
  })();

  const handleBlockKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLElement>,
    block: PageBlock,
    idx: number
  ) => {
    const plain = block.type === 'code' ? block.content : stripHtml(block.content);
    if (slashBlockId === block.id) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIdx((i) => Math.min(filteredSlash.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'Enter' && filteredSlash[slashIdx]) {
        e.preventDefault();
        applySlashSelection(block.id, filteredSlash[slashIdx].type);
        return;
      }
      if (e.key === 'Escape') {
        setSlashBlockId(null);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();

      // Direct `/link <url>` or `/embed <url>` command
      const directCmdMatch = plain.trim().match(/^\/(?:link|embed)\s+(.+)$/i);
      if (directCmdMatch && looksLikeUrl(directCmdMatch[1].trim())) {
        setSlashBlockId(null);
        setSlashQuery('');
        handlePasteUrlIntoBlock(block.id, directCmdMatch[1].trim());
        return;
      }

      // Direct markdown pipe table shortcut: `| Col A | Col B |` + Enter
      const trimmed = plain.trim();
      if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.split('|').length >= 4) {
        const headers = trimmed
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
        if (headers.length >= 2) {
          updateBlock(
            block.id,
            {
              type: 'table',
              content: '',
              props: {
                hasHeader: true,
                rows: [headers, headers.map(() => ''), headers.map(() => '')],
              },
            },
            true
          );
          return;
        }
      }

      // Optional opt-in bare URL auto-embed
      if (settings.autoConvertPaste && looksLikeUrl(plain)) {
        handlePasteUrlIntoBlock(block.id, plain.trim());
        return;
      }

      const nextType: BlockType =
        block.type === 'todo' || block.type === 'bullet' || block.type === 'numbered'
          ? plain.trim() === ''
            ? 'paragraph'
            : block.type
          : 'paragraph';
      if (nextType === 'paragraph' && plain.trim() === '' && block.type !== 'paragraph') {
        updateBlock(block.id, { type: 'paragraph' }, true);
      } else {
        // Split cleanly at the exact caret position inside contentEditable so Enter NEVER jumps to the bottom!
        const sel = window.getSelection();
        const edEl = e.currentTarget as HTMLElement | null;
        if (
          edEl &&
          edEl.isContentEditable &&
          sel &&
          sel.rangeCount > 0 &&
          edEl.contains(sel.getRangeAt(0).startContainer)
        ) {
          const r = sel.getRangeAt(0);
          const beforeRange = document.createRange();
          beforeRange.selectNodeContents(edEl);
          beforeRange.setEnd(r.startContainer, r.startOffset);
          const beforeDiv = document.createElement('div');
          beforeDiv.appendChild(beforeRange.cloneContents());
          const beforeHtml = sanitizeRichHtml(beforeDiv.innerHTML);

          const afterRange = document.createRange();
          afterRange.selectNodeContents(edEl);
          afterRange.setStart(r.endContainer, r.endOffset);
          const afterDiv = document.createElement('div');
          afterDiv.appendChild(afterRange.cloneContents());
          const afterHtml = sanitizeRichHtml(afterDiv.innerHTML);

          const newBlock: PageBlock = {
            id: makeId('blk'),
            pageId: page.id,
            type: nextType,
            content: afterHtml,
            props: nextType === 'todo' ? { checked: false } : {},
            sortOrder: idx + 1,
          };
          const current = blocksRef.current;
          const bIdx = current.findIndex((b) => b.id === block.id);
          const next = [
            ...current.slice(0, bIdx),
            { ...current[bIdx], content: beforeHtml },
            newBlock,
            ...current.slice(bIdx + 1),
          ];
          commitBlocks(next, true);
          setFocusBlockId(newBlock.id);
        } else {
          insertBlockAfter(block.id, nextType);
        }
      }
    } else if (e.key === 'Backspace' && plain === '' && blocks.length > 1) {
      if (block.type !== 'paragraph') {
        e.preventDefault();
        updateBlock(block.id, { type: 'paragraph' }, true);
      } else {
        e.preventDefault();
        removeBlock(block.id);
      }
    } else if (e.key === 'ArrowUp' && idx > 0) {
      const el = e.currentTarget as HTMLElement;
      if ('selectionStart' in el) {
        if ((el as HTMLTextAreaElement).selectionStart === 0) {
          e.preventDefault();
          setFocusBlockId(blocks[idx - 1].id);
        }
      } else if (el.isContentEditable) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
          const r = sel.getRangeAt(0);
          const pre = document.createRange();
          pre.selectNodeContents(el);
          pre.setEnd(r.startContainer, r.startOffset);
          if (pre.toString().length === 0) {
            e.preventDefault();
            setFocusBlockId(blocks[idx - 1].id);
          }
        }
      }
    } else if (e.key === 'ArrowDown' && idx < blocks.length - 1) {
      const el = e.currentTarget as HTMLElement;
      if ('selectionEnd' in el) {
        if ((el as HTMLTextAreaElement).selectionEnd === block.content.length) {
          e.preventDefault();
          setFocusBlockId(blocks[idx + 1].id);
        }
      } else if (el.isContentEditable) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
          const r = sel.getRangeAt(0);
          const post = document.createRange();
          post.selectNodeContents(el);
          post.setStart(r.endContainer, r.endOffset);
          if (post.toString().length === 0) {
            e.preventDefault();
            setFocusBlockId(blocks[idx + 1].id);
          }
        }
      }
    }
  };

  const handleStructuredPasteBlocks = (blockId: string, pastedBlocks: PageBlock[], replaceCurrent: boolean) => {
    if (!pastedBlocks.length) return;
    const current = blocksRef.current;
    const idx = current.findIndex((b) => b.id === blockId);
    let next: PageBlock[];
    if (idx === -1) {
      next = [...current, ...pastedBlocks];
    } else if (replaceCurrent) {
      next = [...current.slice(0, idx), ...pastedBlocks, ...current.slice(idx + 1)];
    } else {
      next = [...current.slice(0, idx + 1), ...pastedBlocks, ...current.slice(idx + 1)];
    }
    commitBlocks(next, true);
    const last = pastedBlocks[pastedBlocks.length - 1];
    if (last && !['table', 'divider', 'image', 'embed', 'html', 'visual', 'deck', 'form'].includes(last.type)) {
      setFocusBlockId(last.id);
    }
  };

  const handleBlockChange = (block: PageBlock, value: string) => {
    const plain = block.type === 'code' ? value : stripHtml(value);
    if (block.type !== 'code' && stripHtml(block.content) === '' && plain === '\n') {
      return;
    }
    const nextValue = block.type !== 'code' && block.content === '' ? value.replace(/^\n+/, '') : value;

    // Markdown shortcuts
    if (block.type === 'paragraph') {
      if (plain === '# ') return updateBlock(block.id, { type: 'h1', content: '' }, true);
      if (plain === '## ') return updateBlock(block.id, { type: 'h2', content: '' }, true);
      if (plain === '### ') return updateBlock(block.id, { type: 'h3', content: '' }, true);
      if (plain === '#### ') return updateBlock(block.id, { type: 'h4', content: '' }, true);
      if (plain === '- ' || plain === '* ') return updateBlock(block.id, { type: 'bullet', content: '' }, true);
      if (plain === '1. ') return updateBlock(block.id, { type: 'numbered', content: '' }, true);
      if (plain === '[] ' || plain === '[ ] ') {
        return updateBlock(block.id, { type: 'todo', content: '', props: { checked: false } }, true);
      }
      if (plain === '> ') return updateBlock(block.id, { type: 'quote', content: '' }, true);
      if (plain === '---') return updateBlock(block.id, { type: 'divider', content: '' }, true);
      if (plain === '```') return updateBlock(block.id, { type: 'code', content: '', props: { language: 'typescript' } }, true);
    }

    if (plain.startsWith('/')) {
      const cmdPart = plain.slice(1);
      if (/^(link|embed)\s+\S/i.test(cmdPart)) {
        setSlashBlockId(null);
        setSlashQuery('');
      } else {
        setSlashBlockId(block.id);
        setSlashQuery(cmdPart);
        setSlashIdx(0);
      }
    } else if (slashBlockId === block.id) {
      setSlashBlockId(null);
      setSlashQuery('');
    }

    // Group rapid typing into clean undo snapshots (every 750ms or when switching blocks)
    const now = Date.now();
    const shouldSnap =
      lastTypingSnapRef.current.blockId !== block.id ||
      now - lastTypingSnapRef.current.ts > 750;
    if (shouldSnap) {
      lastTypingSnapRef.current = { blockId: block.id, ts: now };
    }
    updateBlock(block.id, { content: nextValue }, shouldSnap);
  };

  const handleDropReorder = (targetIdx: number) => {
    setDropIdx(null);
    if (draggingIdx === null || draggingIdx === targetIdx) {
      setDraggingIdx(null);
      return;
    }
    const next = [...blocksRef.current];
    const [moved] = next.splice(draggingIdx, 1);
    next.splice(targetIdx, 0, moved);
    setDraggingIdx(null);
    commitBlocks(next, true);
  };

  const jumpToBlock = (blockId: string) => {
    const el = blockEls.current[blockId];
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const fontClass = getPageFontClass(page.fontStyle);

  const widthClass = page.fullWidth ? 'max-w-none w-full' : 'max-w-[1180px]';

  const insertTemplateAt = useCallback(
    (tpl: BlockTemplate, replaceBlockId: string | null) => {
      const built = tpl.buildBlocks(page.id);
      const current = blocksRef.current;
      let next: PageBlock[];
      if (replaceBlockId) {
        const idx = current.findIndex((b) => b.id === replaceBlockId);
        if (idx >= 0) {
          next = [...current.slice(0, idx), ...built, ...current.slice(idx + 1)];
        } else {
          next = [...current, ...built];
        }
      } else {
        next = [...current, ...built];
      }
      commitBlocks(next, true);
      setTemplateModal({ open: false, targetBlockId: null });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page.id]
  );

  // Scoped collapsible heading hierarchy + structured visual trail rails (h1 → h2 amber, h2 → h3 purple, h3 → h4 green)
  const headingScope = useMemo(() => {
    const hiddenBlockIds = new Set<string>();
    const hiddenHeadingIds = new Set<string>();
    const scopeDepth: Record<string, number> = {};
    const scopeLevels: Record<string, number[]> = {};
    const visualLevels: Record<string, Array<{ level: number; linked: boolean }>> = {};
    const scopeChildCount: Record<string, number> = {};
    const stack: Array<{ id: string; level: number; linked: boolean; collapsed: boolean }> = [];

    const levelOf = (t: BlockType) => (t === 'h1' ? 1 : t === 'h2' ? 2 : t === 'h3' ? 3 : t === 'h4' ? 4 : 0);

    for (const b of blocks) {
      const lvl = levelOf(b.type);
      if (lvl > 0) {
        while (stack.length > 0 && stack[stack.length - 1].level >= lvl) {
          stack.pop();
        }
        const linkedParents = stack.filter((s) => s.linked);
        const hidden = linkedParents.some((s) => s.collapsed);
        if (hidden) {
          hiddenBlockIds.add(b.id);
          hiddenHeadingIds.add(b.id);
        }
        for (const p of linkedParents) {
          scopeChildCount[p.id] = (scopeChildCount[p.id] || 0) + 1;
        }
        scopeDepth[b.id] = stack.length;
        scopeLevels[b.id] = linkedParents.map((s) => s.level);
        visualLevels[b.id] = stack.map((s) => ({ level: s.level, linked: s.linked }));
        stack.push({
          id: b.id,
          level: lvl,
          linked: Boolean(b.props.linked),
          collapsed: Boolean(b.props.linked && b.props.collapsed),
        });
      } else {
        const linkedParents = stack.filter((s) => s.linked);
        const hidden = linkedParents.some((s) => s.collapsed);
        if (hidden) {
          hiddenBlockIds.add(b.id);
        }
        for (const p of linkedParents) {
          scopeChildCount[p.id] = (scopeChildCount[p.id] || 0) + 1;
        }
        scopeDepth[b.id] = stack.length;
        scopeLevels[b.id] = linkedParents.map((s) => s.level);
        visualLevels[b.id] = stack.map((s) => ({ level: s.level, linked: s.linked }));
      }
    }

    const nodeCountByHeading: Record<string, number> = {};
    for (const n of canvasData.nodes) {
      if (n.linkedHeadingId) {
        nodeCountByHeading[n.linkedHeadingId] = (nodeCountByHeading[n.linkedHeadingId] || 0) + 1;
      }
    }

    return { hiddenBlockIds, hiddenHeadingIds, scopeDepth, scopeLevels, visualLevels, scopeChildCount, nodeCountByHeading };
  }, [blocks, canvasData.nodes]);
  hiddenBlockIdsRef.current = headingScope.hiddenBlockIds;

  // Measure relative vertical positions of headings so Free Write items strictly move with their enclosing heading!
  const measureHeadingTops = useCallback(() => {
    const wrap = canvasWrapperRef.current;
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    const next: Record<string, number> = {};
    for (const b of blocksRef.current) {
      if (b.type !== 'h1' && b.type !== 'h2' && b.type !== 'h3' && b.type !== 'h4') continue;
      const el = blockEls.current[b.id];
      if (!el || el.offsetParent === null) continue;
      next[b.id] = Math.round(el.getBoundingClientRect().top - wrapRect.top);
    }
    setHeadingTops((prev) => {
      const pKeys = Object.keys(prev);
      const nKeys = Object.keys(next);
      if (pKeys.length === nKeys.length && nKeys.every((k) => prev[k] === next[k])) return prev;
      return next;
    });
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(measureHeadingTops);
    const wrap = canvasWrapperRef.current;
    if (!wrap) return () => cancelAnimationFrame(raf);
    const ro = new ResizeObserver(() => measureHeadingTops());
    ro.observe(wrap);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [blocks, page.cover, page.fullWidth, freeWrite, measureHeadingTops]);

  const resolveHeadingIdForY = useCallback(
    (y: number, overrideLinked?: Record<string, boolean>): string | null => {
      const wrap = canvasWrapperRef.current;
      if (!wrap) return null;
      const wrapRect = wrap.getBoundingClientRect();
      let bestId: string | null = null;
      let bestTop = -Infinity;
      for (const b of blocksRef.current) {
        if (b.type !== 'h1' && b.type !== 'h2' && b.type !== 'h3' && b.type !== 'h4') continue;
        const isLinked =
          overrideLinked && b.id in overrideLinked ? overrideLinked[b.id] : Boolean(b.props.linked);
        if (!isLinked) continue;
        const el = blockEls.current[b.id];
        if (!el) continue;
        const relTop = el.getBoundingClientRect().top - wrapRect.top;
        if (relTop <= y + 8 && relTop > bestTop) {
          bestTop = relTop;
          bestId = b.id;
        }
      }
      return bestId;
    },
    []
  );

  const openCommentCountByBlock = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of comments) {
      if (!c.resolved && c.blockId) {
        map[c.blockId] = (map[c.blockId] || 0) + 1;
      }
    }
    return map;
  }, [comments]);

  const totalOpenComments = useMemo(
    () => comments.filter((c) => !c.resolved).length,
    [comments]
  );

  const handleExportPdf = useCallback(() => {
    setPageMenuOpen(false);
    const prevTitle = document.title;
    const prevFree = freeWrite;
    setFreeWrite(false);
    document.title = title || 'Ontorage Page';
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = prevTitle;
        if (prevFree) setFreeWrite(true);
      }, 400);
    }, 120);
  }, [freeWrite, title]);

  const handleExportMd = useCallback(() => {
    setPageMenuOpen(false);
    downloadMarkdown(title || 'page', pageToMarkdown({ ...page, title }, blocksRef.current, mediaById));
  }, [page, title, mediaById]);

  useEffect(() => {
    if (!onRegisterActions) return;
    onRegisterActions({
      insertBlock: (type) => {
        const last = blocksRef.current[blocksRef.current.length - 1];
        const b = insertBlockAfter(last?.id || null, type, {
          props:
            type === 'html'
              ? { htmlMode: 'split', htmlHeight: 'medium' }
              : type === 'form'
              ? {
                  formTitle: 'Quick Form',
                  formFields: [
                    { id: 'name', label: 'Name', type: 'text', required: true },
                    { id: 'notes', label: 'Notes', type: 'textarea' },
                  ],
                  formSubmissions: [],
                }
              : type === 'table'
              ? { hasHeader: true, rows: [['Column 1', 'Column 2', 'Column 3'], ['', '', '']] }
              : type === 'columns'
              ? { cols: [{ title: 'Column 1', text: '' }, { title: 'Column 2', text: '' }] }
              : {},
        });
        if (type === 'html') {
          updateBlock(b.id, {
            content: `<div style="padding:16px;border-radius:12px;background:rgba(232,168,75,0.12);color:#ececef;font-family:Inter,sans-serif">Hello HTML!</div>`,
          });
        }
      },
      insertArtifactBlock: (kind, data) => {
        const newBlock: PageBlock = {
          id: makeId('blk'),
          pageId: loadedPageIdRef.current,
          type: kind,
          content: '',
          props:
            kind === 'visual'
              ? { visualData: data as VisualSpec }
              : { deckData: data as DeckSpec },
          sortOrder: 0,
        };
        const current = blocksRef.current;
        const cursorIdx = activeBlockIdRef.current
          ? current.findIndex((b) => b.id === activeBlockIdRef.current)
          : -1;
        const next =
          cursorIdx >= 0
            ? [...current.slice(0, cursorIdx + 1), newBlock, ...current.slice(cursorIdx + 1)]
            : [...current, newBlock];
        commitBlocksRef.current(next, true);
        activeBlockIdRef.current = newBlock.id;
        window.setTimeout(() => {
          blockEls.current[newBlock.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 90);
      },
      convertVisualToCanvas: (spec) => {
        const cur = canvasDataRef.current;
        const pos = lastCanvasPosRef.current;
        const originX = pos ? Math.max(40, Math.round(pos.x)) : 80;
        const originY = pos ? Math.max(60, Math.round(pos.y)) : 120;
        const converted = convertVisualToCanvas(spec, originX, originY);
        handleCanvasChangeRef.current({
          ...cur,
          nodes: [...(cur.nodes || []), ...converted.nodes],
          edges: [...(cur.edges || []), ...converted.edges],
        });
        setFreeWrite(true);
        window.setTimeout(() => {
          scrollContainerRef.current?.scrollTo({ top: Math.max(0, originY - 80), behavior: 'smooth' });
        }, 80);
      },
      insertTemplate: (tpl) => insertTemplateAt(tpl, null),
      toggleFreeWrite: () => setFreeWrite((v) => !v),
      toggleComments: () => setCommentsOpen((v) => !v),
      exportPdf: handleExportPdf,
      exportMd: handleExportMd,
      getCursorInfo: () => {
        const wrap = canvasWrapperRef.current;
        let fallbackPos: { x: number; y: number } | null = null;
        if (wrap) {
          const rect = wrap.getBoundingClientRect();
          fallbackPos = {
            x: Math.max(80, Math.round(rect.width * 0.35)),
            y: Math.max(80, Math.round(window.innerHeight * 0.38 - rect.top)),
          };
        }
        return {
          activeBlockId: activeBlockIdRef.current,
          canvasPos: lastCanvasPosRef.current || fallbackPos,
        };
      },
    });
    return () => onRegisterActions(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterActions, insertTemplateAt, handleExportPdf, handleExportMd]);

  let numCounter = 0;

  const isCustomCover = Boolean(
    page.cover && /^(https?:\/\/|\/|data:)/i.test(page.cover)
  );

  const handleUploadCover = async (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    setCoverUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('saveToVault', 'false');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const json = await res.json();
        if (json?.url) {
          onUpdatePage(page.id, { cover: json.url });
          setCoverMenuOpen(false);
          return;
        }
      }
      // Fallback for static Firebase hosting
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        onUpdatePage(page.id, { cover: dataUrl });
        setCoverMenuOpen(false);
      }
    } finally {
      setCoverUploading(false);
    }
  };

  const openCommentForSelection = (
    blockId: string,
    selectedText: string,
    tempCommentId?: string,
    rect?: DOMRect | null
  ) => {
    setActiveCommentBlockId(blockId);
    const quote = selectedText.trim().slice(0, 140);
    if (tempCommentId && rect) {
      setInlineDraft('');
      setInlinePopover({
        mode: 'new',
        commentId: tempCommentId,
        blockId,
        quote,
        rect: { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right },
      });
      return;
    }
    setCommentInitialDraft(quote ? `> "${quote}"\n` : '');
    setCommentsOpen(true);
  };

  const openInlineCommentById = (blockId: string, commentId: string) => {
    // Notion-style add stays inline, clicking any underlined comment opens the adjustable sidebar panel!
    setInlinePopover(null);
    setActiveCommentBlockId(blockId);
    setFocusedCommentId(commentId);
    setCommentsOpen(true);
  };

  const unwrapTempCommentMark = (blockId: string, tempId: string) => {
    const targetBlock = blocksRef.current.find((b) => b.id === blockId);
    if (!targetBlock) return;
    const tpl = document.createElement('template');
    tpl.innerHTML = targetBlock.content || '';
    const marks = tpl.content.querySelectorAll(`mark[data-comment-id="${tempId}"]`);
    marks.forEach((m) => {
      while (m.firstChild) m.parentNode?.insertBefore(m.firstChild, m);
      m.remove();
    });
    updateBlock(blockId, { content: tpl.innerHTML });
  };

  const replaceTempCommentId = (blockId: string, tempId: string, realId: string) => {
    const targetBlock = blocksRef.current.find((b) => b.id === blockId);
    if (!targetBlock) return;
    const nextHtml = (targetBlock.content || '').replaceAll(
      `data-comment-id="${tempId}"`,
      `data-comment-id="${realId}"`
    );
    updateBlock(blockId, { content: nextHtml });
  };

  const handleVisualizeText = (text: string) => {
    const clean = stripHtml(text).trim();
    if (!clean) return;
    if (onAskAi) {
      const firstLine = clean.split('\n')[0].trim().slice(0, 80);
      onAskAi({
        mode: 'visual',
        prompt:
          clean.length > 140
            ? `Create an accurate chart/visual directly from all data in "${firstLine}"`
            : clean,
        contextText: clean,
      });
    }
  };

  const handleMultiFormat = (cmd: 'bold' | 'italic' | 'underline' | 'hiliteColor', value?: string) => {
    try {
      const targetIds = selectedBlockIdsRef.current.length > 1 ? selectedBlockIdsRef.current : multiSel?.blockIds || [];
      if (targetIds.length > 0 && selectedBlockIdsRef.current.length > 1) {
        const sel = window.getSelection();
        const updates = new Map<string, string>();
        for (const id of targetIds) {
          const b = blocksRef.current.find((x) => x.id === id);
          if (!b || b.type === 'table' || b.type === 'code' || b.type === 'html' || b.type === 'visual' || b.type === 'deck' || b.type === 'form') continue;
          const el = blockEls.current[id]?.querySelector('[contenteditable="true"]') as HTMLElement | null;
          if (!el || !sel) continue;
          const range = document.createRange();
          range.selectNodeContents(el);
          sel.removeAllRanges();
          sel.addRange(range);
          document.execCommand(cmd, false, value);
          updates.set(id, sanitizeRichHtml(el.innerHTML));
        }
        sel?.removeAllRanges();
        if (updates.size > 0) {
          commitBlocks(
            blocksRef.current.map((b) => (updates.has(b.id) ? { ...b, content: updates.get(b.id)! } : b)),
            true
          );
        }
        return;
      }

      document.execCommand(cmd, false, value);
      if (multiSel?.blockIds.length) {
        const nextBlocks = blocksRef.current.map((b) => {
          if (!multiSel.blockIds.includes(b.id) || b.type === 'table' || b.type === 'code' || b.type === 'html' || b.type === 'visual' || b.type === 'deck' || b.type === 'form') return b;
          const el = blockEls.current[b.id]?.querySelector('[contenteditable="true"]') as HTMLElement | null;
          if (!el) return b;
          return { ...b, content: sanitizeRichHtml(el.innerHTML) };
        });
        commitBlocks(nextBlocks, true);
      }
    } catch {
      // ignore
    }
  };

  const handleMultiBeautify = () => {
    const ids = selectedBlockIdsRef.current.length > 0 ? selectedBlockIdsRef.current : multiSel?.blockIds || [];
    const targetBlocks = blocksRef.current.filter((b) => ids.includes(b.id));
    const singleTable = targetBlocks.length === 1 && targetBlocks[0].type === 'table' ? targetBlocks[0] : null;
    if (singleTable) {
      const isLight = ['light', 'paper'].includes(document.documentElement.getAttribute('data-theme') || '');
      const rows = Array.isArray(singleTable.props.rows) ? singleTable.props.rows : [];
      const html = beautifyTableToHtml(rows, singleTable.props.hasHeader !== false, isLight);
      updateBlock(
        singleTable.id,
        {
          type: 'html',
          content: html,
          props: { ...singleTable.props, htmlMode: 'preview', htmlHeight: rows.length > 6 ? 'tall' : 'medium' },
        },
        true
      );
      setSelectedBlockIds([]);
      setMultiSel(null);
      return;
    }
    const ctx = serializeBlocksText(ids, true) || multiSel?.text || '';
    setSelectedBlockIds([]);
    setMultiSel(null);
    setMultiBgOpen(false);
    if (onAskAi && ctx) {
      onAskAi({
        mode: 'chat',
        prompt: 'Beautify and cleanly format these selected blocks in place using update_block (NO charts, match exact light/dark theme contrast):',
        contextText: ctx,
      });
    }
  };

  return (
    <div ref={scrollContainerRef} className="h-full overflow-y-auto print-expand">
      {/* Calm Notion-style Top Bar with Breadcrumbs */}
      <div className="print-hide sticky top-0 z-20 px-4 sm:px-6 py-2 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 min-w-0 text-[12.5px] text-[var(--ink-muted)]">
          {breadcrumbs.map((anc) => (
            <React.Fragment key={anc.id}>
              <button
                type="button"
                onClick={() => onOpenPage(anc.id)}
                className="inline-flex items-center gap-1 hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] px-1.5 py-0.5 rounded cursor-pointer truncate max-w-[140px]"
              >
                <PageIcon name={anc.icon} className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{anc.title || 'Untitled'}</span>
              </button>
              <span className="opacity-45">/</span>
            </React.Fragment>
          ))}
          <span className="inline-flex items-center gap-1.5 px-1 text-[var(--ink)] font-medium truncate">
            <PageIcon name={page.icon} className="w-3.5 h-3.5 shrink-0 opacity-85" />
            <span className="truncate">{title || 'Untitled'}</span>
          </span>

          {/* Free Write toggle beside page name */}
          <HoverHint
            title="Free Write Canvas"
            desc={
              freeWrite
                ? 'Return to Notion doc editing. Drawings, shapes & notes stay anchored.'
                : 'Open draw.io dot-grid canvas for vectors, bendable arrows, images & freehand pen.'
            }
            side="bottom"
          >
            <button
              type="button"
              onClick={() => setFreeWrite((v) => !v)}
              aria-pressed={freeWrite}
              className={`ml-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium border cursor-pointer shrink-0 ${
                freeWrite
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent shadow-sm'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
              }`}
            >
              <PenLine className="w-3 h-3" />
              <span>Free Write</span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  freeWrite ? 'bg-[var(--accent-ink)]' : 'bg-[var(--ink-muted)] opacity-55'
                }`}
              />
            </button>
          </HoverHint>

          <span className="text-[11px] font-mono-ui text-[var(--ink-muted)] ml-1.5 hidden sm:inline">
            {saveState === 'saving' ? 'Saving…' : 'Saved'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer disabled:opacity-30"
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <HoverHint title="Notes & Comments" desc="Open side pane for page notes & block comment threads" side="bottom">
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[12px] cursor-pointer ${
                commentsOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'btn-ghost'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {totalOpenComments > 0 ? (
                <span className="text-[10.5px] font-mono-ui tabular-nums">{totalOpenComments}</span>
              ) : null}
            </button>
          </HoverHint>

          <HoverHint title="Templates" desc="Browse Table, Form, Page & HTML templates" side="bottom">
            <button
              type="button"
              onClick={() => setTemplateModal({ open: true, targetBlockId: null })}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
            </button>
          </HoverHint>

          <HoverHint title="Favorite" desc="Pin this page to the top of your sidebar" side="bottom">
            <button
              type="button"
              onClick={() => onUpdatePage(page.id, { isFavorite: !page.isFavorite })}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <Star
                className={`w-3.5 h-3.5 ${page.isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
              />
            </button>
          </HoverHint>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPageMenuOpen((v) => !v);
            }}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            title="Page options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {pageMenuOpen ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-10 z-40 w-[250px] p-1.5 rounded-xl ont-dropdown flex flex-col gap-0.5 text-[12.5px] animate-in"
            >
              <div className="px-2 py-1.5 flex flex-col gap-1">
                <span className="text-[10px] font-mono-ui uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                  Page Font
                </span>
                <OntSelect
                  value={page.fontStyle || 'sans'}
                  searchable
                  searchPlaceholder="Search fonts…"
                  menuWidth={240}
                  align="right"
                  onChange={(fid) =>
                    onUpdatePage(page.id, { fontStyle: fid as PageMeta['fontStyle'] })
                  }
                  triggerClassName="w-full py-1.5"
                  options={getAllFontOptions().map((f) => ({
                    value: f.id,
                    label: f.label,
                    badge: f.category,
                    style: { fontFamily: f.cssFamily },
                  }))}
                />
              </div>
              <button
                type="button"
                onClick={() => onUpdatePage(page.id, { fullWidth: !page.fullWidth })}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
              >
                {page.fullWidth ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                {page.fullWidth ? 'Standard width' : 'Full width'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPageMenuOpen(false);
                  onDuplicatePage(page, blocks);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate page
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)]" /> Export as PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setPageMenuOpen(false);
                  downloadMarkdown(title || 'page', pageToMarkdown({ ...page, title }, blocks, mediaById));
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
              >
                <Download className="w-3.5 h-3.5" /> Export Markdown
              </button>
              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  setPageMenuOpen(false);
                  onTrashPage(page.id);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-red-500/10 text-[var(--danger)] flex items-center gap-2 cursor-pointer text-left"
              >
                <Trash2 className="w-3.5 h-3.5" /> Move to Trash
              </button>
              <div className="px-2.5 py-1 text-[10.5px] font-mono-ui text-[var(--ink-muted)] border-t border-[var(--border-subtle)] mt-1">
                {wordCount} {wordCount === 1 ? 'word' : 'words'} · {blocks.length} blocks
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Full-canvas relative wrapper: dot grid ON by default + Notion page + persistent Free Write overlay */}
      <div
        ref={canvasWrapperRef}
        onPointerMove={(e) => {
          const rect = canvasWrapperRef.current?.getBoundingClientRect();
          if (rect) {
            lastCanvasPosRef.current = {
              x: Math.max(24, Math.round(e.clientX - rect.left)),
              y: Math.max(24, Math.round(e.clientY - rect.top)),
            };
          }
        }}
        onPointerDown={(e) => {
          const rect = canvasWrapperRef.current?.getBoundingClientRect();
          if (rect) {
            lastCanvasPosRef.current = {
              x: Math.max(24, Math.round(e.clientX - rect.left)),
              y: Math.max(24, Math.round(e.clientY - rect.top)),
            };
          }
        }}
        className={`relative min-h-[calc(100vh-48px)] ${
          freeWrite
            ? 'canvas-dot-grid'
            : canvasData.showDotGrid !== false
            ? 'canvas-dot-grid-subtle'
            : ''
        }`}
      >
        {/* Optional Cover Banner (supports presets + custom uploaded/pasted images) */}
        {page.cover ? (
          <div
            className={`w-full h-[156px] sm:h-[188px] relative group bg-cover bg-center ${
              isCustomCover ? '' : page.cover
            }`}
            style={isCustomCover ? { backgroundImage: `url("${page.cover}")` } : undefined}
          >
            <button
              type="button"
              onClick={() => setCoverMenuOpen((v) => !v)}
              className="opacity-0 group-hover:opacity-100 absolute right-4 bottom-3 px-3 py-1.5 rounded-lg bg-black/60 text-white text-[12px] backdrop-blur-md cursor-pointer transition-opacity"
            >
              Change cover
            </button>
          </div>
        ) : null}

        <div className={`${widthClass} mx-auto px-6 sm:px-10 py-8 pb-36 ${fontClass}`}>
        {/* Page Header Controls */}
        <div className="flex items-center gap-2 mb-3 text-[12px] text-[var(--ink-muted)] relative">
          <HoverHint title="Page Icon" desc="Pick an icon shown in the sidebar & breadcrumbs" side="bottom">
            <button
              type="button"
              onClick={() => setIconMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              <PageIcon name={page.icon} className="w-4 h-4 text-[var(--accent)]" />
              <span>Icon</span>
            </button>
          </HoverHint>
          <HoverHint title="Cover Image" desc="Pick a preset gradient, upload from device, or paste an image/URL" side="bottom">
            <button
              type="button"
              onClick={() => setCoverMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{page.cover ? 'Cover' : 'Add cover'}</span>
            </button>
          </HoverHint>

          {iconMenuOpen ? (
            <div data-ont-popup="true" className="absolute top-9 left-0 z-30 p-2 rounded-xl surface-elevated grid grid-cols-8 gap-1">
              {PAGE_ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    onUpdatePage(page.id, { icon: ic });
                    setIconMenuOpen(false);
                  }}
                  className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
                >
                  <PageIcon name={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
          ) : null}

          {coverMenuOpen ? (
            <div
              data-ont-popup="true"
              onPaste={async (e) => {
                const items = Array.from(e.clipboardData?.items || []);
                const imgItem = items.find((it) => it.type.startsWith('image/'));
                if (imgItem) {
                  e.preventDefault();
                  await handleUploadCover(imgItem.getAsFile());
                }
              }}
              className="absolute top-9 left-20 z-30 p-3 rounded-xl surface-elevated flex flex-col gap-2.5 w-[310px]"
            >
              <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                Gradient Presets
              </div>
              <div className="flex flex-wrap gap-2">
                {COVER_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onUpdatePage(page.id, { cover: c.id });
                      setCoverMenuOpen(false);
                    }}
                    className={`w-[88px] h-[38px] rounded-lg border border-[var(--border-subtle)] cursor-pointer ${c.id}`}
                    title={c.label}
                  />
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-1.5">
                <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                  Custom Image (Upload or Paste)
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={coverUrlDraft}
                    onChange={(e) => setCoverUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && coverUrlDraft.trim()) {
                        onUpdatePage(page.id, { cover: normalizeUrl(coverUrlDraft.trim()) });
                        setCoverUrlDraft('');
                        setCoverMenuOpen(false);
                      }
                    }}
                    placeholder="Paste image URL or Ctrl+V image…"
                    className="flex-1 min-w-0 input-field rounded-lg px-2.5 py-1.5 text-[11.5px]"
                  />
                  <button
                    type="button"
                    disabled={!coverUrlDraft.trim()}
                    onClick={() => {
                      onUpdatePage(page.id, { cover: normalizeUrl(coverUrlDraft.trim()) });
                      setCoverUrlDraft('');
                      setCoverMenuOpen(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg btn-primary text-[11.5px] cursor-pointer disabled:opacity-45"
                  >
                    Set
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => coverFileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[var(--border-strong)] text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {coverUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {coverUploading ? 'Uploading…' : 'Upload from device'}
                </button>
                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadCover(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {page.cover ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePage(page.id, { cover: null });
                    setCoverMenuOpen(false);
                  }}
                  className="w-full py-1 rounded-lg text-[11.5px] text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
                >
                  Remove cover
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            const next = title.trim() || 'Untitled';
            if (next !== page.title) onUpdatePage(page.id, { title: next });
          }}
          placeholder="Untitled"
          className="w-full bg-transparent border-0 text-[34px] sm:text-[40px] font-bold tracking-tight text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)] mb-6 p-0"
        />

        {/* Blocks */}
        <div ref={blocksContainerRef} className="flex flex-col gap-1.5">
          {blocks.map((block, idx) => {
            if (block.type === 'numbered') numCounter += 1;
            else numCounter = 0;

            if (headingScope.hiddenBlockIds.has(block.id)) {
              return null;
            }

            const isHeading = block.type === 'h1' || block.type === 'h2' || block.type === 'h3' || block.type === 'h4';
            const isLinkedHeading = isHeading && Boolean(block.props.linked);
            const isCollapsedHeading = isLinkedHeading && Boolean(block.props.collapsed);
            const scopeDepth = headingScope.scopeDepth[block.id] || 0;
            const myVisualLevels = headingScope.visualLevels[block.id] || [];
            const childCount = headingScope.scopeChildCount[block.id] || 0;
            const canvasChildCount = headingScope.nodeCountByHeading[block.id] || 0;
            const blockCommentCount = openCommentCountByBlock[block.id] || 0;
            const bgMeta = BLOCK_BG_COLORS.find((c) => c.id === block.props.bgColor);

            const isSlashOpen = slashBlockId === block.id;
            const isMenuOpen = actionMenuBlockId === block.id;
            const isDropTarget = dropIdx === idx && draggingIdx !== idx;
            const isResolving = resolvingBlockId === block.id;
            const pasteHandler = settings.autoConvertPaste
              ? (u: string) => handlePasteUrlIntoBlock(block.id, u)
              : undefined;

            const calloutColor =
              CALLOUT_COLORS.find((c) => c.id === block.props.color) || CALLOUT_COLORS[0];

            // Structured line trail colors: H1→H2 amber, H2→H3 purple, H3→H4 green, H4→body cyan
            const railColorFor = (lvl: number) =>
              lvl === 1 ? '#d98718' : lvl === 2 ? '#a855f7' : lvl === 3 ? '#10b981' : '#06b6d4';

            const blockBgRaw = block.props.bgColor;
            const customBgHex = blockBgRaw && /^#[0-9a-f]{6}$/i.test(blockBgRaw) ? `${blockBgRaw}24` : undefined;
            const resolvedBg = bgMeta && bgMeta.id !== 'none' ? bgMeta.bg : customBgHex;
            const isBlockSelected = selectedBlockIds.includes(block.id);

            return (
              <div
                key={block.id}
                data-block-row="true"
                data-block-id={block.id}
                ref={(el) => {
                  blockEls.current[block.id] = el;
                }}
                onFocusCapture={() => {
                  activeBlockIdRef.current = block.id;
                }}
                onPointerDown={(e) => {
                  activeBlockIdRef.current = block.id;
                  if (e.button !== 0) return;
                  const tgt = e.target as HTMLElement | null;
                  if (
                    tgt?.closest(
                      'button, input, textarea, select, a, iframe, [data-block-gutter="true"], .ont-dropdown, [data-no-block-select="true"]'
                    )
                  ) {
                    return;
                  }
                  const vis = getVisibleBlocks();
                  const visIdx = vis.findIndex((vb) => vb.id === block.id);
                  if (visIdx === -1) return;
                  if (e.shiftKey && lastBlockClickIdxRef.current !== null) {
                    e.preventDefault();
                    window.getSelection()?.removeAllRanges();
                    (document.activeElement as HTMLElement | null)?.blur?.();
                    const lo = Math.min(lastBlockClickIdxRef.current, visIdx);
                    const hi = Math.max(lastBlockClickIdxRef.current, visIdx);
                    const ids = vis.slice(lo, hi + 1).map((vb) => vb.id);
                    setSelectedBlockIds(ids);
                    setTimeout(() => showToolbarForBlockIds(ids), 0);
                    return;
                  }
                  if (selectedBlockIdsRef.current.length > 0) {
                    setSelectedBlockIds([]);
                    setMultiSel(null);
                    setMultiBgOpen(false);
                  }
                  lastBlockClickIdxRef.current = visIdx;
                  dragSelectRef.current = {
                    active: true,
                    anchorIdx: visIdx,
                    startX: e.clientX,
                    startY: e.clientY,
                    crossed: false,
                  };
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropReorder(idx);
                }}
                style={{
                  backgroundColor: isBlockSelected ? undefined : resolvedBg,
                  paddingLeft: scopeDepth > 0 ? `${40 + Math.min(scopeDepth, 4) * 18}px` : undefined,
                }}
                className={`group/blk group relative flex items-start gap-1.5 -ml-10 pl-10 rounded-lg transition-all ${
                  resolvedBg || isBlockSelected ? 'pr-2 py-1' : ''
                } ${
                  isBlockSelected
                    ? 'bg-[var(--accent-soft)]/55 ring-1 ring-[var(--accent)]/45'
                    : ''
                } ${isCrossDragging ? 'select-none' : ''} ${
                  isDropTarget ? 'border-t-2 border-[var(--accent)] pt-1' : ''
                }`}
              >
                {/* Structured hierarchy scope rails: H1→H2 amber, H2→H3 purple, H3→H4 green, H4 cyan */}
                {myVisualLevels.length > 0
                  ? myVisualLevels.slice(0, 4).map((entry, rIdx) => {
                      const rc = railColorFor(entry.level);
                      const isInnermost = rIdx === Math.min(myVisualLevels.length, 4) - 1;
                      const showBranchTick =
                        isInnermost && (isHeading || entry.level >= 2);
                      return (
                        <div
                          key={`${rIdx}-${entry.level}`}
                          aria-hidden
                          style={{
                            left: `${34 + rIdx * 18}px`,
                            background: entry.linked
                              ? `linear-gradient(180deg, ${rc}F2 0%, ${rc}B8 38%, ${rc}38 86%, transparent 100%)`
                              : `linear-gradient(180deg, ${rc}B8 0%, ${rc}7A 44%, ${rc}24 88%, transparent 100%)`,
                            boxShadow: entry.linked ? `0 0 9px ${rc}55` : `0 0 5px ${rc}30`,
                          }}
                          className={`pointer-events-none absolute top-0 bottom-0 w-[2.5px] rounded-full transition-opacity ${
                            entry.linked ? 'opacity-95' : 'opacity-65 group-hover/blk:opacity-95'
                          }`}
                        >
                          {showBranchTick ? (
                            <span
                              style={{
                                background: `linear-gradient(90deg, ${rc}E6 0%, ${rc}55 100%)`,
                                boxShadow: `0 0 6px ${rc}44`,
                              }}
                              className="absolute left-[1px] top-[14px] h-[2px] w-[12px] rounded-r-full"
                            />
                          ) : null}
                          <span
                            style={{ backgroundColor: rc, boxShadow: `0 0 8px ${rc}, 0 0 3px ${rc}` }}
                            className={`absolute left-1/2 top-[12px] -translate-x-1/2 w-[5.5px] h-[5.5px] rounded-full transition-opacity ${
                              isHeading && isInnermost ? 'opacity-90' : 'opacity-0 group-hover/blk:opacity-100'
                            }`}
                          />
                        </div>
                      );
                    })
                  : null}
                {/* Hover gutter controls (+ insert, ⠿ menu/drag) */}
                <div data-block-gutter="true" className="absolute left-0 top-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => {
                      const nb = insertBlockAfter(block.id, 'paragraph');
                      setSlashBlockId(nb.id);
                      setSlashQuery('');
                    }}
                    className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    title="Insert block below"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    draggable
                    onDragStart={() => setDraggingIdx(idx)}
                    onDragEnd={() => {
                      setDraggingIdx(null);
                      setDropIdx(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActionMenuBlockId((cur) => (cur === block.id ? null : block.id));
                    }}
                    className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-grab active:cursor-grabbing"
                    title="Click for block menu or drag to reorder"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Block Action Menu */}
                {isMenuOpen ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 top-8 z-40 w-[220px] p-1.5 rounded-xl ont-dropdown text-[12.5px] flex flex-col gap-0.5 max-h-[380px] overflow-y-auto animate-in"
                  >
                    <div className="px-2 py-1 text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                      Turn into
                    </div>
                    <div className="grid grid-cols-1 gap-0.5 mb-1">
                      {TURN_INTO_TYPES.map((t) => (
                        <button
                          key={t.type}
                          type="button"
                          onClick={() => {
                            updateBlock(block.id, { type: t.type }, true);
                            setActionMenuBlockId(null);
                          }}
                          className={`px-2 py-1 rounded-md text-left cursor-pointer hover:bg-[var(--bg-hover)] ${
                            block.type === t.type ? 'text-[var(--accent)] font-medium' : 'text-[var(--ink)]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {block.type === 'callout' ? (
                      <div className="px-2 py-1.5 border-t border-[var(--border-subtle)] flex items-center gap-1.5">
                        {CALLOUT_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              updateBlock(block.id, { props: { ...block.props, color: c.id } }, true);
                              setActionMenuBlockId(null);
                            }}
                            title={c.label}
                            className="w-4.5 h-4.5 rounded-full cursor-pointer border border-white/20"
                            style={{ backgroundColor: c.dot }}
                          />
                        ))}
                      </div>
                    ) : null}

                    {/* Background color swatch for any block */}
                    <div className="px-2 py-1.5 border-t border-[var(--border-subtle)]">
                      <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)] mb-1">
                        Block Background
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {BLOCK_BG_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            title={c.label}
                            onClick={() => {
                              updateBlock(block.id, { props: { ...block.props, bgColor: c.id } }, true);
                              setActionMenuBlockId(null);
                            }}
                            className={`w-4.5 h-4.5 rounded-md cursor-pointer border ${
                              (block.props.bgColor || 'none') === c.id
                                ? 'ring-2 ring-[var(--accent)] border-transparent'
                                : 'border-[var(--border-strong)]'
                            }`}
                            style={{
                              backgroundColor: c.id === 'none' ? 'var(--bg-input)' : c.swatch,
                            }}
                          />
                        ))}
                        <ColorSpectrumPicker
                          value={
                            block.props.bgColor && /^#[0-9a-f]{6}$/i.test(block.props.bgColor)
                              ? block.props.bgColor
                              : '#e8a84b'
                          }
                          title="Custom block background from spectrum"
                          onChange={(hex) => updateBlock(block.id, { props: { ...block.props, bgColor: hex } }, false)}
                        />
                      </div>
                    </div>

                    <div className="border-t border-[var(--border-subtle)] pt-1 flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          duplicateBlock(block.id);
                          setActionMenuBlockId(null);
                        }}
                        className="px-2 py-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
                      >
                        <Copy className="w-3.5 h-3.5" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          moveBlock(block.id, -1);
                          setActionMenuBlockId(null);
                        }}
                        className="px-2 py-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
                      >
                        <ArrowUp className="w-3.5 h-3.5" /> Move up
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          moveBlock(block.id, 1);
                          setActionMenuBlockId(null);
                        }}
                        className="px-2 py-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center gap-2 cursor-pointer text-left"
                      >
                        <ArrowDown className="w-3.5 h-3.5" /> Move down
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeBlock(block.id);
                          setActionMenuBlockId(null);
                        }}
                        className="px-2 py-1 rounded-md hover:bg-red-500/10 text-[var(--danger)] flex items-center gap-2 cursor-pointer text-left"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Block Content */}
                <div className="flex-1 min-w-0">
                  {isResolving ? (
                    <div className="my-2 px-4 py-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] flex items-center gap-2.5 text-[13px] text-[var(--accent)]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Fetching playable post & video stream…</span>
                    </div>
                  ) : block.type === 'divider' ? (
                    <div className="py-3 flex items-center gap-2">
                      <hr className="flex-1 border-0 border-t border-[var(--border-strong)]" />
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        className="opacity-0 group-hover:opacity-100 text-[11px] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ) : block.type === 'table' ? (
                    <TableBlockEditor
                      block={block}
                      onUpdate={(patch, pushUndo) => updateBlockAutoSnap(block.id, patch, pushUndo)}
                      onRemove={() => removeBlock(block.id)}
                      onVisualize={onAskAi ? handleVisualizeText : undefined}
                    />
                  ) : block.type === 'columns' ? (
                    <ColumnsBlockEditor
                      block={block}
                      onUpdate={(patch) => updateBlockAutoSnap(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'toc' ? (
                    <TocBlockView
                      blocks={blocks}
                      onJumpToBlock={jumpToBlock}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'html' ? (
                    <HtmlBlockView
                      block={block}
                      onUpdate={(patch) => updateBlockAutoSnap(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                      onVisualize={onAskAi ? handleVisualizeText : undefined}
                    />
                  ) : block.type === 'visual' && block.props.visualData ? (
                    <VisualCanvasBlock
                      data={block.props.visualData}
                      onChange={(nextVisual) => updateBlockAutoSnap(block.id, { props: { ...block.props, visualData: nextVisual } })}
                      onConvertToCanvas={(spec) => {
                        const cur = canvasDataRef.current;
                        const el = blockEls.current[block.id];
                        const wrap = canvasWrapperRef.current;
                        const oy = el && wrap ? Math.max(80, Math.round(el.getBoundingClientRect().top - wrap.getBoundingClientRect().top)) : 120;
                        const converted = convertVisualToCanvas(spec, 80, oy);
                        handleCanvasChangeRef.current({
                          ...cur,
                          nodes: [...(cur.nodes || []), ...converted.nodes],
                          edges: [...(cur.edges || []), ...converted.edges],
                        });
                        setFreeWrite(true);
                      }}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'deck' && block.props.deckData ? (
                    <DeckBlockView
                      data={block.props.deckData}
                      onChange={(nextDeck) => updateBlockAutoSnap(block.id, { props: { ...block.props, deckData: nextDeck } })}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'form' ? (
                    <FormBlockView
                      block={block}
                      onUpdate={(patch) => updateBlockAutoSnap(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                      onVisualize={onAskAi ? handleVisualizeText : undefined}
                    />
                  ) : block.type === 'bookmark' ? (
                    <CollapsibleAssetShell
                      label={block.props.bookmark?.title || block.props.bookmark?.url || 'Web bookmark'}
                      kind="Bookmark"
                      collapsed={Boolean(block.props.collapsed)}
                      hasContent={Boolean(block.props.bookmark?.url)}
                      onToggle={() =>
                        updateBlock(block.id, { props: { ...block.props, collapsed: !block.props.collapsed } })
                      }
                    >
                      <BookmarkBlockView
                        block={block}
                        onUpdate={(patch) => updateBlock(block.id, patch)}
                        onRemove={() => removeBlock(block.id)}
                      />
                    </CollapsibleAssetShell>
                  ) : block.type === 'image' ? (
                    <CollapsibleAssetShell
                      label={block.content || block.props.imageUrl?.split('/').pop() || 'Uploaded image'}
                      kind="Image"
                      collapsed={Boolean(block.props.collapsed)}
                      hasContent={Boolean(block.props.imageUrl)}
                      onToggle={() =>
                        updateBlock(block.id, { props: { ...block.props, collapsed: !block.props.collapsed } })
                      }
                    >
                      <ImageBlockView
                        block={block}
                        onUpdate={(patch) => updateBlock(block.id, patch)}
                        onRemove={() => removeBlock(block.id)}
                      />
                    </CollapsibleAssetShell>
                  ) : block.type === 'subpage' ? (
                    <SubpageBlockView
                      block={block}
                      allPages={allPages}
                      onOpenPage={onOpenPage}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'embed' ? (
                    block.props.mediaId ? (
                      <CollapsibleAssetShell
                        label={
                          mediaById.get(block.props.mediaId)?.title ||
                          mediaById.get(block.props.mediaId)?.authorHandle ||
                          mediaById.get(block.props.mediaId)?.url ||
                          'Embedded post'
                        }
                        kind={mediaById.get(block.props.mediaId)?.platform?.toUpperCase() || 'Post'}
                        collapsed={Boolean(block.props.collapsed)}
                        hasContent
                        onToggle={() =>
                          updateBlock(block.id, { props: { ...block.props, collapsed: !block.props.collapsed } })
                        }
                      >
                        <EmbedBlockRenderer
                          block={block}
                          mediaItem={mediaById.get(block.props.mediaId)}
                          settings={settings}
                          onUpdateBlock={(patch) => updateBlock(block.id, patch)}
                          onRemove={() => removeBlock(block.id)}
                          onOpenTheatre={onOpenTheatre}
                          onRefreshMedia={onRefreshMedia}
                          onUpdateMedia={onUpdateMedia}
                          onVisualize={onAskAi ? handleVisualizeText : undefined}
                        />
                      </CollapsibleAssetShell>
                    ) : (
                      <InlineLinkPrompt
                        onSubmit={async (rawUrl) => {
                          await handlePasteUrlIntoBlock(block.id, rawUrl);
                        }}
                        onCancel={() => {
                          updateBlock(block.id, { type: 'paragraph', content: '', props: {} }, true);
                          setFocusBlockId(block.id);
                        }}
                      />
                    )
                  ) : block.type === 'board_ref' ? (
                    <div className="my-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                      <PlannerView
                        tasks={tasks}
                        pages={allPages}
                        media={media}
                        embedded
                        onCreateTask={onCreateTask}
                        onUpdateTask={onUpdateTask}
                        onDeleteTask={onDeleteTask}
                        onOpenPage={onOpenPage}
                        onOpenTheatre={onOpenTheatre}
                      />
                    </div>
                  ) : block.type === 'callout' ? (() => {
                    const isBanner = block.props.calloutStyle !== 'classic';
                    const isLightNow =
                      typeof document !== 'undefined' &&
                      ['light', 'paper'].includes(document.documentElement.getAttribute('data-theme') || '');
                    const bannerAccent = block.props.calloutAccent || calloutColor.dot || '#f43f5e';
                    const bannerBg =
                      block.props.calloutBg ||
                      (isLightNow ? `${bannerAccent}14` : `${bannerAccent}1a`);
                    const showStylePop = calloutStyleBlockId === block.id;
                    return (
                      <div
                        className={`my-2 relative group/co rounded-xl flex flex-col gap-1.5 ${
                          isBanner ? 'px-5 py-4' : 'px-4 py-3 border flex-row items-start gap-3'
                        }`}
                        style={
                          isBanner
                            ? {
                                backgroundColor: bannerBg,
                                borderLeft: `4px solid ${bannerAccent}`,
                              }
                            : {
                                backgroundColor: block.props.calloutBg || calloutColor.bg,
                                borderColor: calloutColor.border,
                              }
                        }
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCalloutStyleBlockId((cur) => (cur === block.id ? null : block.id));
                          }}
                          title="Customize highlight banner style & colors"
                          className="print-hide opacity-0 group-hover/co:opacity-100 absolute right-2.5 top-2.5 p-1 rounded-md hover:bg-black/10 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer transition-opacity"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                        {showStylePop ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="print-hide absolute right-2.5 top-9 z-40 p-2.5 rounded-xl ont-dropdown flex flex-col gap-2 text-[11px] w-[240px] animate-in"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono-ui uppercase text-[10px] text-[var(--ink-muted)]">Style</span>
                              <div className="inline-flex p-0.5 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)]">
                                {(['banner', 'classic'] as const).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => updateBlock(block.id, { props: { ...block.props, calloutStyle: st } }, true)}
                                    className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                                      (isBanner ? 'banner' : 'classic') === st
                                        ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                                        : 'text-[var(--ink-muted)]'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-ui uppercase text-[10px] text-[var(--ink-muted)]">Accent</span>
                              <div className="flex items-center gap-1">
                                {['#f43f5e', '#e8a84b', '#3b82f6', '#10b981', '#8b5cf6'].map((hx) => (
                                  <button
                                    key={hx}
                                    type="button"
                                    onClick={() => updateBlock(block.id, { props: { ...block.props, calloutAccent: hx, calloutBg: undefined } }, true)}
                                    className="w-4 h-4 rounded-full cursor-pointer border border-white/25"
                                    style={{ backgroundColor: hx }}
                                  />
                                ))}
                                <ColorSpectrumPicker
                                  value={bannerAccent}
                                  title="Custom bar & title accent color"
                                  onChange={(hex) => updateBlock(block.id, { props: { ...block.props, calloutAccent: hex } }, false)}
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-ui uppercase text-[10px] text-[var(--ink-muted)]">Fill</span>
                              <div className="flex items-center gap-1.5">
                                <ColorSpectrumPicker
                                  value={bannerBg.startsWith('#') ? bannerBg : '#fff1f2'}
                                  title="Custom card background color"
                                  onChange={(hex) => updateBlock(block.id, { props: { ...block.props, calloutBg: `${hex}2e` } }, false)}
                                />
                                <button
                                  type="button"
                                  onClick={() => updateBlock(block.id, { props: { ...block.props, calloutBg: undefined } }, true)}
                                  className="text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                                >
                                  Auto
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {isBanner ? (
                          <input
                            type="text"
                            value={block.props.calloutTitle ?? ''}
                            onChange={(e) =>
                              updateBlockAutoSnap(block.id, { props: { ...block.props, calloutTitle: e.target.value } })
                            }
                            placeholder="GOLDEN RULE / HIGHLIGHT LABEL"
                            style={{ color: bannerAccent }}
                            className="w-[calc(100%-28px)] bg-transparent border-0 outline-none font-mono-ui text-[11px] font-bold uppercase tracking-[0.16em] placeholder:opacity-45"
                          />
                        ) : (
                          <Sparkles className="w-4 h-4 mt-1 shrink-0" style={{ color: bannerAccent }} />
                        )}

                        <RichEditableText
                          value={block.content}
                          autoFocus={focusBlockId === block.id}
                          onFocused={() => setFocusBlockId(null)}
                          pageId={page.id}
                          onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                          placeholder="Write your key takeaway or highlight note…"
                          className="text-[14.5px] leading-relaxed text-[var(--ink)]"
                          onChange={(v) => handleBlockChange(block, v)}
                          onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                          onPasteUrl={pasteHandler}
                          onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                          onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                          onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                        />
                      </div>
                    );
                  })() : block.type === 'toggle' ? (
                    <div className="my-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 p-2.5">
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, { props: { ...block.props, open: !block.props.open } })
                          }
                          className="mt-1 p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer shrink-0"
                        >
                          {block.props.open ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        <RichEditableText
                          value={block.content}
                          autoFocus={focusBlockId === block.id}
                          onFocused={() => setFocusBlockId(null)}
                          pageId={page.id}
                          onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                          placeholder="Toggle heading…"
                          className="text-[14.5px] font-medium text-[var(--ink)]"
                          onChange={(v) => handleBlockChange(block, v)}
                          onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                          onPasteUrl={pasteHandler}
                          onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                          onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                          onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                        />
                      </div>
                      {block.props.open ? (
                        <div className="pl-7 pt-2">
                          <RichEditableText
                            value={block.props.body || ''}
                            placeholder="Write collapsible notes inside…"
                            className="text-[13.5px] text-[var(--ink-secondary)] leading-relaxed"
                            onChange={(v) =>
                              updateBlock(block.id, { props: { ...block.props, body: v } })
                            }
                            onKeyDown={() => {}}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : block.type === 'todo' ? (
                    <div className="flex items-start gap-2.5 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, {
                            props: { ...block.props, checked: !block.props.checked },
                          })
                        }
                        className={`mt-1 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          block.props.checked
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {block.props.checked ? <Check className="w-3 h-3 stroke-[3]" /> : null}
                      </button>
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        onFocused={() => setFocusBlockId(null)}
                        pageId={page.id}
                        onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                        placeholder="To-do item…"
                        className={`text-[15px] leading-relaxed ${
                          block.props.checked ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                        }`}
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                        onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                        onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                        onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                      />
                    </div>
                  ) : block.type === 'bullet' ? (
                    <div className="flex items-start gap-2.5 py-0.5 pl-1">
                      <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[var(--ink-muted)] shrink-0" />
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        onFocused={() => setFocusBlockId(null)}
                        pageId={page.id}
                        onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                        placeholder="List item…"
                        className="text-[15px] leading-relaxed text-[var(--ink)]"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                        onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                        onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                        onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                      />
                    </div>
                  ) : block.type === 'numbered' ? (
                    <div className="flex items-start gap-2.5 py-0.5 pl-0.5">
                      <span className="mt-0.5 text-[14px] font-mono-ui text-[var(--ink-muted)] w-5 text-right shrink-0 tabular-nums">
                        {numCounter}.
                      </span>
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        onFocused={() => setFocusBlockId(null)}
                        pageId={page.id}
                        onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                        placeholder="Step…"
                        className="text-[15px] leading-relaxed text-[var(--ink)]"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                        onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                        onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                        onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                      />
                    </div>
                  ) : block.type === 'quote' ? (
                    <div className="my-1 pl-4 border-l-2 border-[var(--accent)]">
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        onFocused={() => setFocusBlockId(null)}
                        pageId={page.id}
                        onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                        placeholder="Quote…"
                        className="text-[15.5px] italic text-[var(--ink-secondary)] leading-relaxed"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                        onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                        onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                      />
                    </div>
                  ) : block.type === 'code' ? (
                    <div
                      style={{
                        backgroundColor: block.props.codeBg || '#121118',
                        borderColor: 'rgba(255,255,255,0.09)',
                      }}
                      className="my-2.5 rounded-xl border overflow-hidden shadow-[0_12px_30px_-18px_rgba(0,0,0,0.55)]"
                    >
                      <CodeBlockChrome
                        language={block.props.language || 'text'}
                        code={block.content}
                        codeTitle={block.props.codeTitle}
                        codeHeaderBg={block.props.codeHeaderBg}
                        codeAccent={block.props.codeAccent}
                        codeBg={block.props.codeBg}
                        codeTextColor={block.props.codeTextColor}
                        onLanguageChange={(lang) =>
                          updateBlock(block.id, { props: { ...block.props, language: lang } }, true)
                        }
                        onStyleChange={(patch) =>
                          updateBlock(block.id, { props: { ...block.props, ...patch } }, false)
                        }
                      />
                      <div className="px-4 py-3.5" style={{ color: block.props.codeTextColor || '#e5e7eb' }}>
                        <RichEditableText
                          value={block.content}
                          disableRichPreview
                          autoFocus={focusBlockId === block.id}
                          onFocused={() => setFocusBlockId(null)}
                          placeholder="// Paste code or prompt skeleton…"
                          className="font-mono-ui text-[13px] leading-[1.68] text-inherit placeholder:opacity-40"
                          onChange={(v) => handleBlockChange(block, v)}
                          onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        />
                      </div>
                    </div>
                  ) : isHeading ? (
                    <div className="flex flex-wrap items-center gap-2 w-full">
                      {isLinkedHeading ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, { props: { ...block.props, collapsed: !isCollapsedHeading } })
                          }
                          title={isCollapsedHeading ? 'Expand heading scope' : 'Collapse heading scope'}
                          className={`shrink-0 p-1.5 min-w-[30px] min-h-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer flex items-center justify-center ${
                            block.type === 'h1' ? 'mt-2.5' : block.type === 'h2' ? 'mt-2' : 'mt-1'
                          }`}
                        >
                          {isCollapsedHeading ? (
                            <ChevronRight className="w-4.5 h-4.5" />
                          ) : (
                            <ChevronDown className="w-4.5 h-4.5" />
                          )}
                        </button>
                      ) : null}

                      {/* Hugs text width so Linked checkbox sits right beside heading text */}
                      <div className="inline-grid max-w-full min-w-[110px]">
                        <span
                          aria-hidden
                          className={`invisible whitespace-pre col-start-1 row-start-1 pointer-events-none pr-1 ${
                            block.type === 'h1'
                              ? 'text-[28px] font-bold tracking-tight pt-3 pb-1'
                              : block.type === 'h2'
                              ? 'text-[22px] font-semibold tracking-tight pt-3 pb-0.5'
                              : block.type === 'h3'
                              ? 'text-[17px] font-semibold pt-2'
                              : 'text-[13px] font-bold uppercase tracking-[0.12em] pt-2'
                          }`}
                        >
                          {block.content || (block.type === 'h1' ? 'Heading 1' : block.type === 'h2' ? 'Heading 2' : block.type === 'h3' ? 'Heading 3' : 'HEADING 4')}
                        </span>
                        <div className="col-start-1 row-start-1 min-w-0">
                          <RichEditableText
                            value={block.content}
                            autoFocus={focusBlockId === block.id}
                            onFocused={() => setFocusBlockId(null)}
                            pageId={page.id}
                            onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                            placeholder={
                              block.type === 'h1'
                                ? 'Heading 1'
                                : block.type === 'h2'
                                ? 'Heading 2'
                                : block.type === 'h3'
                                ? 'Heading 3'
                                : 'HEADING 4'
                            }
                            className={
                              block.type === 'h1'
                                ? 'text-[28px] font-bold tracking-tight pt-3 pb-1 text-[var(--ink)]'
                                : block.type === 'h2'
                                ? 'text-[22px] font-semibold tracking-tight pt-3 pb-0.5 text-[var(--ink)]'
                                : block.type === 'h3'
                                ? 'text-[17px] font-semibold pt-2 text-[var(--ink)]'
                                : 'text-[13px] font-bold uppercase tracking-[0.12em] pt-2 text-[var(--ink-secondary)]'
                            }
                            onChange={(v) => handleBlockChange(block, v)}
                            onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                            onPasteUrl={pasteHandler}
                            onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                            onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                            onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                          />
                        </div>
                      </div>

                      <HoverHint
                        title="Linked Heading Scope"
                        desc="Folds all nested headings, blocks, Free Write nodes, strokes, edges & pen paths underneath this heading."
                        side="bottom"
                      >
                        <label
                          className={`print-hide shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-opacity select-none ${
                            block.type === 'h1' ? 'mt-2.5' : block.type === 'h2' ? 'mt-2' : 'mt-1'
                          } ${
                            isLinkedHeading
                              ? 'opacity-100 border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'opacity-0 group-hover:opacity-95 border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isLinkedHeading}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updateBlock(block.id, {
                                props: {
                                  ...block.props,
                                  linked: checked,
                                  collapsed: checked ? Boolean(block.props.collapsed) : false,
                                },
                              });
                              // Immediately re-scope ALL existing Free Write elements (nodes, edges, pencil strokes & Bezier pen paths) with headingOffsetY!
                              const override = { [block.id]: checked };
                              const offsetOf = (hId: string | null, y: number) =>
                                hId && headingTops[hId] !== undefined ? Math.round(y - headingTops[hId]) : null;
                              const nextNodes = canvasData.nodes.map((n) => {
                                const hId = resolveHeadingIdForY(n.y, override);
                                return { ...n, linkedHeadingId: hId, headingOffsetY: offsetOf(hId, n.y) };
                              });
                              const nextEdges = canvasData.edges.map((ed) => {
                                if (ed.fromId) {
                                  return {
                                    ...ed,
                                    linkedHeadingId: nextNodes.find((n) => n.id === ed.fromId)?.linkedHeadingId || null,
                                    headingOffsetY: null,
                                  };
                                }
                                const ay = Math.min(ed.y1 || 0, ed.y2 || 0);
                                const hId = resolveHeadingIdForY(ay, override);
                                return { ...ed, linkedHeadingId: hId, headingOffsetY: offsetOf(hId, ay) };
                              });
                              const nextStrokes = canvasData.strokes.map((st) => {
                                const ay = st.points.length ? st.points[0][1] : 0;
                                const hId = st.points.length ? resolveHeadingIdForY(ay, override) : null;
                                return { ...st, linkedHeadingId: hId, headingOffsetY: offsetOf(hId, ay) };
                              });
                              const nextPaths = (canvasData.paths || []).map((vp) => {
                                const ay = vp.points.length ? vp.points[0].y : 0;
                                const hId = vp.points.length ? resolveHeadingIdForY(ay, override) : null;
                                return { ...vp, linkedHeadingId: hId, headingOffsetY: offsetOf(hId, ay) };
                              });
                              handleCanvasChange({
                                ...canvasData,
                                nodes: nextNodes,
                                edges: nextEdges,
                                strokes: nextStrokes,
                                paths: nextPaths,
                              });
                            }}
                            className="w-3.5 h-3.5 accent-[var(--accent)] cursor-pointer"
                          />
                          <span>Linked</span>
                        </label>
                      </HoverHint>

                      {isCollapsedHeading && (childCount > 0 || canvasChildCount > 0) ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, { props: { ...block.props, collapsed: false } })
                          }
                          className={`print-hide shrink-0 px-2.5 py-1 rounded-full text-[11px] font-mono-ui bg-[var(--accent-soft)] text-[var(--accent)] cursor-pointer ${
                            block.type === 'h1' ? 'mt-2.5' : block.type === 'h2' ? 'mt-2' : 'mt-1'
                          }`}
                        >
                          {childCount} {childCount === 1 ? 'block' : 'blocks'}
                          {canvasChildCount > 0 ? ` · ${canvasChildCount} draw` : ''}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <RichEditableText
                      value={block.content}
                      autoFocus={focusBlockId === block.id}
                      onFocused={() => setFocusBlockId(null)}
                      pageId={page.id}
                      onPasteBlocks={(newBlks, rep) => handleStructuredPasteBlocks(block.id, newBlks, rep)}
                      placeholder={idx === blocks.length - 1 ? "Type '/' for commands…" : ''}
                      className="text-[15px] leading-relaxed py-0.5 text-[var(--ink)]"
                      onChange={(v) => handleBlockChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                      onPasteUrl={pasteHandler}
                      onCommentSelection={(sel, tmpId, rect) => openCommentForSelection(block.id, sel, tmpId, rect)}
                      onOpenCommentById={(cid) => openInlineCommentById(block.id, cid)}
                      onVisualizeSelection={onAskAi ? handleVisualizeText : undefined}
                    />
                  )}

                  {/* Per-block Emoji / Vector Picker triggered via /emoji or /vector */}
                  {pickerBlockId === block.id ? (
                    <div className="mt-1 relative z-40">
                      <EmojiVectorPicker
                        onPick={(token) => {
                          updateBlock(block.id, { content: `${block.content}${token} ` });
                          setPickerBlockId(null);
                          setFocusBlockId(block.id);
                        }}
                        onClose={() => setPickerBlockId(null)}
                      />
                    </div>
                  ) : null}

                  {/* Grouped Slash Command Menu */}
                  {isSlashOpen && filteredSlash.length > 0 ? (
                    <div className="absolute left-10 top-full mt-1 z-40 w-[335px] max-h-[370px] overflow-y-auto p-1.5 rounded-xl ont-dropdown animate-in">
                      {filteredSlash.map((item, sIdx) => {
                        const prevGroup = sIdx > 0 ? filteredSlash[sIdx - 1].group : null;
                        const showGroup = item.group !== prevGroup;
                        return (
                          <React.Fragment key={item.type}>
                            {showGroup ? (
                              <div className="px-2 pt-2 pb-1 text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                                {item.group}
                              </div>
                            ) : null}
                            <button
                              type="button"
                              onMouseEnter={() => setSlashIdx(sIdx)}
                              onClick={() => applySlashSelection(block.id, item.type)}
                              className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left cursor-pointer ${
                                sIdx === slashIdx ? 'bg-[var(--bg-active)]' : ''
                              }`}
                            >
                              <span className="w-7 h-7 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 text-[var(--ink-secondary)]">
                                {item.icon}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[12.5px] font-medium text-[var(--ink)]">
                                    {item.label}
                                  </span>
                                  <span className="text-[10.5px] font-mono-ui text-[var(--ink-muted)]">
                                    {item.cmd}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                  {item.desc}
                                </div>
                              </div>
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
                {/* Subtle hover comment trigger on right side of block */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveCommentBlockId(block.id);
                    setCommentsOpen(true);
                  }}
                  title="Add or view notes/comments on this block"
                  className={`print-hide shrink-0 mt-1 p-1 rounded-md inline-flex items-center gap-0.5 text-[10.5px] cursor-pointer transition-opacity ${
                    blockCommentCount > 0
                      ? 'opacity-100 text-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'opacity-0 group-hover:opacity-80 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  {blockCommentCount > 0 ? <span className="font-mono-ui">{blockCommentCount}</span> : null}
                </button>
              </div>
            );
          })}
        </div>

        {/* Quiet Notion-style empty canvas click zone (always usable even in Free Write!) */}
        <div
          className="mt-4 min-h-[260px] cursor-text"
          onClick={() => {
            if (suppressNextClickRef.current) {
              suppressNextClickRef.current = false;
              return;
            }
            if (selectedBlockIdsRef.current.length > 0) {
              setSelectedBlockIds([]);
              setMultiSel(null);
              setMultiBgOpen(false);
              return;
            }
            const last = blocks[blocks.length - 1];
            if (last && last.type === 'paragraph' && stripHtml(last.content) === '') {
              setFocusBlockId(last.id);
            } else {
              insertBlockAfter(last?.id || null, 'paragraph');
            }
          }}
        />
        </div>

        {/* Persistent Free Write Canvas Layer (interactive when ON, stays visibly anchored when OFF) */}
        <FreeWriteCanvas
          active={freeWrite}
          data={canvasData}
          onChange={handleCanvasChange}
          onExit={() => setFreeWrite(false)}
          hiddenHeadingIds={headingScope.hiddenHeadingIds}
          resolveHeadingId={resolveHeadingIdForY}
          headingTops={headingTops}
        />
      </div>

      {/* Template Picker Modal (/template) — 2-Pane Live Preview Browser */}
      {templateModal.open ? (() => {
        const list = TEMPLATES.filter((t) => templateTab === 'all' || t.category === templateTab);
        const activeTpl = list.find((t) => t.id === previewTplId) || list[0] || TEMPLATES[0];
        return (
          <div
            className="print-hide fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setTemplateModal({ open: false, targetBlockId: null })}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[920px] h-[min(78vh,640px)] rounded-2xl surface-elevated flex flex-col overflow-hidden animate-in"
            >
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <LayoutTemplate className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-[14.5px] font-semibold text-[var(--ink)]">Templates Library</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateModal({ open: false, targetBlockId: null })}
                  className="p-1 rounded-lg btn-ghost cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 py-2 border-b border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5 shrink-0">
                {(['all', 'table', 'form', 'page', 'visual', 'deck', 'html'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTemplateTab(tab)}
                    className={`px-2.5 py-1 rounded-lg text-[12px] capitalize cursor-pointer ${
                      templateTab === tab
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium border border-[var(--accent)]/35'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)] border border-transparent'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[290px_1fr] divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
                {/* Left column: clean vertical list of template names with Lucide vector icons */}
                <div className="p-2.5 overflow-y-auto flex flex-col gap-1">
                  {list.map((tpl) => {
                    const isActive = activeTpl?.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onMouseEnter={() => setPreviewTplId(tpl.id)}
                        onFocus={() => setPreviewTplId(tpl.id)}
                        onClick={() => setPreviewTplId(tpl.id)}
                        onDoubleClick={() => insertTemplateAt(tpl, templateModal.targetBlockId)}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                          isActive
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/65 text-[var(--ink)]'
                            : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${isActive ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--ink-secondary)]'}`}>
                          <TemplateIcon name={tpl.icon} className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium truncate text-[var(--ink)]">{tpl.name}</div>
                          <div className="text-[10px] font-mono-ui uppercase text-[var(--accent)] mt-0.5">{tpl.category}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right column: large full live preview */}
                {activeTpl ? (
                  <div className="p-5 flex flex-col gap-4 overflow-y-auto bg-[var(--bg-canvas)]/65">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                      <div>
                        <div className="text-[17px] font-semibold text-[var(--ink)] flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                            <TemplateIcon name={activeTpl.icon} className="w-4 h-4" />
                          </span>
                          <span>{activeTpl.name}</span>
                        </div>
                        <div className="text-[12.5px] text-[var(--ink-secondary)] mt-1">{activeTpl.desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => insertTemplateAt(activeTpl, templateModal.targetBlockId)}
                        className="px-3.5 py-2 rounded-xl btn-primary text-[12.5px] cursor-pointer shrink-0"
                      >
                        Use Template
                      </button>
                    </div>
                    <TemplateFullPreview tpl={activeTpl} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        );
      })() : null}

      {/* Multi-Block Selection Formatting & AI Toolbar (shows when selecting across 2+ blocks or non-editable blocks!) */}
      {multiSel
        ? createPortal(
            <div
              onMouseDown={(e) => e.preventDefault()}
              style={{ position: 'fixed', top: `${multiSel.top}px`, left: `${multiSel.left}px`, zIndex: 9992 }}
              className="print-hide flex flex-wrap items-center gap-0.5 p-1 rounded-xl ont-dropdown max-w-[94vw] animate-in"
            >
              <span className="px-1.5 text-[10px] font-mono-ui text-[var(--ink-muted)] border-r border-[var(--border-subtle)] mr-0.5">
                {multiSel.blockIds.length} blocks
              </span>
              <button type="button" onClick={() => handleMultiFormat('bold')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Bold">
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleMultiFormat('italic')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Italic">
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleMultiFormat('underline')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Underline">
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleMultiFormat('hiliteColor', 'rgba(250, 204, 21, 0.36)')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer" title="Highlight text">
                <Highlighter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMultiBgOpen((v) => !v)}
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Change background of all selected blocks"
              >
                <Palette className="w-3.5 h-3.5" />
              </button>
              {multiBgOpen ? (
                <div className="inline-flex items-center gap-1 px-1.5 border-l border-[var(--border-subtle)]">
                  {BLOCK_BG_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={`Block BG: ${c.label}`}
                      onClick={() => {
                        const idSet = new Set(multiSel.blockIds);
                        commitBlocks(
                          blocksRef.current.map((b) =>
                            idSet.has(b.id) ? { ...b, props: { ...b.props, bgColor: c.id } } : b
                          ),
                          true
                        );
                        setMultiBgOpen(false);
                      }}
                      className="w-3.5 h-3.5 rounded-full cursor-pointer border border-white/25"
                      style={{ backgroundColor: c.id === 'none' ? 'var(--bg-input)' : c.swatch }}
                    />
                  ))}
                  <ColorSpectrumPicker
                    value="#e8a84b"
                    title="Custom background color for selected blocks"
                    onOpenChange={(isOpen) => setMultiBgOpen(isOpen)}
                    onChange={(hex) => {
                      const idSet = new Set(multiSel.blockIds);
                      commitBlocks(
                        blocksRef.current.map((b) =>
                          idSet.has(b.id) ? { ...b, props: { ...b.props, bgColor: hex } } : b
                        ),
                        false
                      );
                    }}
                  />
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(multiSel.text).catch(() => {});
                }}
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Copy selected text"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {onAskAi ? (
                <>
                  <button
                    type="button"
                    onClick={handleMultiBeautify}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] text-[11px] font-medium cursor-pointer"
                    title="Beautify selected table immediately or polish selected blocks with Ont Ai"
                  >
                    <Sparkles className="w-3 h-3 text-[var(--accent)]" /> Beautify
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = multiSel.text;
                      setSelectedBlockIds([]);
                      setMultiSel(null);
                      setMultiBgOpen(false);
                      handleVisualizeText(txt);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-[11px] font-medium ml-0.5 cursor-pointer"
                    title="Create Visuals (diagram/chart) from selected blocks"
                  >
                    <BarChart3 className="w-3 h-3" /> Create Visuals
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = multiSel.text;
                      setSelectedBlockIds([]);
                      setMultiSel(null);
                      setMultiBgOpen(false);
                      onAskAi({
                        mode: 'deck',
                        prompt: `Build a presentation deck from these selected notes:\n${txt.slice(0, 600)}`,
                        contextText: txt,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] text-[11px] font-medium cursor-pointer"
                    title="Build slide deck from selected blocks"
                  >
                    <Presentation className="w-3 h-3 text-[var(--accent)]" /> Slides
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = multiSel.text;
                      setSelectedBlockIds([]);
                      setMultiSel(null);
                      setMultiBgOpen(false);
                      onAskAi({ mode: 'chat', prompt: 'Summarize and structure these notes:', contextText: txt });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--ink)] text-[11px] font-medium cursor-pointer"
                    title="Ask Ont Ai about selection"
                  >
                    <Sparkles className="w-3 h-3 text-[var(--accent)]" /> Ask Ai
                  </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const targetId = multiSel.blockIds[0] || blocksRef.current[0]?.id;
                  const txt = multiSel.text;
                  setSelectedBlockIds([]);
                  setMultiSel(null);
                  if (targetId) openCommentForSelection(targetId, txt);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--accent)] border-l border-[var(--border-subtle)] ml-0.5 cursor-pointer"
              >
                <MessageSquare className="w-3 h-3" /> Comment
              </button>
              <button
                type="button"
                onClick={() => {
                  const idSet = new Set(multiSel.blockIds);
                  if (idSet.size === 0) return;
                  const remaining = blocksRef.current.filter((b) => !idSet.has(b.id));
                  if (remaining.length === 0) {
                    remaining.push({
                      id: makeId('blk'),
                      pageId: page.id,
                      type: 'paragraph',
                      content: '',
                      props: {},
                      sortOrder: 0,
                    });
                  }
                  setSelectedBlockIds([]);
                  setMultiSel(null);
                  setMultiBgOpen(false);
                  commitBlocks(remaining, true);
                }}
                className="p-1.5 rounded hover:bg-red-500/15 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                title="Delete selected blocks"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedBlockIds([]);
                  setMultiSel(null);
                  setMultiBgOpen(false);
                }}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                title="Clear selection (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>,
            document.body
          )
        : null}

      {/* Notion-style Floating Inline Comment Popover (portal anchored directly next to highlighted underline) */}
      {inlinePopover ? (() => {
        const pw = 330;
        const left = Math.max(12, Math.min(window.innerWidth - pw - 12, inlinePopover.rect.left));
        const belowTop = inlinePopover.rect.bottom + 8;
        const top = belowTop + 260 > window.innerHeight ? Math.max(12, inlinePopover.rect.top - 220) : belowTop;
        const existing = inlinePopover.mode === 'view' ? comments.find((c) => c.id === inlinePopover.commentId) : null;
        return createPortal(
          <div
            data-ont-popup="true"
            onMouseDown={(e) => e.stopPropagation()}
            style={{ position: 'fixed', top: `${top}px`, left: `${left}px`, width: `${pw}px`, zIndex: 9995 }}
            className="print-hide rounded-2xl ont-dropdown p-3 flex flex-col gap-2.5 animate-in border border-[var(--accent)]/35"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)]">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{inlinePopover.mode === 'new' ? 'Add Comment' : 'Comment Thread'}</span>
              </div>
              <div className="flex items-center gap-1">
                {existing ? (
                  <>
                    <button
                      type="button"
                      title={existing.resolved ? 'Reopen' : 'Resolve'}
                      onClick={async () => {
                        const updated = await api.updateComment(existing.id, { resolved: !existing.resolved });
                        setComments((prev) => prev.map((c) => (c.id === existing.id ? updated : c)));
                      }}
                      className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--success)] cursor-pointer"
                    >
                      {existing.resolved ? <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" /> : <Circle className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      title="Delete comment"
                      onClick={async () => {
                        await api.deleteComment(existing.id);
                        setComments((prev) => prev.filter((c) => c.id !== existing.id));
                        unwrapTempCommentMark(inlinePopover.blockId, existing.id);
                        setInlinePopover(null);
                      }}
                      className="p-1 rounded hover:bg-red-500/10 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (inlinePopover.mode === 'new') {
                      unwrapTempCommentMark(inlinePopover.blockId, inlinePopover.commentId);
                    }
                    setInlinePopover(null);
                  }}
                  className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {inlinePopover.quote ? (
              <div className="px-2.5 py-1.5 rounded-lg border-l-2 border-[var(--accent)] bg-[var(--accent-soft)]/45 text-[11.5px] text-[var(--ink-secondary)] line-clamp-2">
                “{inlinePopover.quote}”
              </div>
            ) : null}

            {inlinePopover.mode === 'new' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const text = inlineDraft.trim();
                  if (!text) return;
                  const full = inlinePopover.quote ? `> "${inlinePopover.quote}"\n${text}` : text;
                  const created = await api.createComment(page.id, {
                    blockId: inlinePopover.blockId,
                    content: full,
                  });
                  setComments((prev) => [...prev, created]);
                  replaceTempCommentId(inlinePopover.blockId, inlinePopover.commentId, created.id);
                  setInlineDraft('');
                  setInlinePopover(null);
                }}
                className="flex items-end gap-1.5"
              >
                <textarea
                  autoFocus
                  rows={2}
                  value={inlineDraft}
                  onChange={(e) => setInlineDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      unwrapTempCommentMark(inlinePopover.blockId, inlinePopover.commentId);
                      setInlinePopover(null);
                    } else if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
                    }
                  }}
                  placeholder="Add a comment or paste a link…"
                  className="flex-1 input-field rounded-xl px-2.5 py-1.5 text-[12.5px] resize-none"
                />
                <button
                  type="submit"
                  disabled={!inlineDraft.trim()}
                  className="p-2 rounded-xl btn-primary cursor-pointer disabled:opacity-45 shrink-0"
                  title="Post comment (Enter)"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : existing ? (
              <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto">
                <div className="text-[12.5px] text-[var(--ink)] leading-relaxed whitespace-pre-wrap break-words">
                  <RichPostText text={existing.content} allowMarkdown />
                </div>
                {extractUrls(existing.content).length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCommentBlockId(existing.blockId);
                      setCommentsOpen(true);
                      setInlinePopover(null);
                    }}
                    className="self-start text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Open inline media preview in side pane →
                  </button>
                ) : null}
                {(existing.replies || []).map((r) => (
                  <div key={r.id} className="pl-2.5 border-l border-[var(--border-strong)] text-[11.5px]">
                    <span className="font-medium text-[var(--ink-secondary)]">{r.author}: </span>
                    <span className="text-[var(--ink)]">{r.content}</span>
                  </div>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const rt = inlineReplyDraft.trim();
                    if (!rt) return;
                    const updated = await api.updateComment(existing.id, {
                      replies: [
                        ...(existing.replies || []),
                        { id: makeId('rep'), author: 'You', content: rt, createdAt: new Date().toISOString() },
                      ],
                    });
                    setComments((prev) => prev.map((c) => (c.id === existing.id ? updated : c)));
                    setInlineReplyDraft('');
                  }}
                  className="flex items-center gap-1.5 pt-1 border-t border-[var(--border-subtle)]"
                >
                  <input
                    type="text"
                    value={inlineReplyDraft}
                    onChange={(e) => setInlineReplyDraft(e.target.value)}
                    placeholder="Reply…"
                    className="flex-1 input-field rounded-lg px-2 py-1 text-[12px]"
                  />
                  <button type="submit" className="px-2 py-1 rounded-lg btn-primary text-[11px] cursor-pointer">
                    Send
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCommentBlockId(existing.blockId);
                    setCommentsOpen(true);
                    setInlinePopover(null);
                  }}
                  className="text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--ink)] text-left cursor-pointer"
                >
                  Open full thread in side pane
                </button>
              </div>
            ) : null}
          </div>,
          document.body
        );
      })() : null}

      {/* Comments / Notes Side Pane */}
      <CommentsPane
        open={commentsOpen}
        comments={comments}
        blocks={blocks}
        activeBlockId={activeCommentBlockId}
        focusedCommentId={focusedCommentId}
        initialDraft={commentInitialDraft}
        onClearInitialDraft={() => setCommentInitialDraft('')}
        onClearActiveBlock={() => setActiveCommentBlockId(null)}
        onJumpToBlock={jumpToBlock}
        onClose={() => setCommentsOpen(false)}
        onCreate={async ({ blockId, content }) => {
          const created = await api.createComment(page.id, { blockId, content });
          setComments((prev) => [...prev, created]);
        }}
        onUpdate={async (commentId, patch) => {
          const updated = await api.updateComment(commentId, patch);
          setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
        }}
        onDelete={async (commentId) => {
          await api.deleteComment(commentId);
          setComments((prev) => prev.filter((c) => c.id !== commentId));
        }}
      />
    </div>
  );
}

function InlineLinkPrompt({
  onSubmit,
  onCancel,
}: {
  onSubmit: (url: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    if (!looksLikeUrl(trimmed)) {
      setErr('Please enter a valid http(s) link.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      await onSubmit(trimmed);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not embed link');
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="my-2 p-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col gap-2 max-w-[660px]"
    >
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onCancel();
            }
          }}
          placeholder="Paste an X.com, YouTube, TikTok, Reel, Reddit, or MP4 link…"
          className="flex-1 bg-transparent border-0 text-[13.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
        />
        <button
          type="button"
          onClick={onCancel}
          className="px-2 py-1 rounded-md text-[12px] btn-ghost cursor-pointer shrink-0"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] btn-primary cursor-pointer disabled:opacity-45 shrink-0"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          {busy ? 'Embedding…' : 'Embed'}
        </button>
      </div>
      {err ? <div className="text-[12px] text-[var(--danger)] pl-6">{err}</div> : null}
      <div className="text-[11px] text-[var(--ink-muted)] pl-6">
        Press Enter to embed inline, or Esc to revert to normal text.
      </div>
    </form>
  );
}

function EmbedBlockRenderer({
  block,
  mediaItem,
  settings,
  onUpdateBlock,
  onRemove,
  onOpenTheatre,
  onRefreshMedia,
  onUpdateMedia,
  onVisualize,
}: {
  block: PageBlock;
  mediaItem?: MediaItem;
  settings: WorkspaceSettings;
  onUpdateBlock: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
  onOpenTheatre: (item: MediaItem) => void;
  onRefreshMedia: (item: MediaItem) => Promise<void>;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => Promise<void>;
  onVisualize?: (contextText: string) => void;
}) {
  const [seekRequest, setSeekRequest] = useState<{ sec: number; nonce: number } | null>(null);
  const width = block.props.width || 'wide';
  const maxWidthClass =
    width === 'compact'
      ? 'max-w-[380px]'
      : width === 'medium'
      ? 'max-w-[560px]'
      : width === 'full'
      ? 'max-w-full'
      : 'max-w-[700px]';

  if (!mediaItem) {
    return (
      <div className="my-2 p-4 rounded-xl border border-dashed border-[var(--border-strong)] text-[12.5px] text-[var(--ink-muted)] flex items-center justify-between">
        <span>Referenced media item was removed from the vault.</span>
        <button
          type="button"
          onClick={onRemove}
          className="text-[var(--danger)] hover:underline cursor-pointer"
        >
          Remove block
        </button>
      </div>
    );
  }

  const tsNotes = (mediaItem.notes || []).filter((n) => n.timestampSec != null);

  return (
    <div className={`my-3 ${maxWidthClass} flex flex-col gap-1.5`}>
      <MediaPlayerCard
        item={mediaItem}
        settings={settings}
        seekRequest={seekRequest}
        onOpenTheatre={onOpenTheatre}
        onRefresh={onRefreshMedia}
        onToggleFavorite={(it) => onUpdateMedia(it.id, { isFavorite: !it.isFavorite })}
        onModeChange={(it, mode) => onUpdateMedia(it.id, { resolverMode: mode })}
        extraActions={
          <div className="flex items-center gap-0.5">
            {onVisualize ? (
              <button
                type="button"
                onClick={() => {
                  const ctx = [
                    mediaItem.title,
                    mediaItem.authorHandle ? `By @${mediaItem.authorHandle}` : '',
                    mediaItem.textContent,
                    mediaItem.url,
                  ]
                    .filter(Boolean)
                    .join('\n');
                  onVisualize(ctx);
                }}
                className="p-1.5 rounded-md text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                title="Ask Ont Ai to create visuals/charts from this post"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onRemove}
              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
              title="Remove from page"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      />
      {tsNotes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1 px-1">
          {tsNotes.slice(0, 8).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSeekRequest({ sec: n.timestampSec!, nonce: Date.now() })}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer max-w-[210px]"
              title={n.text}
            >
              <span className="font-mono-ui tabular-nums shrink-0">{formatTimestamp(n.timestampSec!)}</span>
              <span className="truncate">{n.text}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-2 px-1">
        <input
          type="text"
          value={block.content}
          onChange={(e) => onUpdateBlock({ content: e.target.value })}
          placeholder="Add a caption or takeaway note…"
          className="flex-1 bg-transparent border-0 text-[12px] text-[var(--ink-muted)] outline-none focus:text-[var(--ink-secondary)]"
        />
        <div className="flex items-center gap-0.5 shrink-0">
          {(['compact', 'medium', 'wide', 'full'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onUpdateBlock({ props: { ...block.props, width: w } })}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-ui uppercase cursor-pointer ${
                width === w
                  ? 'bg-[var(--bg-active)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
              }`}
            >
              {w[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function TemplateFullPreview({ tpl }: { tpl: BlockTemplate }) {
  const sample = useMemo(() => tpl.buildBlocks('preview'), [tpl]);
  return (
    <div className="flex flex-col gap-2.5">
      {sample.map((b, i) => {
        if (b.type === 'table' && b.props.rows) {
          return (
            <div key={i} className="rounded-xl border border-[var(--border-strong)] overflow-x-auto bg-[var(--bg-surface)]">
              <table className="w-full border-collapse text-[11.5px]">
                <tbody>
                  {b.props.rows.map((r, ri) => (
                    <tr
                      key={ri}
                      className={`border-b last:border-b-0 border-[var(--border-subtle)] ${
                        ri === 0 ? 'bg-[var(--bg-elevated)] font-semibold text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {r.map((cell, ci) => (
                        <td key={ci} className="px-2.5 py-1.5 border-r last:border-r-0 border-[var(--border-subtle)] whitespace-nowrap">
                          {cell || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === 'form' && b.props.formFields) {
          return (
            <div key={i} className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 flex flex-col gap-2">
              <div className="text-[13px] font-semibold text-[var(--ink)]">{b.props.formTitle}</div>
              {b.props.formDescription ? (
                <div className="text-[11px] text-[var(--ink-muted)]">{b.props.formDescription}</div>
              ) : null}
              {b.props.formFields.map((f) => (
                <div key={f.id} className="flex flex-col gap-0.5">
                  <span className="text-[10.5px] font-medium text-[var(--ink-secondary)]">
                    {f.label} {f.required ? <span className="text-[var(--danger)]">*</span> : null}
                  </span>
                  <div className="h-6 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2 flex items-center text-[10.5px] text-[var(--ink-muted)]">
                    {f.placeholder || f.type}
                  </div>
                </div>
              ))}
            </div>
          );
        }
        if (b.type === 'html') {
          return (
            <iframe
              key={i}
              title="Template HTML Preview"
              sandbox="allow-scripts"
              srcDoc={b.content}
              className="w-full h-[180px] rounded-xl border border-[var(--border-strong)] bg-transparent"
            />
          );
        }
        if (b.type === 'visual' && b.props.visualData) {
          return <VisualCanvasBlock key={i} data={b.props.visualData} compact />;
        }
        if (b.type === 'deck' && b.props.deckData) {
          return <DeckBlockView key={i} data={b.props.deckData} />;
        }
        if (b.type === 'callout') {
          return (
            <div key={i} className="p-2.5 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[11.5px] text-[var(--ink)]">
              {b.content}
            </div>
          );
        }
        if (b.type === 'columns' && b.props.cols) {
          return (
            <div key={i} className="grid grid-cols-2 gap-2">
              {b.props.cols.map((c, ci) => (
                <div key={ci} className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="text-[11.5px] font-semibold text-[var(--ink)]">{c.title}</div>
                  <div className="text-[10.5px] text-[var(--ink-muted)] mt-1 whitespace-pre-wrap">{c.text || '…'}</div>
                </div>
              ))}
            </div>
          );
        }
        return (
          <div
            key={i}
            className={
              b.type === 'h1'
                ? 'text-[15px] font-bold text-[var(--ink)] pt-1'
                : b.type === 'h2'
                ? 'text-[13px] font-semibold text-[var(--ink)] pt-1'
                : 'text-[11.5px] text-[var(--ink-secondary)]'
            }
          >
            {b.type === 'todo' ? '☐ ' : b.type === 'bullet' ? '• ' : ''}
            {b.content || b.type.toUpperCase()}
          </div>
        );
      })}
    </div>
  );
}

function TemplateMiniPreview({ tpl }: { tpl: BlockTemplate }) {
  const sample = useMemo(() => tpl.buildBlocks('preview'), [tpl]);
  const first = sample[0];
  if (!first) return null;

  if (tpl.category === 'table' && first.props.rows) {
    const rows = first.props.rows.slice(0, 3);
    const cols = rows[0]?.slice(0, 4) || [];
    return (
      <div className="shrink-0 h-[84px] w-full bg-[var(--bg-input)] border-b border-[var(--border-subtle)] p-2 overflow-hidden flex flex-col justify-center">
        <div className="rounded border border-[var(--border-strong)] overflow-hidden text-[8px]">
          {rows.map((r, ri) => (
            <div
              key={ri}
              className={`grid border-b last:border-b-0 border-[var(--border-subtle)] ${
                ri === 0 ? 'bg-[var(--bg-elevated)] font-semibold text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
              style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
            >
              {r.slice(0, cols.length).map((cell, ci) => (
                <div key={ci} className="px-1 py-0.5 truncate border-r last:border-r-0 border-[var(--border-subtle)]">
                  {cell || '—'}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tpl.category === 'form' && first.props.formFields) {
    return (
      <div className="shrink-0 h-[84px] w-full bg-[var(--bg-input)] border-b border-[var(--border-subtle)] p-2 flex flex-col gap-1 overflow-hidden">
        <div className="text-[8.5px] font-semibold text-[var(--accent)] truncate">
          {first.props.formTitle || tpl.name}
        </div>
        {first.props.formFields.slice(0, 3).map((f) => (
          <div key={f.id} className="flex items-center gap-1">
            <span className="text-[7.5px] text-[var(--ink-muted)] w-12 truncate shrink-0">{f.label}</span>
            <div className="flex-1 h-3 rounded bg-[var(--bg-surface)] border border-[var(--border-strong)]" />
          </div>
        ))}
      </div>
    );
  }

  if (tpl.category === 'html') {
    return (
      <div className="shrink-0 h-[84px] w-full bg-gradient-to-br from-[#1b1b22] to-[#241f18] border-b border-[var(--border-subtle)] p-2 flex flex-col items-center justify-center">
        <span className="text-[7.5px] uppercase tracking-widest text-[#e8a84b]">HTML Live Widget</span>
        <span className="text-[13px] font-bold text-[#ececef] font-mono-ui mt-1 tabular-nums">06d 23h 59m</span>
      </div>
    );
  }

  return (
    <div className="shrink-0 h-[84px] w-full bg-[var(--bg-input)] border-b border-[var(--border-subtle)] p-2 flex flex-col gap-1 overflow-hidden">
      {sample.slice(0, 4).map((b, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0 opacity-75" />
          <span
            className={`truncate ${
              b.type === 'h1' || b.type === 'h2'
                ? 'text-[9px] font-semibold text-[var(--ink)]'
                : 'text-[8px] text-[var(--ink-muted)]'
            }`}
          >
            {b.content || b.type.toUpperCase()}
          </span>
        </div>
      ))}
    </div>
  );
}

function CollapsibleAssetShell({
  label,
  kind,
  collapsed,
  hasContent,
  onToggle,
  children,
}: {
  label: string;
  kind: string;
  collapsed: boolean;
  hasContent: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  if (!hasContent) return <>{children}</>;

  if (collapsed) {
    return (
      <HoverHint title={`Expand ${kind}`} desc="Click to reopen this collapsed asset inline" side="top">
        <button
          type="button"
          onClick={onToggle}
          className="my-2 w-full max-w-[700px] px-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-hover)] flex items-center gap-3 text-left cursor-pointer"
        >
          <ChevronRight className="w-4.5 h-4.5 text-[var(--accent)] shrink-0" />
          <span className="text-[10.5px] font-mono-ui uppercase px-2 py-0.5 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-muted)] shrink-0">
            {kind}
          </span>
          <span className="text-[13px] font-medium text-[var(--ink-secondary)] truncate flex-1">{label}</span>
          <span className="text-[11.5px] font-medium text-[var(--accent)] shrink-0 px-2 py-0.5 rounded-md bg-[var(--accent-soft)]">
            Expand
          </span>
        </button>
      </HoverHint>
    );
  }

  return (
    <div className="relative group/colasset my-1">
      <button
        type="button"
        onClick={onToggle}
        title={`Collapse ${kind.toLowerCase()}`}
        className="print-hide inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/55 hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer transition-colors mb-1.5"
      >
        <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)]" /> Collapse {kind}
      </button>
      {children}
    </div>
  );
}

/* True WYSIWYG rich editor: NEVER exposes raw [color:...], [font:...], or markdown tags while editing!
   Keeps a plain <textarea> only for code blocks (disableRichPreview=true). */
function RichEditableText({
  value,
  placeholder,
  className,
  autoFocus,
  disableRichPreview = false,
  pageId,
  onFocused,
  onPasteBlocks,
  onChange,
  onKeyDown,
  onPasteUrl,
  onCommentSelection,
  onOpenCommentById,
  onVisualizeSelection,
}: {
  value: string;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  disableRichPreview?: boolean;
  pageId?: string;
  onFocused?: () => void;
  onPasteBlocks?: (blocks: PageBlock[], replaceCurrent: boolean) => void;
  onChange: (val: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLElement>) => void;
  onPasteUrl?: (url: string) => void;
  onCommentSelection?: (selectedText: string, tempCommentId?: string, rect?: DOMRect | null) => void;
  onOpenCommentById?: (commentId: string, el: HTMLElement) => void;
  onVisualizeSelection?: (selectedText: string) => void;
}) {
  const codeRef = useRef<HTMLTextAreaElement | null>(null);
  const edRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef<string>(value);
  const popOpenRef = useRef(false);

  const [toolbarPos, setToolbarPos] = useState<{ top: number; left: number; below: boolean } | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [hlOpen, setHlOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState('https://');
  const [activeAnchor, setActiveAnchor] = useState<{ href: string; el: HTMLAnchorElement; top: number; left: number } | null>(null);
  const [fontQuery, setFontQuery] = useState('');
  const [fontRefreshTick, setFontRefreshTick] = useState(0);

  popOpenRef.current = emojiOpen || hlOpen || colorOpen || fontOpen || linkOpen;

  // Code blocks stay as a crisp plain textarea
  useEffect(() => {
    if (!disableRichPreview) return;
    const el = codeRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, disableRichPreview]);

  // Sync incoming external value into contentEditable WITHOUT clobbering active typing caret
  useEffect(() => {
    if (disableRichPreview) return;
    const el = edRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || el.innerHTML === '') {
      const html = sanitizeRichHtml(toEditorHtml(value));
      if (el.innerHTML !== html) {
        el.innerHTML = html;
      }
      lastEmittedRef.current = value;
    }
  }, [value, disableRichPreview]);

  useEffect(() => {
    if (!autoFocus) return;
    const t = setTimeout(() => {
      if (disableRichPreview) {
        codeRef.current?.focus({ preventScroll: true });
      } else {
        const el = edRef.current;
        if (el) {
          el.focus({ preventScroll: true });
          const sel = window.getSelection();
          if (sel) {
            const r = document.createRange();
            r.setStart(el, 0);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
          }
          el.scrollIntoView({ block: 'nearest' });
        }
      }
      onFocused?.();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus, disableRichPreview]);

  // CRITICAL: Global selectionchange listener so the formatting toolbar ALWAYS appears
  // even when dragging outside the block or selecting via keyboard (Shift+Arrows / Ctrl+A)!
  useEffect(() => {
    if (disableRichPreview) return;
    const updateFromSelection = () => {
      const el = edRef.current;
      if (!el) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        if (!popOpenRef.current) setToolbarPos(null);
        return;
      }
      const r = sel.getRangeAt(0);
      if (!el.contains(r.commonAncestorContainer)) {
        if (!popOpenRef.current) setToolbarPos(null);
        return;
      }
      if (!r.toString().trim()) {
        if (!popOpenRef.current) setToolbarPos(null);
        return;
      }
      const rect = r.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      savedRangeRef.current = r.cloneRange();
      const tbWidth = 420;
      const clampedLeft = Math.max(10, Math.min(window.innerWidth - tbWidth - 10, rect.left + rect.width / 2 - tbWidth / 2));
      const below = rect.top < 110;
      const top = below ? rect.bottom + 8 : rect.top - 46;
      setToolbarPos({ top, left: clampedLeft, below });
    };

    const onScrollOrResize = () => {
      if (savedRangeRef.current && toolbarPos) {
        updateFromSelection();
      }
    };

    document.addEventListener('selectionchange', updateFromSelection);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('selectionchange', updateFromSelection);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [disableRichPreview, toolbarPos]);

  // Dismiss any inline selection sub-popover when clicking empty space outside
  useEffect(() => {
    if (!emojiOpen && !hlOpen && !colorOpen && !fontOpen && !linkOpen && !activeAnchor) return;
    const onOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-ont-popup="true"], [data-color-spectrum-portal="true"], .ont-dropdown')) return;
      setEmojiOpen(false);
      setHlOpen(false);
      setColorOpen(false);
      setFontOpen(false);
      setLinkOpen(false);
      setActiveAnchor(null);
      setToolbarPos(null);
    };
    const t = window.setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [emojiOpen, hlOpen, colorOpen, fontOpen, linkOpen, activeAnchor]);

  const emitHtml = () => {
    const el = edRef.current;
    if (!el) return;
    const clean =
      el.innerText.replace(/\u200B/g, '').trim() === '' && !/<(?:img|mark|code|a)\b/i.test(el.innerHTML)
        ? ''
        : sanitizeRichHtml(el.innerHTML);
    lastEmittedRef.current = clean;
    onChange(clean);
  };

  const restoreRange = (): Range | null => {
    const r = savedRangeRef.current;
    if (!r) return null;
    const sel = window.getSelection();
    if (!sel) return null;
    sel.removeAllRanges();
    sel.addRange(r);
    return r;
  };

  const wrapRangeWith = (tagName: string, attrs: Record<string, string> = {}) => {
    const r = restoreRange();
    if (!r || r.collapsed) return;
    const node = document.createElement(tagName);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    try {
      r.surroundContents(node);
    } catch {
      const frag = r.extractContents();
      node.appendChild(frag);
      r.insertNode(node);
    }
    savedRangeRef.current = null;
    setToolbarPos(null);
    setHlOpen(false);
    setColorOpen(false);
    setFontOpen(false);
    setFontQuery('');
    emitHtml();
  };

  const insertHtmlAtCursor = (snippetHtml: string) => {
    const el = edRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      const r = sel.getRangeAt(0);
      r.deleteContents();
      const tpl = document.createElement('template');
      tpl.innerHTML = snippetHtml;
      const frag = tpl.content;
      const last = frag.lastChild;
      r.insertNode(frag);
      if (last) {
        r.setStartAfter(last);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
      }
    } else {
      el.innerHTML += snippetHtml;
    }
    setEmojiOpen(false);
    emitHtml();
  };

  const allFonts = useMemo(() => {
    void fontRefreshTick;
    return getAllFontOptions();
  }, [fontRefreshTick]);

  const fq = fontQuery.trim().toLowerCase();
  const filteredInstalled = useMemo(
    () =>
      allFonts.filter((fn) => !fq || `${fn.label} ${fn.category} ${fn.desc}`.toLowerCase().includes(fq)),
    [allFonts, fq]
  );
  const filteredGoogle = useMemo(() => {
    const installedNames = new Set(allFonts.map((f) => f.label.toLowerCase()));
    return CURATED_GOOGLE_FONTS.filter(
      (gf) =>
        !installedNames.has(gf.name.toLowerCase()) &&
        (!fq || `${gf.name} ${gf.category} ${gf.desc}`.toLowerCase().includes(fq))
    );
  }, [allFonts, fq]);

  if (disableRichPreview) {
    return (
      <textarea
        ref={codeRef}
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className={`w-full bg-transparent border-0 outline-none resize-none overflow-hidden placeholder:text-[var(--ink-muted)] p-0 ${className || ''}`}
      />
    );
  }

  return (
    <div className="relative w-full">
      {toolbarPos
        ? createPortal(
            <div
              onMouseDown={(e) => {
                // Keep text selection alive while interacting with toolbar buttons (allow typing in font search input!)
                if ((e.target as HTMLElement).tagName !== 'INPUT') {
                  e.preventDefault();
                }
              }}
              style={{
                position: 'fixed',
                top: `${toolbarPos.top}px`,
                left: `${toolbarPos.left}px`,
                zIndex: 9990,
              }}
              className="print-hide flex flex-wrap items-center gap-0.5 p-1 rounded-xl ont-dropdown max-w-[94vw] animate-in"
            >
              <button type="button" onClick={() => wrapRangeWith('strong')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Bold">
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => wrapRangeWith('em')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Italic">
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => wrapRangeWith('u')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Underline">
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => wrapRangeWith('del')} className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer" title="Strikethrough">
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  wrapRangeWith('code', {
                    class: 'font-mono-ui text-[0.88em] px-1 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--accent)]',
                  })
                }
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
                title="Inline code"
              >
                <Code className="w-3.5 h-3.5" />
              </button>

              {/* Searchable Font Picker (14 bundled + 33 curated downloadable Google Fonts + custom uploads) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setFontOpen((v) => !v);
                    setColorOpen(false);
                    setHlOpen(false);
                    setEmojiOpen(false);
                  }}
                  className="px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--ink)] cursor-pointer"
                  title="Search & change font"
                >
                  Font ▾
                </button>
                {fontOpen ? (
                  <div
                    className={`absolute left-0 ${toolbarPos.below ? 'top-full mt-1.5' : 'bottom-full mb-1.5'} z-[9995] p-2 rounded-xl ont-dropdown w-[290px] flex flex-col gap-1.5 animate-in`}
                  >
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        autoFocus
                        type="text"
                        value={fontQuery}
                        onChange={(e) => setFontQuery(e.target.value)}
                        placeholder="Search 45+ fonts…"
                        className="w-full input-field rounded-lg pl-7 pr-2 py-1 text-[11.5px]"
                      />
                    </div>
                    <div className="max-h-[240px] overflow-y-auto flex flex-col gap-0.5">
                      {filteredInstalled.map((fn) => (
                        <button
                          key={fn.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => wrapRangeWith('span', { style: `font-family:${getFontCssFamily(fn.id)}` })}
                          style={{ fontFamily: fn.cssFamily }}
                          className="px-2 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[12.5px] text-[var(--ink)] flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <span className="truncate">{fn.label}</span>
                          <span className="text-[9.5px] font-mono-ui text-[var(--ink-muted)] shrink-0">{fn.category}</span>
                        </button>
                      ))}
                      {filteredGoogle.length > 0 ? (
                        <>
                          <div className="px-2 pt-2 pb-0.5 text-[9.5px] font-mono-ui uppercase tracking-wider text-[var(--accent)]">
                            Click to download & apply (Google Fonts)
                          </div>
                          {filteredGoogle.slice(0, 20).map((gf) => (
                            <button
                              key={gf.name}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={async () => {
                                const rec = await addGoogleFont(gf.name);
                                setFontRefreshTick((t) => t + 1);
                                wrapRangeWith('span', { style: `font-family:'${rec.family}', sans-serif` });
                              }}
                              className="px-2 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[12px] text-[var(--ink-secondary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                            >
                              <span className="truncate">{gf.name}</span>
                              <span className="text-[9.5px] font-mono-ui text-[var(--accent)] shrink-0">+ {gf.category}</span>
                            </button>
                          ))}
                        </>
                      ) : null}
                      {fq && filteredInstalled.length === 0 && filteredGoogle.length === 0 ? (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={async () => {
                            const rec = await addGoogleFont(fontQuery.trim());
                            setFontRefreshTick((t) => t + 1);
                            wrapRangeWith('span', { style: `font-family:'${rec.family}', sans-serif` });
                          }}
                          className="px-2.5 py-2 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] cursor-pointer text-left"
                        >
                          Download “{fontQuery.trim()}” from Google Fonts & apply
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Text color */}
              <button
                type="button"
                onClick={() => {
                  setColorOpen((v) => !v);
                  setFontOpen(false);
                  setHlOpen(false);
                  setEmojiOpen(false);
                }}
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Text color"
              >
                <Palette className="w-3.5 h-3.5" />
              </button>
              {colorOpen ? (
                <div className="inline-flex items-center gap-1 px-1.5 border-l border-[var(--border-subtle)]">
                  {(
                    [
                      ['Default', 'inherit'],
                      ['Amber', '#e8a84b'],
                      ['Sky', '#60a5fa'],
                      ['Emerald', '#4cc38a'],
                      ['Rose', '#f472b6'],
                      ['Violet', '#a78bfa'],
                      ['Red', '#f87171'],
                      ['Lime', '#a3e635'],
                      ['Orange', '#fb923c'],
                    ] as const
                  ).map(([cname, hex]) => (
                    <button
                      key={cname}
                      type="button"
                      title={`Text color: ${cname}`}
                      onClick={() => wrapRangeWith('span', { style: `color:${hex}` })}
                      className="w-3.5 h-3.5 rounded-full cursor-pointer border border-white/25"
                      style={{ backgroundColor: hex === 'inherit' ? 'var(--ink)' : hex }}
                    />
                  ))}
                  <ColorSpectrumPicker
                    value="#e8a84b"
                    title="Pick any text color from spectrum"
                    onOpenChange={(isOpen) => {
                      if (isOpen) popOpenRef.current = true;
                    }}
                    onChange={(hex) => {
                      const r = restoreRange();
                      if (!r || r.collapsed) return;
                      const sel = window.getSelection();
                      let span = (r.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
                        ? (r.commonAncestorContainer as HTMLElement)
                        : r.commonAncestorContainer.parentElement)?.closest('span[data-ont-spec="color"]') as HTMLElement | null;
                      if (!span || !edRef.current?.contains(span)) {
                        span = document.createElement('span');
                        span.setAttribute('data-ont-spec', 'color');
                        try {
                          r.surroundContents(span);
                        } catch {
                          span.appendChild(r.extractContents());
                          r.insertNode(span);
                        }
                        if (sel) {
                          const nr = document.createRange();
                          nr.selectNodeContents(span);
                          sel.removeAllRanges();
                          sel.addRange(nr);
                          savedRangeRef.current = nr.cloneRange();
                        }
                      }
                      span.style.color = hex;
                      emitHtml();
                    }}
                  />
                </div>
              ) : null}

              {/* Highlight */}
              <button
                type="button"
                onClick={() => {
                  setHlOpen((v) => !v);
                  setColorOpen(false);
                  setFontOpen(false);
                  setEmojiOpen(false);
                }}
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer"
                title="Highlight text"
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>
              {hlOpen ? (
                <div className="inline-flex items-center gap-1 px-1.5 border-l border-[var(--border-subtle)]">
                  {(
                    [
                      ['amber', '#facc15', 'ont-hl'],
                      ['sky', '#60a5fa', 'ont-hl ont-hl-sky'],
                      ['emerald', '#4ade80', 'ont-hl ont-hl-emerald'],
                      ['rose', '#f472b6', 'ont-hl ont-hl-rose'],
                      ['violet', '#a78bfa', 'ont-hl ont-hl-violet'],
                    ] as const
                  ).map(([lbl, hex, cls]) => (
                    <button
                      key={lbl}
                      type="button"
                      title={`Highlight ${lbl}`}
                      onClick={() => wrapRangeWith('mark', { class: cls })}
                      className="w-3.5 h-3.5 rounded-full cursor-pointer border border-black/20"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <ColorSpectrumPicker
                    value="#facc15"
                    title="Pick any highlight color from spectrum"
                    onOpenChange={(isOpen) => {
                      if (isOpen) popOpenRef.current = true;
                    }}
                    onChange={(hex) => {
                      const r = restoreRange();
                      if (!r || r.collapsed) return;
                      const sel = window.getSelection();
                      let mark = (r.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
                        ? (r.commonAncestorContainer as HTMLElement)
                        : r.commonAncestorContainer.parentElement)?.closest('mark[data-ont-spec="hl"]') as HTMLElement | null;
                      if (!mark || !edRef.current?.contains(mark)) {
                        mark = document.createElement('mark');
                        mark.setAttribute('data-ont-spec', 'hl');
                        mark.className = 'ont-hl';
                        try {
                          r.surroundContents(mark);
                        } catch {
                          mark.appendChild(r.extractContents());
                          r.insertNode(mark);
                        }
                        if (sel) {
                          const nr = document.createRange();
                          nr.selectNodeContents(mark);
                          sel.removeAllRanges();
                          sel.addRange(nr);
                          savedRangeRef.current = nr.cloneRange();
                        }
                      }
                      mark.style.backgroundColor = `${hex}59`;
                      emitHtml();
                    }}
                  />
                </div>
              ) : null}

              {/* Inline Link Popover (NO window.prompt — works 100% natively in Electron!) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setLinkDraft('https://');
                    setLinkOpen((v) => !v);
                    setFontOpen(false);
                    setColorOpen(false);
                    setHlOpen(false);
                    setEmojiOpen(false);
                  }}
                  className={`p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer ${
                    linkOpen ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                  title="Turn into link"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
                {linkOpen ? (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className={`absolute right-0 ${toolbarPos.below ? 'top-full mt-1.5' : 'bottom-full mb-1.5'} z-[9996] p-2 rounded-xl ont-dropdown w-[290px] flex items-center gap-1.5 animate-in`}
                  >
                    <input
                      autoFocus
                      type="text"
                      value={linkDraft}
                      onChange={(e) => setLinkDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setLinkOpen(false);
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const raw = linkDraft.trim();
                          if (raw && raw !== 'https://') {
                            const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                            if (/^https?:\/\/\S+$/i.test(href)) {
                              wrapRangeWith('a', {
                                href,
                                target: '_blank',
                                rel: 'noopener noreferrer',
                                class: 'text-[var(--accent)] underline decoration-[var(--accent)]/50 underline-offset-2',
                              });
                              setLinkOpen(false);
                            }
                          }
                        }
                      }}
                      placeholder="https://example.com"
                      className="flex-1 min-w-0 input-field rounded-lg px-2 py-1 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const raw = linkDraft.trim();
                        if (!raw || raw === 'https://') return;
                        const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                        if (/^https?:\/\/\S+$/i.test(href)) {
                          wrapRangeWith('a', {
                            href,
                            target: '_blank',
                            rel: 'noopener noreferrer',
                            class: 'text-[var(--accent)] underline decoration-[var(--accent)]/50 underline-offset-2',
                          });
                          setLinkOpen(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg btn-primary text-[11.5px] cursor-pointer shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setEmojiOpen((v) => !v)}
                className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
                title="Insert emoji or inline vector"
              >
                <Smile className="w-3.5 h-3.5" />
              </button>

              {onVisualizeSelection ? (
                <button
                  type="button"
                  onClick={() => {
                    const selText = savedRangeRef.current?.toString() || window.getSelection()?.toString() || '';
                    setToolbarPos(null);
                    if (selText.trim()) onVisualizeSelection(selText);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--accent)] border-l border-[var(--border-subtle)] ml-0.5 cursor-pointer"
                  title="Ask Ont Ai to create visuals / chart from selected text"
                >
                  <BarChart3 className="w-3 h-3" /> Visuals
                </button>
              ) : null}

              {onCommentSelection ? (
                <button
                  type="button"
                  onClick={() => {
                    const r = savedRangeRef.current;
                    const selText = r ? r.toString() : '';
                    const rect = r ? r.getBoundingClientRect() : null;
                    const tmpId = `tmp_${Date.now()}`;
                    if (r && !r.collapsed) {
                      wrapRangeWith('mark', { class: 'ont-comment-hl', 'data-comment-id': tmpId });
                    }
                    onCommentSelection(selText, tmpId, rect);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--accent)] border-l border-[var(--border-subtle)] ml-0.5 cursor-pointer"
                  title="Highlight with underline & add Notion-style inline comment"
                >
                  <MessageSquare className="w-3 h-3" /> Comment
                </button>
              ) : null}
            </div>,
            document.body
          )
        : null}

      {emojiOpen && toolbarPos
        ? createPortal(
            <div
              style={{
                position: 'fixed',
                top: `${Math.max(12, toolbarPos.below ? toolbarPos.top + 44 : toolbarPos.top - 290)}px`,
                left: `${toolbarPos.left}px`,
                zIndex: 9995,
              }}
            >
              <EmojiVectorPicker
                onPick={(token) => insertHtmlAtCursor(token)}
                onClose={() => setEmojiOpen(false)}
              />
            </div>,
            document.body
          )
        : null}

      {activeAnchor
        ? createPortal(
            <div
              onMouseDown={(e) => e.stopPropagation()}
              style={{ position: 'fixed', top: `${activeAnchor.top}px`, left: `${activeAnchor.left}px`, zIndex: 9996 }}
              className="print-hide px-2 py-1 rounded-lg ont-dropdown flex items-center gap-2 text-[11.5px] animate-in"
            >
              <a
                href={activeAnchor.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setActiveAnchor(null)}
                className="text-[var(--accent)] hover:underline max-w-[200px] truncate"
              >
                {activeAnchor.href.replace(/^https?:\/\//i, '')} ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  const a = activeAnchor.el;
                  while (a.firstChild) a.parentNode?.insertBefore(a.firstChild, a);
                  a.remove();
                  setActiveAnchor(null);
                  emitHtml();
                }}
                className="text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer border-l border-[var(--border-subtle)] pl-2"
              >
                Unlink
              </button>
              <button
                type="button"
                onClick={() => setActiveAnchor(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                ×
              </button>
            </div>,
            document.body
          )
        : null}

      <div
        ref={edRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder || ''}
        onInput={emitHtml}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          const anchor = target.closest('a') as HTMLAnchorElement | null;
          if (target.tagName === 'MARK' && target.classList.contains('ont-comment-hl')) {
            const cid = target.getAttribute('data-comment-id');
            if (cid && onOpenCommentById) onOpenCommentById(cid, target);
            else if (onCommentSelection) onCommentSelection(target.innerText || '');
          } else if (anchor && edRef.current?.contains(anchor)) {
            const href = anchor.getAttribute('href') || '';
            if (e.ctrlKey || e.metaKey) {
              if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
            } else {
              const r = anchor.getBoundingClientRect();
              setActiveAnchor({
                href,
                el: anchor,
                top: Math.min(window.innerHeight - 44, r.bottom + 6),
                left: Math.max(10, Math.min(window.innerWidth - 280, r.left)),
              });
            }
          } else {
            setActiveAnchor(null);
          }
        }}
        onBlur={() => {
          setTimeout(() => {
            if (!popOpenRef.current) {
              setToolbarPos(null);
            }
          }, 180);
          emitHtml();
        }}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          const plain = e.clipboardData?.getData('text/plain') || '';
          const trimmed = plain.trim();
          const currentIsEmpty = stripHtml(lastEmittedRef.current).trim() === '';
          if (onPasteUrl && looksLikeUrl(trimmed) && currentIsEmpty) {
            e.preventDefault();
            onPasteUrl(trimmed);
            return;
          }
          if (onPasteBlocks && pageId) {
            const res = parseClipboardToPasteResult(e.clipboardData, pageId);
            if (res.kind === 'blocks') {
              e.preventDefault();
              onPasteBlocks(res.blocks, currentIsEmpty);
              return;
            }
            if (res.kind === 'inline') {
              e.preventDefault();
              document.execCommand('insertHTML', false, res.html);
              emitHtml();
              return;
            }
          }
          e.preventDefault();
          document.execCommand('insertText', false, stripHtmlComments(plain));
          emitHtml();
        }}
        className={`w-full bg-transparent border-0 outline-none whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:text-[var(--ink-muted)] empty:before:pointer-events-none p-0 ${className || ''}`}
      />
    </div>
  );
}
