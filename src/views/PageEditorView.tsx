import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Bold,
  Italic,
  Strikethrough,
  Code,
  PenLine,
} from 'lucide-react';
import type {
  BlockType,
  MediaItem,
  PageBlock,
  PageCanvasData,
  PageDetail,
  PageMeta,
  TaskItem,
  WorkspaceSettings,
} from '../types';
import { api } from '../lib/api';
import {
  COVER_PRESETS,
  looksLikeUrl,
  makeId,
  normalizeUrl,
} from '../lib/platforms';
import { downloadMarkdown, pageToMarkdown } from '../lib/markdownExport';
import { FONT_OPTIONS, getPageFontClass } from '../lib/fonts';
import { PAGE_ICON_CHOICES, PageIcon } from '../components/Icons';
import { MediaPlayerCard } from '../components/MediaPlayerCard';
import { RichPostText, hasRichSyntaxOrLink } from '../components/RichPostText';
import {
  BookmarkBlockView,
  CodeBlockChrome,
  ColumnsBlockEditor,
  ImageBlockView,
  SubpageBlockView,
  TableBlockEditor,
  TocBlockView,
} from '../components/NotionBlocks';
import { PlannerView } from './PlannerView';
import { FreeWriteCanvas } from '../components/FreeWriteCanvas';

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
}

type SlashAction = BlockType | 'link_embed' | 'date_stamp';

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
  { type: 'todo', group: 'Basic', label: 'To-do list', desc: 'Track tasks with a checkbox', cmd: '/todo', keywords: 'todo check task checkbox', icon: <CheckSquare className="w-4 h-4" /> },
  { type: 'bullet', group: 'Basic', label: 'Bulleted list', desc: 'Create a simple bulleted list', cmd: '/bullet', keywords: 'bullet list ul', icon: <List className="w-4 h-4" /> },
  { type: 'numbered', group: 'Basic', label: 'Numbered list', desc: 'Create a list with numbering', cmd: '/numbered', keywords: 'numbered list ol step', icon: <ListOrdered className="w-4 h-4" /> },
  { type: 'toggle', group: 'Basic', label: 'Toggle list', desc: 'Hide and show details inside', cmd: '/toggle', keywords: 'toggle collapse dropdown', icon: <ChevronRight className="w-4 h-4" /> },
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
  { type: 'toc', group: 'Advanced', label: 'Table of Contents', desc: 'Auto outline of page headings', cmd: '/toc', keywords: 'toc contents outline index headings', icon: <ListTree className="w-4 h-4" /> },
  { type: 'subpage', group: 'Advanced', label: 'Sub-page', desc: 'Create a nested page inside', cmd: '/page', keywords: 'page subpage child nested', icon: <FilePlus2 className="w-4 h-4" /> },
  { type: 'date_stamp', group: 'Advanced', label: 'Today’s Date', desc: 'Insert formatted date pill', cmd: '/date', keywords: 'date today calendar time', icon: <Calendar className="w-4 h-4" /> },
  { type: 'board_ref', group: 'Advanced', label: 'Planner Board', desc: 'Embed your live Kanban board', cmd: '/board', keywords: 'board kanban planner tasks database', icon: <KanbanSquare className="w-4 h-4 text-[var(--accent)]" /> },
];

const TURN_INTO_TYPES: Array<{ type: BlockType; label: string }> = [
  { type: 'paragraph', label: 'Text' },
  { type: 'h1', label: 'Heading 1' },
  { type: 'h2', label: 'Heading 2' },
  { type: 'h3', label: 'Heading 3' },
  { type: 'todo', label: 'To-do list' },
  { type: 'bullet', label: 'Bulleted list' },
  { type: 'numbered', label: 'Numbered list' },
  { type: 'toggle', label: 'Toggle list' },
  { type: 'callout', label: 'Callout' },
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
}: PageEditorViewProps) {
  const [title, setTitle] = useState(page.title);
  const [blocks, setBlocks] = useState<PageBlock[]>(page.blocks || []);
  const [history, setHistory] = useState<PageBlock[][]>([]);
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
    showDotGrid: false,
  });

  const saveTimer = useRef<number | null>(null);
  const canvasSaveTimer = useRef<number | null>(null);
  const blocksRef = useRef<PageBlock[]>(blocks);
  blocksRef.current = blocks;
  const blockEls = useRef<Record<string, HTMLDivElement | null>>({});
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  useEffect(() => {
    setTitle(page.title);
    setBlocks(page.blocks || []);
    setHistory([]);
    setSlashBlockId(null);
    setActionMenuBlockId(null);
    setPageMenuOpen(false);
    setIconMenuOpen(false);
    setCoverMenuOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id, page.updatedAt]);

  // Load Free Write canvas layer when switching pages
  useEffect(() => {
    let cancelled = false;
    setFreeWrite(false);
    api
      .getPageCanvas(page.id)
      .then((cd) => {
        if (!cancelled) {
          setCanvasData({
            nodes: cd.nodes || [],
            edges: cd.edges || [],
            strokes: cd.strokes || [],
            showDotGrid: Boolean(cd.showDotGrid),
          });
        }
      })
      .catch(() => {
        if (!cancelled) setCanvasData({ nodes: [], edges: [], strokes: [], showDotGrid: false });
      });
    return () => {
      cancelled = true;
    };
  }, [page.id]);

  const handleCanvasChange = useCallback(
    (next: PageCanvasData) => {
      setCanvasData(next);
      setSaveState('saving');
      if (canvasSaveTimer.current) window.clearTimeout(canvasSaveTimer.current);
      canvasSaveTimer.current = window.setTimeout(async () => {
        await api.savePageCanvas(page.id, next);
        setSaveState('saved');
      }, 360);
    },
    [page.id]
  );

  // Close menus on outside click
  useEffect(() => {
    if (!actionMenuBlockId && !pageMenuOpen) return;
    const close = () => {
      setActionMenuBlockId(null);
      setPageMenuOpen(false);
    };
    const timer = window.setTimeout(() => document.addEventListener('click', close), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', close);
    };
  }, [actionMenuBlockId, pageMenuOpen]);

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
        return `${b.content || ''} ${b.props.body || ''}`;
      }),
    ]
      .join(' ')
      .trim();
    return txt ? txt.split(/\s+/).length : 0;
  }, [title, blocks]);

  const scheduleSave = useCallback(
    (nextBlocks: PageBlock[]) => {
      setSaveState('saving');
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(async () => {
        await onSaveBlocks(page.id, nextBlocks);
        setSaveState('saved');
      }, 360);
    },
    [onSaveBlocks, page.id]
  );

  const commitBlocks = (next: PageBlock[], pushUndo = false) => {
    if (pushUndo) {
      setHistory((prev) => [...prev.slice(-24), blocksRef.current]);
    }
    setBlocks(next);
    scheduleSave(next);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBlocks(prev);
    scheduleSave(prev);
  };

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

    if (action === 'table') {
      updateBlock(
        blockId,
        {
          type: 'table',
          content: '',
          props: {
            hasHeader: true,
            rows: [
              ['Name', 'Status', 'Notes'],
              ['', '', ''],
              ['', '', ''],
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
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    block: PageBlock,
    idx: number
  ) => {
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
      const directCmdMatch = block.content.trim().match(/^\/(?:link|embed)\s+(.+)$/i);
      if (directCmdMatch && looksLikeUrl(directCmdMatch[1].trim())) {
        setSlashBlockId(null);
        setSlashQuery('');
        handlePasteUrlIntoBlock(block.id, directCmdMatch[1].trim());
        return;
      }

      // Direct markdown pipe table shortcut: `| Col A | Col B |` + Enter
      const trimmed = block.content.trim();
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
      if (settings.autoConvertPaste && looksLikeUrl(block.content)) {
        handlePasteUrlIntoBlock(block.id, block.content.trim());
        return;
      }

      const nextType: BlockType =
        block.type === 'todo' || block.type === 'bullet' || block.type === 'numbered'
          ? block.content.trim() === ''
            ? 'paragraph'
            : block.type
          : 'paragraph';
      if (nextType === 'paragraph' && block.content.trim() === '' && block.type !== 'paragraph') {
        updateBlock(block.id, { type: 'paragraph' }, true);
      } else {
        insertBlockAfter(block.id, nextType);
      }
    } else if (e.key === 'Backspace' && block.content === '' && blocks.length > 1) {
      if (block.type !== 'paragraph') {
        e.preventDefault();
        updateBlock(block.id, { type: 'paragraph' }, true);
      } else {
        e.preventDefault();
        removeBlock(block.id);
      }
    } else if (e.key === 'ArrowUp' && idx > 0 && e.currentTarget.selectionStart === 0) {
      setFocusBlockId(blocks[idx - 1].id);
    } else if (
      e.key === 'ArrowDown' &&
      idx < blocks.length - 1 &&
      e.currentTarget.selectionEnd === block.content.length
    ) {
      setFocusBlockId(blocks[idx + 1].id);
    }
  };

  const handleBlockChange = (block: PageBlock, value: string) => {
    if (block.type !== 'code' && block.content === '' && value === '\n') {
      return;
    }
    const nextValue = block.type !== 'code' && block.content === '' ? value.replace(/^\n+/, '') : value;

    // Markdown shortcuts
    if (block.type === 'paragraph') {
      if (nextValue === '# ') return updateBlock(block.id, { type: 'h1', content: '' }, true);
      if (nextValue === '## ') return updateBlock(block.id, { type: 'h2', content: '' }, true);
      if (nextValue === '### ') return updateBlock(block.id, { type: 'h3', content: '' }, true);
      if (nextValue === '- ' || nextValue === '* ') return updateBlock(block.id, { type: 'bullet', content: '' }, true);
      if (nextValue === '1. ') return updateBlock(block.id, { type: 'numbered', content: '' }, true);
      if (nextValue === '[] ' || nextValue === '[ ] ') {
        return updateBlock(block.id, { type: 'todo', content: '', props: { checked: false } }, true);
      }
      if (nextValue === '> ') return updateBlock(block.id, { type: 'quote', content: '' }, true);
      if (nextValue === '---') return updateBlock(block.id, { type: 'divider', content: '' }, true);
      if (nextValue === '```') return updateBlock(block.id, { type: 'code', content: '', props: { language: 'typescript' } }, true);
    }

    if (nextValue.startsWith('/')) {
      const cmdPart = nextValue.slice(1);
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

    updateBlock(block.id, { content: nextValue });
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

  const widthClass = page.fullWidth ? 'max-w-[1260px]' : 'max-w-[840px]';

  const handleExportPdf = () => {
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
  };

  let numCounter = 0;

  return (
    <div className="h-full overflow-y-auto print-expand">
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
          <button
            type="button"
            onClick={() => setFreeWrite((v) => !v)}
            aria-pressed={freeWrite}
            title={
              freeWrite
                ? 'Exit Free Write and return to normal Notion editing (items stay where placed)'
                : 'Enable Free Write dot-grid canvas to freely write, paste images, icons, shapes & draw.io arrows'
            }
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

          <span className="text-[11px] font-mono-ui text-[var(--ink-muted)] ml-1.5 hidden sm:inline">
            {saveState === 'saving' ? 'Saving…' : 'Saved'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          {history.length > 0 ? (
            <button
              type="button"
              onClick={handleUndo}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
              title="Undo block change"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onUpdatePage(page.id, { isFavorite: !page.isFavorite })}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            title={page.isFavorite ? 'Remove favorite' : 'Favorite page'}
          >
            <Star
              className={`w-3.5 h-3.5 ${page.isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
            />
          </button>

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
              className="absolute right-0 top-10 z-40 w-[230px] p-1.5 rounded-xl surface-elevated flex flex-col gap-0.5 text-[12.5px]"
            >
              <div className="px-2.5 py-1.5 flex flex-col gap-1">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                  Page Font
                </span>
                <select
                  value={page.fontStyle || 'sans'}
                  onChange={(e) =>
                    onUpdatePage(page.id, { fontStyle: e.target.value as PageMeta['fontStyle'] })
                  }
                  className="input-field rounded-lg px-2 py-1 text-[12px]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id} className="bg-[var(--bg-elevated)]">
                      {f.label} — {f.desc}
                    </option>
                  ))}
                </select>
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

      {/* Full-canvas relative wrapper: dot grid + Notion page + persistent Free Write overlay */}
      <div
        className={`relative min-h-[calc(100vh-48px)] ${
          freeWrite
            ? 'canvas-dot-grid'
            : canvasData.showDotGrid
            ? 'canvas-dot-grid-subtle'
            : ''
        }`}
      >
        {/* Optional Cover Banner */}
        {page.cover ? (
          <div className={`w-full h-[140px] sm:h-[168px] relative group ${page.cover}`}>
            <button
              type="button"
              onClick={() => setCoverMenuOpen((v) => !v)}
              className="opacity-0 group-hover:opacity-100 absolute right-4 bottom-3 px-2.5 py-1 rounded-lg bg-black/55 text-white text-[11.5px] backdrop-blur-md cursor-pointer transition-opacity"
            >
              Change cover
            </button>
          </div>
        ) : null}

        <div className={`${widthClass} mx-auto px-6 sm:px-10 py-8 pb-36 ${fontClass}`}>
        {/* Page Header Controls */}
        <div className="flex items-center gap-2 mb-3 text-[12px] text-[var(--ink-muted)] relative">
          <button
            type="button"
            onClick={() => setIconMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <PageIcon name={page.icon} className="w-4 h-4 text-[var(--accent)]" />
            <span>Icon</span>
          </button>
          <button
            type="button"
            onClick={() => setCoverMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{page.cover ? 'Cover' : 'Add cover'}</span>
          </button>

          {iconMenuOpen ? (
            <div className="absolute top-9 left-0 z-30 p-2 rounded-xl surface-elevated grid grid-cols-8 gap-1">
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
            <div className="absolute top-9 left-20 z-30 p-2.5 rounded-xl surface-elevated flex flex-wrap gap-2 w-[270px]">
              {COVER_PRESETS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onUpdatePage(page.id, { cover: c.id });
                    setCoverMenuOpen(false);
                  }}
                  className={`w-[74px] h-[36px] rounded-lg border border-[var(--border-subtle)] cursor-pointer ${c.id}`}
                  title={c.label}
                />
              ))}
              {page.cover ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePage(page.id, { cover: null });
                    setCoverMenuOpen(false);
                  }}
                  className="w-full py-1 rounded-lg text-[11.5px] text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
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
        <div className="flex flex-col gap-1.5">
          {blocks.map((block, idx) => {
            if (block.type === 'numbered') numCounter += 1;
            else numCounter = 0;

            const isSlashOpen = slashBlockId === block.id;
            const isMenuOpen = actionMenuBlockId === block.id;
            const isDropTarget = dropIdx === idx && draggingIdx !== idx;
            const isResolving = resolvingBlockId === block.id;
            const pasteHandler = settings.autoConvertPaste
              ? (u: string) => handlePasteUrlIntoBlock(block.id, u)
              : undefined;

            const calloutColor =
              CALLOUT_COLORS.find((c) => c.id === block.props.color) || CALLOUT_COLORS[0];

            return (
              <div
                key={block.id}
                ref={(el) => {
                  blockEls.current[block.id] = el;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropReorder(idx);
                }}
                className={`group relative flex items-start gap-1.5 -ml-10 pl-10 rounded-lg transition-all ${
                  isDropTarget ? 'border-t-2 border-[var(--accent)] pt-1' : ''
                }`}
              >
                {/* Hover gutter controls (+ insert, ⠿ menu/drag) */}
                <div className="absolute left-0 top-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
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
                    className="absolute left-0 top-8 z-40 w-[210px] p-1.5 rounded-xl surface-elevated text-[12.5px] flex flex-col gap-0.5 max-h-[380px] overflow-y-auto"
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
                      onUpdate={(patch) => updateBlock(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'columns' ? (
                    <ColumnsBlockEditor
                      block={block}
                      onUpdate={(patch) => updateBlock(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'toc' ? (
                    <TocBlockView
                      blocks={blocks}
                      onJumpToBlock={jumpToBlock}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'bookmark' ? (
                    <BookmarkBlockView
                      block={block}
                      onUpdate={(patch) => updateBlock(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'image' ? (
                    <ImageBlockView
                      block={block}
                      onUpdate={(patch) => updateBlock(block.id, patch)}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'subpage' ? (
                    <SubpageBlockView
                      block={block}
                      allPages={allPages}
                      onOpenPage={onOpenPage}
                      onRemove={() => removeBlock(block.id)}
                    />
                  ) : block.type === 'embed' ? (
                    block.props.mediaId ? (
                      <EmbedBlockRenderer
                        block={block}
                        mediaItem={mediaById.get(block.props.mediaId)}
                        settings={settings}
                        onUpdateBlock={(patch) => updateBlock(block.id, patch)}
                        onRemove={() => removeBlock(block.id)}
                        onOpenTheatre={onOpenTheatre}
                        onRefreshMedia={onRefreshMedia}
                        onUpdateMedia={onUpdateMedia}
                      />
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
                  ) : block.type === 'callout' ? (
                    <div
                      className="my-1.5 px-4 py-3 rounded-xl border flex items-start gap-3"
                      style={{
                        backgroundColor: calloutColor.bg,
                        borderColor: calloutColor.border,
                      }}
                    >
                      <Sparkles className="w-4 h-4 mt-1 shrink-0" style={{ color: calloutColor.dot }} />
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        placeholder="Highlight an insight or plan note…"
                        className="text-[14px] leading-relaxed text-[var(--ink)]"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                      />
                    </div>
                  ) : block.type === 'toggle' ? (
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
                          placeholder="Toggle heading…"
                          className="text-[14.5px] font-medium text-[var(--ink)]"
                          onChange={(v) => handleBlockChange(block, v)}
                          onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                          onPasteUrl={pasteHandler}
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
                        placeholder="To-do item…"
                        className={`text-[15px] leading-relaxed ${
                          block.props.checked ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                        }`}
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                      />
                    </div>
                  ) : block.type === 'bullet' ? (
                    <div className="flex items-start gap-2.5 py-0.5 pl-1">
                      <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[var(--ink-muted)] shrink-0" />
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        placeholder="List item…"
                        className="text-[15px] leading-relaxed text-[var(--ink)]"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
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
                        placeholder="Step…"
                        className="text-[15px] leading-relaxed text-[var(--ink)]"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                        onPasteUrl={pasteHandler}
                      />
                    </div>
                  ) : block.type === 'quote' ? (
                    <div className="my-1 pl-4 border-l-2 border-[var(--accent)]">
                      <RichEditableText
                        value={block.content}
                        autoFocus={focusBlockId === block.id}
                        placeholder="Quote…"
                        className="text-[15.5px] italic text-[var(--ink-secondary)] leading-relaxed"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                      />
                    </div>
                  ) : block.type === 'code' ? (
                    <div className="my-2 p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)]">
                      <CodeBlockChrome
                        language={block.props.language || 'text'}
                        code={block.content}
                        onLanguageChange={(lang) =>
                          updateBlock(block.id, { props: { ...block.props, language: lang } })
                        }
                      />
                      <RichEditableText
                        value={block.content}
                        disableRichPreview
                        autoFocus={focusBlockId === block.id}
                        placeholder="// Code snippet…"
                        className="font-mono-ui text-[13px] text-[var(--ink)] leading-relaxed"
                        onChange={(v) => handleBlockChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                      />
                    </div>
                  ) : (
                    <RichEditableText
                      value={block.content}
                      autoFocus={focusBlockId === block.id}
                      placeholder={
                        block.type === 'h1'
                          ? 'Heading 1'
                          : block.type === 'h2'
                          ? 'Heading 2'
                          : block.type === 'h3'
                          ? 'Heading 3'
                          : idx === blocks.length - 1
                          ? "Type '/' for commands…"
                          : ''
                      }
                      className={
                        block.type === 'h1'
                          ? 'text-[28px] font-bold tracking-tight pt-3 pb-1 text-[var(--ink)]'
                          : block.type === 'h2'
                          ? 'text-[22px] font-semibold tracking-tight pt-3 pb-0.5 text-[var(--ink)]'
                          : block.type === 'h3'
                          ? 'text-[17px] font-semibold pt-2 text-[var(--ink)]'
                          : 'text-[15px] leading-relaxed py-0.5 text-[var(--ink)]'
                      }
                      onChange={(v) => handleBlockChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(e, block, idx)}
                      onPasteUrl={pasteHandler}
                    />
                  )}

                  {/* Grouped Slash Command Menu */}
                  {isSlashOpen && filteredSlash.length > 0 ? (
                    <div className="absolute left-10 top-full mt-1 z-40 w-[320px] max-h-[360px] overflow-y-auto p-1.5 rounded-xl surface-elevated">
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
              </div>
            );
          })}
        </div>

        {/* Quiet Notion-style empty canvas click zone */}
        <div
          className="mt-4 min-h-[260px] cursor-text"
          onClick={() => {
            if (freeWrite) return;
            const last = blocks[blocks.length - 1];
            if (last && last.type === 'paragraph' && last.content === '') {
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
        />
      </div>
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
}: {
  block: PageBlock;
  mediaItem?: MediaItem;
  settings: WorkspaceSettings;
  onUpdateBlock: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
  onOpenTheatre: (item: MediaItem) => void;
  onRefreshMedia: (item: MediaItem) => Promise<void>;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => Promise<void>;
}) {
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

  return (
    <div className={`my-3 ${maxWidthClass} flex flex-col gap-1.5`}>
      <MediaPlayerCard
        item={mediaItem}
        settings={settings}
        onOpenTheatre={onOpenTheatre}
        onRefresh={onRefreshMedia}
        onToggleFavorite={(it) => onUpdateMedia(it.id, { isFavorite: !it.isFavorite })}
        onModeChange={(it, mode) => onUpdateMedia(it.id, { resolverMode: mode })}
        extraActions={
          <button
            type="button"
            onClick={onRemove}
            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
            title="Remove from page"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        }
      />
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

/* Editable block that renders clickable links & inline formatting when not actively focused */
function RichEditableText({
  value,
  placeholder,
  className,
  autoFocus,
  disableRichPreview = false,
  onChange,
  onKeyDown,
  onPasteUrl,
}: {
  value: string;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  disableRichPreview?: boolean;
  onChange: (val: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPasteUrl?: (url: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const [focused, setFocused] = useState(Boolean(autoFocus));
  const [hasSelection, setHasSelection] = useState(false);

  const showPreview = !disableRichPreview && !focused && value && hasRichSyntaxOrLink(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, showPreview]);

  useEffect(() => {
    if (autoFocus) {
      setFocused(true);
      setTimeout(() => ref.current?.focus(), 0);
    }
  }, [autoFocus]);

  const wrapSelection = (before: string, after: string) => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) return;
    const selected = value.slice(start, end);
    const updated = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(updated);
    setHasSelection(false);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, end + before.length);
    }, 0);
  };

  if (showPreview) {
    return (
      <div
        onClick={() => {
          setFocused(true);
          setTimeout(() => ref.current?.focus(), 0);
        }}
        className={`w-full whitespace-pre-wrap break-words cursor-text ${className || ''}`}
      >
        <RichPostText text={value} allowMarkdown />
      </div>
    );
  }

  return (
    <div className="relative w-full">
      {!disableRichPreview && focused && hasSelection ? (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute -top-9 left-0 z-30 inline-flex items-center gap-0.5 p-1 rounded-lg surface-elevated"
        >
          <button
            type="button"
            onClick={() => wrapSelection('**', '**')}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('*', '*')}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('~~', '~~')}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('`', '`')}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink)] cursor-pointer"
            title="Inline code"
          >
            <Code className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('[', '](https://)')}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--accent)] cursor-pointer"
            title="Turn into link"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <textarea
        ref={ref}
        rows={1}
        value={value}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setHasSelection(false);
        }}
        onSelect={(e) => {
          const el = e.currentTarget;
          setHasSelection(el.selectionStart !== el.selectionEnd);
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          if (!onPasteUrl) return;
          const pasted = e.clipboardData?.getData('text/plain')?.trim() || '';
          if (looksLikeUrl(pasted) && value.trim() === '') {
            e.preventDefault();
            onPasteUrl(pasted);
          }
        }}
        className={`w-full bg-transparent border-0 outline-none resize-none overflow-hidden placeholder:text-[var(--ink-muted)] p-0 ${className || ''}`}
      />
    </div>
  );
}
