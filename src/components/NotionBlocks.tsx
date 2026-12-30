import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Rows3,
  Columns2,
  Link2,
  Globe,
  Loader2,
  Upload,
  FileText,
  ListTree,
  ArrowUpRight,
  Copy,
  Check,
  Table2,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import type { PageBlock, PageMeta } from '../types';
import { api } from '../lib/api';
import { beautifyTableToHtml } from '../lib/beautifyTable';
import { looksLikeUrl, normalizeUrl } from '../lib/platforms';
import { RichPostText, hasRichSyntaxOrLink } from './RichPostText';
import { PageIcon } from './Icons';

/* =========================
 * 1. NOTION TABLE BLOCK
 * ========================= */
export function TableBlockEditor({
  block,
  onUpdate,
  onRemove,
  onVisualize,
}: {
  block: PageBlock;
  onUpdate: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
  onVisualize?: (contextText: string) => void;
}) {
  const rows: string[][] =
    Array.isArray(block.props.rows) && block.props.rows.length > 0
      ? block.props.rows
      : [
          ['Column 1', 'Column 2', 'Column 3'],
          ['', '', ''],
          ['', '', ''],
        ];
  const hasHeader = block.props.hasHeader !== false;
  const colCount = rows[0]?.length || 3;
  const [editingCell, setEditingCell] = useState<[number, number] | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const updateRows = (nextRows: string[][]) => {
    onUpdate({ props: { ...block.props, rows: nextRows } });
  };

  const setCell = (r: number, c: number, val: string) => {
    const next = rows.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row
    );
    updateRows(next);
  };

  const addRow = () => {
    const next = [...rows, Array.from({ length: colCount }, () => '')];
    updateRows(next);
    setTimeout(() => {
      setEditingCell([next.length - 1, 0]);
      inputRefs.current[`${next.length - 1}-0`]?.focus();
    }, 20);
  };

  const removeRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    updateRows(rows.filter((_, i) => i !== rIdx));
  };

  const addCol = () => {
    updateRows(rows.map((row, ri) => [...row, ri === 0 && hasHeader ? `Col ${colCount + 1}` : '']));
  };

  const removeCol = (cIdx: number) => {
    if (colCount <= 1) return;
    updateRows(rows.map((row) => row.filter((_, i) => i !== cIdx)));
  };

  const focusCell = (r: number, c: number) => {
    setEditingCell([r, c]);
    setTimeout(() => inputRefs.current[`${r}-${c}`]?.focus(), 10);
  };

  const handlePasteTsv = (
    e: React.ClipboardEvent<HTMLInputElement>,
    startR: number,
    startC: number
  ) => {
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw.includes('\t') && !raw.includes('\n')) return;
    e.preventDefault();
    const pastedRows = raw
      .replace(/\r/g, '')
      .split('\n')
      .filter((line) => line.length > 0)
      .map((line) => line.split('\t'));
    if (!pastedRows.length) return;
    const maxCols = Math.max(colCount, ...pastedRows.map((pr) => startC + pr.length));
    const maxRows = Math.max(rows.length, startR + pastedRows.length);
    const next = Array.from({ length: maxRows }, (_, r) =>
      Array.from({ length: maxCols }, (_, c) => {
        const pr = r - startR;
        const pc = c - startC;
        if (pr >= 0 && pr < pastedRows.length && pc >= 0 && pc < pastedRows[pr].length) {
          return pastedRows[pr][pc];
        }
        return rows[r]?.[c] ?? '';
      })
    );
    updateRows(next);
  };

  return (
    <div className="my-3 group/tbl flex flex-col gap-1.5">
      {/* Subtle table controls */}
      <div className="flex items-center justify-between gap-2 px-0.5 opacity-80 group-hover/tbl:opacity-100 transition-opacity">
        <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
          <Table2 className="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={() => onUpdate({ props: { ...block.props, hasHeader: !hasHeader } })}
            className={`px-2 py-0.5 rounded border cursor-pointer ${
              hasHeader
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
            }`}
          >
            Header row
          </button>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <Rows3 className="w-3 h-3" /> + Row
          </button>
          <button
            type="button"
            onClick={addCol}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <Columns2 className="w-3 h-3" /> + Col
          </button>
          {onVisualize ? (
            <button
              type="button"
              onClick={() => {
                const csv = rows.map((r) => r.join(' | ')).join('\n');
                onVisualize(`Create a visual chart from this table:\n${csv}`);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 cursor-pointer"
              title="Ask Ont Ai to create a chart or diagram from this table"
            >
              <BarChart3 className="w-3 h-3" /> Create Visuals
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              const isLight = ['light', 'paper'].includes(document.documentElement.getAttribute('data-theme') || '');
              const html = beautifyTableToHtml(rows, hasHeader, isLight);
              onUpdate({
                type: 'html',
                content: html,
                props: { ...block.props, htmlMode: 'preview', htmlHeight: rows.length > 6 ? 'tall' : 'medium' },
              });
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
            title="Beautify this table with crisp headers, status pills, zebra striping & right-aligned numbers"
          >
            <Sparkles className="w-3 h-3 text-[var(--accent)]" /> Beautify
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
          title="Delete table"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {/* Scrollable grid */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
        <table className="w-full border-collapse text-[13.5px]">
          <tbody>
            {rows.map((row, ri) => {
              const isHeader = hasHeader && ri === 0;
              return (
                <tr
                  key={ri}
                  className={`group/row border-b last:border-b-0 border-[var(--border-subtle)] ${
                    isHeader ? 'bg-[var(--bg-surface)]' : ''
                  }`}
                >
                  {row.map((cell, ci) => {
                    const isFocused = editingCell?.[0] === ri && editingCell?.[1] === ci;
                    const showRich = !isFocused && cell && hasRichSyntaxOrLink(cell);
                    return (
                      <td
                        key={ci}
                        className="relative border-r last:border-r-0 border-[var(--border-subtle)] min-w-[130px] align-top group/cell"
                        onClick={() => focusCell(ri, ci)}
                      >
                        {isHeader && colCount > 1 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeCol(ci);
                            }}
                            className="opacity-0 group-hover/cell:opacity-100 absolute right-1 top-1 p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer z-10"
                            title="Remove column"
                          >
                            ×
                          </button>
                        ) : null}

                        {showRich ? (
                          <div
                            className={`px-3 py-2 min-h-[36px] cursor-text whitespace-pre-wrap break-words ${
                              isHeader ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink)]'
                            }`}
                          >
                            <RichPostText text={cell} allowMarkdown />
                          </div>
                        ) : (
                          <input
                            ref={(el) => {
                              inputRefs.current[`${ri}-${ci}`] = el;
                            }}
                            type="text"
                            value={cell}
                            onFocus={() => setEditingCell([ri, ci])}
                            onBlur={() =>
                              setEditingCell((prev) =>
                                prev && prev[0] === ri && prev[1] === ci ? null : prev
                              )
                            }
                            onChange={(e) => setCell(ri, ci, e.target.value)}
                            onPaste={(e) => handlePasteTsv(e, ri, ci)}
                            onKeyDown={(e) => {
                              if (e.key === 'Tab') {
                                e.preventDefault();
                                if (e.shiftKey) {
                                  if (ci > 0) focusCell(ri, ci - 1);
                                  else if (ri > 0) focusCell(ri - 1, colCount - 1);
                                } else {
                                  if (ci < colCount - 1) focusCell(ri, ci + 1);
                                  else if (ri < rows.length - 1) focusCell(ri + 1, 0);
                                  else {
                                    const next = [...rows, Array.from({ length: colCount }, () => '')];
                                    updateRows(next);
                                    focusCell(next.length - 1, 0);
                                  }
                                }
                              } else if (e.key === 'Enter') {
                                e.preventDefault();
                                if (ri < rows.length - 1) focusCell(ri + 1, ci);
                                else {
                                  const next = [...rows, Array.from({ length: colCount }, () => '')];
                                  updateRows(next);
                                  focusCell(next.length - 1, ci);
                                }
                              }
                            }}
                            placeholder={isHeader ? `Column ${ci + 1}` : ''}
                            className={`w-full px-3 py-2 bg-transparent border-0 outline-none text-[13.5px] placeholder:text-[var(--ink-muted)] ${
                              isHeader ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink)]'
                            }`}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className="w-[28px] text-center align-middle bg-[var(--bg-surface)]/40 border-l border-[var(--border-subtle)]">
                    {rows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeRow(ri)}
                        className="opacity-0 group-hover/row:opacity-100 p-1 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer text-[12px]"
                        title="Delete row"
                      >
                        ×
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Quick bottom + Row button */}
      <button
        type="button"
        onClick={addRow}
        className="w-full py-1 rounded-lg text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1 cursor-pointer opacity-70 hover:opacity-100"
      >
        <Plus className="w-3 h-3" /> New row
      </button>
    </div>
  );
}

/* =========================
 * 2. MULTI-COLUMN LAYOUT BLOCK
 * ========================= */
export function ColumnsBlockEditor({
  block,
  onUpdate,
  onRemove,
}: {
  block: PageBlock;
  onUpdate: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
}) {
  const cols =
    Array.isArray(block.props.cols) && block.props.cols.length >= 2
      ? block.props.cols
      : [
          { title: 'Left column', text: '' },
          { title: 'Right column', text: '' },
        ];
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  const updateCol = (i: number, patch: { title?: string; text?: string }) => {
    const next = cols.map((c, idx) => (idx === i ? { ...c, ...patch } : c));
    onUpdate({ props: { ...block.props, cols: next } });
  };

  const toggleColCount = () => {
    const next =
      cols.length === 2
        ? [...cols, { title: 'Column 3', text: '' }]
        : cols.slice(0, 2);
    onUpdate({ props: { ...block.props, cols: next } });
  };

  return (
    <div className="my-3 group/cols flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] opacity-75 group-hover/cols:opacity-100">
        <div className="inline-flex items-center gap-1.5">
          <Columns2 className="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={toggleColCount}
            className="px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
          >
            {cols.length === 2 ? 'Switch to 3 columns' : 'Switch to 2 columns'}
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="p-1 rounded hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
          title="Delete columns"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      <div
        className={`grid gap-3 ${
          cols.length === 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {cols.map((col, idx) => {
          const isEditing = editingIdx === idx;
          const showRich = !isEditing && col.text && hasRichSyntaxOrLink(col.text);
          return (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-col gap-1.5"
            >
              <input
                type="text"
                value={col.title || ''}
                onChange={(e) => updateCol(idx, { title: e.target.value })}
                placeholder={`Column ${idx + 1} heading`}
                className="bg-transparent border-0 text-[13.5px] font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
              />
              {showRich ? (
                <div
                  onClick={() => setEditingIdx(idx)}
                  className="text-[13.5px] leading-relaxed text-[var(--ink-secondary)] whitespace-pre-wrap cursor-text min-h-[56px]"
                >
                  <RichPostText text={col.text || ''} allowMarkdown />
                </div>
              ) : (
                <textarea
                  value={col.text || ''}
                  rows={3}
                  onFocus={() => setEditingIdx(idx)}
                  onBlur={() => setEditingIdx(null)}
                  onChange={(e) => updateCol(idx, { text: e.target.value })}
                  placeholder="Write notes, links, or ideas…"
                  className="w-full bg-transparent border-0 text-[13.5px] leading-relaxed text-[var(--ink-secondary)] outline-none resize-y placeholder:text-[var(--ink-muted)] min-h-[56px]"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================
 * 3. TABLE OF CONTENTS BLOCK
 * ========================= */
export function TocBlockView({
  blocks,
  onJumpToBlock,
  onRemove,
}: {
  blocks: PageBlock[];
  onJumpToBlock: (blockId: string) => void;
  onRemove: () => void;
}) {
  const headings = blocks.filter(
    (b) => (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') && b.content.trim()
  );

  return (
    <div className="my-2.5 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] group/toc">
      <div className="flex items-center justify-between mb-2">
        <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          <ListTree className="w-3.5 h-3.5" /> Table of Contents
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="opacity-0 group-hover/toc:opacity-100 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      {headings.length === 0 ? (
        <div className="text-[12.5px] text-[var(--ink-muted)]">
          Add Heading 1, 2, or 3 blocks on this page to build an outline automatically.
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {headings.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onJumpToBlock(h.id)}
              className={`text-left py-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer truncate ${
                h.type === 'h1'
                  ? 'text-[13.5px] font-medium pl-1'
                  : h.type === 'h2'
                  ? 'text-[13px] pl-5'
                  : 'text-[12.5px] pl-9 text-[var(--ink-muted)]'
              }`}
            >
              {h.content}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* =========================
 * 4. WEB BOOKMARK BLOCK
 * ========================= */
export function BookmarkBlockView({
  block,
  onUpdate,
  onRemove,
}: {
  block: PageBlock;
  onUpdate: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
}) {
  const bm = block.props.bookmark;
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const submitBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!looksLikeUrl(trimmed)) {
      setErr('Enter a valid URL (e.g. https://example.com)');
      return;
    }
    setErr('');
    setLoading(true);
    try {
      const normalized = normalizeUrl(trimmed);
      const res = await fetch('/api/resolve-embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalized, save: false }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Could not load link preview');
      const r = json.resolved;
      onUpdate({
        props: {
          ...block.props,
          bookmark: {
            url: r.canonicalUrl || normalized,
            title: r.title || normalized,
            description: r.textContent || '',
            siteName: r.meta?.siteName || r.authorName || new URL(normalized).hostname,
            favicon: r.meta?.favicon || '',
            image: r.thumbnailUrl || '',
          },
        },
      });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create bookmark');
    } finally {
      setLoading(false);
    }
  };

  if (!bm?.url) {
    return (
      <form
        onSubmit={submitBookmark}
        className="my-2 p-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col gap-1.5 max-w-[660px]"
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          <input
            autoFocus
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a website link to create a bookmark card…"
            className="flex-1 bg-transparent border-0 text-[13.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="button"
            onClick={onRemove}
            className="px-2 py-1 rounded text-[12px] btn-ghost cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="inline-flex items-center gap-1 px-3 py-1 rounded text-[12px] btn-primary cursor-pointer disabled:opacity-45"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Save
          </button>
        </div>
        {err ? <div className="text-[12px] text-[var(--danger)] pl-6">{err}</div> : null}
      </form>
    );
  }

  return (
    <div className="my-2.5 group/bm relative max-w-[680px]">
      <a
        href={bm.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-stretch justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] overflow-hidden transition-colors no-underline"
      >
        <div className="p-3.5 min-w-0 flex-1 flex flex-col justify-between gap-1.5">
          <div>
            <div className="text-[14px] font-semibold text-[var(--ink)] line-clamp-1">
              {bm.title || bm.url}
            </div>
            {bm.description ? (
              <p className="text-[12px] text-[var(--ink-secondary)] line-clamp-2 mt-1 m-0">
                {bm.description}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
            {bm.favicon ? (
              <img src={bm.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" />
            ) : (
              <Link2 className="w-3 h-3" />
            )}
            <span className="truncate">{bm.siteName || bm.url}</span>
            <ArrowUpRight className="w-3 h-3 ml-0.5 opacity-60 shrink-0" />
          </div>
        </div>
        {bm.image ? (
          <img
            src={bm.image}
            alt=""
            className="w-36 sm:w-44 h-[104px] object-cover shrink-0 hidden sm:block"
            loading="lazy"
          />
        ) : null}
      </a>
      <button
        type="button"
        onClick={onRemove}
        className="opacity-0 group-hover/bm:opacity-100 absolute top-2 right-2 p-1 rounded-md bg-[var(--bg-canvas)]/85 border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
        title="Remove bookmark"
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );
}

/* =========================
 * 5. INLINE IMAGE BLOCK
 * ========================= */
export function ImageBlockView({
  block,
  onUpdate,
  onRemove,
}: {
  block: PageBlock;
  onUpdate: (patch: Partial<PageBlock>) => void;
  onRemove: () => void;
}) {
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const width = block.props.width || 'wide';
  const maxWidthClass =
    width === 'compact'
      ? 'max-w-[340px]'
      : width === 'medium'
      ? 'max-w-[520px]'
      : width === 'full'
      ? 'max-w-full'
      : 'max-w-[700px]';

  const handleUpload = async (file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('saveToVault', 'false');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (json.url) {
        onUpdate({ props: { ...block.props, imageUrl: json.url, width: 'wide' } });
      }
    } finally {
      setUploading(false);
    }
  };

  if (!block.props.imageUrl) {
    return (
      <div className="my-2 p-3.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col gap-2 max-w-[660px]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && urlDraft.trim()) {
                e.preventDefault();
                onUpdate({ props: { ...block.props, imageUrl: normalizeUrl(urlDraft.trim()) } });
              }
            }}
            placeholder="Paste an image URL (https://…)…"
            className="flex-1 min-w-[200px] input-field rounded-lg px-3 py-1.5 text-[13px]"
          />
          <button
            type="button"
            disabled={!urlDraft.trim()}
            onClick={() =>
              onUpdate({ props: { ...block.props, imageUrl: normalizeUrl(urlDraft.trim()) } })
            }
            className="px-3 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer disabled:opacity-45"
          >
            Embed
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Upload
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="px-2 py-1.5 rounded-lg text-[12px] btn-ghost cursor-pointer"
          >
            Cancel
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
        </div>
      </div>
    );
  }

  return (
    <figure className={`my-3 m-0 ${maxWidthClass} group/img flex flex-col gap-1.5`}>
      <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-black/20">
        <img
          src={block.props.imageUrl}
          alt={block.content || 'Embedded image'}
          className="w-full h-auto block"
          loading="lazy"
        />
        <button
          type="button"
          onClick={onRemove}
          className="opacity-0 group-hover/img:opacity-100 absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white hover:bg-red-600 cursor-pointer transition-opacity"
          title="Delete image"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <input
          type="text"
          value={block.content}
          onChange={(e) => onUpdate({ content: e.target.value })}
          placeholder="Add a caption…"
          className="flex-1 bg-transparent border-0 text-[12px] text-[var(--ink-muted)] outline-none focus:text-[var(--ink-secondary)]"
        />
        <div className="flex items-center gap-0.5 shrink-0">
          {(['compact', 'medium', 'wide', 'full'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onUpdate({ props: { ...block.props, width: w } })}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-ui uppercase cursor-pointer ${
                width === w
                  ? 'bg-[var(--bg-active)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
              }`}
            >
              {w[0]}
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}

/* =========================
 * 6. SUBPAGE LINK BLOCK
 * ========================= */
export function SubpageBlockView({
  block,
  allPages,
  onOpenPage,
  onRemove,
}: {
  block: PageBlock;
  allPages: PageMeta[];
  onOpenPage: (pageId: string) => void;
  onRemove: () => void;
}) {
  const target = allPages.find((p) => p.id === block.props.subpageId);
  if (!target) {
    return (
      <div className="my-1.5 px-3 py-2 rounded-lg border border-dashed border-[var(--border-subtle)] text-[12.5px] text-[var(--ink-muted)] flex items-center justify-between">
        <span>Sub-page was deleted.</span>
        <button type="button" onClick={onRemove} className="text-[var(--danger)] cursor-pointer text-[12px]">
          Remove
        </button>
      </div>
    );
  }
  return (
    <div className="my-1 group/sp flex items-center justify-between gap-2 rounded-lg hover:bg-[var(--bg-hover)] pr-2">
      <button
        type="button"
        onClick={() => onOpenPage(target.id)}
        className="flex-1 flex items-center gap-2.5 px-2 py-1.5 text-left cursor-pointer"
      >
        <span className="text-[var(--ink-secondary)]">
          <PageIcon name={target.icon} className="w-4 h-4" />
        </span>
        <span className="text-[14.5px] font-medium text-[var(--ink)] underline decoration-[var(--border-strong)] underline-offset-4">
          {target.title || 'Untitled'}
        </span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        className="opacity-0 group-hover/sp:opacity-100 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
        title="Remove link"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/* =========================
 * 7. CODE BLOCK COPY + LANG
 * ========================= */
export const CODE_LANGUAGES = [
  'text',
  'typescript',
  'javascript',
  'python',
  'sql',
  'bash',
  'json',
  'html',
  'css',
];

export function CodeBlockChrome({
  language,
  code,
  onLanguageChange,
}: {
  language: string;
  code: string;
  onLanguageChange: (lang: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
      <select
        value={language || 'text'}
        onChange={(e) => onLanguageChange(e.target.value)}
        className="bg-transparent border-0 text-[11px] font-mono-ui text-[var(--ink-muted)] outline-none cursor-pointer hover:text-[var(--ink-secondary)]"
      >
        {CODE_LANGUAGES.map((l) => (
          <option key={l} value={l} className="bg-[var(--bg-elevated)] text-[var(--ink)]">
            {l}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(code).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
      >
        {copied ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

/* Avoid unused import warning for api */
void api;
void FileText;
