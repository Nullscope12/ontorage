import React, { useState } from 'react';
import {
  Search,
  Home,
  LayoutGrid,
  Film,
  Plus,
  ChevronRight,
  ChevronDown,
  Star,
  Trash2,
  Settings,
  Sun,
  Moon,
  RotateCcw,
  Link2,
  PanelLeftClose,
  Sparkles,
  Plug,
} from 'lucide-react';
import type { AppRoute, PageMeta, ThemeId } from '../types';
import { isLightTheme } from '../lib/themes';
import { OntorageLogo, PageIcon } from './Icons';
import { HoverHint } from './HoverPreview';

interface SidebarProps {
  route: AppRoute;
  pages: PageMeta[];
  trashedPages: PageMeta[];
  taskCount: number;
  mediaCount: number;
  theme: ThemeId;
  onNavigate: (route: AppRoute) => void;
  onOpenSearch: () => void;
  onOpenPaste: () => void;
  onOpenOntAi: () => void;
  onOpenMcp: () => void;
  onCreatePage: (parentId?: string | null) => void;
  onToggleFavorite: (page: PageMeta) => void;
  onTrashPage: (pageId: string) => void;
  onRestorePage: (pageId: string) => void;
  onDeletePermanent: (pageId: string) => void;
  onToggleTheme: (origin?: { x: number; y: number }) => void;
  onOpenSettings: () => void;
  onCollapse: () => void;
}

export function Sidebar({
  route,
  pages,
  trashedPages,
  taskCount,
  mediaCount,
  theme,
  onNavigate,
  onOpenSearch,
  onOpenPaste,
  onOpenOntAi,
  onOpenMcp,
  onCreatePage,
  onToggleFavorite,
  onTrashPage,
  onRestorePage,
  onDeletePermanent,
  onToggleTheme,
  onOpenSettings,
  onCollapse,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [trashOpen, setTrashOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('ontorage:sidebar-width-v1'));
      return saved >= 200 && saved <= 480 ? saved : 260;
    } catch {
      return 260;
    }
  });

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    let latestW = startW;
    const onMove = (ev: PointerEvent) => {
      latestW = Math.max(200, Math.min(480, startW + (ev.clientX - startX)));
      setSidebarWidth(latestW);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try {
        localStorage.setItem('ontorage:sidebar-width-v1', String(latestW));
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const favorites = pages.filter((p) => p.isFavorite);
  const roots = pages.filter((p) => !p.parentId);

  const childrenOf = (id: string) => pages.filter((p) => p.parentId === id);

  const renderPageNode = (page: PageMeta, depth = 0) => {
    const kids = childrenOf(page.id);
    const isExpanded = expanded[page.id] ?? true;
    const active = route.view === 'page' && route.pageId === page.id;

    return (
      <div key={page.id}>
        <HoverHint
          title={page.title || 'Untitled'}
          desc={kids.length > 0 ? `Contains ${kids.length} sub-page${kids.length > 1 ? 's' : ''}` : 'Click to open note & Free Write canvas'}
          badge={`Updated ${new Date(page.updatedAt).toLocaleDateString()}${page.isFavorite ? ' · Pinned' : ''}`}
          side="right"
        >
        <div
          className={`group flex items-center gap-1 rounded-lg pr-1 py-1 text-[13px] cursor-pointer ${
            active
              ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)]'
          }`}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onClick={() => onNavigate({ view: 'page', pageId: page.id })}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (kids.length > 0) {
                setExpanded((prev) => ({ ...prev, [page.id]: !isExpanded }));
              }
            }}
            className={`w-4 h-4 flex items-center justify-center rounded shrink-0 ${
              kids.length > 0 ? 'opacity-70 hover:opacity-100 hover:bg-[var(--bg-hover)]' : 'opacity-0'
            }`}
          >
            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          <span className="shrink-0 opacity-85 flex items-center">
            <PageIcon name={page.icon} className="w-3.5 h-3.5" />
          </span>
          <span className="flex-1 min-w-0 truncate ml-1">{page.title || 'Untitled'}</span>
          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCreatePage(page.id);
                setExpanded((prev) => ({ ...prev, [page.id]: true }));
              }}
              className="p-0.5 rounded hover:bg-[var(--bg-active)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              title="Add sub-page"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(page);
              }}
              className="p-0.5 rounded hover:bg-[var(--bg-active)] text-[var(--ink-muted)] hover:text-[var(--accent)]"
              title={page.isFavorite ? 'Unpin favorite' : 'Favorite page'}
            >
              <Star className={`w-3 h-3 ${page.isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTrashPage(page.id);
              }}
              className="p-0.5 rounded hover:bg-[var(--bg-active)] text-[var(--ink-muted)] hover:text-[var(--danger)]"
              title="Move to trash"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        </HoverHint>
        {kids.length > 0 && isExpanded ? kids.map((k) => renderPageNode(k, depth + 1)) : null}
      </div>
    );
  };

  return (
    <aside
      style={{ width: `${sidebarWidth}px` }}
      className="print-hide shrink-0 h-full relative bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col select-none"
    >
      {/* Drag-resize handle on right edge */}
      <div
        onPointerDown={startResize}
        title="Drag to resize sidebar"
        className="absolute top-0 -right-1 bottom-0 w-2 cursor-col-resize z-30 group/res flex items-center justify-center"
      >
        <span className="w-[2px] h-full bg-transparent group-hover/res:bg-[var(--accent)]/70 transition-colors" />
      </div>
      {/* Workspace Brand */}
      <div className="px-3 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'home' })}
          className="flex items-center gap-2.5 cursor-pointer group min-w-0"
        >
          <OntorageLogo className="w-6.5 h-6.5 shrink-0" />
          <div className="min-w-0 text-left">
            <div className="text-[13.5px] font-semibold tracking-tight text-[var(--ink)] leading-none">
              Ontorage
            </div>
            <div className="text-[10.5px] text-[var(--ink-muted)] leading-none mt-1">
              Plan · Collect · Play
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCollapse}
          className="p-1.5 rounded-lg btn-ghost cursor-pointer"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Search + Paste Action */}
      <div className="px-2.5 flex flex-col gap-1.5 pb-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> Search…
          </span>
          <kbd className="text-[10px] font-mono-ui opacity-80">Ctrl+K</kbd>
        </button>

        <button
          type="button"
          onClick={onOpenPaste}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] btn-primary cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
          Paste Post / Video
        </button>
      </div>

      {/* Core Navigation */}
      <nav className="px-2 flex flex-col gap-0.5 py-1">
        <HoverHint title="Home" desc="Workspace overview, quick actions, and recent clips" side="right">
          <NavItem
            active={route.view === 'home'}
            icon={<Home className="w-4 h-4" />}
            label="Home"
            onClick={() => onNavigate({ view: 'home' })}
          />
        </HoverHint>
        <HoverHint title="Planner" desc="Kanban board, table, and calendar for tasks" badge={`${taskCount} open`} side="right">
          <NavItem
            active={route.view === 'planner'}
            icon={<LayoutGrid className="w-4 h-4" />}
            label="Planner"
            badge={taskCount}
            onClick={() => onNavigate({ view: 'planner' })}
          />
        </HoverHint>
        <HoverHint title="Media Vault" desc="Playable X.com posts, YouTube, Reels, uploads & web clips" badge={`${mediaCount} saved`} side="right">
          <NavItem
            active={route.view === 'vault'}
            icon={<Film className="w-4 h-4" />}
            label="Media Vault"
            badge={mediaCount}
            onClick={() => onNavigate({ view: 'vault' })}
          />
        </HoverHint>
        <HoverHint title="Ont Ai" desc="Multi-provider free AI assistant for writing & planning" shortcut="Alt+Space" side="right">
          <NavItem
            active={false}
            icon={<Sparkles className="w-4 h-4 text-[var(--accent)]" />}
            label="Ont Ai"
            onClick={onOpenOntAi}
          />
        </HoverHint>
        <HoverHint title="MCP Server (Port 3046)" desc="Connect Claude, Codex, Antigravity, Qoder, OpenCode & DeepSeek Harness" badge="http://127.0.0.1:3046/mcp" side="right">
          <NavItem
            active={false}
            icon={<Plug className="w-4 h-4 text-[var(--success)]" />}
            label="MCP Server"
            onClick={onOpenMcp}
          />
        </HoverHint>
      </nav>

      {/* Scrollable Page Lists */}
      <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-4">
        {favorites.length > 0 ? (
          <div>
            <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Pinned
            </div>
            <div className="flex flex-col gap-0.5">
              {favorites.map((p) => (
                <div
                  key={`fav-${p.id}`}
                  onClick={() => onNavigate({ view: 'page', pageId: p.id })}
                  className={`flex items-center gap-2 px-2 py-1 rounded-lg text-[13px] cursor-pointer ${
                    route.view === 'page' && route.pageId === p.id
                      ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)]'
                  }`}
                >
                  <PageIcon name={p.icon} className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
                  <span className="truncate flex-1">{p.title || 'Untitled'}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <div className="px-2 pb-1 flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Pages
            </span>
            <button
              type="button"
              onClick={() => onCreatePage(null)}
              className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              title="New page"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {roots.map((p) => renderPageNode(p, 0))}
          </div>
          <button
            type="button"
            onClick={() => onCreatePage(null)}
            className="mt-1 w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New page
          </button>
        </div>
      </div>

      {/* Trash popover */}
      {trashOpen ? (
        <div className="mx-2 mb-2 p-2.5 rounded-xl surface-elevated max-h-[200px] overflow-y-auto">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5 px-1">
            Trash ({trashedPages.length})
          </div>
          {trashedPages.length === 0 ? (
            <div className="text-[12px] text-[var(--ink-muted)] px-1 py-2">Trash is empty.</div>
          ) : (
            trashedPages.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-1 px-1 py-1 rounded hover:bg-[var(--bg-hover)] text-[12px]">
                <span className="truncate text-[var(--ink-secondary)]">{p.title || 'Untitled'}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestorePage(p.id)}
                    className="p-1 rounded hover:bg-[var(--bg-active)] text-[var(--ink-secondary)] cursor-pointer"
                    title="Restore"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePermanent(p.id)}
                    className="p-1 rounded hover:bg-red-500/15 text-[var(--danger)] cursor-pointer"
                    title="Delete forever"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Footer */}
      <div className="px-2 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => setTrashOpen((v) => !v)}
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] cursor-pointer btn-ghost ${
            trashOpen ? 'bg-[var(--bg-active)] text-[var(--ink)]' : ''
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Trash</span>
          {trashedPages.length > 0 ? (
            <span className="text-[10.5px] font-mono-ui opacity-70">{trashedPages.length}</span>
          ) : null}
        </button>

        <div className="flex items-center gap-0.5">
          <HoverHint title="Cycle Theme" desc="Switch theme with circular ripple transition (6 themes in Settings)" side="top">
            <button
              type="button"
              onClick={(e) => onToggleTheme({ x: e.clientX, y: e.clientY })}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              {isLightTheme(theme) ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </HoverHint>
          <HoverHint title="Settings & MCP" desc="Themes, fonts, API keys, OTA updates & MCP snippets" side="top">
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </HoverHint>
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  active,
  icon,
  label,
  badge,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] cursor-pointer ${
        active
          ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)]'
      }`}
    >
      <span className={active ? 'text-[var(--accent)]' : 'opacity-80'}>{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {badge !== undefined ? (
        <span className="text-[11px] font-mono-ui tabular-nums text-[var(--ink-muted)]">
          {badge}
        </span>
      ) : null}
    </button>
  );
}
