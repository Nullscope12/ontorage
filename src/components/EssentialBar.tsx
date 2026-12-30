import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Sparkles,
  FileText,
  Palette,
  PenTool,
  MessageSquare,
  Download,
  Printer,
  Table2,
  ClipboardList,
  Code2,
  Link2,
  Columns2,
  LayoutTemplate,
  Plug,
  Settings,
  X,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Presentation,
  Film,
  CheckSquare,
  Type,
  Home,
  LayoutGrid,
} from 'lucide-react';
import type { BlockType, MediaItem, PageMeta, TaskItem, ThemeId } from '../types';
import { THEMES } from '../lib/themes';
import { TEMPLATES, type BlockTemplate } from '../lib/templates';
import { getAllFontOptions } from '../lib/fonts';
import { HoverHint } from './HoverPreview';
import { TemplateIcon } from './TemplateIcon';

interface EssentialAction {
  id: string;
  group: string;
  label: string;
  desc: string;
  badge?: string;
  icon: React.ReactNode;
  run: (e?: React.MouseEvent) => void;
}

interface EssentialBarProps {
  open: boolean;
  anchorPos?: { x: number; y: number } | null;
  onClose: () => void;
  pages: PageMeta[];
  tasks: TaskItem[];
  media: MediaItem[];
  currentPageId: string | null;
  onOpenPage: (id: string) => void;
  onNavigate: (view: 'home' | 'planner' | 'vault') => void;
  onCreatePage: () => void;
  onInsertBlock: (type: BlockType) => void;
  onInsertTemplate: (tpl: BlockTemplate) => void;
  onChangeTheme: (theme: ThemeId, origin?: { x: number; y: number }) => void;
  onToggleOntAi: () => void;
  onToggleFreeWrite: () => void;
  onToggleComments: () => void;
  onOpenMcp: () => void;
  onOpenSettings: () => void;
  onExportPdf: () => void;
  onExportMd: () => void;
}

export function EssentialBar({
  open,
  anchorPos,
  onClose,
  pages,
  tasks,
  media,
  currentPageId,
  onOpenPage,
  onNavigate,
  onCreatePage,
  onInsertBlock,
  onInsertTemplate,
  onChangeTheme,
  onToggleOntAi,
  onToggleFreeWrite,
  onToggleComments,
  onOpenMcp,
  onOpenSettings,
  onExportPdf,
  onExportMd,
}: EssentialBarProps) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false); // Vertical compact panel by default, expandable to full tool list
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setExpanded(false);
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 15);
    }
  }, [open]);

  const actions = useMemo<EssentialAction[]>(() => {
    const list: EssentialAction[] = [
      { id: 'act-ai', group: 'Quick', label: 'Ont Ai', desc: 'Open AI studio (Alt+Space)', badge: 'Alt+Space', icon: <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />, run: onToggleOntAi },
      { id: 'act-freewrite', group: 'Quick', label: 'Free Write', desc: 'Toggle draw.io vector & pen canvas', icon: <PenTool className="w-3.5 h-3.5 text-[var(--accent)]" />, run: onToggleFreeWrite },
      { id: 'act-comments', group: 'Quick', label: 'Comments', desc: 'Open notes & comment threads pane', icon: <MessageSquare className="w-3.5 h-3.5" />, run: onToggleComments },
      { id: 'act-mcp', group: 'Quick', label: 'MCP Server', desc: 'Connect Claude, Codex, Antigravity (port 3046)', badge: '3046', icon: <Plug className="w-3.5 h-3.5 text-[var(--success)]" />, run: onOpenMcp },
      { id: 'act-new-page', group: 'Quick', label: 'New Page', desc: 'Create a blank Notion page', icon: <FileText className="w-3.5 h-3.5" />, run: onCreatePage },
      { id: 'act-pdf', group: 'Quick', label: 'Export PDF', desc: 'Print / save current page as PDF', icon: <Printer className="w-3.5 h-3.5" />, run: onExportPdf },
      { id: 'act-md', group: 'Quick', label: 'Export Markdown', desc: 'Download .md snapshot of active page', icon: <Download className="w-3.5 h-3.5" />, run: onExportMd },
      { id: 'nav-settings', group: 'Quick', label: 'Settings', desc: 'Themes, fonts, API keys, OTA updates', icon: <Settings className="w-3.5 h-3.5" />, run: onOpenSettings },
    ];

    if (currentPageId) {
      list.push(
        { id: 'ins-visual', group: 'Insert', label: 'Create Visuals', desc: 'Insert diagram, infographic, or chart block', badge: '/visual', icon: <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" />, run: () => onInsertBlock('visual') },
        { id: 'ins-deck', group: 'Insert', label: 'Slide Deck (PPT)', desc: 'Insert 16:9 editable deck with .pptx export', badge: '/deck', icon: <Presentation className="w-3.5 h-3.5 text-[var(--accent)]" />, run: () => onInsertBlock('deck') },
        { id: 'ins-html', group: 'Insert', label: 'HTML Widget', desc: 'Insert sandboxed HTML/CSS/JS block', badge: '/html', icon: <Code2 className="w-3.5 h-3.5" />, run: () => onInsertBlock('html') },
        { id: 'ins-form', group: 'Insert', label: 'Form', desc: 'Insert interactive form + CSV export', badge: '/form', icon: <ClipboardList className="w-3.5 h-3.5" />, run: () => onInsertBlock('form') },
        { id: 'ins-table', group: 'Insert', label: 'Table', desc: 'Insert spreadsheet-style table', badge: '/table', icon: <Table2 className="w-3.5 h-3.5" />, run: () => onInsertBlock('table') },
        { id: 'ins-columns', group: 'Insert', label: 'Columns', desc: 'Insert 2 or 3 column layout', badge: '/columns', icon: <Columns2 className="w-3.5 h-3.5" />, run: () => onInsertBlock('columns') },
        { id: 'ins-embed', group: 'Insert', label: 'Embed Link / Video', desc: 'Embed playable X.com, YouTube, Reel, MP4', badge: '/link', icon: <Link2 className="w-3.5 h-3.5" />, run: () => onInsertBlock('embed') }
      );
    }

    list.push(
      { id: 'nav-home', group: 'Views', label: 'Home', desc: 'Workspace dashboard & recent clips', icon: <Home className="w-3.5 h-3.5" />, run: () => onNavigate('home') },
      { id: 'nav-planner', group: 'Views', label: 'Planner', desc: `${tasks.length} tasks across board & list`, icon: <LayoutGrid className="w-3.5 h-3.5" />, run: () => onNavigate('planner') },
      { id: 'nav-vault', group: 'Views', label: 'Media Vault', desc: `${media.length} saved videos & posts`, icon: <Film className="w-3.5 h-3.5" />, run: () => onNavigate('vault') }
    );

    TEMPLATES.forEach((tpl) => {
      list.push({
        id: `tpl-${tpl.id}`,
        group: 'Templates',
        label: tpl.name,
        desc: tpl.desc,
        badge: tpl.category,
        icon: <TemplateIcon name={tpl.icon} className="w-3.5 h-3.5 text-[var(--accent)]" />,
        run: () => onInsertTemplate(tpl),
      });
    });

    THEMES.forEach((t) => {
      list.push({
        id: `thm-${t.id}`,
        group: 'Themes',
        label: `Theme: ${t.label}`,
        desc: t.desc,
        badge: t.mode,
        icon: (
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
            style={{ background: `linear-gradient(135deg, ${t.swatchBg} 50%, ${t.swatchAccent} 50%)` }}
          />
        ),
        run: (e) => onChangeTheme(t.id, e ? { x: e.clientX, y: e.clientY } : undefined),
      });
    });

    getAllFontOptions().slice(0, 14).forEach((fn) => {
      list.push({
        id: `fnt-${fn.id}`,
        group: 'Fonts',
        label: `Font: ${fn.label}`,
        desc: fn.desc,
        badge: fn.category,
        icon: <Type className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />,
        run: onOpenSettings,
      });
    });

    pages.filter((p) => !p.isTrashed).forEach((p) => {
      list.push({
        id: `pg-${p.id}`,
        group: 'Pages',
        label: p.title || 'Untitled',
        desc: `Updated ${new Date(p.updatedAt).toLocaleDateString()}`,
        badge: 'Page',
        icon: <FileText className="w-3.5 h-3.5" />,
        run: () => onOpenPage(p.id),
      });
    });

    tasks.slice(0, 20).forEach((tk) => {
      list.push({
        id: `tsk-${tk.id}`,
        group: 'Tasks',
        label: tk.title,
        desc: `${tk.status} · ${tk.priority}${tk.dueDate ? ` · due ${tk.dueDate}` : ''}`,
        badge: 'Task',
        icon: <CheckSquare className="w-3.5 h-3.5 text-[var(--accent)]" />,
        run: () => onNavigate('planner'),
      });
    });

    media.slice(0, 20).forEach((m) => {
      list.push({
        id: `med-${m.id}`,
        group: 'Vault',
        label: m.title || m.authorHandle || m.url,
        desc: `${m.platform.toUpperCase()} clip`,
        badge: 'Clip',
        icon: <Film className="w-3.5 h-3.5 text-[var(--accent)]" />,
        run: () => onNavigate('vault'),
      });
    });

    return list;
  }, [
    pages,
    tasks,
    media,
    currentPageId,
    onToggleOntAi,
    onToggleFreeWrite,
    onToggleComments,
    onOpenMcp,
    onCreatePage,
    onExportPdf,
    onExportMd,
    onOpenSettings,
    onInsertBlock,
    onInsertTemplate,
    onChangeTheme,
    onNavigate,
    onOpenPage,
  ]);

  const compactQuick = useMemo(
    () => actions.filter((a) => a.group === 'Quick').slice(0, 4),
    [actions]
  );

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return actions
        .filter(
          (a) =>
            a.label.toLowerCase().includes(q) ||
            a.desc.toLowerCase().includes(q) ||
            a.group.toLowerCase().includes(q) ||
            (a.badge || '').toLowerCase().includes(q)
        )
        .slice(0, 28);
    }
    if (!expanded) return compactQuick;
    return actions.filter((a) => a.group === 'Quick' || a.group === 'Insert' || a.group === 'Views');
  }, [actions, compactQuick, expanded, query]);

  if (!open) return null;

  const safeIdx = Math.min(activeIdx, Math.max(0, visibleItems.length - 1));

  // Position cleanly near mouse cursor, viewport clamped
  const panelW = 290;
  const approxH = expanded || query.trim() ? 420 : 210;
  const rawX = anchorPos?.x ?? window.innerWidth / 2 - panelW / 2;
  const rawY = anchorPos?.y ?? window.innerHeight / 2 - 120;
  const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, rawX + 10));
  const top = Math.max(12, Math.min(window.innerHeight - approxH - 12, rawY - 24));

  return (
    <>
      <div className="print-hide fixed inset-0 z-[79]" onClick={onClose} />

      <div
        style={{ left: `${left}px`, top: `${top}px`, width: `${panelW}px` }}
        onClick={(e) => e.stopPropagation()}
        className="print-hide fixed z-[80] rounded-2xl ont-dropdown border border-[var(--accent)]/40 flex flex-col overflow-hidden animate-in"
      >
        {/* Vertical Header Search */}
        <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] flex items-center gap-2 shrink-0">
          <Search className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(visibleItems.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && visibleItems[safeIdx]) {
                e.preventDefault();
                visibleItems[safeIdx].run();
                onClose();
              }
            }}
            placeholder="Search everything…"
            className="flex-1 min-w-0 bg-transparent border-0 text-[12.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            title="Close (Esc)"
            className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Vertical Scrollable List */}
        <div className="p-1.5 flex flex-col gap-0.5 max-h-[360px] overflow-y-auto">
          {visibleItems.length === 0 ? (
            <div className="px-3 py-5 text-center text-[12px] text-[var(--ink-muted)]">
              No matches for “{query}”.
            </div>
          ) : (
            visibleItems.map((item, idx) => {
              const showHeader =
                (query.trim() || expanded) &&
                (idx === 0 || visibleItems[idx - 1].group !== item.group);
              return (
                <React.Fragment key={item.id}>
                  {showHeader ? (
                    <div className="px-2 pt-2 pb-0.5 text-[9.5px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
                      {item.group === 'Themes' ? <Palette className="w-2.5 h-2.5 inline mr-1" /> : null}
                      {item.group}
                    </div>
                  ) : null}
                  <HoverHint title={item.label} desc={item.desc} shortcut={item.badge} side="right">
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={(e) => {
                        item.run(e);
                        onClose();
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                        idx === safeIdx
                          ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                          : 'hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0">{item.icon}</span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-[var(--ink)] truncate">
                            {item.label}
                          </div>
                          {expanded || query.trim() ? (
                            <div className="text-[10.5px] text-[var(--ink-muted)] truncate">
                              {item.desc}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      {item.badge ? (
                        <span className="text-[9.5px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-input)] text-[var(--ink-muted)] shrink-0">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  </HoverHint>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer expand/collapse toggle */}
        {!query.trim() ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1 cursor-pointer shrink-0"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Compact view
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Show all tools & blocks
              </>
            )}
          </button>
        ) : null}
      </div>
    </>
  );
}
