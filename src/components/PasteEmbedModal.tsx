import React, { useEffect, useRef, useState } from 'react';
import { X, Link2, Upload, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import type { MediaItem, MediaStatus, PageMeta } from '../types';
import { MEDIA_STATUS_META, MEDIA_STATUS_ORDER, normalizeUrl } from '../lib/platforms';

interface PasteEmbedModalProps {
  open: boolean;
  pages: PageMeta[];
  defaultPageId?: string | null;
  onClose: () => void;
  onSaved: (item: MediaItem, insertIntoPageId?: string | null) => void;
  resolveAndSave: (payload: {
    url: string;
    collection?: string;
    status?: MediaStatus;
    tags?: string[];
    pageId?: string | null;
  }) => Promise<MediaItem>;
  uploadFile: (file: File, opts?: { title?: string; collection?: string; pageId?: string | null }) => Promise<MediaItem>;
}

export function PasteEmbedModal({
  open,
  pages,
  defaultPageId = null,
  onClose,
  onSaved,
  resolveAndSave,
  uploadFile,
}: PasteEmbedModalProps) {
  const [tab, setTab] = useState<'url' | 'upload'>('url');
  const [url, setUrl] = useState('');
  const [collection, setCollection] = useState('General');
  const [status, setStatus] = useState<MediaStatus>('inbox');
  const [tagsRaw, setTagsRaw] = useState('');
  const [insertPageId, setInsertPageId] = useState<string>(defaultPageId || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setInsertPageId(defaultPageId || '');
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [open, defaultPageId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean);
      const saved = await resolveAndSave({
        url: normalizeUrl(cleaned),
        collection: collection.trim() || 'General',
        status,
        tags,
        pageId: insertPageId || null,
      });
      setUrl('');
      setTagsRaw('');
      onSaved(saved, insertPageId || null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve URL');
    } finally {
      setLoading(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setLoading(true);
    setError('');
    try {
      const file = files[0];
      const saved = await uploadFile(file, {
        title: file.name.replace(/\.[^.]+$/, ''),
        collection: collection.trim() || 'Uploads',
        pageId: insertPageId || null,
      });
      onSaved(saved, insertPageId || null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[540px] rounded-2xl surface-elevated overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold m-0 text-[var(--ink)]">
              Paste Post or Video
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg btn-ghost cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-1 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab('url')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium border-b-2 -mb-px cursor-pointer transition-colors ${
              tab === 'url'
                ? 'border-[var(--accent)] text-[var(--ink)]'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Paste Link
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium border-b-2 -mb-px cursor-pointer transition-colors ${
              tab === 'upload'
                ? 'border-[var(--accent)] text-[var(--ink)]'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Video
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {tab === 'url' ? (
            <form onSubmit={submitUrl} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  X.com, YouTube, TikTok, Instagram, Reddit, Bluesky, Vimeo, Loom, MP4, or Web URL
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://x.com/username/status/..."
                  className="input-field rounded-xl px-3.5 py-2.5 text-[13.5px] w-full"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {['X.com Video', 'YouTube', 'TikTok', 'IG Reels', 'Reddit', 'Bluesky', 'Direct MP4'].map(
                    (lbl) => (
                      <span
                        key={lbl}
                        className="text-[10.5px] px-2 py-0.5 rounded-full bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-muted)]"
                      >
                        {lbl}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-[var(--ink-muted)]">Collection</span>
                  <input
                    type="text"
                    value={collection}
                    onChange={(e) => setCollection(e.target.value)}
                    placeholder="General"
                    className="input-field rounded-lg px-3 py-1.5 text-[12.5px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-[var(--ink-muted)]">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MediaStatus)}
                    className="input-field rounded-lg px-3 py-1.5 text-[12.5px]"
                  >
                    {MEDIA_STATUS_ORDER.map((s) => (
                      <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                        {MEDIA_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-[var(--ink-muted)]">Tags (comma separated)</span>
                  <input
                    type="text"
                    value={tagsRaw}
                    onChange={(e) => setTagsRaw(e.target.value)}
                    placeholder="design, launch, ai"
                    className="input-field rounded-lg px-3 py-1.5 text-[12.5px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-[var(--ink-muted)]">Also insert into page</span>
                  <select
                    value={insertPageId}
                    onChange={(e) => setInsertPageId(e.target.value)}
                    className="input-field rounded-lg px-3 py-1.5 text-[12.5px]"
                  >
                    <option value="" className="bg-[var(--bg-elevated)]">Vault only</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[var(--bg-elevated)]">
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {error ? (
                <div className="flex items-center gap-2 text-[12.5px] text-[var(--danger)] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-[13px] btn-ghost cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !url.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] btn-primary cursor-pointer disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {loading ? 'Fetching playable stream…' : 'Save & Play Inline'}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFiles(e.dataTransfer.files);
                }}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--bg-input)]'
                }`}
              >
                {loading ? (
                  <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)]" />
                ) : (
                  <Upload className="w-7 h-7 text-[var(--ink-secondary)]" />
                )}
                <div className="text-[13.5px] font-medium text-[var(--ink)]">
                  {loading ? 'Uploading to local vault…' : 'Drop a video, audio, or image here'}
                </div>
                <div className="text-[12px] text-[var(--ink-muted)]">
                  MP4, WebM, MOV, MP3, PNG, JPG — stored locally (up to 300MB)
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/*,audio/*,image/*"
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </div>
              {error ? (
                <div className="flex items-center gap-2 text-[12.5px] text-[var(--danger)] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
