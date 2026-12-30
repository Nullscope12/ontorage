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
  Film,
  KanbanSquare,
  Settings,
} from 'lucide-react';
import type { BlockType, MediaItem, PageMeta, TaskItem, ThemeId } from '../types';
import { THEMES } from '../lib/themes';
import { TEMPLATES, type BlockTemplate } from '../lib/templates';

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
  onOpenSettings: () => void;
  onExportPdf: () => void;
  onExportMd: () => void;
}

export function EssentialBar({
  open,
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
  onOpenSettings,
  onExportPdf,
  onExportMd,
}: EssentialBarProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 15);
    }
  }, [open]);

  const actions = useMemo<EssentialAction[]>(() => {
    const list: EssentialAction[] = [
      {
        id: 'act-ai',
        group: 'Quick Actions',
        label: 'Toggle Ont Ai Assistant',
        desc: 'Open or hide the AI side panel (Alt+Space)',
        badge: 'Alt+Space',
        icon: <Sparkles className="w-4 h-4 text-[var(--accent)]" />,
        run: onToggleOntAi,
      },
      {
        id: 'act-new-page',
        group: 'Quick Actions',
        label: 'New Blank Page',
        desc: 'Create a fresh Notion-style page',
        icon: <FileText className="w-4 h-4" />,
        run: onCreatePage,
      },
      {
        id: 'act-freewrite',
        group: 'Quick Actions',
        label: 'Toggle Free Write Canvas',
        desc: 'Switch between doc editing and draw.io vector canvas',
        icon: <PenTool className="w-4 h-4" />,
        run: onToggleFreeWrite,
      },
      {
        id: 'act-comments',
        group: 'Quick Actions',
        label: 'Open Notes & Comments Pane',
        desc: 'View or leave inline comments on this page',
        icon: <MessageSquare className="w-4 h-4" />,
        run: onToggleComments,
      },
      {
        id: 'act-pdf',
        group: 'Quick Actions',
        label: 'Export Current Page as PDF',
        desc: 'Open print dialog with clean PDF layout',
        icon: <Printer className="w-4 h-4" />,
        run: onExportPdf,
      },
      {
        id: 'act-md',
        group: 'Quick Actions',
        label: 'Export Current Page as Markdown',
        desc: 'Download portable .md file',
        icon: <Download className="w-4 h-4" />,
        run: onExportMd,
      },
      {
        id: 'nav-planner',
        group: 'Views',
        label: 'Go to Planner (Kanban)',
        desc: `${tasks.length} tasks tracked`,
        icon: <KanbanSquare className="w-4 h-4" />,
        run: () => onNavigate('planner'),
      },
      {
        id: 'nav-vault',
        group: 'Views',
        label: 'Go to Media Vault',
        desc: `${media.length} saved clips & posts`,
        icon: <Film className="w-4 h-4" />,
        run: () => onNavigate('vault'),
      },
      {
        id: 'nav-settings',
        group: 'Views',
        label: 'Workspace Settings & MCP',
        desc: 'Themes, fonts, API keys, OTA updates, MCP snippets',
        icon: <Settings className="w-4 h-4" />,
        run: onOpenSettings,
      },
    ];

    if (currentPageId) {
      const inserts: Array<[BlockType, string, string, React.ReactNode]> = [
        ['html', 'Insert HTML Widget', 'Live sandboxed HTML/CSS/JS block', <Code2 className="w-4 h-4" />],
        ['form', 'Insert Interactive Form', 'Collect responses & export CSV', <ClipboardList className="w-4 h-4" />],
        ['table', 'Insert Table', 'Spreadsheet-like inline grid', <Table2 className="w-4 h-4" />],
        ['columns', 'Insert Columns', '2 or 3 side-by-side cards', <Columns2 className="w-4 h-4" />],
        ['embed', 'Insert /link Embed', 'Embed playable X.com / YouTube clip', <Link2 className="w-4 h-4" />],
      ];
      inserts.forEach(([type, label, desc, icon]) => {
        list.push({
          id: `ins-${type}`,
          group: 'Insert Block',
          label,
          desc,
          icon,
          run: () => onInsertBlock(type),
        });
      });
    }

    TEMPLATES.forEach((tpl) => {
      list.push({
        id: `tpl-${tpl.id}`,
        group: 'Templates',
        label: `${tpl.icon} ${tpl.name}`,
        desc: tpl.desc,
        badge: tpl.category,
        icon: <LayoutTemplate className="w-4 h-4 text-[var(--accent)]" />,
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
            className="w-4 h-4 rounded-full border border-white/20 shrink-0"
            style={{ background: `linear-gradient(135deg, ${t.swatchBg} 50%, ${t.swatchAccent} 50%)` }}
          />
        ),
        run: (e) => onChangeTheme(t.id, e ? { x: e.clientX, y: e.clientY } : undefined),
      });
    });

    pages.filter((p) => !p.isTrashed).forEach((p) => {
      list.push({
        id: `pg-${p.id}`,
        group: 'Pages',
        label: p.title || 'Untitled',
        desc: `Updated ${new Date(p.updatedAt).toLocaleDateString()}`,
        icon: <FileText className="w-4 h-4" />,
        run: () => onOpenPage(p.id),
      });
    });

    return list;
  }, [
    pages,
    tasks.length,
    media.length,
    currentPageId,
    onToggleOntAi,
    onCreatePage,
    onToggleFreeWrite,
    onToggleComments,
    onExportPdf,
    onExportMd,
    onNavigate,
    onOpenSettings,
    onInsertBlock,
    onInsertTemplate,
    onChangeTheme,
    onOpenPage,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 18);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.desc.toLowerCase().includes(q) ||
          a.group.toLowerCase().includes(q) ||
          (a.badge || '').toLowerCase().includes(q)
      )
      .slice(0, 22);
  }, [actions, query]);

  if (!open) return null;

  const safeIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  return (
    <div
      className="print-hide fixed inset-0 z-[80] bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-[16vh] px-4"
      onClick={onClose}
    >
      {/* Premiere Pro-inspired crisp rectangular essential command bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[660px] rounded-lg border-2 border-[var(--accent)]/70 bg-[var(--bg-elevated)] shadow-[0_26px_70px_-14px_rgba(0,0,0,0.8)] overflow-hidden animate-in"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-input)]/70">
          <Search className="w-4 h-4 text-[var(--accent)] shrink-0" />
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
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[safeIdx]) {
                e.preventDefault();
                filtered[safeIdx].run();
                onClose();
              }
            }}
            placeholder="Essential Bar — jump to pages, templates, themes, HTML, forms, Ont Ai…"
            className="flex-1 bg-transparent border-0 text-[14px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <kbd className="text-[10px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink-muted)] shrink-0">
            Ctrl+Space
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[var(--ink-muted)]">
              No matching commands for “{query}”.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={(e) => {
                  item.run(e);
                  onClose();
                }}
                className={`w-full px-4 py-2 flex items-center justify-between gap-3 text-left cursor-pointer border-l-2 ${
                  idx === safeIdx
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)]'
                    : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0 flex items-center justify-center w-6 h-6 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-secondary)]">
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--ink)] truncate">{item.label}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{item.desc}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.badge ? (
                    <span className="text-[10px] font-mono-ui uppercase px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--accent)]">
                      {item.badge}
                    </span>
                  ) : null}
                  <span className="text-[10px] text-[var(--ink-muted)] flex items-center gap-1">
                    {item.group === 'Themes' ? <Palette className="w-3 h-3" /> : null}
                    {item.group}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
