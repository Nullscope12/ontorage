import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  Palette,
  Database,
  KanbanSquare,
  LayoutGrid,
  ArrowUp,
  ArrowDown,
  Search,
  X,
} from 'lucide-react';
import type { PageBlock, PageMeta, TableAggregation, TableColumnType, TableViewMode } from '../types';
import { api } from '../lib/api';
import { beautifyTableToHtml } from '../lib/beautifyTable';
import { looksLikeUrl, normalizeUrl } from '../lib/platforms';
import { RichPostText, hasRichSyntaxOrLink } from './RichPostText';
import { PageIcon } from './Icons';
import { ColorSpectrumPicker } from './ColorSpectrumPicker';

const TABLE_PRESETS = [
  { label: 'Editorial Slate', headerBg: '#1c1e26', headerText: '#f8fafc', stripeBg: 'rgba(15,23,42,0.045)', accent: '#e8a84b' },
  { label: 'Obsidian Rose', headerBg: '#17131d', headerText: '#fb7185', stripeBg: 'rgba(244,63,94,0.055)', accent: '#f43f5e' },
  { label: 'Midnight Navy', headerBg: '#0f172a', headerText: '#93c5fd', stripeBg: 'rgba(59,130,246,0.06)', accent: '#3b82f6' },
  { label: 'Emerald Exec', headerBg: '#0f241c', headerText: '#6ee7b7', stripeBg: 'rgba(16,185,129,0.06)', accent: '#10b981' },
  { label: 'Amber Studio', headerBg: '#271e12', headerText: '#fcd34d', stripeBg: 'rgba(232,168,75,0.07)', accent: '#e8a84b' },
  { label: 'Warm Paper', headerBg: '#e7e0d2', headerText: '#1f1b16', stripeBg: 'rgba(31,27,22,0.035)', accent: '#b87014' },
];

const STATUS_STYLE = (raw: string): { bg: string; text: string; border: string } => {
  const s = String(raw || '').toLowerCase().trim();
  if (/done|complete|shipped|live|approved|paid|yes/.test(s)) {
    return { bg: 'rgba(56,211,159,0.16)', text: '#38d39f', border: 'rgba(56,211,159,0.4)' };
  }
  if (/progress|doing|active|working|review/.test(s)) {
    return { bg: 'rgba(88,166,255,0.16)', text: '#58a6ff', border: 'rgba(88,166,255,0.4)' };
  }
  if (/block|cancel|fail|reject|urgent|overdue|no/.test(s)) {
    return { bg: 'rgba(248,113,113,0.16)', text: '#f87171', border: 'rgba(248,113,113,0.4)' };
  }
  if (/todo|planned|queue|pending|medium|next/.test(s)) {
    return { bg: 'rgba(245,166,65,0.16)', text: '#f5a641', border: 'rgba(245,166,65,0.4)' };
  }
  return { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', border: 'rgba(167,139,250,0.35)' };
};

const TAG_PALETTE = ['#58a6ff', '#38d39f', '#f5a641', '#f66f9d', '#a78bfa', '#2dd4bf'];
const tagColor = (val: string) => {
  let h = 0;
  for (let i = 0; i < val.length; i += 1) h = (h * 31 + val.charCodeAt(i)) >>> 0;
  return TAG_PALETTE[h % TAG_PALETTE.length];
};

function parseTableNum(val: string): number | null {
  const cleaned = String(val || '').replace(/[₹$€£,\s%]/g, '');
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function inferColumnTypes(headers: string[], dataRows: string[][]): { types: Record<string, TableColumnType>; currency: string } {
  const types: Record<string, TableColumnType> = {};
  let currency = '$';
  for (let ci = 0; ci < headers.length; ci += 1) {
    const h = String(headers[ci] || '').toLowerCase();
    const vals = dataRows.map((r) => String(r[ci] || '').trim()).filter(Boolean);
    if (!vals.length) {
      if (/date|due|deadline/.test(h)) types[String(ci)] = 'date';
      else if (/status|stage|state/.test(h)) types[String(ci)] = 'status';
      else if (/salary|price|cost|budget|revenue|amount/.test(h)) types[String(ci)] = 'currency';
      else if (/done|checked|active|paid/.test(h)) types[String(ci)] = 'checkbox';
      else if (/tag|dept|department|city|role|category|team|group/.test(h)) types[String(ci)] = 'tag';
      else types[String(ci)] = 'text';
      continue;
    }
    const currHits = vals.filter((v) => /^[₹$€£]\s*-?\d[\d,]*(\.\d+)?$/.test(v));
    if (currHits.length >= Math.max(1, vals.length * 0.5)) {
      const m = currHits[0].match(/^[₹$€£]/);
      if (m) currency = m[0];
      types[String(ci)] = 'currency';
      continue;
    }
    if (vals.filter((v) => /^(true|false|yes|no|\[x\]|\[ \]|✓)$/i.test(v)).length >= vals.length * 0.6) {
      types[String(ci)] = 'checkbox';
      continue;
    }
    if (vals.filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)).length >= vals.length * 0.6 || /date|due|deadline/.test(h)) {
      types[String(ci)] = 'date';
      continue;
    }
    if (
      vals.filter((v) => /^(backlog|todo|to do|in progress|doing|review|done|blocked|complete|shipped|open|closed|pending|planned|draft|live)$/i.test(v)).length >= vals.length * 0.5 ||
      /^(status|stage|state|priority)$/.test(h)
    ) {
      types[String(ci)] = 'status';
      continue;
    }
    if (vals.filter((v) => parseTableNum(v) !== null).length >= vals.length * 0.6) {
      types[String(ci)] = /salary|price|cost|budget|revenue|amount/.test(h) ? 'currency' : 'number';
      continue;
    }
    if (/^(tag|tags|dept|department|category|team|group|role|city)$/.test(h)) {
      types[String(ci)] = 'tag';
      continue;
    }
    types[String(ci)] = 'text';
  }
  return { types, currency };
}

function computeAggregation(agg: TableAggregation, colIdx: number, bodyRows: string[][], colType: TableColumnType, currency: string): string {
  if (!agg || agg === 'none') return '';
  if (agg === 'count') {
    const filled = bodyRows.filter((r) => String(r[colIdx] || '').trim().length > 0).length;
    return `${filled} rows`;
  }
  const nums = bodyRows.map((r) => parseTableNum(r[colIdx] || '')).filter((n): n is number => n !== null);
  if (!nums.length) return '—';
  let val = 0;
  if (agg === 'sum') val = nums.reduce((a, b) => a + b, 0);
  else if (agg === 'avg') val = nums.reduce((a, b) => a + b, 0) / nums.length;
  else if (agg === 'min') val = Math.min(...nums);
  else if (agg === 'max') val = Math.max(...nums);
  const fmt = Number.isInteger(val) ? val.toLocaleString() : val.toLocaleString(undefined, { maximumFractionDigits: 1 });
  return colType === 'currency' ? `${currency}${fmt}` : fmt;
}

const DEFAULT_STATUS_OPTIONS = ['Backlog', 'Todo', 'In Progress', 'Review', 'Done', 'Blocked'];

type CellHeadingLevel = 'none' | 'h1' | 'h2' | 'h3' | 'h4';

function getCellHeadingClass(lvl: CellHeadingLevel | undefined, isHeader: boolean): string {
  switch (lvl) {
    case 'h1':
      return 'text-[22px] font-bold tracking-tight leading-snug';
    case 'h2':
      return 'text-[18px] font-semibold tracking-tight leading-snug';
    case 'h3':
      return 'text-[15px] font-semibold leading-snug';
    case 'h4':
      return 'text-[12.5px] font-semibold uppercase tracking-[0.08em] leading-snug';
    default:
      return isHeader ? 'font-mono-ui text-[11px] font-semibold uppercase tracking-[0.12em]' : 'text-[13.5px]';
  }
}

/* =========================
 * 1. NOTION TABLE BLOCK (Editorial + Per-Cell H1/H2/H3/H4 + Color Customization)
 * ========================= */
export function TableBlockEditor({
  block,
  onUpdate,
  onRemove,
  onVisualize,
}: {
  block: PageBlock;
  onUpdate: (patch: Partial<PageBlock>, pushUndo?: boolean) => void;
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
  const tableStyle = block.props.tableStyle || 'editorial';
  const showVertical = Boolean(block.props.tableShowVertical ?? (tableStyle === 'grid'));
  const cellHeadings = block.props.cellHeadings || {};
  const cellMono = block.props.cellMono || {};
  const isLightTheme =
    typeof document !== 'undefined' &&
    ['light', 'paper'].includes(document.documentElement.getAttribute('data-theme') || '');

  const headerBg = block.props.tableHeaderBg || (isLightTheme ? '#1c1e26' : '#121319');
  const headerText = block.props.tableHeaderText || '#f8fafc';
  const stripeBg =
    block.props.tableStripeBg ||
    (isLightTheme ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.035)');
  const accent = block.props.tableAccent || '#e8a84b';

  const colCount = rows[0]?.length || 3;
  const dbMode = Boolean(block.props.tableDbMode);
  const viewMode: TableViewMode = dbMode ? (block.props.tableViewMode || 'table') : 'table';
  const colTypes: Record<string, TableColumnType> = block.props.tableColumnTypes || {};
  const colAggs: Record<string, TableAggregation> = block.props.tableAggregations || {};
  const sortCol = block.props.tableSortCol ?? null;
  const sortDir = block.props.tableSortDir || 'asc';
  const filterText = block.props.tableFilter || '';
  const currencySym = block.props.tableCurrencySymbol || '$';

  const headerRow = hasHeader && rows.length > 0 ? rows[0] : Array.from({ length: colCount }, (_, i) => `Col ${i + 1}`);
  const bodyEntries = (hasHeader ? rows.slice(1) : rows).map((r, bi) => ({
    row: r,
    rawRowIdx: hasHeader ? bi + 1 : bi,
  }));

  const q = filterText.trim().toLowerCase();
  let visibleEntries = q
    ? bodyEntries.filter((e) => e.row.some((c) => String(c || '').toLowerCase().includes(q)))
    : bodyEntries;

  if (dbMode && sortCol !== null && sortCol >= 0 && sortCol < colCount) {
    const dir = sortDir === 'desc' ? -1 : 1;
    const cType = colTypes[String(sortCol)] || 'text';
    visibleEntries = [...visibleEntries].sort((a, b) => {
      const av = String(a.row[sortCol] ?? '');
      const bv = String(b.row[sortCol] ?? '');
      if (cType === 'number' || cType === 'currency') {
        const an = parseTableNum(av) ?? -Infinity;
        const bn = parseTableNum(bv) ?? -Infinity;
        return dir * (an - bn);
      }
      return dir * av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  const toggleDbMode = () => {
    if (!dbMode) {
      const inferred = inferColumnTypes(headerRow, bodyEntries.map((e) => e.row));
      const existingAggs = { ...colAggs };
      if (Object.keys(existingAggs).length === 0) {
        for (let ci = 0; ci < colCount; ci += 1) {
          const t = inferred.types[String(ci)];
          if (t === 'currency' || t === 'number') existingAggs[String(ci)] = 'sum';
        }
      }
      onUpdate(
        {
          props: {
            ...block.props,
            tableDbMode: true,
            tableViewMode: block.props.tableViewMode || 'table',
            tableColumnTypes: Object.keys(colTypes).length ? colTypes : inferred.types,
            tableAggregations: existingAggs,
            tableCurrencySymbol: block.props.tableCurrencySymbol || inferred.currency,
          },
        },
        true
      );
    } else {
      onUpdate({ props: { ...block.props, tableDbMode: false, tableViewMode: 'table' } }, true);
    }
  };

  const toggleSortCol = (ci: number) => {
    if (sortCol !== ci) {
      onUpdate({ props: { ...block.props, tableSortCol: ci, tableSortDir: 'asc' } }, true);
    } else if (sortDir === 'asc') {
      onUpdate({ props: { ...block.props, tableSortCol: ci, tableSortDir: 'desc' } }, true);
    } else {
      onUpdate({ props: { ...block.props, tableSortCol: null } }, true);
    }
  };

  const [editingCell, setEditingCell] = useState<[number, number] | null>(null);
  const [styleOpen, setStyleOpen] = useState(false);
  const stylePopRef = useRef<HTMLDivElement | null>(null);
  const [cellCtx, setCellCtx] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!styleOpen) return;
    const onOutside = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.('[data-color-spectrum-portal="true"]')) return;
      if (stylePopRef.current && !stylePopRef.current.contains(e.target as Node)) {
        setStyleOpen(false);
      }
    };
    const t = window.setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [styleOpen]);

  useEffect(() => {
    if (!cellCtx) return;
    const close = () => setCellCtx(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [cellCtx]);

  const updateRows = (nextRows: string[][], pushUndo = false) => {
    onUpdate({ props: { ...block.props, rows: nextRows } }, pushUndo);
  };

  const setCell = (r: number, c: number, val: string) => {
    const next = rows.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row
    );
    updateRows(next, false);
  };

  const setCellHeading = (r: number, c: number, lvl: CellHeadingLevel) => {
    const key = `${r}-${c}`;
    const nextMap = { ...cellHeadings };
    if (lvl === 'none') delete nextMap[key];
    else nextMap[key] = lvl;
    onUpdate({ props: { ...block.props, cellHeadings: nextMap } }, true);
  };

  const toggleCellMono = (r: number, c: number) => {
    const key = `${r}-${c}`;
    const nextMap = { ...cellMono };
    if (nextMap[key]) delete nextMap[key];
    else nextMap[key] = true;
    onUpdate({ props: { ...block.props, cellMono: nextMap } }, true);
  };

  const addRow = (atIndex?: number) => {
    const newRow = Array.from({ length: colCount }, () => '');
    const next =
      atIndex !== undefined
        ? [...rows.slice(0, atIndex), newRow, ...rows.slice(atIndex)]
        : [...rows, newRow];
    updateRows(next, true);
    const targetIdx = atIndex !== undefined ? atIndex : next.length - 1;
    setTimeout(() => {
      setEditingCell([targetIdx, 0]);
      inputRefs.current[`${targetIdx}-0`]?.focus();
    }, 20);
  };

  const removeRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    updateRows(rows.filter((_, i) => i !== rIdx), true);
  };

  const addCol = (atIndex?: number) => {
    updateRows(
      rows.map((row, ri) => {
        const val = ri === 0 && hasHeader ? `Col ${colCount + 1}` : '';
        if (atIndex === undefined) return [...row, val];
        return [...row.slice(0, atIndex), val, ...row.slice(atIndex)];
      }),
      true
    );
  };

  const removeCol = (cIdx: number) => {
    if (colCount <= 1) return;
    updateRows(rows.map((row) => row.filter((_, i) => i !== cIdx)), true);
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
    const html = e.clipboardData?.getData('text/html') || '';
    let pastedRows: string[][] = [];
    if (/<table\b/i.test(html)) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const trs = Array.from(doc.querySelectorAll('table tr'));
      pastedRows = trs
        .map((tr) =>
          Array.from(tr.querySelectorAll(':scope > th, :scope > td')).map(
            (td) => (td as HTMLElement).innerText?.replace(/\r/g, '').trim() || ''
          )
        )
        .filter((r) => r.length > 0);
    }
    if (!pastedRows.length) {
      const raw = e.clipboardData?.getData('text/plain') || '';
      if (!raw.includes('\t') && !raw.includes('\n')) return;
      pastedRows = raw
        .replace(/\r/g, '')
        .split('\n')
        .filter((line) => line.length > 0)
        .map((line) => line.split('\t'));
    }
    if (!pastedRows.length) return;
    e.preventDefault();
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
    updateRows(next, true);
  };

  const activeCellHeading: CellHeadingLevel = editingCell
    ? cellHeadings[`${editingCell[0]}-${editingCell[1]}`] || 'none'
    : 'none';
  const activeCellMono = editingCell ? Boolean(cellMono[`${editingCell[0]}-${editingCell[1]}`]) : false;

  return (
    <div className="my-3 group/tbl flex flex-col gap-1.5 relative">
      {/* Subtle table controls + active cell heading switcher + color customizer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 opacity-85 group-hover/tbl:opacity-100 transition-opacity">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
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
            Header
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate({
                props: {
                  ...block.props,
                  tableStyle: tableStyle === 'editorial' ? 'grid' : 'editorial',
                },
              })
            }
            className="px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
            title="Switch between Editorial dark-header style and classic Grid style"
          >
            {tableStyle === 'editorial' ? 'Editorial' : 'Grid'}
          </button>
          <button
            type="button"
            onClick={toggleDbMode}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
              dbMode
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                : 'border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
            }`}
            title="Toggle Database Mode (sort, filter, column types, SUM/AVG footer, Board & Gallery views)"
          >
            <Database className="w-3 h-3" /> DB
          </button>
          <button
            type="button"
            onClick={() => setStyleOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
              styleOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
            }`}
            title="Customize table colors & borders"
          >
            <Palette className="w-3 h-3" /> Colors
          </button>
          <button
            type="button"
            onClick={() => addRow()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <Rows3 className="w-3 h-3" /> + Row
          </button>
          <button
            type="button"
            onClick={() => addCol()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <Columns2 className="w-3 h-3" /> + Col
          </button>

          {editingCell ? (
            <div className="inline-flex items-center gap-0.5 pl-1.5 ml-1 border-l border-[var(--border-subtle)]">
              <span className="text-[10px] font-mono-ui text-[var(--ink-muted)] mr-1">
                R{editingCell[0] + 1}C{editingCell[1] + 1}
              </span>
              {(['none', 'h1', 'h2', 'h3', 'h4'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setCellHeading(editingCell[0], editingCell[1], lvl)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-ui uppercase cursor-pointer border ${
                    activeCellHeading === lvl
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {lvl === 'none' ? 'P' : lvl}
                </button>
              ))}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleCellMono(editingCell[0], editingCell[1])}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-ui cursor-pointer border ${
                  activeCellMono
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-transparent hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]'
                }`}
                title="Toggle monospace font for this cell"
              >
                M
              </button>
            </div>
          ) : null}

          {onVisualize ? (
            <button
              type="button"
              onClick={() => {
                const esc = (c: string) => String(c ?? '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
                const hdr = headerRow;
                const body = dbMode ? visibleEntries.map((e) => e.row) : hasHeader ? rows.slice(1) : rows;
                const sep = hdr.map(() => '---');
                const mdTable = [
                  `| ${hdr.map(esc).join(' | ')} |`,
                  `| ${sep.join(' | ')} |`,
                  ...body.map((r) => `| ${hdr.map((_, i) => esc(r[i] ?? '')).join(' | ')} |`),
                ].join('\n');
                onVisualize(
                  `Create a visual chart including ALL ${body.length} rows and ALL ${hdr.length} columns from this table:\n${mdTable}`
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 cursor-pointer"
              title="Ask Ont Ai to create a chart or diagram from this table"
            >
              <BarChart3 className="w-3 h-3" /> Visuals
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              const html = beautifyTableToHtml(rows, hasHeader, isLightTheme);
              onUpdate(
                {
                  type: 'html',
                  content: html,
                  props: { ...block.props, htmlMode: 'preview', htmlHeight: rows.length > 6 ? 'tall' : 'medium' },
                },
                true
              );
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
            title="Convert to a polished card HTML table"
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

      {/* Inline Table Color Customizer Popover */}
      {styleOpen ? (
        <div ref={stylePopRef} className="p-3 rounded-xl ont-dropdown flex flex-wrap items-center gap-3 text-[11.5px] animate-in">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono-ui uppercase text-[var(--ink-muted)]">Presets</span>
            {TABLE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  onUpdate({
                    props: {
                      ...block.props,
                      tableStyle: 'editorial',
                      tableHeaderBg: p.headerBg,
                      tableHeaderText: p.headerText,
                      tableStripeBg: p.stripeBg,
                      tableAccent: p.accent,
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] cursor-pointer bg-[var(--bg-surface)] text-[var(--ink)]"
              >
                <span className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: p.headerBg }} />
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1.5 border-t border-[var(--border-subtle)] w-full">
            <label className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
              Header BG
              <ColorSpectrumPicker
                value={headerBg}
                title="Pick header background color"
                onChange={(hex) => onUpdate({ props: { ...block.props, tableHeaderBg: hex } })}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
              Header Text
              <ColorSpectrumPicker
                value={headerText}
                title="Pick header text color"
                onChange={(hex) => onUpdate({ props: { ...block.props, tableHeaderText: hex } })}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
              Zebra Row
              <ColorSpectrumPicker
                value={stripeBg.startsWith('#') ? stripeBg : '#e2e8f0'}
                title="Pick zebra row tint"
                onChange={(hex) => onUpdate({ props: { ...block.props, tableStripeBg: `${hex}22` } })}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
              Accent
              <ColorSpectrumPicker
                value={accent}
                title="Pick accent line color"
                onChange={(hex) => onUpdate({ props: { ...block.props, tableAccent: hex } })}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] cursor-pointer ml-auto">
              <input
                type="checkbox"
                checked={showVertical}
                onChange={(e) => onUpdate({ props: { ...block.props, tableShowVertical: e.target.checked } })}
                className="accent-[var(--accent)]"
              />
              Vertical lines
            </label>
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  props: {
                    ...block.props,
                    tableHeaderBg: undefined,
                    tableHeaderText: undefined,
                    tableStripeBg: undefined,
                    tableAccent: undefined,
                    tableShowVertical: undefined,
                  },
                })
              }
              className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}

      {/* Database Mode Toolbar (Views, Live Filter, Sort Pill & Record Count) */}
      {dbMode ? (
        <div className="px-2.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
              {(
                [
                  ['table', 'Table', Table2],
                  ['board', 'Board', KanbanSquare],
                  ['gallery', 'Gallery', LayoutGrid],
                ] as const
              ).map(([id, lbl, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdate({ props: { ...block.props, tableViewMode: id } }, true)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="w-3 h-3" /> {lbl}
                </button>
              ))}
            </div>

            <div className="relative flex items-center">
              <Search className="w-3 h-3 text-[var(--ink-muted)] absolute left-2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => onUpdate({ props: { ...block.props, tableFilter: e.target.value } }, false)}
                placeholder="Filter rows…"
                className="pl-6 pr-6 py-1 rounded-lg input-field text-[11.5px] w-[150px] sm:w-[190px]"
              />
              {filterText ? (
                <button
                  type="button"
                  onClick={() => onUpdate({ props: { ...block.props, tableFilter: '' } }, false)}
                  className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] absolute right-1.5 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              ) : null}
            </div>

            {sortCol !== null && sortCol >= 0 && sortCol < colCount ? (
              <button
                type="button"
                onClick={() => onUpdate({ props: { ...block.props, tableSortCol: null } }, true)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-medium cursor-pointer"
                title="Click to clear sort"
              >
                {sortDir === 'asc' ? <ArrowUp className="w-2.5 h-2.5" /> : <ArrowDown className="w-2.5 h-2.5" />}
                {headerRow[sortCol] || `Col ${sortCol + 1}`}
                <X className="w-2.5 h-2.5" />
              </button>
            ) : null}
          </div>

          <span className="text-[10.5px] font-mono-ui text-[var(--ink-muted)] tabular-nums">
            {q ? `Showing ${visibleEntries.length} of ${bodyEntries.length}` : `${bodyEntries.length} record${bodyEntries.length === 1 ? '' : 's'}`}
          </span>
        </div>
      ) : null}

      {/* Scrollable Table View OR Kanban Board View OR Gallery Cards View */}
      {dbMode && viewMode === 'board' ? (() => {
        let groupCol = headerRow.findIndex((_, ci) => colTypes[String(ci)] === 'status');
        if (groupCol === -1) groupCol = headerRow.findIndex((_, ci) => colTypes[String(ci)] === 'tag');
        if (groupCol === -1) groupCol = Math.min(1, colCount - 1);
        const titleCol = groupCol === 0 && colCount > 1 ? 1 : 0;
        const valCol = headerRow.findIndex((_, ci) => ci !== groupCol && ci !== titleCol && ['currency', 'number'].includes(colTypes[String(ci)] || ''));

        const distinct = Array.from(
          new Set(
            [
              ...(colTypes[String(groupCol)] === 'status' ? DEFAULT_STATUS_OPTIONS : []),
              ...bodyEntries.map((e) => String(e.row[groupCol] || '').trim()).filter(Boolean),
            ]
          )
        );
        const hasUncat = visibleEntries.some((e) => !String(e.row[groupCol] || '').trim());
        const groups = hasUncat ? ['Unassigned', ...distinct] : distinct.length ? distinct : ['Unassigned'];

        return (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {groups.map((grp) => {
              const st = STATUS_STYLE(grp);
              const cards = visibleEntries.filter((e) => {
                const v = String(e.row[groupCol] || '').trim();
                return grp === 'Unassigned' ? !v : v === grp;
              });
              return (
                <div
                  key={grp}
                  className="w-[240px] shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col max-h-[420px]"
                >
                  <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span
                      className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold truncate border"
                      style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                    >
                      {grp}
                    </span>
                    <span className="text-[10.5px] font-mono-ui text-[var(--ink-muted)]">{cards.length}</span>
                  </div>
                  <div className="p-2 flex flex-col gap-2 overflow-y-auto flex-1">
                    {cards.map((card) => (
                      <div key={card.rawRowIdx} className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex flex-col gap-1.5 group/card">
                        <input
                          type="text"
                          value={card.row[titleCol] ?? ''}
                          onChange={(e) => setCell(card.rawRowIdx, titleCol, e.target.value)}
                          className="bg-transparent border-0 outline-none text-[12.5px] font-semibold text-[var(--ink)] w-full"
                        />
                        {valCol >= 0 && card.row[valCol] ? (
                          <div className="text-[11.5px] font-mono-ui text-[var(--accent)] tabular-nums">
                            {card.row[valCol]}
                          </div>
                        ) : null}
                        <div className="text-[10.5px] text-[var(--ink-muted)] line-clamp-2">
                          {headerRow
                            .map((h, ci) => (ci !== titleCol && ci !== groupCol && ci !== valCol && card.row[ci] ? `${h}: ${card.row[ci]}` : null))
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border-subtle)]/70">
                          <select
                            value={grp === 'Unassigned' ? '' : grp}
                            onChange={(e) => {
                              setCell(card.rawRowIdx, groupCol, e.target.value);
                            }}
                            className="bg-transparent text-[10.5px] text-[var(--ink-secondary)] outline-none cursor-pointer max-w-[140px]"
                          >
                            <option value="" className="bg-[var(--bg-elevated)]">Unassigned</option>
                            {distinct.map((d) => (
                              <option key={d} value={d} className="bg-[var(--bg-elevated)]">{d}</option>
                            ))}
                          </select>
                          {rows.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeRow(card.rawRowIdx)}
                              className="opacity-0 group-hover/card:opacity-100 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer text-[11px]"
                            >
                              ×
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newRow = Array.from({ length: colCount }, (_, ci) => (ci === groupCol && grp !== 'Unassigned' ? grp : ci === titleCol ? 'New Item' : ''));
                      updateRows([...rows, newRow], true);
                    }}
                    className="m-1.5 py-1 rounded-lg text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add card
                  </button>
                </div>
              );
            })}
          </div>
        );
      })() : dbMode && viewMode === 'gallery' ? (() => {
        const statusCol = headerRow.findIndex((_, ci) => colTypes[String(ci)] === 'status');
        const metricCol = headerRow.findIndex((_, ci) => ['currency', 'number'].includes(colTypes[String(ci)] || ''));
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleEntries.map((entry) => {
              const stVal = statusCol >= 0 ? String(entry.row[statusCol] || '') : '';
              const st = stVal ? STATUS_STYLE(stVal) : null;
              return (
                <div key={entry.rawRowIdx} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2 group/gal">
                  <div className="flex items-start justify-between gap-2">
                    <input
                      type="text"
                      value={entry.row[0] ?? ''}
                      onChange={(e) => setCell(entry.rawRowIdx, 0, e.target.value)}
                      className="bg-transparent border-0 outline-none text-[13.5px] font-semibold text-[var(--ink)] flex-1 min-w-0"
                    />
                    {st ? (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0"
                        style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                      >
                        {stVal}
                      </span>
                    ) : null}
                  </div>
                  {metricCol >= 0 && entry.row[metricCol] ? (
                    <div className="text-[18px] font-bold font-mono-ui tabular-nums" style={{ color: accent }}>
                      {colTypes[String(metricCol)] === 'currency' && !/^[₹$€£]/.test(entry.row[metricCol]) ? `${currencySym}${entry.row[metricCol]}` : entry.row[metricCol]}
                    </div>
                  ) : null}
                  <div className="flex flex-col gap-1 text-[11.5px]">
                    {headerRow.map((h, ci) => {
                      if (ci === 0 || ci === statusCol || ci === metricCol || !entry.row[ci]) return null;
                      return (
                        <div key={ci} className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]">
                          <span className="text-[var(--ink-muted)] truncate">{h}</span>
                          <span className="truncate font-medium">{entry.row[ci]}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => addRow()}
              className="min-h-[110px] rounded-xl border border-dashed border-[var(--border-strong)] text-[12px] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> New record
            </button>
          </div>
        );
      })() : (
      <div
        className="overflow-x-auto rounded-xl border bg-[var(--bg-canvas)] shadow-[0_8px_24px_-18px_rgba(0,0,0,0.45)]"
        style={{ borderColor: tableStyle === 'editorial' ? 'var(--border-subtle)' : 'var(--border-strong)' }}
      >
        <table className="w-full border-collapse">
          <tbody>
            {(dbMode && hasHeader ? [{ row: rows[0], rawRowIdx: 0 }, ...visibleEntries] : rows.map((r, ri) => ({ row: r, rawRowIdx: ri }))).map(({ row, rawRowIdx: ri }, visIdx) => {
              const isHeader = hasHeader && ri === 0;
              const isZebra = !isHeader && visIdx % 2 === 1;
              return (
                <tr
                  key={ri}
                  style={{
                    backgroundColor: isHeader
                      ? tableStyle === 'editorial'
                        ? headerBg
                        : 'var(--bg-surface)'
                      : isZebra
                      ? stripeBg
                      : 'transparent',
                    borderBottom: isHeader && tableStyle === 'editorial' ? `2px solid ${accent}80` : undefined,
                  }}
                  className="group/row border-b last:border-b-0 border-[var(--border-subtle)]"
                >
                  {row.map((cell, ci) => {
                    const cellKey = `${ri}-${ci}`;
                    const isFocused = editingCell?.[0] === ri && editingCell?.[1] === ci;
                    const cType: TableColumnType = colTypes[String(ci)] || 'text';
                    const showRich = !isFocused && !dbMode && cell && hasRichSyntaxOrLink(cell);
                    const headingLvl = cellHeadings[cellKey];
                    const autoMono =
                      !isHeader &&
                      !headingLvl &&
                      (/^(?:\d+:\d+(?:-\d+:\d+)?|\d+(?:\.\d+)?s|ms)$/i.test(cell.trim()) || (dbMode && (cType === 'currency' || cType === 'number')));
                    const isMono = Boolean(cellMono[cellKey]) || autoMono;
                    const hCls = getCellHeadingClass(headingLvl, isHeader && tableStyle === 'editorial');
                    const textColor =
                      isHeader && tableStyle === 'editorial'
                        ? headerText
                        : isMono && !headingLvl
                        ? 'var(--ink-secondary)'
                        : 'var(--ink)';

                    return (
                      <td
                        key={ci}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditingCell([ri, ci]);
                          setCellCtx({
                            r: ri,
                            c: ci,
                            x: Math.min(window.innerWidth - 210, e.clientX),
                            y: Math.min(window.innerHeight - 310, e.clientY),
                          });
                        }}
                        className={`relative ${
                          showVertical ? 'border-r last:border-r-0 border-[var(--border-subtle)]' : ''
                        } min-w-[110px] align-middle group/cell`}
                        onClick={() => focusCell(ri, ci)}
                      >
                        {isHeader && dbMode ? (
                          <div className="flex items-center justify-between gap-1 px-2 pt-1 opacity-85" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => toggleSortCol(ci)}
                              style={tableStyle === 'editorial' ? { color: headerText } : undefined}
                              className="inline-flex items-center gap-0.5 text-[9.5px] font-mono-ui uppercase opacity-75 hover:opacity-100 cursor-pointer"
                              title="Click to sort ascending / descending"
                            >
                              {sortCol === ci ? (sortDir === 'asc' ? '↑ Sort' : '↓ Sort') : '↕'}
                            </button>
                            <select
                              value={cType}
                              onChange={(e) =>
                                onUpdate(
                                  {
                                    props: {
                                      ...block.props,
                                      tableColumnTypes: { ...colTypes, [String(ci)]: e.target.value as TableColumnType },
                                    },
                                  },
                                  true
                                )
                              }
                              style={tableStyle === 'editorial' ? { color: headerText } : undefined}
                              className="bg-transparent text-[9.5px] font-mono-ui uppercase opacity-75 hover:opacity-100 outline-none cursor-pointer"
                              title="Column type"
                            >
                              {(['text', 'number', 'currency', 'status', 'date', 'checkbox', 'tag'] as TableColumnType[]).map((t) => (
                                <option key={t} value={t} className="bg-[var(--bg-elevated)] text-[var(--ink)]">{t}</option>
                              ))}
                            </select>
                          </div>
                        ) : null}

                        {isHeader && colCount > 1 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeCol(ci);
                            }}
                            style={tableStyle === 'editorial' ? { color: headerText } : undefined}
                            className="opacity-0 group-hover/cell:opacity-75 hover:!opacity-100 absolute right-1.5 top-1/2 -translate-y-1/2 px-1 py-0.5 rounded hover:bg-red-500/20 cursor-pointer z-10 text-[12px]"
                            title="Remove column"
                          >
                            ×
                          </button>
                        ) : null}

                        {!isHeader && dbMode && cType === 'checkbox' ? (
                          <div className="px-4 py-2.5 flex items-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={/^(true|yes|1|\[x\]|✓)$/i.test(cell.trim())}
                              onChange={(e) => setCell(ri, ci, e.target.checked ? 'true' : 'false')}
                              className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                            />
                          </div>
                        ) : !isHeader && dbMode && cType === 'status' && !isFocused ? (
                          <div className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const st = STATUS_STYLE(cell);
                              const opts = Array.from(new Set([...DEFAULT_STATUS_OPTIONS, ...bodyEntries.map((e) => e.row[ci]).filter(Boolean)]));
                              return (
                                <select
                                  value={cell}
                                  onChange={(e) => setCell(ri, ci, e.target.value)}
                                  style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                                  className="px-2 py-0.5 rounded-full text-[11px] font-semibold border outline-none cursor-pointer"
                                >
                                  <option value="" className="bg-[var(--bg-elevated)] text-[var(--ink)]">—</option>
                                  {opts.map((o) => (
                                    <option key={o} value={o} className="bg-[var(--bg-elevated)] text-[var(--ink)]">{o}</option>
                                  ))}
                                </select>
                              );
                            })()}
                          </div>
                        ) : !isHeader && dbMode && cType === 'tag' && !isFocused && cell.trim() ? (
                          <div className="px-3 py-2 flex flex-wrap gap-1 cursor-text">
                            {cell.split(',').map((t) => t.trim()).filter(Boolean).map((tag, ti) => {
                              const tc = tagColor(tag);
                              return (
                                <span
                                  key={ti}
                                  style={{ color: tc, backgroundColor: `${tc}22`, borderColor: `${tc}55` }}
                                  className="px-2 py-0.5 rounded-full text-[11px] font-medium border"
                                >
                                  {tag}
                                </span>
                              );
                            })}
                          </div>
                        ) : !isHeader && dbMode && cType === 'date' && isFocused ? (
                          <input
                            type="date"
                            autoFocus
                            value={/^\d{4}-\d{2}-\d{2}$/.test(cell.trim()) ? cell.trim() : ''}
                            onChange={(e) => setCell(ri, ci, e.target.value)}
                            onBlur={() => setEditingCell(null)}
                            className="w-full px-3 py-2 bg-transparent border-0 outline-none text-[13px] text-[var(--ink)]"
                          />
                        ) : showRich ? (
                          <div
                            style={{ color: textColor }}
                            className={`px-4 py-3 min-h-[38px] cursor-text whitespace-pre-wrap break-words ${hCls} ${
                              ci === 0 && !isHeader && !headingLvl ? 'font-semibold' : ''
                            } ${isMono ? 'font-mono-ui tabular-nums' : ''}`}
                          >
                            <RichPostText text={cell} allowMarkdown />
                          </div>
                        ) : (
                          <input
                            ref={(el) => {
                              inputRefs.current[cellKey] = el;
                            }}
                            type="text"
                            value={cell}
                            onFocus={() => setEditingCell([ri, ci])}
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
                            placeholder={isHeader ? `COLUMN ${ci + 1}` : ''}
                            style={{ color: textColor }}
                            className={`w-full px-4 ${isHeader && tableStyle === 'editorial' ? (dbMode ? 'pb-2.5 pt-1' : 'py-3') : 'py-2.5'} bg-transparent border-0 outline-none placeholder:opacity-40 ${hCls} ${
                              ci === 0 && !isHeader && !headingLvl && tableStyle === 'editorial' ? 'font-semibold' : ''
                            } ${isMono ? 'font-mono-ui tabular-nums' : ''} ${!isHeader && dbMode && (cType === 'number' || cType === 'currency') ? 'text-right' : ''}`}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td
                    style={
                      isHeader && tableStyle === 'editorial'
                        ? { backgroundColor: headerBg, color: headerText }
                        : undefined
                    }
                    className="w-[28px] text-center align-middle"
                  >
                    {rows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeRow(ri)}
                        className="opacity-0 group-hover/row:opacity-80 hover:!opacity-100 p-1 hover:text-[var(--danger)] cursor-pointer text-[12px]"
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
          {dbMode ? (
            <tfoot className="bg-[var(--bg-surface)]/90 border-t border-[var(--border-strong)]">
              <tr>
                {headerRow.map((_, ci) => {
                  const agg = colAggs[String(ci)] || 'none';
                  const cType = colTypes[String(ci)] || 'text';
                  const val = computeAggregation(agg, ci, visibleEntries.map((e) => e.row), cType, currencySym);
                  return (
                    <td key={ci} className="px-3 py-2 text-[11px] font-mono-ui border-r last:border-r-0 border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between gap-1.5">
                        <select
                          value={agg}
                          onChange={(e) =>
                            onUpdate(
                              {
                                props: {
                                  ...block.props,
                                  tableAggregations: { ...colAggs, [String(ci)]: e.target.value as TableAggregation },
                                },
                              },
                              true
                            )
                          }
                          className="bg-transparent text-[10px] uppercase text-[var(--ink-muted)] hover:text-[var(--ink)] outline-none cursor-pointer"
                          title="Column calculation"
                        >
                          {(['none', 'sum', 'avg', 'min', 'max', 'count'] as TableAggregation[]).map((op) => (
                            <option key={op} value={op} className="bg-[var(--bg-elevated)] text-[var(--ink)]">
                              {op === 'none' ? 'Calc' : op.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        {val ? <span className="font-semibold text-[var(--accent)] tabular-nums">{val}</span> : null}
                      </div>
                    </td>
                  );
                })}
                <td className="w-[28px]" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      )}

      {/* Right-click Table Cell Context Menu (H1 / H2 / H3 / H4 + Mono + Row/Col actions) */}
      {cellCtx
        ? createPortal(
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ position: 'fixed', left: `${cellCtx.x}px`, top: `${cellCtx.y}px`, zIndex: 9998 }}
              className="w-[196px] p-1.5 rounded-xl ont-dropdown text-[12px] flex flex-col gap-0.5 animate-in"
            >
              <div className="px-2 py-1 text-[10px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
                Cell Heading (R{cellCtx.r + 1} C{cellCtx.c + 1})
              </div>
              {(
                [
                  ['none', 'Normal text'],
                  ['h1', 'Heading 1'],
                  ['h2', 'Heading 2'],
                  ['h3', 'Heading 3'],
                  ['h4', 'Heading 4'],
                ] as const
              ).map(([lvl, label]) => {
                const cur = cellHeadings[`${cellCtx.r}-${cellCtx.c}`] || 'none';
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setCellHeading(cellCtx.r, cellCtx.c, lvl);
                      setCellCtx(null);
                    }}
                    className={`px-2 py-1 rounded-md text-left cursor-pointer hover:bg-[var(--bg-hover)] flex items-center justify-between ${
                      cur === lvl ? 'text-[var(--accent)] font-semibold bg-[var(--accent-soft)]/50' : 'text-[var(--ink)]'
                    }`}
                  >
                    <span>{label}</span>
                    {lvl !== 'none' ? <span className="text-[10px] font-mono-ui uppercase opacity-70">{lvl}</span> : null}
                  </button>
                );
              })}
              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  toggleCellMono(cellCtx.r, cellCtx.c);
                  setCellCtx(null);
                }}
                className="px-2 py-1 rounded-md text-left cursor-pointer hover:bg-[var(--bg-hover)] text-[var(--ink)] flex items-center justify-between"
              >
                <span>Monospace</span>
                {cellMono[`${cellCtx.r}-${cellCtx.c}`] ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : null}
              </button>
              <button
                type="button"
                onClick={() => {
                  addRow(cellCtx.r + 1);
                  setCellCtx(null);
                }}
                className="px-2 py-1 rounded-md text-left cursor-pointer hover:bg-[var(--bg-hover)] text-[var(--ink)]"
              >
                Insert row below
              </button>
              <button
                type="button"
                onClick={() => {
                  addCol(cellCtx.c + 1);
                  setCellCtx(null);
                }}
                className="px-2 py-1 rounded-md text-left cursor-pointer hover:bg-[var(--bg-hover)] text-[var(--ink)]"
              >
                Insert column right
              </button>
              {rows.length > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    removeRow(cellCtx.r);
                    setCellCtx(null);
                  }}
                  className="px-2 py-1 rounded-md text-left cursor-pointer hover:bg-red-500/10 text-[var(--danger)]"
                >
                  Delete row
                </button>
              ) : null}
              {colCount > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    removeCol(cellCtx.c);
                    setCellCtx(null);
                  }}
                  className="px-2 py-1 rounded-md text-left cursor-pointer hover:bg-red-500/10 text-[var(--danger)]"
                >
                  Delete column
                </button>
              ) : null}
            </div>,
            document.body
          )
        : null}

      {/* Quick bottom + Row button */}
      <button
        type="button"
        onClick={() => addRow()}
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

export const CODE_THEMES = [
  { label: 'Obsidian Rose', codeBg: '#121118', codeHeaderBg: '#181620', codeAccent: '#f43f5e', codeTextColor: '#e5e7eb' },
  { label: 'Midnight Sky', codeBg: '#0d1321', codeHeaderBg: '#151f33', codeAccent: '#60a5fa', codeTextColor: '#e2e8f0' },
  { label: 'Emerald Term', codeBg: '#0c1613', codeHeaderBg: '#12221d', codeAccent: '#34d399', codeTextColor: '#dcfce7' },
  { label: 'Amber Studio', codeBg: '#17130d', codeHeaderBg: '#221c12', codeAccent: '#e8a84b', codeTextColor: '#f5efe6' },
  { label: 'Light Slate', codeBg: '#f8fafc', codeHeaderBg: '#eef2f6', codeAccent: '#e11d48', codeTextColor: '#1e293b' },
];

export function CodeBlockChrome({
  language,
  code,
  codeTitle,
  codeHeaderBg,
  codeAccent,
  codeBg,
  codeTextColor,
  onLanguageChange,
  onStyleChange,
}: {
  language: string;
  code: string;
  codeTitle?: string;
  codeHeaderBg?: string;
  codeAccent?: string;
  codeBg?: string;
  codeTextColor?: string;
  onLanguageChange: (lang: string) => void;
  onStyleChange?: (patch: {
    codeTitle?: string;
    codeBg?: string;
    codeHeaderBg?: string;
    codeAccent?: string;
    codeTextColor?: string;
  }) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const chromeRef = useRef<HTMLDivElement | null>(null);
  const headerBg = codeHeaderBg || '#181620';
  const accent = codeAccent || '#f43f5e';
  const cardBg = codeBg || '#121118';
  const textColor = codeTextColor || '#e5e7eb';

  useEffect(() => {
    if (!styleOpen) return;
    const onOutside = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.('[data-color-spectrum-portal="true"]')) return;
      if (chromeRef.current && !chromeRef.current.contains(e.target as Node)) {
        setStyleOpen(false);
      }
    };
    const t = window.setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [styleOpen]);

  return (
    <div
      ref={chromeRef}
      style={{ backgroundColor: headerBg, borderColor: 'rgba(255,255,255,0.08)' }}
      className="flex flex-col border-b"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <input
          type="text"
          value={codeTitle ?? ''}
          onChange={(e) => onStyleChange?.({ codeTitle: e.target.value })}
          placeholder="LABEL (E.G. IMAGE PROMPT — SKELETON)"
          style={{ color: accent }}
          className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono-ui text-[11.5px] font-bold uppercase tracking-[0.14em] placeholder:opacity-45"
        />
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={language || 'text'}
            onChange={(e) => onLanguageChange(e.target.value)}
            style={{ color: textColor }}
            className="bg-transparent border-0 text-[10.5px] font-mono-ui opacity-65 hover:opacity-100 outline-none cursor-pointer"
          >
            {CODE_LANGUAGES.map((l) => (
              <option key={l} value={l} className="bg-[#181620] text-[#e5e7eb]">
                {l}
              </option>
            ))}
          </select>
          {onStyleChange ? (
            <button
              type="button"
              onClick={() => setStyleOpen((v) => !v)}
              title="Customize code block colors"
              style={{ color: styleOpen ? accent : textColor }}
              className="p-1 rounded opacity-70 hover:opacity-100 hover:bg-white/10 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(code).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
            style={{ color: textColor }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] opacity-75 hover:opacity-100 hover:bg-white/10 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {styleOpen && onStyleChange ? (
        <div className="px-4 py-2 border-t border-white/10 flex flex-wrap items-center gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {CODE_THEMES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() =>
                  onStyleChange({
                    codeBg: t.codeBg,
                    codeHeaderBg: t.codeHeaderBg,
                    codeAccent: t.codeAccent,
                    codeTextColor: t.codeTextColor,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-white/15 bg-black/20 text-[#e5e7eb] hover:border-white/40 cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.codeAccent }} />
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5 text-[#cbd5e1]">
            <label className="inline-flex items-center gap-1">
              Label
              <ColorSpectrumPicker value={accent} title="Title accent color" onChange={(hex) => onStyleChange({ codeAccent: hex })} />
            </label>
            <label className="inline-flex items-center gap-1">
              Header
              <ColorSpectrumPicker value={headerBg} title="Header background" onChange={(hex) => onStyleChange({ codeHeaderBg: hex })} />
            </label>
            <label className="inline-flex items-center gap-1">
              Body
              <ColorSpectrumPicker value={cardBg} title="Code body background" onChange={(hex) => onStyleChange({ codeBg: hex })} />
            </label>
            <label className="inline-flex items-center gap-1">
              Text
              <ColorSpectrumPicker value={textColor} title="Code text color" onChange={(hex) => onStyleChange({ codeTextColor: hex })} />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* Avoid unused import warning for api */
void api;
void FileText;
