import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  X,
  CheckCircle2,
  Circle,
  Trash2,
  Send,
  CornerDownRight,
  Crosshair,
  ExternalLink,
  Loader2,
  Link2,
} from 'lucide-react';
import type { MediaItem, PageBlock, PageComment } from '../types';
import { api } from '../lib/api';
import { makeId } from '../lib/platforms';
import { RichPostText, extractUrls } from './RichPostText';

interface CommentsPaneProps {
  open: boolean;
  comments: PageComment[];
  blocks: PageBlock[];
  activeBlockId: string | null;
  focusedCommentId?: string | null;
  initialDraft?: string;
  onClearInitialDraft?: () => void;
  onClearActiveBlock: () => void;
  onJumpToBlock: (blockId: string) => void;
  onClose: () => void;
  onCreate: (payload: { blockId: string | null; content: string }) => Promise<void>;
  onUpdate: (commentId: string, patch: Partial<PageComment>) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
}

export function CommentsPane({
  open,
  comments,
  blocks,
  activeBlockId,
  focusedCommentId,
  initialDraft,
  onClearInitialDraft,
  onClearActiveBlock,
  onJumpToBlock,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CommentsPaneProps) {
  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [busy, setBusy] = useState(false);
  const [paneWidth, setPaneWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('ontorage:comments-width-v1'));
      return saved >= 290 && saved <= 700 ? saved : 390;
    } catch {
      return 390;
    }
  });

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = paneWidth;
    let latestW = startW;
    const onMove = (ev: PointerEvent) => {
      latestW = Math.max(290, Math.min(Math.min(720, window.innerWidth - 100), startW + (startX - ev.clientX)));
      setPaneWidth(latestW);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try {
        localStorage.setItem('ontorage:comments-width-v1', String(latestW));
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  useEffect(() => {
    if (initialDraft) {
      setDraft(initialDraft);
      onClearInitialDraft?.();
    }
  }, [initialDraft, onClearInitialDraft]);

  useEffect(() => {
    if (!open || !focusedCommentId) return;
    const target = comments.find((c) => c.id === focusedCommentId);
    if (target?.resolved && filter === 'open') setFilter('all');
    setTimeout(() => {
      document.getElementById(`comment-card-${focusedCommentId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, focusedCommentId]);

  if (!open) return null;

  const activeBlock = activeBlockId ? blocks.find((b) => b.id === activeBlockId) : null;

  const visible = comments.filter((c) => {
    if (filter === 'open' && c.resolved) return false;
    if (filter === 'resolved' && !c.resolved) return false;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      await onCreate({ blockId: activeBlockId || null, content });
      setDraft('');
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (comment: PageComment) => {
    const content = replyDraft.trim();
    if (!content) return;
    const nextReplies = [
      ...(comment.replies || []),
      {
        id: makeId('rep'),
        author: 'You',
        content,
        createdAt: new Date().toISOString(),
      },
    ];
    await onUpdate(comment.id, { replies: nextReplies });
    setReplyDraft('');
    setReplyTarget(null);
  };

  return (
    <aside
      style={{ width: `min(96vw, ${paneWidth}px)` }}
      className="print-hide fixed top-0 right-0 bottom-0 z-50 bg-[var(--bg-sidebar)] border-l border-[var(--border-strong)] shadow-[var(--shadow-lg)] flex flex-col animate-in"
    >
      {/* Left drag-resize handle */}
      <div
        onPointerDown={startResize}
        title="Drag to resize comments panel"
        className="absolute top-0 -left-1 bottom-0 w-2 cursor-col-resize z-30 group/res flex items-center justify-center"
      >
        <span className="w-[2px] h-full bg-transparent group-hover/res:bg-[var(--accent)]/70 transition-colors" />
      </div>
      <div className="h-[52px] px-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-[13.5px] font-semibold text-[var(--ink)]">Notes & Comments</span>
          <span className="text-[10.5px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--ink-muted)] tabular-nums">
            {comments.filter((c) => !c.resolved).length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Filter tabs */}
      <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1 shrink-0">
        {(['open', 'resolved', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-2.5 py-1 rounded-md text-[11.5px] capitalize cursor-pointer ${
              filter === tab
                ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Threads */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {visible.length === 0 ? (
          <div className="text-center py-12 px-4 text-[12.5px] text-[var(--ink-muted)]">
            No {filter === 'all' ? '' : `${filter} `}comments yet. Select text in any block and click Comment, paste links for inline playback, or leave a note below.
          </div>
        ) : (
          visible.map((c) => {
            const targetBlock = c.blockId ? blocks.find((b) => b.id === c.blockId) : null;
            const urls = extractUrls(c.content);
            return (
              <div
                key={c.id}
                id={`comment-card-${c.id}`}
                className={`rounded-xl border p-3 flex flex-col gap-2 transition-all ${
                  focusedCommentId === c.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 ring-2 ring-[var(--accent)]/35'
                    : activeBlockId && c.blockId === activeBlockId
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)]/30'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-semibold text-[var(--ink)]">{c.author || 'You'}</span>
                      <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                        {new Date(c.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {c.blockId ? (
                      <button
                        type="button"
                        onClick={() => onJumpToBlock(c.blockId!)}
                        className="inline-flex items-center gap-1 text-[10.5px] text-[var(--accent)] hover:underline mt-0.5 cursor-pointer max-w-full"
                      >
                        <Crosshair className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {targetBlock
                            ? (targetBlock.content || targetBlock.type).slice(0, 32)
                            : 'Block removed'}
                        </span>
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono-ui text-[var(--ink-muted)]">Page note</span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      title={c.resolved ? 'Reopen note' : 'Mark resolved'}
                      onClick={() => onUpdate(c.id, { resolved: !c.resolved })}
                      className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--success)] cursor-pointer"
                    >
                      {c.resolved ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete comment"
                      onClick={() => onDelete(c.id)}
                      className="p-1 rounded hover:bg-red-500/10 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-[13px] text-[var(--ink)] leading-relaxed whitespace-pre-wrap break-words">
                  <RichPostText text={c.content} allowMarkdown />
                </div>

                {/* Inline Video / Image / Social / Audio Previews for Links */}
                {urls.length > 0 ? (
                  <div className="flex flex-col gap-1.5 mt-0.5">
                    {urls.slice(0, 3).map((u) => (
                      <InlineCommentAsset key={u} url={u} />
                    ))}
                  </div>
                ) : null}

                {/* Replies */}
                {c.replies && c.replies.length > 0 ? (
                  <div className="pl-3 border-l-2 border-[var(--border-subtle)] flex flex-col gap-1.5 mt-1">
                    {c.replies.map((r) => {
                      const replyUrls = extractUrls(r.content);
                      return (
                        <div key={r.id} className="text-[12px] flex flex-col gap-1">
                          <div>
                            <span className="font-medium text-[var(--ink-secondary)]">{r.author}: </span>
                            <span className="text-[var(--ink)] whitespace-pre-wrap">
                              <RichPostText text={r.content} allowMarkdown />
                            </span>
                          </div>
                          {replyUrls.slice(0, 2).map((u) => (
                            <InlineCommentAsset key={u} url={u} />
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {replyTarget === c.id ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      autoFocus
                      type="text"
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleReply(c);
                        if (e.key === 'Escape') setReplyTarget(null);
                      }}
                      placeholder="Write a reply or paste a link…"
                      className="flex-1 input-field rounded-lg px-2.5 py-1 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(c)}
                      className="px-2 py-1 rounded-lg btn-primary text-[11px] cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(c.id);
                      setReplyDraft('');
                    }}
                    className="self-start inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] cursor-pointer"
                  >
                    <CornerDownRight className="w-3 h-3" /> Reply
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2 shrink-0"
      >
        {activeBlock ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[var(--accent-soft)] text-[11px] text-[var(--accent)]">
            <span className="truncate">
              Attaching to: {(activeBlock.content || activeBlock.type).slice(0, 34)}
            </span>
            <button
              type="button"
              onClick={onClearActiveBlock}
              className="hover:opacity-75 cursor-pointer"
            >
              ×
            </button>
          </div>
        ) : null}
        <div className="text-[10.5px] text-[var(--ink-muted)] flex items-center gap-1">
          <Link2 className="w-3 h-3" /> Paste any video, image, YouTube, or X.com link for an inline player
        </div>
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder={activeBlock ? 'Leave a note or link on this block…' : 'Leave a note or link on this page…'}
            className="flex-1 input-field rounded-xl px-3 py-2 text-[12.5px] resize-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || busy}
            className="p-2.5 rounded-xl btn-primary cursor-pointer disabled:opacity-45 shrink-0"
            title="Post note (Ctrl+Enter)"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}

const resolvedCache = new Map<string, Partial<MediaItem> | null>();

function InlineCommentAsset({ url }: { url: string }) {
  const isImage = /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(url);
  const isVideo = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(url);
  const isAudio = /\.(mp3|wav|m4a|ogg)(\?.*)?$/i.test(url);
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  const isSocial = /https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|reddit\.com|vimeo\.com|loom\.com|tiktok\.com|instagram\.com)/i.test(url);

  const [resolved, setResolved] = useState<Partial<MediaItem> | null>(
    resolvedCache.has(url) ? resolvedCache.get(url) || null : null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSocial || isImage || isVideo || isAudio || ytMatch) return;
    if (resolvedCache.has(url)) {
      setResolved(resolvedCache.get(url) || null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch('/api/resolve-embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, save: false }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        const item = json?.resolved || null;
        resolvedCache.set(url, item);
        setResolved(item);
      })
      .catch(() => {
        if (!cancelled) resolvedCache.set(url, null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [url, isSocial, isImage, isVideo, isAudio, ytMatch]);

  // Also ensure unused `api` lint doesn't fire if needed
  void api;

  if (isImage) {
    return (
      <div className="rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-black/20">
        <img src={url} alt="" className="w-full max-h-[200px] object-contain block" loading="lazy" />
      </div>
    );
  }
  if (isVideo) {
    return (
      <video src={url} controls preload="metadata" className="w-full rounded-lg border border-[var(--border-subtle)] bg-black max-h-[210px]" />
    );
  }
  if (isAudio) {
    return <audio src={url} controls preload="metadata" className="w-full" />;
  }
  if (ytMatch) {
    return (
      <iframe
        title="YouTube preview"
        src={`https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full aspect-video rounded-lg border border-[var(--border-subtle)] bg-black"
      />
    );
  }
  if (loading) {
    return (
      <div className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
        <Loader2 className="w-3 h-3 animate-spin" /> Loading preview…
      </div>
    );
  }
  if (resolved) {
    if (resolved.videoUrl) {
      const videoSrc = resolved.meta?.proxyVideoUrl || resolved.videoUrl;
      return (
        <div className="rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-black">
          <video src={videoSrc} poster={resolved.thumbnailUrl || undefined} controls preload="metadata" className="w-full max-h-[220px]" />
          {resolved.title ? (
            <div className="px-2 py-1 text-[10.5px] text-[var(--ink-secondary)] bg-[var(--bg-input)] truncate">
              {resolved.title}
            </div>
          ) : null}
        </div>
      );
    }
    if (resolved.embedUrl && /vimeo|loom/i.test(url)) {
      return (
        <iframe
          title={resolved.title || 'Embed'}
          src={resolved.embedUrl}
          allowFullScreen
          className="w-full aspect-video rounded-lg border border-[var(--border-subtle)]"
        />
      );
    }
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2.5 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--accent)]/50 no-underline"
      >
        {resolved.thumbnailUrl ? (
          <img src={resolved.thumbnailUrl} alt="" className="w-12 h-12 rounded object-cover shrink-0" />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="text-[11.5px] font-medium text-[var(--ink)] truncate">
            {resolved.title || url}
          </div>
          {resolved.textContent ? (
            <div className="text-[10.5px] text-[var(--ink-muted)] line-clamp-1">{resolved.textContent}</div>
          ) : null}
        </div>
        <ExternalLink className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
      </a>
    );
  }
  return null;
}
