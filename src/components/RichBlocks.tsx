import React, { useMemo, useState } from 'react';
import {
  Code2,
  Eye,
  Columns2,
  Copy,
  Check,
  Trash2,
  Plus,
  Send,
  Download,
  Settings2,
  ChevronDown,
  ChevronRight,
  FileCode2,
  ClipboardList,
  BarChart3,
} from 'lucide-react';
import type { FormField, FormSubmission, PageBlock } from '../types';
import { makeId } from '../lib/platforms';
import { OntSelect } from './OntSelect';

/* =========================
 * 1. SANDBOXED HTML BLOCK
 * ========================= */
export function HtmlBlockView({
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
  const mode = block.props.htmlMode || 'split';
  const height = block.props.htmlHeight || 'medium';
  const [copied, setCopied] = useState(false);

  const heightPx = height === 'compact' ? 170 : height === 'tall' ? 460 : 280;

  const srcDoc = useMemo(() => {
    const raw = block.content || '';
    if (/<!doctype|<html[\s>]/i.test(raw)) return raw;
    const isLight = typeof document !== 'undefined' && ['light', 'paper'].includes(document.documentElement.getAttribute('data-theme') || '');
    const fg = isLight ? '#18181b' : '#ececef';
    return `<!doctype html><html><head><meta charset="utf-8" /><style>html,body{margin:0;padding:8px 4px;font-family:Inter,system-ui,sans-serif;color:${fg};background:transparent;box-sizing:border-box}*{box-sizing:border-box}</style></head><body>${raw}</body></html>`;
  }, [block.content]);

  const handleCopy = () => {
    navigator.clipboard.writeText(block.content || '').catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="my-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60">
        <div className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)]">
          <FileCode2 className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>HTML Widget</span>
          <span className="text-[10px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-input)] text-[var(--ink-muted)]">
            sandboxed
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
            {(
              [
                ['code', Code2, 'Code'],
                ['split', Columns2, 'Split'],
                ['preview', Eye, 'Preview'],
              ] as const
            ).map(([m, Icon, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdate({ props: { ...block.props, htmlMode: m } })}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                  mode === m
                    ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-3 h-3" /> {label}
              </button>
            ))}
          </div>

          <OntSelect
            value={height}
            menuWidth={130}
            onChange={(h) =>
              onUpdate({
                props: {
                  ...block.props,
                  htmlHeight: h as 'compact' | 'medium' | 'tall',
                },
              })
            }
            options={[
              { value: 'compact', label: 'Compact' },
              { value: 'medium', label: 'Medium' },
              { value: 'tall', label: 'Tall' },
            ]}
          />

          <button
            type="button"
            onClick={handleCopy}
            title="Copy HTML"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          {onVisualize ? (
            <button
              type="button"
              onClick={() => onVisualize(`HTML Widget source:\n${(block.content || '').slice(0, 4000)}`)}
              title="Visualize or explain this HTML widget with Ont Ai"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] cursor-pointer"
            >
              <BarChart3 className="w-3 h-3" /> Visuals
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRemove}
            title="Delete HTML block"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        className={`grid ${mode === 'split' ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]' : 'grid-cols-1'}`}
      >
        {mode !== 'preview' ? (
          <textarea
            value={block.content}
            onChange={(e) => onUpdate({ content: e.target.value })}
            spellCheck={false}
            placeholder="<div style='padding:16px'>Hello HTML…</div>"
            style={{ height: `${heightPx}px` }}
            className="w-full p-3 bg-[var(--bg-input)] text-[12.5px] leading-relaxed font-mono-ui text-[var(--ink)] border-0 outline-none resize-y"
          />
        ) : null}

        {mode !== 'code' ? (
          <iframe
            title="HTML block preview"
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            style={{ height: `${heightPx}px` }}
            className="w-full border-0 bg-transparent"
          />
        ) : null}
      </div>
    </div>
  );
}

/* =========================
 * 2. INTERACTIVE FORM BLOCK
 * ========================= */
export function FormBlockView({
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
  const fields: FormField[] = Array.isArray(block.props.formFields) && block.props.formFields.length > 0
    ? block.props.formFields
    : [
        { id: 'name', label: 'Name', type: 'text', placeholder: 'Your name', required: true },
        { id: 'notes', label: 'Response', type: 'textarea', placeholder: 'Write here…' },
      ];
  const submissions: FormSubmission[] = Array.isArray(block.props.formSubmissions)
    ? block.props.formSubmissions
    : [];

  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [editingSchema, setEditingSchema] = useState(false);
  const [showResponses, setShowResponses] = useState(false);
  const [err, setErr] = useState('');

  const updateProps = (patch: Partial<PageBlock['props']>) => {
    onUpdate({ props: { ...block.props, ...patch } });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of fields) {
      if (f.required) {
        const v = values[f.id];
        if (f.type === 'checkbox' ? !v : !String(v || '').trim()) {
          setErr(`"${f.label}" is required.`);
          return;
        }
      }
    }
    setErr('');
    const entry: FormSubmission = {
      id: makeId('sub'),
      submittedAt: new Date().toISOString(),
      values: { ...values },
    };
    updateProps({ formSubmissions: [entry, ...submissions] });
    setValues({});
    setSubmittedNotice(true);
    setShowResponses(true);
    setTimeout(() => setSubmittedNotice(false), 2000);
  };

  const addField = () => {
    const next: FormField = {
      id: makeId('fld'),
      label: `Field ${fields.length + 1}`,
      type: 'text',
      placeholder: '',
    };
    updateProps({ formFields: [...fields, next] });
  };

  const updateField = (idx: number, patch: Partial<FormField>) => {
    updateProps({
      formFields: fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    });
  };

  const removeField = (idx: number) => {
    if (fields.length <= 1) return;
    updateProps({ formFields: fields.filter((_, i) => i !== idx) });
  };

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Submitted At', ...fields.map((f) => f.label)].map(esc).join(',');
    const rows = submissions.map((s) =>
      [new Date(s.submittedAt).toLocaleString(), ...fields.map((f) => s.values[f.id] ?? '')]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(block.props.formTitle || 'form').replace(/[^a-z0-9_-]+/gi, '_')}_responses.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="my-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden max-w-[740px]">
      <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55">
        <div className="flex-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono-ui uppercase tracking-wider text-[var(--accent)] mb-1">
            <ClipboardList className="w-3 h-3" /> Interactive Form
          </div>
          <input
            type="text"
            value={block.props.formTitle || ''}
            onChange={(e) => updateProps({ formTitle: e.target.value })}
            placeholder="Untitled Form"
            className="w-full bg-transparent border-0 text-[16px] font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <input
            type="text"
            value={block.props.formDescription || ''}
            onChange={(e) => updateProps({ formDescription: e.target.value })}
            placeholder="Optional description shown above the fields…"
            className="w-full bg-transparent border-0 text-[12.5px] text-[var(--ink-secondary)] outline-none placeholder:text-[var(--ink-muted)] mt-0.5"
          />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onVisualize ? (
            <button
              type="button"
              onClick={() => {
                const summary = [
                  `Form: ${block.props.formTitle || 'Untitled Form'}`,
                  `Fields: ${fields.map((f) => f.label).join(', ')}`,
                  `Submissions (${submissions.length}):`,
                  ...submissions.slice(0, 40).map((s) => JSON.stringify(s.values)),
                ].join('\n');
                onVisualize(summary);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] cursor-pointer"
              title="Ask Ont Ai to visualize form responses"
            >
              <BarChart3 className="w-3 h-3" /> Visuals
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setEditingSchema((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] border cursor-pointer ${
              editingSchema
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Settings2 className="w-3 h-3" /> Fields
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Delete form"
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {editingSchema ? (
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 flex flex-col gap-2">
          {fields.map((f, idx) => (
            <div key={f.id} className="flex flex-wrap items-center gap-2 text-[12px]">
              <input
                type="text"
                value={f.label}
                onChange={(e) => updateField(idx, { label: e.target.value })}
                className="flex-1 min-w-[140px] input-field rounded px-2 py-1 text-[12px]"
              />
              <select
                value={f.type}
                onChange={(e) => updateField(idx, { type: e.target.value as FormField['type'] })}
                className="input-field rounded px-2 py-1 text-[12px] cursor-pointer"
              >
                <option value="text">Text</option>
                <option value="textarea">Long text</option>
                <option value="email">Email</option>
                <option value="number">Number</option>
                <option value="select">Dropdown</option>
                <option value="checkbox">Checkbox</option>
                <option value="date">Date</option>
              </select>
              {f.type === 'select' ? (
                <input
                  type="text"
                  value={(f.options || []).join(', ')}
                  onChange={(e) =>
                    updateField(idx, {
                      options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="Opt 1, Opt 2, Opt 3"
                  className="w-[160px] input-field rounded px-2 py-1 text-[12px]"
                />
              ) : null}
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(f.required)}
                  onChange={(e) => updateField(idx, { required: e.target.checked })}
                />
                Req
              </label>
              <button
                type="button"
                onClick={() => removeField(idx)}
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addField}
            className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[var(--border-strong)] text-[11.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer mt-1"
          >
            <Plus className="w-3 h-3" /> Add field
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3">
        {fields.map((f) => (
          <div key={f.id} className="flex flex-col gap-1">
            {f.type !== 'checkbox' ? (
              <label className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
                {f.label} {f.required ? <span className="text-[var(--danger)]">*</span> : null}
              </label>
            ) : null}

            {f.type === 'textarea' ? (
              <textarea
                rows={3}
                value={String(values[f.id] || '')}
                placeholder={f.placeholder}
                onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                className="input-field rounded-lg px-3 py-2 text-[13px] resize-y"
              />
            ) : f.type === 'select' ? (
              <select
                value={String(values[f.id] || '')}
                onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                className="input-field rounded-lg px-3 py-2 text-[13px] cursor-pointer"
              >
                <option value="">Select…</option>
                {(f.options || ['Option 1', 'Option 2']).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : f.type === 'checkbox' ? (
              <label className="inline-flex items-center gap-2 text-[13px] text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(values[f.id])}
                  onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.checked }))}
                />
                <span>
                  {f.label} {f.required ? <span className="text-[var(--danger)]">*</span> : null}
                </span>
              </label>
            ) : (
              <input
                type={f.type}
                value={String(values[f.id] || '')}
                placeholder={f.placeholder}
                onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                className="input-field rounded-lg px-3 py-2 text-[13px]"
              />
            )}
          </div>
        ))}

        {err ? <div className="text-[12px] text-[var(--danger)]">{err}</div> : null}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] btn-primary cursor-pointer"
          >
            {submittedNotice ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
            {submittedNotice ? 'Saved!' : 'Submit response'}
          </button>

          <button
            type="button"
            onClick={() => setShowResponses((v) => !v)}
            className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
          >
            {showResponses ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            {submissions.length} {submissions.length === 1 ? 'response' : 'responses'}
          </button>
        </div>
      </form>

      {showResponses ? (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Saved Submissions
            </span>
            {submissions.length > 0 ? (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Download className="w-3 h-3" /> Export CSV
              </button>
            ) : null}
          </div>
          {submissions.length === 0 ? (
            <div className="text-[12px] text-[var(--ink-muted)] py-2">No submissions yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-left text-[var(--ink-muted)]">
                    <th className="py-1.5 pr-3 font-medium">When</th>
                    {fields.map((f) => (
                      <th key={f.id} className="py-1.5 pr-3 font-medium">
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id} className="border-b last:border-b-0 border-[var(--border-subtle)]">
                      <td className="py-1.5 pr-3 text-[var(--ink-muted)] whitespace-nowrap tabular-nums">
                        {new Date(s.submittedAt).toLocaleString()}
                      </td>
                      {fields.map((f) => (
                        <td key={f.id} className="py-1.5 pr-3 text-[var(--ink)] max-w-[200px] truncate">
                          {typeof s.values[f.id] === 'boolean'
                            ? s.values[f.id]
                              ? 'Yes'
                              : 'No'
                            : String(s.values[f.id] || '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
