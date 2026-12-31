import React, { useEffect, useState } from 'react';
import {
  X,
  Clock,
  Plus,
  Trash2,
  CheckSquare,
  FilePlus2,
  Tag,
  FolderOpen,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { MediaItem, MediaStatus, PageMeta, WorkspaceSettings } from '../types';
import { api } from '../lib/api';
import {
  MEDIA_STATUS_META,
  MEDIA_STATUS_ORDER,
  formatTimestamp,
  makeId,
} from '../lib/platforms';
import { MediaPlayerCard } from './MediaPlayerCard';
import { RichPostText } from './RichPostText';

interface TheatreModalProps {
  item: MediaItem;
  pages: PageMeta[];
  settings: WorkspaceSettings;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<MediaItem>) => Promise<void> | void;
  onRefresh: (item: MediaItem) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onCreateTaskFromMedia: (item: MediaItem) => Promise<void> | void;
  onInsertIntoPage: (item: MediaItem, pageId: string) => Promise<void> | void;
}

export function TheatreModal({
  item,
  pages,
  settings,
  onClose,
  onUpdate,
  onRefresh,
  onDelete,
  onCreateTaskFromMedia,
  onInsertIntoPage,
}: TheatreModalProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ sec: number; nonce: number } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [pinTimestamp, setPinTimestamp] = useState(true);
  const [tagDraft, setTagDraft] = useState('');
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [targetPageId, setTargetPageId] = useState(pages[0]?.id || '');
  const [insertedToast, setInsertedToast] = useState(false);
  const [genChaptersBusy, setGenChaptersBusy] = useState(false);
  const [chaptersMsg, setChaptersMsg] = useState('');

  const handleAutoChapters = async () => {
    if (genChaptersBusy) return;
    setGenChaptersBusy(true);
    setChaptersMsg('');
    try {
      const res = await api.generateVideoChapters({ item });
      const existing = item.notes || [];
      const seen = new Set(existing.map((n) => `${n.timestampSec ?? ''}:${n.text.toLowerCase()}`));
      const added = res.chapters
        .filter((c) => !seen.has(`${c.timestampSec}:${c.text.toLowerCase()}`))
        .map((c) => ({
          id: makeId('note'),
          timestampSec: c.timestampSec,
          text: c.text,
          createdAt: new Date().toISOString(),
        }));
      if (added.length) {
        const merged = [...existing, ...added].sort((a, b) => {
          if (a.timestampSec == null && b.timestampSec == null) return 0;
          if (a.timestampSec == null) return 1;
          if (b.timestampSec == null) return -1;
          return a.timestampSec - b.timestampSec;
        });
        await onUpdate(item.id, { notes: merged });
        setChaptersMsg(`Added ${added.length} ${res.source === 'description' ? 'parsed' : res.source === 'ai' ? 'AI' : 'auto'} chapters`);
      } else {
        setChaptersMsg('Chapters already up to date');
      }
      setTimeout(() => setChaptersMsg(''), 2600);
    } catch (err) {
      setChaptersMsg(err instanceof Error ? err.message : 'Failed to build chapters');
    } finally {
      setGenChaptersBusy(false);
    }
  };

  useEffect(() => {
    setTitleDraft(item.title);
  }, [item.id, item.title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = noteText.trim();
    if (!text) return;
    const canPin = Boolean(
      item.videoUrl || item.platform === 'youtube' || item.platform === 'vimeo' || item.platform === 'loom'
    );
    const newNote = {
      id: makeId('note'),
      timestampSec: pinTimestamp && (item.videoUrl || (canPin && currentTime > 0)) ? Math.floor(currentTime) : null,
      text,
      createdAt: new Date().toISOString(),
    };
    const nextNotes = [...(item.notes || []), newNote].sort((a, b) => {
      if (a.timestampSec == null && b.timestampSec == null) return 0;
      if (a.timestampSec == null) return 1;
      if (b.timestampSec == null) return -1;
      return a.timestampSec - b.timestampSec;
    });
    setNoteText('');
    await onUpdate(item.id, { notes: nextNotes });
  };

  const removeNote = async (noteId: string) => {
    const nextNotes = (item.notes || []).filter((n) => n.id !== noteId);
    await onUpdate(item.id, { notes: nextNotes });
  };

  const addTag = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const t = tagDraft.trim().toLowerCase().replace(/^#/, '');
    if (!t || item.tags.includes(t)) {
      setTagDraft('');
      return;
    }
    setTagDraft('');
    await onUpdate(item.id, { tags: [...item.tags, t] });
  };

  const removeTag = async (tag: string) => {
    await onUpdate(item.id, { tags: item.tags.filter((t) => t !== tag) });
  };

  const handleInsert = async () => {
    if (!targetPageId) return;
    await onInsertIntoPage(item, targetPageId);
    setInsertedToast(true);
    setTimeout(() => setInsertedToast(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1220px] max-h-[92vh] rounded-2xl surface-elevated overflow-hidden flex flex-col lg:flex-row">
        {/* Left: Player */}
        <div className="flex-1 min-w-0 p-4 overflow-y-auto bg-[var(--bg-canvas)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (titleDraft.trim() && titleDraft !== item.title) {
                  onUpdate(item.id, { title: titleDraft.trim() });
                }
              }}
              className="flex-1 bg-transparent border-0 text-[16px] font-semibold text-[var(--ink)] outline-none focus:bg-[var(--bg-hover)] rounded px-1.5 py-1"
              placeholder="Clip title..."
            />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <MediaPlayerCard
            item={item}
            settings={settings}
            theatre
            seekRequest={seekRequest}
            onTimeUpdate={setCurrentTime}
            onRefresh={onRefresh}
            onToggleFavorite={(it) => onUpdate(it.id, { isFavorite: !it.isFavorite })}
            onModeChange={(it, mode) => onUpdate(it.id, { resolverMode: mode })}
          />

          {/* Quick Actions bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onCreateTaskFromMedia(item)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium btn-primary cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Turn into Task
            </button>

            {pages.length > 0 ? (
              <div className="inline-flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-1 pl-2">
                <select
                  value={targetPageId}
                  onChange={(e) => setTargetPageId(e.target.value)}
                  className="bg-transparent text-[12px] text-[var(--ink)] outline-none max-w-[160px]"
                >
                  {pages.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[var(--bg-elevated)]">
                      {p.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleInsert}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-medium bg-[var(--bg-active)] text-[var(--ink)] hover:bg-[var(--border-strong)] cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  {insertedToast ? 'Inserted!' : 'Insert'}
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={async () => {
                await onDelete(item.id);
                onClose();
              }}
              className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Right: Metadata & Timestamp Notes */}
        <div className="w-full lg:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] flex flex-col max-h-[45vh] lg:max-h-[92vh]">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--ink)]">
              Details & Timestamp Notes
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={genChaptersBusy}
                onClick={handleAutoChapters}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-medium border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 cursor-pointer disabled:opacity-50"
                title="Parse description timestamps or auto-generate AI chapters"
              >
                {genChaptersBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                Chapters
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md btn-ghost cursor-pointer hidden lg:inline-flex"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {chaptersMsg ? (
            <div className="px-4 py-1.5 bg-[var(--accent-soft)]/50 text-[11px] text-[var(--accent)] font-medium border-b border-[var(--border-subtle)]">
              {chaptersMsg}
            </div>
          ) : null}

          <div className="p-4 flex flex-col gap-3 border-b border-[var(--border-subtle)]">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--ink-muted)] uppercase tracking-wider font-medium">
                  Status
                </span>
                <select
                  value={item.status}
                  onChange={(e) => onUpdate(item.id, { status: e.target.value as MediaStatus })}
                  className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px]"
                >
                  {MEDIA_STATUS_ORDER.map((s) => (
                    <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                      {MEDIA_STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--ink-muted)] uppercase tracking-wider font-medium flex items-center gap-1">
                  <FolderOpen className="w-3 h-3" /> Collection
                </span>
                <input
                  type="text"
                  defaultValue={item.collection}
                  key={item.id + '-col'}
                  onBlur={(e) => {
                    const val = e.target.value.trim() || 'General';
                    if (val !== item.collection) onUpdate(item.id, { collection: val });
                  }}
                  className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px]"
                  placeholder="General"
                />
              </label>
            </div>

            <div>
              <span className="text-[11px] text-[var(--ink-muted)] uppercase tracking-wider font-medium flex items-center gap-1 mb-1.5">
                <Tag className="w-3 h-3" /> Tags
              </span>
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-[var(--accent-soft)] text-[var(--accent)]"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="hover:text-[var(--ink)] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={addTag}
                placeholder="Type tag & press Enter…"
                className="w-full input-field rounded-lg px-2.5 py-1 text-[12px]"
              />
            </div>
          </div>

          {/* Notes list */}
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
            {(item.notes || []).length === 0 ? (
              <div className="text-[12.5px] text-[var(--ink-muted)] py-6 text-center">
                No notes yet. Jot down insights or pin a timestamp while watching.
              </div>
            ) : (
              item.notes.map((n) => (
                <div
                  key={n.id}
                  className="group p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-start gap-2"
                >
                  {n.timestampSec != null ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSeekRequest({ sec: n.timestampSec!, nonce: Date.now() })
                      }
                      className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono-ui text-[11px] tabular-nums shrink-0 hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer"
                      title="Jump to this timestamp"
                    >
                      {formatTimestamp(n.timestampSec)}
                    </button>
                  ) : null}
                  <p className="text-[12.5px] text-[var(--ink)] m-0 flex-1 leading-snug whitespace-pre-wrap">
                    <RichPostText
                      text={n.text}
                      platform={item.platform}
                      allowMarkdown
                      onTimestampClick={(sec) => setSeekRequest({ sec, nonce: Date.now() })}
                    />
                  </p>
                  <button
                    type="button"
                    onClick={() => removeNote(n.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Add Note form */}
          <form
            onSubmit={addNote}
            className="p-3 border-t border-[var(--border-subtle)] flex flex-col gap-2 bg-[var(--bg-surface)]"
          >
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  addNote(e);
                }
              }}
              placeholder="Write a note — type 01:42 to link a timestamp (Ctrl+Enter)"
              rows={2}
              className="w-full input-field rounded-lg px-2.5 py-2 text-[12.5px] resize-none"
            />
            <div className="flex items-center justify-between">
              {item.videoUrl ? (
                <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pinTimestamp}
                    onChange={(e) => setPinTimestamp(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <Clock className="w-3 h-3" />
                  <span className="font-mono-ui tabular-nums">
                    Pin {formatTimestamp(currentTime)}
                  </span>
                </label>
              ) : (
                <span className="text-[11px] text-[var(--ink-muted)]">Note attached to post</span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[12px] btn-primary cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
