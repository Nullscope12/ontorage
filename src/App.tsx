import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AppRoute,
  MediaItem,
  MediaStatus,
  PageBlock,
  PageDetail,
  PageMeta,
  TaskItem,
  ThemeId,
  WorkspaceSettings,
} from './types';
import type { DesktopUpdateState } from './vite-env';
import { api } from './lib/api';
import { makeId } from './lib/platforms';
import { THEMES, applyThemeWithRipple, isLightTheme } from './lib/themes';
import { markdownToPageBlocks } from './lib/markdownToBlocks';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { EssentialBar } from './components/EssentialBar';
import { PasteEmbedModal } from './components/PasteEmbedModal';
import { TheatreModal } from './components/TheatreModal';
import { SettingsModal } from './components/SettingsModal';
import { OntAiBubble } from './components/OntAiBubble';
import { OntAiPanel } from './components/OntAiPanel';
import { OtaUpdateBanner } from './components/OtaUpdateBanner';
import { HomeView } from './views/HomeView';
import { PlannerView } from './views/PlannerView';
import { MediaVaultView } from './views/MediaVaultView';
import { PageEditorView, type PageEditorActions } from './views/PageEditorView';

const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  xPreferDirect: true,
  useMediaProxy: true,
  xEmbedTheme: 'dark',
  autoConvertPaste: false,
  aiBubbleEnabled: true,
  aiSelectedModel: 'auto',
  aiAutoFreeOnly: true,
  workspaceFont: 'sans',
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState<AppRoute>({ view: 'home' });
  const [allPages, setAllPages] = useState<PageMeta[]>([]);
  const [activePage, setActivePage] = useState<PageDetail | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [essentialOpen, setEssentialOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ontAiOpen, setOntAiOpen] = useState(false);
  const [aiKeysRevision, setAiKeysRevision] = useState(0);
  const [theatreItem, setTheatreItem] = useState<MediaItem | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [otaBannerState, setOtaBannerState] = useState<DesktopUpdateState | null>(null);
  const [otaDismissed, setOtaDismissed] = useState(false);
  const editorActionsRef = useRef<PageEditorActions | null>(null);

  const pages = allPages.filter((p) => !p.isTrashed);
  const trashedPages = allPages.filter((p) => p.isTrashed);

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  }, []);

  const loadWorkspace = useCallback(async () => {
    const [p, t, m, s] = await Promise.all([
      api.listPages(true),
      api.listTasks(),
      api.listMedia(),
      api.getSettings(),
    ]);
    setAllPages(p);
    setTasks(t);
    setMedia(m);
    setSettings(s);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadWorkspace().catch((err) => {
      notify(err.message || 'Failed to connect to local server', 'err');
      setLoading(false);
    });
  }, [loadWorkspace, notify]);

  // Apply theme & workspace font attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-font', settings.workspaceFont || 'sans');
  }, [settings.theme, settings.workspaceFont]);

  // Load page detail when switching to a page route
  useEffect(() => {
    if (route.view !== 'page') {
      setActivePage(null);
      return;
    }
    let cancelled = false;
    api
      .getPage(route.pageId)
      .then((detail) => {
        if (!cancelled) setActivePage(detail);
      })
      .catch(() => {
        if (!cancelled) setRoute({ view: 'home' });
      });
    return () => {
      cancelled = true;
    };
  }, [route]);

  // Global keyboard shortcuts (Ctrl+Space Essential Bar, Alt+Space Ont Ai, Ctrl+K Palette, etc.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault();
        setEssentialOpen((v) => !v);
      } else if (e.altKey && !mod && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault();
        setOntAiOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setPasteOpen(true);
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOntAiOpen((v) => !v);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    const unsubOntAi = window.ontorageDesktop?.onToggleOntAi?.(() => {
      setOntAiOpen((v) => !v);
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      if (unsubOntAi) unsubOntAi();
    };
  }, []);

  // Desktop OTA update banner subscription
  useEffect(() => {
    const bridge = window.ontorageDesktop;
    if (!bridge) return;
    bridge
      .getInfo()
      .then((info) => setOtaBannerState(info.updateState))
      .catch(() => {});
    return bridge.onUpdateStatus((st) => {
      setOtaBannerState(st);
      if (st.status === 'ready') setOtaDismissed(false);
    });
  }, []);

  // Keep theatre modal synced with latest media updates
  useEffect(() => {
    if (!theatreItem) return;
    const latest = media.find((m) => m.id === theatreItem.id);
    if (latest) setTheatreItem(latest);
    else setTheatreItem(null);
  }, [media, theatreItem]);

  // Handlers: Pages
  const handleCreatePage = async (parentId: string | null = null) => {
    const created = await api.createPage({
      title: 'Untitled',
      icon: 'file',
      parentId,
      blocks: [{ id: makeId('blk'), type: 'paragraph', content: '', props: {}, sortOrder: 0 }],
    });
    const { blocks: _b, ...meta } = created;
    setAllPages((prev) => [...prev, meta]);
    setRoute({ view: 'page', pageId: created.id });
    setActivePage(created);
  };

  const handleCreateSubpage = async (parentId: string, title = 'Untitled sub-page') => {
    const created = await api.createPage({
      title,
      icon: 'file',
      parentId,
      blocks: [{ id: makeId('blk'), type: 'paragraph', content: '', props: {}, sortOrder: 0 }],
    });
    const { blocks: _b, ...meta } = created;
    setAllPages((prev) => [...prev, meta]);
    notify(`Created sub-page "${meta.title}"`);
    return meta;
  };

  const handleDuplicatePage = async (origPage: PageDetail, origBlocks: PageBlock[]) => {
    const clonedBlocks = origBlocks.map((b, i) => ({
      ...b,
      id: makeId('blk'),
      sortOrder: i,
      props: JSON.parse(JSON.stringify(b.props || {})),
    }));
    const created = await api.createPage({
      title: `${origPage.title || 'Untitled'} (Copy)`,
      icon: origPage.icon,
      cover: origPage.cover,
      parentId: origPage.parentId,
      fontStyle: origPage.fontStyle,
      fullWidth: origPage.fullWidth,
      blocks: clonedBlocks,
    });
    const { blocks: _b, ...meta } = created;
    setAllPages((prev) => [...prev, meta]);
    setRoute({ view: 'page', pageId: created.id });
    setActivePage(created);
    notify('Duplicated page');
  };

  const handleUpdatePage = async (id: string, patch: Partial<PageMeta>) => {
    const updated = await api.updatePage(id, patch);
    setAllPages((prev) => prev.map((p) => (p.id === id ? updated : p)));
    setActivePage((prev) => (prev && prev.id === id ? { ...prev, ...updated } : prev));
  };

  const handleSaveBlocks = useCallback(async (id: string, blocks: PageBlock[]) => {
    const updated = await api.saveBlocks(id, blocks);
    setAllPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, updatedAt: updated.updatedAt } : p))
    );
  }, []);

  const handleTrashPage = async (pageId: string) => {
    await api.deletePage(pageId, false);
    const refreshed = await api.listPages(true);
    setAllPages(refreshed);
    if (route.view === 'page' && route.pageId === pageId) {
      setRoute({ view: 'home' });
    }
    notify('Moved page to Trash');
  };

  const handleRestorePage = async (pageId: string) => {
    await api.updatePage(pageId, { isTrashed: false });
    const refreshed = await api.listPages(true);
    setAllPages(refreshed);
    notify('Page restored');
  };

  const handleDeletePermanent = async (pageId: string) => {
    await api.deletePage(pageId, true);
    const refreshed = await api.listPages(true);
    setAllPages(refreshed);
    notify('Page deleted permanently');
  };

  // Handlers: Tasks
  const handleCreateTask = async (data: Partial<TaskItem>) => {
    const created = await api.createTask(data);
    setTasks((prev) => [...prev, created]);
    notify('Task added');
  };

  const handleUpdateTask = async (id: string, patch: Partial<TaskItem>) => {
    const updated = await api.updateTask(id, patch);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  };

  const handleDeleteTask = async (id: string) => {
    await api.deleteTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    notify('Task removed');
  };

  // Handlers: Media Vault
  const handleResolveAndSave = async (payload: {
    url: string;
    collection?: string;
    status?: MediaStatus;
    tags?: string[];
    pageId?: string | null;
  }) => {
    const { mediaItem } = await api.resolveAndSaveMedia(payload);
    setMedia((prev) => [mediaItem, ...prev.filter((m) => m.id !== mediaItem.id)]);
    notify(
      mediaItem.platform === 'x' && mediaItem.videoUrl
        ? 'X video extracted & ready to play'
        : `Saved ${mediaItem.platform.replace('_', ' ')} item`
    );
    return mediaItem;
  };

  const handleUploadFile = async (
    file: File,
    opts?: { title?: string; collection?: string; pageId?: string | null }
  ) => {
    const { mediaItem } = await api.uploadFile(file, opts);
    setMedia((prev) => [mediaItem, ...prev]);
    notify('Uploaded to local Media Vault');
    return mediaItem;
  };

  const handleUpdateMedia = async (id: string, patch: Partial<MediaItem>) => {
    const updated = await api.updateMedia(id, patch);
    setMedia((prev) => prev.map((m) => (m.id === id ? updated : m)));
  };

  const handleRefreshMedia = async (item: MediaItem) => {
    const updated = await api.refreshMedia(item.id);
    setMedia((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
    notify('Refreshed metadata & stream');
  };

  const handleDeleteMedia = async (id: string) => {
    await api.deleteMedia(id);
    setMedia((prev) => prev.filter((m) => m.id !== id));
    notify('Deleted from Media Vault');
  };

  const handleInsertIntoPage = async (item: MediaItem, pageId: string) => {
    const detail = await api.getPage(pageId);
    const nextBlocks: PageBlock[] = [
      ...(detail.blocks || []),
      {
        id: makeId('blk'),
        pageId,
        type: 'embed',
        content: '',
        props: { mediaId: item.id, width: item.aspectRatio === '9:16' ? 'compact' : 'wide' },
        sortOrder: (detail.blocks || []).length,
      },
      {
        id: makeId('blk'),
        pageId,
        type: 'paragraph',
        content: '',
        props: {},
        sortOrder: (detail.blocks || []).length + 1,
      },
    ];
    const updated = await api.saveBlocks(pageId, nextBlocks);
    if (route.view === 'page' && route.pageId === pageId) {
      setActivePage(updated);
    }
    notify(`Embedded in "${detail.title}"`);
  };

  const handleInsertMarkdownIntoPage = async (markdown: string) => {
    if (!activePage) return;
    const detail = await api.getPage(activePage.id);
    const added = markdownToPageBlocks(markdown, activePage.id, (detail.blocks || []).length);
    if (!added.length) return;
    const nextBlocks = [...(detail.blocks || []), ...added];
    const updated = await api.saveBlocks(activePage.id, nextBlocks);
    setActivePage(updated);
    notify('Inserted Ont Ai reply into page');
  };

  const handleSaveSettings = async (patch: Partial<WorkspaceSettings>) => {
    const updated = await api.saveSettings(patch);
    setSettings(updated);
  };

  const handleChangeTheme = useCallback(
    (nextTheme: ThemeId, origin?: { x: number; y: number }) => {
      applyThemeWithRipple(
        nextTheme,
        () => {
          handleSaveSettings({
            theme: nextTheme,
            xEmbedTheme: isLightTheme(nextTheme) ? 'light' : 'dark',
          });
        },
        origin
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleToggleTheme = (origin?: { x: number; y: number }) => {
    const idx = THEMES.findIndex((t) => t.id === settings.theme);
    const next = THEMES[(idx + 1) % THEMES.length].id;
    handleChangeTheme(next, origin);
  };

  const handleCreateTaskFromMedia = async (item: MediaItem) => {
    await handleCreateTask({
      title: `Review: ${item.title || item.authorHandle || item.platform.toUpperCase()}`,
      description: item.textContent ? item.textContent.slice(0, 220) : item.url,
      status: 'todo',
      priority: 'medium',
      mediaId: item.id,
      pageId: item.pageId || (route.view === 'page' ? route.pageId : null),
    });
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--ink-muted)] gap-2.5">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
        <span className="text-sm">Loading Ontorage…</span>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg-canvas)] text-[var(--ink)] print-expand">
      {/* Sidebar */}
      {sidebarOpen ? (
        <Sidebar
          route={route}
          pages={pages}
          trashedPages={trashedPages}
          taskCount={tasks.filter((t) => t.status !== 'done').length}
          mediaCount={media.length}
          theme={settings.theme}
          onNavigate={setRoute}
          onOpenSearch={() => setPaletteOpen(true)}
          onOpenPaste={() => setPasteOpen(true)}
          onOpenOntAi={() => setOntAiOpen(true)}
          onCreatePage={handleCreatePage}
          onToggleFavorite={(p) => handleUpdatePage(p.id, { isFavorite: !p.isFavorite })}
          onTrashPage={handleTrashPage}
          onRestorePage={handleRestorePage}
          onDeletePermanent={handleDeletePermanent}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => setSettingsOpen(true)}
          onCollapse={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 h-full relative bg-[var(--bg-canvas)] print-expand">
        {!sidebarOpen ? (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="print-hide fixed left-3 top-3 z-30 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] shadow-sm cursor-pointer"
            title="Open sidebar (Ctrl+\)"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        ) : null}

        {route.view === 'home' ? (
          <HomeView
            pages={pages}
            tasks={tasks}
            media={media}
            settings={settings}
            onNavigate={setRoute}
            onCreatePage={() => handleCreatePage(null)}
            onToggleTaskDone={(t) =>
              handleUpdateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' })
            }
            onQuickAddTask={(title) => handleCreateTask({ title, status: 'todo', priority: 'medium' })}
            onQuickPasteUrl={(url) => handleResolveAndSave({ url })}
            onOpenTheatre={setTheatreItem}
            onUpdateMedia={handleUpdateMedia}
            onRefreshMedia={handleRefreshMedia}
          />
        ) : route.view === 'planner' ? (
          <PlannerView
            tasks={tasks}
            pages={pages}
            media={media}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onOpenPage={(pageId) => setRoute({ view: 'page', pageId })}
            onOpenTheatre={setTheatreItem}
          />
        ) : route.view === 'vault' ? (
          <MediaVaultView
            media={media}
            settings={settings}
            onQuickPasteUrl={(url) => handleResolveAndSave({ url })}
            onUploadFile={(file) => handleUploadFile(file)}
            onUpdateMedia={handleUpdateMedia}
            onRefreshMedia={handleRefreshMedia}
            onDeleteMedia={handleDeleteMedia}
            onOpenTheatre={setTheatreItem}
          />
        ) : activePage ? (
          <PageEditorView
            page={activePage}
            allPages={pages}
            tasks={tasks}
            media={media}
            settings={settings}
            onUpdatePage={handleUpdatePage}
            onSaveBlocks={handleSaveBlocks}
            onTrashPage={handleTrashPage}
            onCreateSubpage={handleCreateSubpage}
            onDuplicatePage={handleDuplicatePage}
            onOpenPaste={() => setPasteOpen(true)}
            onResolveUrlToMedia={(url, pageId) => handleResolveAndSave({ url, pageId })}
            onUpdateMedia={handleUpdateMedia}
            onRefreshMedia={handleRefreshMedia}
            onOpenTheatre={setTheatreItem}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onOpenPage={(pageId) => setRoute({ view: 'page', pageId })}
            onRegisterActions={(acts) => {
              editorActionsRef.current = acts;
            }}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-[var(--ink-muted)] gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading page…
          </div>
        )}
      </main>

      {/* Modals */}
      <CommandPalette
        open={paletteOpen}
        pages={pages}
        tasks={tasks}
        media={media}
        theme={settings.theme}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setRoute}
        onCreatePage={() => handleCreatePage(null)}
        onOpenPasteModal={() => setPasteOpen(true)}
        onOpenOntAi={() => setOntAiOpen(true)}
        onOpenTheatre={setTheatreItem}
        onToggleTheme={handleToggleTheme}
      />

      <PasteEmbedModal
        open={pasteOpen}
        pages={pages}
        defaultPageId={route.view === 'page' ? route.pageId : null}
        onClose={() => setPasteOpen(false)}
        resolveAndSave={handleResolveAndSave}
        uploadFile={handleUploadFile}
        onSaved={async (item, insertPageId) => {
          if (insertPageId) {
            await handleInsertIntoPage(item, insertPageId);
          } else {
            setTheatreItem(item);
          }
        }}
      />

      {theatreItem ? (
        <TheatreModal
          item={theatreItem}
          pages={pages}
          settings={settings}
          onClose={() => setTheatreItem(null)}
          onUpdate={handleUpdateMedia}
          onRefresh={handleRefreshMedia}
          onDelete={handleDeleteMedia}
          onCreateTaskFromMedia={handleCreateTaskFromMedia}
          onInsertIntoPage={handleInsertIntoPage}
        />
      ) : null}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onReloadWorkspace={loadWorkspace}
        onAiKeysChanged={() => setAiKeysRevision((v) => v + 1)}
      />

      {/* Draggable Ont Ai Floating Bubble (can be disabled in Settings) */}
      {settings.aiBubbleEnabled !== false ? (
        <OntAiBubble open={ontAiOpen} onToggle={() => setOntAiOpen((v) => !v)} />
      ) : null}

      {/* Ont Ai Slide-over Side Panel */}
      <OntAiPanel
        open={ontAiOpen}
        settings={settings}
        activePage={activePage}
        tasks={tasks}
        media={media}
        keysRevision={aiKeysRevision}
        onClose={() => setOntAiOpen(false)}
        onUpdateSettings={handleSaveSettings}
        onInsertMarkdownIntoPage={handleInsertMarkdownIntoPage}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Premiere Pro-style Rectangular Essential Bar (Ctrl+Space) */}
      <EssentialBar
        open={essentialOpen}
        onClose={() => setEssentialOpen(false)}
        pages={pages}
        tasks={tasks}
        media={media}
        currentPageId={route.view === 'page' ? route.pageId : null}
        onOpenPage={(pageId) => setRoute({ view: 'page', pageId })}
        onNavigate={(view) => setRoute({ view })}
        onCreatePage={() => handleCreatePage(null)}
        onInsertBlock={(type) => editorActionsRef.current?.insertBlock(type)}
        onInsertTemplate={(tpl) => editorActionsRef.current?.insertTemplate(tpl)}
        onChangeTheme={handleChangeTheme}
        onToggleOntAi={() => setOntAiOpen((v) => !v)}
        onToggleFreeWrite={() => editorActionsRef.current?.toggleFreeWrite()}
        onToggleComments={() => editorActionsRef.current?.toggleComments()}
        onOpenSettings={() => setSettingsOpen(true)}
        onExportPdf={() => editorActionsRef.current?.exportPdf()}
        onExportMd={() => editorActionsRef.current?.exportMd()}
      />

      {/* OTA Update Floating Banner (Windows desktop app) */}
      {!otaDismissed ? (
        <OtaUpdateBanner
          state={otaBannerState}
          onInstall={() => window.ontorageDesktop?.installUpdate()}
          onDismiss={() => setOtaDismissed(true)}
        />
      ) : null}

      {/* Toast */}
      {toast ? (
        <div
          className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-xl surface-elevated flex items-center gap-2 text-[13px] font-medium animate-in ${
            toast.kind === 'err' ? 'text-[var(--danger)]' : 'text-[var(--ink)]'
          }`}
        >
          {toast.kind === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      ) : null}
    </div>
  );
}
