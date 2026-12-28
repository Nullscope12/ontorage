import React, { useState } from 'react';
import {
  Link2,
  Loader2,
  Plus,
  CheckCircle2,
  Circle,
  ArrowRight,
  Calendar,
  Play,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import type {
  AppRoute,
  MediaItem,
  PageMeta,
  TaskItem,
  WorkspaceSettings,
} from '../types';
import {
  PRIORITY_META,
  formatShortDate,
  isOverdue,
  normalizeUrl,
} from '../lib/platforms';
import { PageIcon } from '../components/Icons';
import { MediaPlayerCard } from '../components/MediaPlayerCard';

interface HomeViewProps {
  pages: PageMeta[];
  tasks: TaskItem[];
  media: MediaItem[];
  settings: WorkspaceSettings;
  onNavigate: (route: AppRoute) => void;
  onCreatePage: () => void;
  onToggleTaskDone: (task: TaskItem) => void;
  onQuickAddTask: (title: string) => Promise<void>;
  onQuickPasteUrl: (url: string) => Promise<MediaItem>;
  onOpenTheatre: (item: MediaItem) => void;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => Promise<void>;
  onRefreshMedia: (item: MediaItem) => Promise<void>;
}

export function HomeView({
  pages,
  tasks,
  media,
  settings,
  onNavigate,
  onCreatePage,
  onToggleTaskDone,
  onQuickAddTask,
  onQuickPasteUrl,
  onOpenTheatre,
  onUpdateMedia,
  onRefreshMedia,
}: HomeViewProps) {
  const [pasteUrl, setPasteUrl] = useState('');
  const [pasteLoading, setPasteLoading] = useState(false);
  const [pasteError, setPasteError] = useState('');
  const [taskDraft, setTaskDraft] = useState('');

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const activeTasks = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    })
    .slice(0, 6);

  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const xCount = media.filter((m) => m.platform === 'x').length;
  const pinnedPages = pages.filter((p) => p.isFavorite);
  const recentMedia = media.slice(0, 4);

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteUrl.trim();
    if (!cleaned) return;
    setPasteLoading(true);
    setPasteError('');
    try {
      const saved = await onQuickPasteUrl(normalizeUrl(cleaned));
      setPasteUrl('');
      onOpenTheatre(saved);
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : 'Could not fetch link');
    } finally {
      setPasteLoading(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskDraft.trim()) return;
    const title = taskDraft.trim();
    setTaskDraft('');
    await onQuickAddTask(title);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[1040px] mx-auto px-6 sm:px-10 py-10 flex flex-col gap-9 animate-in">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[12px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
              {dateLabel}
            </div>
            <h1 className="font-editorial text-[42px] sm:text-[48px] font-normal tracking-tight leading-none mt-1.5 mb-0 text-[var(--ink)]">
              {greeting}.
            </h1>
          </div>

          <div className="flex items-center gap-4 text-[12px] text-[var(--ink-secondary)] tabular-nums">
            <StatPill label="Open tasks" value={tasks.length - doneCount} />
            <StatPill label="Completed" value={doneCount} />
            <StatPill label="Saved clips" value={media.length} />
            {xCount > 0 ? <StatPill label="X posts" value={xCount} /> : null}
          </div>
        </header>

        {/* Hero Paste Bar */}
        <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--ink-secondary)] mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Drop a post or video link to play & save directly inside Ontorage</span>
          </div>
          <form onSubmit={handlePasteSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
                placeholder="https://x.com/... or YouTube, TikTok, Instagram Reel, Reddit, Bluesky, .mp4"
                className="w-full input-field rounded-xl pl-10 pr-4 py-2.5 text-[13.5px]"
              />
            </div>
            <button
              type="submit"
              disabled={pasteLoading || !pasteUrl.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] btn-primary cursor-pointer disabled:opacity-50 shrink-0"
            >
              {pasteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {pasteLoading ? 'Resolving…' : 'Save & Play'}
            </button>
          </form>
          {pasteError ? (
            <div className="mt-2.5 flex items-center gap-2 text-[12px] text-[var(--danger)]">
              <AlertCircle className="w-3.5 h-3.5" /> {pasteError}
            </div>
          ) : null}
        </section>

        {/* Two-column Planning + Pinned Pages */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Focus Tasks */}
          <section className="lg:col-span-3 surface-card rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold m-0 text-[var(--ink)]">Focus Tasks</h2>
              <button
                type="button"
                onClick={() => onNavigate({ view: 'planner' })}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
              >
                Open Planner <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {activeTasks.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-[var(--ink-muted)]">
                  All caught up. Add a task below.
                </div>
              ) : (
                activeTasks.map((t) => {
                  const pMeta = PRIORITY_META[t.priority];
                  const overdue = isOverdue(t.dueDate);
                  return (
                    <div
                      key={t.id}
                      className="py-2.5 flex items-center gap-3 group"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTaskDone(t)}
                        className="text-[var(--ink-muted)] hover:text-[var(--success)] cursor-pointer shrink-0"
                      >
                        {t.status === 'done' ? (
                          <CheckCircle2 className="w-4.5 h-4.5 text-[var(--success)]" />
                        ) : (
                          <Circle className="w-4.5 h-4.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ view: 'planner' })}
                        className="flex-1 min-w-0 text-left text-[13.5px] text-[var(--ink)] hover:text-[var(--accent)] truncate cursor-pointer"
                      >
                        {t.title}
                      </button>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 hidden sm:inline"
                        style={{ color: pMeta.color, backgroundColor: pMeta.bg }}
                      >
                        {pMeta.label}
                      </span>
                      {t.dueDate ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[11.5px] font-mono-ui tabular-nums shrink-0 ${
                            overdue ? 'text-[var(--danger)]' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                          {formatShortDate(t.dueDate)}
                        </span>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddTask} className="pt-1 flex items-center gap-2">
              <input
                type="text"
                value={taskDraft}
                onChange={(e) => setTaskDraft(e.target.value)}
                placeholder="Quick add a task… (Enter)"
                className="flex-1 input-field rounded-lg px-3 py-1.5 text-[13px]"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[var(--bg-active)] text-[var(--ink)] hover:bg-[var(--border-strong)] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </section>

          {/* Pinned Pages */}
          <section className="lg:col-span-2 surface-card rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold m-0 text-[var(--ink)]">Pinned Pages</h2>
              <button
                type="button"
                onClick={onCreatePage}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Page
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {(pinnedPages.length ? pinnedPages : pages.slice(0, 4)).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onNavigate({ view: 'page', pageId: p.id })}
                  className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] flex items-center gap-3 text-left cursor-pointer transition-colors group"
                >
                  <span className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    <PageIcon name={p.icon} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[var(--ink)] truncate group-hover:text-[var(--accent)] transition-colors">
                      {p.title || 'Untitled'}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      Updated {formatShortDate(p.updatedAt)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Playable Recent Clips */}
        <section className="flex flex-col gap-3.5 pb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold m-0 text-[var(--ink)]">
                Playable Media Vault
              </h2>
              <p className="text-[12px] text-[var(--ink-muted)] m-0 mt-0.5">
                Play saved clips directly here or expand for timestamped notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'vault' })}
              className="inline-flex items-center gap-1 text-[12.5px] text-[var(--accent)] hover:underline cursor-pointer"
            >
              View all ({media.length}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentMedia.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-[13px] text-[var(--ink-muted)]">
              No saved posts yet. Paste an X.com or YouTube link above to start.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentMedia.map((m) => (
                <MediaPlayerCard
                  key={m.id}
                  item={m}
                  settings={settings}
                  compact
                  lite
                  onOpenTheatre={onOpenTheatre}
                  onRefresh={onRefreshMedia}
                  onToggleFavorite={(it) => onUpdateMedia(it.id, { isFavorite: !it.isFavorite })}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-[18px] font-semibold text-[var(--ink)] leading-none">{value}</span>
      <span className="text-[10.5px] text-[var(--ink-muted)] mt-1">{label}</span>
    </div>
  );
}
