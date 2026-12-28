import React, { useMemo, useRef, useState } from 'react';
import {
  Link2,
  Upload,
  Loader2,
  LayoutGrid,
  Rows3,
  KanbanSquare,
  Table2,
  Search,
  Star,
  Trash2,
  Play,
  AlertCircle,
} from 'lucide-react';
import type { MediaItem, MediaStatus, PlatformType, WorkspaceSettings } from '../types';
import {
  MEDIA_STATUS_META,
  MEDIA_STATUS_ORDER,
  PLATFORM_META,
  formatTimestamp,
  normalizeUrl,
} from '../lib/platforms';
import { MediaPlayerCard } from '../components/MediaPlayerCard';
import { PlatformBadge } from '../components/Icons';
import { RichPostText } from '../components/RichPostText';

type VaultMode = 'gallery' | 'feed' | 'board' | 'table';

interface MediaVaultViewProps {
  media: MediaItem[];
  settings: WorkspaceSettings;
  onQuickPasteUrl: (url: string) => Promise<MediaItem>;
  onUploadFile: (file: File) => Promise<MediaItem>;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => Promise<void>;
  onRefreshMedia: (item: MediaItem) => Promise<void>;
  onDeleteMedia: (id: string) => Promise<void>;
  onOpenTheatre: (item: MediaItem) => void;
}

export function MediaVaultView({
  media,
  settings,
  onQuickPasteUrl,
  onUploadFile,
  onUpdateMedia,
  onRefreshMedia,
  onDeleteMedia,
  onOpenTheatre,
}: MediaVaultViewProps) {
  const [mode, setMode] = useState<VaultMode>('gallery');
  const [pasteUrl, setPasteUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<PlatformType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<MediaStatus | 'all'>('all');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const presentPlatforms = useMemo(() => {
    const counts = new Map<PlatformType, number>();
    media.forEach((m) => counts.set(m.platform, (counts.get(m.platform) || 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [media]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (platformFilter !== 'all' && m.platform !== platformFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (onlyFavs && !m.isFavorite) return false;
      if (!q) return true;
      return `${m.title} ${m.authorName} ${m.authorHandle} ${m.textContent} ${m.collection} ${m.tags.join(' ')} ${m.url}`
        .toLowerCase()
        .includes(q);
    });
  }, [media, platformFilter, statusFilter, onlyFavs, search]);

  const handlePaste = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteUrl.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    try {
      await onQuickPasteUrl(normalizeUrl(cleaned));
      setPasteUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save link');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file?: File | null) => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      await onUploadFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[1380px] mx-auto px-6 sm:px-8 py-8 flex flex-col gap-5 animate-in">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-editorial text-[40px] font-normal leading-none m-0 text-[var(--ink)]">
              Media Vault
            </h1>
            <p className="text-[13px] text-[var(--ink-muted)] mt-1.5 mb-0">
              Paste X.com posts, YouTube videos, TikToks, Reels, Reddit clips, or upload local videos — play everything right here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer self-start"
          >
            <Upload className="w-4 h-4" /> Upload Video
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="video/*,audio/*,image/*"
            className="hidden"
            onChange={(e) => {
              handleUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </header>

        {/* Paste Input Bar */}
        <form
          onSubmit={handlePaste}
          className="surface-card rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pasteUrl}
              onChange={(e) => setPasteUrl(e.target.value)}
              placeholder="Paste any X.com / Twitter, YouTube, TikTok, Instagram, Reddit, Bluesky, Vimeo, or MP4 link…"
              className="w-full input-field rounded-xl pl-10 pr-4 py-2.5 text-[13.5px]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !pasteUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] btn-primary cursor-pointer disabled:opacity-50 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {loading ? 'Fetching stream…' : 'Add & Play'}
          </button>
        </form>
        {error ? (
          <div className="flex items-center gap-2 text-[12.5px] text-[var(--danger)]">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        ) : null}

        {/* Filters + View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterChip
              active={platformFilter === 'all'}
              label={`All (${media.length})`}
              onClick={() => setPlatformFilter('all')}
            />
            {presentPlatforms.map(([plat, count]) => (
              <FilterChip
                key={plat}
                active={platformFilter === plat}
                label={`${PLATFORM_META[plat]?.label || plat} (${count})`}
                onClick={() => setPlatformFilter(plat)}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search posts…"
                className="input-field rounded-lg pl-8 pr-3 py-1.5 text-[12.5px] w-[160px]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as MediaStatus | 'all')}
              className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px]"
            >
              <option value="all" className="bg-[var(--bg-elevated)]">All statuses</option>
              {MEDIA_STATUS_ORDER.map((s) => (
                <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                  {MEDIA_STATUS_META[s].label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyFavs((v) => !v)}
              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                onlyFavs
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              title="Favorites only"
            >
              <Star className={`w-4 h-4 ${onlyFavs ? 'fill-current' : ''}`} />
            </button>

            <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              {(
                [
                  { id: 'gallery', icon: <LayoutGrid className="w-3.5 h-3.5" />, label: 'Gallery' },
                  { id: 'feed', icon: <Rows3 className="w-3.5 h-3.5" />, label: 'Feed' },
                  { id: 'board', icon: <KanbanSquare className="w-3.5 h-3.5" />, label: 'Board' },
                  { id: 'table', icon: <Table2 className="w-3.5 h-3.5" />, label: 'Table' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setMode(v.id)}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    mode === v.id
                      ? 'bg-[var(--bg-active)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
                  }`}
                  title={v.label}
                >
                  {v.icon}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Content */}
        {filtered.length === 0 ? (
          <div className="surface-card rounded-2xl py-16 px-6 text-center flex flex-col items-center gap-2">
            <Play className="w-8 h-8 text-[var(--ink-muted)] opacity-50" />
            <div className="text-[14px] font-medium text-[var(--ink)]">No matching posts yet</div>
            <div className="text-[12.5px] text-[var(--ink-muted)] max-w-[420px]">
              Paste an X.com video link, YouTube URL, TikTok, Instagram Reel, Reddit post, or upload a local file above.
            </div>
          </div>
        ) : mode === 'gallery' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-8">
            {filtered.map((item) => (
              <div key={item.id} className="flex flex-col gap-2">
                <MediaPlayerCard
                  item={item}
                  settings={settings}
                  compact
                  lite
                  onOpenTheatre={onOpenTheatre}
                  onRefresh={onRefreshMedia}
                  onToggleFavorite={(it) => onUpdateMedia(it.id, { isFavorite: !it.isFavorite })}
                  onModeChange={(it, m) => onUpdateMedia(it.id, { resolverMode: m })}
                  extraActions={
                    <button
                      type="button"
                      onClick={() => onDeleteMedia(item.id)}
                      className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
                      title="Delete clip"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  }
                />
                <div className="px-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--ink-muted)]">
                  <button
                    type="button"
                    onClick={() => onOpenTheatre(item)}
                    className="truncate text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer font-medium"
                  >
                    {item.title || item.authorHandle || item.url}
                  </button>
                  <span className="shrink-0 font-mono-ui tabular-nums">
                    {item.notes?.length
                      ? `${item.notes.length} ${item.notes.length === 1 ? 'note' : 'notes'}`
                      : item.collection}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : mode === 'feed' ? (
          <div className="max-w-[680px] mx-auto w-full flex flex-col gap-6 pb-10">
            {filtered.map((item) => (
              <div key={item.id} className="flex flex-col gap-2">
                <MediaPlayerCard
                  item={item}
                  settings={settings}
                  lite={false}
                  onOpenTheatre={onOpenTheatre}
                  onRefresh={onRefreshMedia}
                  onToggleFavorite={(it) => onUpdateMedia(it.id, { isFavorite: !it.isFavorite })}
                  onModeChange={(it, m) => onUpdateMedia(it.id, { resolverMode: m })}
                />
                {item.notes?.length > 0 ? (
                  <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col gap-1.5">
                    {item.notes.slice(0, 3).map((n) => (
                      <div key={n.id} className="flex items-start gap-2 text-[12.5px]">
                        {n.timestampSec != null ? (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-ui text-[10.5px]">
                            {formatTimestamp(n.timestampSec)}
                          </span>
                        ) : null}
                        <span className="text-[var(--ink-secondary)]">
                          <RichPostText text={n.text} platform={item.platform} allowMarkdown />
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : mode === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 items-start pb-8">
            {MEDIA_STATUS_ORDER.map((st) => {
              const sMeta = MEDIA_STATUS_META[st];
              const group = filtered.filter((m) => m.status === st);
              return (
                <div
                  key={st}
                  className="rounded-xl p-2.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2 min-h-[200px]"
                >
                  <div className="px-1 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sMeta.dot }} />
                    <span className="text-[12.5px] font-semibold text-[var(--ink)]">{sMeta.label}</span>
                    <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]">{group.length}</span>
                  </div>
                  {group.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onOpenTheatre(item)}
                      className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] cursor-pointer flex flex-col gap-2"
                    >
                      <PlatformBadge platform={item.platform} />
                      <div className="text-[12.5px] font-medium text-[var(--ink)] line-clamp-2">
                        {item.title || item.authorHandle || item.url}
                      </div>
                      <select
                        value={item.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateMedia(item.id, { status: e.target.value as MediaStatus })}
                        className="input-field rounded px-1.5 py-1 text-[11px]"
                      >
                        {MEDIA_STATUS_ORDER.map((s) => (
                          <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                            {MEDIA_STATUS_META[s].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto pb-2">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-left text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="py-2.5 px-4 font-semibold">Title</th>
                  <th className="py-2.5 px-3 font-semibold w-[130px]">Platform</th>
                  <th className="py-2.5 px-3 font-semibold w-[130px]">Status</th>
                  <th className="py-2.5 px-3 font-semibold w-[120px]">Collection</th>
                  <th className="py-2.5 px-3 font-semibold w-[80px]">Notes</th>
                  <th className="py-2.5 px-3 w-[80px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenTheatre(item)}
                        className="text-left font-medium text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer line-clamp-1"
                      >
                        {item.title || item.url}
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <PlatformBadge platform={item.platform} />
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={item.status}
                        onChange={(e) => onUpdateMedia(item.id, { status: e.target.value as MediaStatus })}
                        className="input-field rounded px-2 py-1 text-[12px]"
                      >
                        {MEDIA_STATUS_ORDER.map((s) => (
                          <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                            {MEDIA_STATUS_META[s].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{item.collection}</td>
                    <td className="py-2.5 px-3 font-mono-ui text-[12px] text-[var(--ink-muted)]">
                      {item.notes?.length || 0}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenTheatre(item)}
                          className="p-1.5 rounded text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          title="Play"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedia(item.id)}
                          className="p-1.5 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors border ${
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
          : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
      }`}
    >
      {label}
    </button>
  );
}
