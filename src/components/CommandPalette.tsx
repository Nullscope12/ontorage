import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Home,
  LayoutGrid,
  Film,
  Plus,
  Link2,
  Sun,
  Moon,
  CheckSquare,
  CornerDownLeft,
  Sparkles,
} from 'lucide-react';
import type { AppRoute, MediaItem, PageMeta, TaskItem, ThemeId } from '../types';
import { isLightTheme } from '../lib/themes';
import { PLATFORM_META } from '../lib/platforms';
import { PageIcon } from './Icons';

interface CommandPaletteProps {
  open: boolean;
  pages: PageMeta[];
  tasks: TaskItem[];
  media: MediaItem[];
  theme: ThemeId;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
  onCreatePage: () => void;
  onOpenPasteModal: () => void;
  onOpenOntAi: () => void;
  onOpenTheatre: (item: MediaItem) => void;
  onToggleTheme: () => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  pages,
  tasks,
  media,
  theme,
  onClose,
  onNavigate,
  onCreatePage,
  onOpenPasteModal,
  onOpenOntAi,
  onOpenTheatre,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelected(0);
    setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      {
        id: 'act-ont-ai',
        group: 'Actions',
        label: 'Ask Ont Ai assistant',
        hint: 'Ctrl+J',
        icon: <Sparkles className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onClose();
          onOpenOntAi();
        },
      },
      {
        id: 'act-paste',
        group: 'Actions',
        label: 'Paste X.com or video post',
        hint: 'Ctrl+Shift+V',
        icon: <Link2 className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onClose();
          onOpenPasteModal();
        },
      },
      {
        id: 'act-new-page',
        group: 'Actions',
        label: 'Create new page',
        icon: <Plus className="w-4 h-4" />,
        run: () => {
          onClose();
          onCreatePage();
        },
      },
      {
        id: 'act-home',
        group: 'Navigate',
        label: 'Home Overview',
        icon: <Home className="w-4 h-4" />,
        run: () => {
          onClose();
          onNavigate({ view: 'home' });
        },
      },
      {
        id: 'act-planner',
        group: 'Navigate',
        label: 'Planner (Board, Table, Calendar)',
        icon: <LayoutGrid className="w-4 h-4" />,
        run: () => {
          onClose();
          onNavigate({ view: 'planner' });
        },
      },
      {
        id: 'act-vault',
        group: 'Navigate',
        label: 'Media Vault (Saved Posts & Videos)',
        icon: <Film className="w-4 h-4" />,
        run: () => {
          onClose();
          onNavigate({ view: 'vault' });
        },
      },
      {
        id: 'act-theme',
        group: 'Preferences',
        label: `Cycle theme (current: ${theme})`,
        icon: isLightTheme(theme) ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const pageEntries: PaletteEntry[] = pages.map((p) => ({
      id: `pg-${p.id}`,
      group: 'Pages',
      label: p.title,
      icon: <PageIcon name={p.icon} className="w-4 h-4" />,
      run: () => {
        onClose();
        onNavigate({ view: 'page', pageId: p.id });
      },
    }));

    const mediaEntries: PaletteEntry[] = media.map((m) => ({
      id: `med-${m.id}`,
      group: 'Media Vault',
      label: m.title || m.authorHandle || m.url,
      hint: PLATFORM_META[m.platform]?.label || 'Web',
      icon: <Film className="w-4 h-4 text-[var(--accent)]" />,
      run: () => {
        onClose();
        onOpenTheatre(m);
      },
    }));

    const taskEntries: PaletteEntry[] = tasks.slice(0, 20).map((t) => ({
      id: `tsk-${t.id}`,
      group: 'Tasks',
      label: t.title,
      hint: t.status.replace('_', ' '),
      icon: <CheckSquare className="w-4 h-4" />,
      run: () => {
        onClose();
        onNavigate({ view: 'planner' });
      },
    }));

    const all = [...actions, ...pageEntries, ...mediaEntries, ...taskEntries];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);
    return all
      .filter((item) => `${item.label} ${item.hint || ''} ${item.group}`.toLowerCase().includes(q))
      .slice(0, 18);
  }, [pages, tasks, media, query, theme, onClose, onNavigate, onCreatePage, onOpenPasteModal, onOpenOntAi, onOpenTheatre, onToggleTheme]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(entries.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter' && entries[selected]) {
      e.preventDefault();
      entries[selected].run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] p-4 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[580px] rounded-2xl surface-elevated overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center gap-3">
          <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search pages, X posts, videos, tasks, or actions…"
            className="flex-1 bg-transparent border-0 text-[14px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <kbd className="text-[10.5px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[var(--ink-muted)]">
              No matches for “{query}”
            </div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onMouseEnter={() => setSelected(idx)}
                onClick={entry.run}
                className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-left cursor-pointer transition-colors ${
                  idx === selected ? 'bg-[var(--bg-active)] text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                <span className="shrink-0 opacity-85">{entry.icon}</span>
                <span className="flex-1 min-w-0 truncate text-[13.5px] font-medium">
                  {entry.label}
                </span>
                {entry.hint ? (
                  <span className="text-[11px] text-[var(--ink-muted)] shrink-0 font-mono-ui">
                    {entry.hint}
                  </span>
                ) : (
                  <span className="text-[10.5px] text-[var(--ink-muted)] shrink-0">
                    {entry.group}
                  </span>
                )}
                {idx === selected ? (
                  <CornerDownLeft className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
