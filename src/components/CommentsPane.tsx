import React, { useState } from 'react';
import {
  MessageSquare,
  X,
  CheckCircle2,
  Circle,
  Trash2,
  Send,
  CornerDownRight,
  Crosshair,
} from 'lucide-react';
import type { PageBlock, PageComment } from '../types';
import { makeId } from '../lib/platforms';

interface CommentsPaneProps {
  open: boolean;
  comments: PageComment[];
  blocks: PageBlock[];
  activeBlockId: string | null;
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
    <aside className="print-hide fixed top-0 right-0 bottom-0 z-50 w-full max-w-[360px] bg-[var(--bg-sidebar)] border-l border-[var(--border-strong)] shadow-[var(--shadow-lg)] flex flex-col animate-in">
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
            No {filter === 'all' ? '' : `${filter} `}comments yet. Hover any block and click the comment icon, or write a page note below.
          </div>
        ) : (
          visible.map((c) => {
            const targetBlock = c.blockId ? blocks.find((b) => b.id === c.blockId) : null;
            return (
              <div
                key={c.id}
                className={`rounded-xl border p-3 flex flex-col gap-2 ${
                  activeBlockId && c.blockId === activeBlockId
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)]/35'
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
                  {c.content}
                </div>

                {/* Replies */}
                {c.replies && c.replies.length > 0 ? (
                  <div className="pl-3 border-l-2 border-[var(--border-subtle)] flex flex-col gap-1.5 mt-1">
                    {c.replies.map((r) => (
                      <div key={r.id} className="text-[12px]">
                        <span className="font-medium text-[var(--ink-secondary)]">{r.author}: </span>
                        <span className="text-[var(--ink)] whitespace-pre-wrap">{r.content}</span>
                      </div>
                    ))}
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
                      placeholder="Write a reply…"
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
            placeholder={activeBlock ? 'Leave a note on this block…' : 'Leave a note on this page…'}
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
