import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  Copy,
  Edit3,
  FilePlus2,
  Presentation,
  FileText,
  ArrowUp,
  ArrowDown,
  Rows3,
  LayoutGrid,
  Sparkles,
  Loader2,
  Send,
} from 'lucide-react';
import type { DeckSlide, DeckSpec, DeckThemeId, SlideLayout } from '../types';
import { api } from '../lib/api';
import { deckToMarkdown, exportDeckToPptx } from '../lib/exportPptx';
import { VisualCanvasBlock } from './VisualCanvasBlock';
import { OntSelect } from './OntSelect';

const DECK_THEMES: Record<DeckThemeId, { label: string; bg: string; card: string; ink: string; muted: string; accent: string }> = {
  dark_studio: { label: 'Dark Studio', bg: '#141418', card: '#1f1f27', ink: '#f3f3f6', muted: '#9b9ba8', accent: '#e8a84b' },
  warm_editorial: { label: 'Warm Editorial', bg: '#faf6ee', card: '#efe8d9', ink: '#261e14', muted: '#6c5d48', accent: '#b87014' },
  midnight_pitch: { label: 'Midnight Pitch', bg: '#0c1322', card: '#16223c', ink: '#e7f0ff', muted: '#92a9cd', accent: '#60a5fa' },
  clean_light: { label: 'Clean Light', bg: '#ffffff', card: '#f4f4f6', ink: '#18181b', muted: '#63636d', accent: '#2563eb' },
  emerald_exec: { label: 'Emerald Executive', bg: '#0b1612', card: '#132720', ink: '#e6f5ee', muted: '#84b5a0', accent: '#34d399' },
  sunset_creator: { label: 'Sunset Creator', bg: '#1b0f17', card: '#2c1925', ink: '#fbeff4', muted: '#be93a8', accent: '#f472b6' },
};

export function DeckBlockView({
  data,
  onChange,
  onInsertIntoPage,
  onRemove,
}: {
  data: DeckSpec;
  onChange?: (next: DeckSpec) => void;
  onInsertIntoPage?: (spec: DeckSpec) => void;
  onRemove?: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'slides' | 'gamma'>('slides');
  const [presenting, setPresenting] = useState(false);
  const [presentElapsed, setPresentElapsed] = useState(0);
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [inserted, setInserted] = useState(false);
  const [gSlidesTip, setGSlidesTip] = useState(false);
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineMsg, setRefineMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const runRefine = async (instOverride?: string) => {
    const inst = (instOverride ?? refineText).trim();
    if (!inst || !onChange || refining) return;
    setRefining(true);
    setRefineMsg(null);
    try {
      const res = await api.refineAiArtifact({
        mode: 'deck',
        currentSpec: data,
        instruction: inst,
      });
      if (res.artifact?.kind === 'deck' && res.artifact.data) {
        onChange(res.artifact.data as DeckSpec);
        setRefineText('');
        setRefineMsg({ kind: 'ok', text: res.modeUsed === 'instant' ? 'Updated instantly' : `Refined via ${res.modelName}` });
        window.setTimeout(() => setRefineMsg(null), 2200);
      }
    } catch (err) {
      setRefineMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Refine failed' });
    } finally {
      setRefining(false);
    }
  };

  const triggerInsert = () => {
    if (!onInsertIntoPage) return;
    onInsertIntoPage(data);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  useEffect(() => {
    if (!presenting) {
      setPresentElapsed(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => setPresentElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [presenting]);

  const slides = data.slides || [];
  const safeIdx = Math.min(idx, Math.max(0, slides.length - 1));
  const slide = slides[safeIdx];
  const t = DECK_THEMES[data.theme] || DECK_THEMES.dark_studio;

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresenting(false);
      else if (e.key === 'ArrowRight' || e.key === ' ') setIdx((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, slides.length]);

  const updateSlide = (patch: Partial<DeckSlide>) => {
    if (!onChange) return;
    onChange({
      ...data,
      slides: slides.map((s, i) => (i === safeIdx ? { ...s, ...patch } : s)),
    });
  };

  const addSlide = () => {
    if (!onChange) return;
    const next: DeckSlide = {
      id: `sl_${Date.now()}`,
      layout: 'bullets',
      title: 'New Slide',
      bullets: ['Key takeaway #1', 'Key takeaway #2'],
      speakerNotes: '',
    };
    onChange({ ...data, slides: [...slides.slice(0, safeIdx + 1), next, ...slides.slice(safeIdx + 1)] });
    setIdx(safeIdx + 1);
  };

  const duplicateSlide = () => {
    if (!onChange || !slide) return;
    const clone: DeckSlide = { ...JSON.parse(JSON.stringify(slide)), id: `sl_${Date.now()}` };
    onChange({ ...data, slides: [...slides.slice(0, safeIdx + 1), clone, ...slides.slice(safeIdx + 1)] });
    setIdx(safeIdx + 1);
  };

  const deleteSlide = () => {
    if (!onChange || slides.length <= 1) return;
    onChange({ ...data, slides: slides.filter((_, i) => i !== safeIdx) });
    setIdx(Math.max(0, safeIdx - 1));
  };

  const moveSlide = (dir: -1 | 1) => {
    if (!onChange) return;
    const target = safeIdx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [moved] = next.splice(safeIdx, 1);
    next.splice(target, 0, moved);
    onChange({ ...data, slides: next });
    setIdx(target);
  };

  const handleExportPptx = async (forGoogleSlides = false) => {
    setExporting(true);
    try {
      await exportDeckToPptx(data);
      if (forGoogleSlides) {
        setGSlidesTip(true);
        window.open('https://slides.new', '_blank', 'noopener,noreferrer');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleExportMd = () => {
    const blob = new Blob([deckToMarkdown(data)], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(data.title || 'deck').replace(/[^a-z0-9_-]+/gi, '_')}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!slide) return null;

  const renderSlideContent = (s: DeckSlide, isThumb = false, slideNum = safeIdx) => (
    <div
      className="w-full h-full flex flex-col justify-between relative overflow-hidden"
      style={{
        backgroundColor: t.bg,
        color: t.ink,
        padding: isThumb ? '8%' : '5% 6%',
      }}
    >
      <div className="absolute inset-x-0 top-0" style={{ height: isThumb ? '3px' : '5px', backgroundColor: t.accent }} />
      {/* Gamma-style subtle geometric glow orb backdrop */}
      {!isThumb ? (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 w-[320px] h-[320px] rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: t.accent }}
        />
      ) : null}

      {s.layout === 'title' ? (
        <div className="relative z-10 flex-1 flex flex-col justify-center gap-2">
          {s.kicker ? (
            <div style={{ color: t.accent, fontSize: isThumb ? '6px' : '11px', letterSpacing: '0.16em' }} className="font-bold uppercase">
              {s.kicker}
            </div>
          ) : null}
          <div style={{ fontSize: isThumb ? '11px' : 'clamp(22px, 3vw, 38px)', lineHeight: 1.12 }} className="font-bold tracking-tight">
            {s.title}
          </div>
          {s.subtitle ? (
            <div style={{ color: t.muted, fontSize: isThumb ? '7px' : 'clamp(12px, 1.4vw, 18px)' }} className="mt-1">
              {s.subtitle}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-2 min-h-0">
          <div>
            {s.kicker && !isThumb ? (
              <div style={{ color: t.accent, fontSize: '10px', letterSpacing: '0.14em' }} className="font-bold uppercase mb-0.5">
                {s.kicker}
              </div>
            ) : null}
            <div style={{ fontSize: isThumb ? '9px' : 'clamp(16px, 2.2vw, 26px)', lineHeight: 1.18 }} className="font-bold truncate">
              {s.title}
            </div>
            {s.subtitle && !isThumb ? (
              <div style={{ color: t.muted, fontSize: '12.5px' }} className="mt-0.5 truncate">
                {s.subtitle}
              </div>
            ) : null}
          </div>

          {!isThumb ? (
            <div className="flex-1 min-h-0 flex flex-col justify-center">
              {s.layout === 'two_column' && s.columns?.length ? (
                <div className="grid grid-cols-2 gap-3 h-full max-h-[260px]">
                  {s.columns.slice(0, 2).map((c, ci) => (
                    <div key={ci} className="rounded-xl p-3.5 flex flex-col gap-1.5 overflow-hidden" style={{ backgroundColor: t.card }}>
                      <div className="font-bold text-[13.5px]" style={{ color: t.accent }}>{c.heading}</div>
                      <ul className="m-0 pl-4 text-[12px] flex flex-col gap-1 leading-snug">
                        {(c.items || []).map((x, xi) => <li key={xi}>{x}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : s.layout === 'stats' && s.stats?.length ? (
                <div className={`grid gap-3 ${s.stats.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                  {s.stats.slice(0, 4).map((st, si) => (
                    <div key={si} className="rounded-xl p-3.5 flex flex-col justify-between" style={{ backgroundColor: t.card }}>
                      <div className="text-[11px]" style={{ color: t.muted }}>{st.label}</div>
                      <div className="text-[24px] font-bold mt-2 leading-none" style={{ color: t.accent }}>{st.value}</div>
                      {st.delta ? <div className="text-[11px] font-semibold mt-2">{st.delta}</div> : null}
                    </div>
                  ))}
                </div>
              ) : s.layout === 'table' && s.table?.length ? (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: t.muted + '44' }}>
                  <table className="w-full border-collapse text-[11.5px]">
                    <tbody>
                      {s.table.map((r, ri) => (
                        <tr key={ri} style={{ backgroundColor: ri === 0 ? t.card : 'transparent', color: ri === 0 ? t.accent : t.ink }}>
                          {r.map((cell, ci) => (
                            <td key={ci} className="px-2.5 py-1.5 border-b border-r last:border-r-0" style={{ borderColor: t.muted + '33', fontWeight: ri === 0 ? 700 : 400 }}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : s.layout === 'quote' && s.quote ? (
                <div className="px-4">
                  <div className="text-[20px] italic leading-relaxed">“{s.quote.text}”</div>
                  {s.quote.author ? <div className="text-[13px] font-bold mt-3" style={{ color: t.accent }}>— {s.quote.author}</div> : null}
                </div>
              ) : s.layout === 'timeline' && s.bullets?.length ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {s.bullets.slice(0, 4).map((b, bi) => (
                    <div key={bi} className="rounded-xl p-3 flex flex-col gap-1.5" style={{ backgroundColor: t.card }}>
                      <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ backgroundColor: t.accent, color: t.bg }}>
                        {bi + 1}
                      </div>
                      <div className="text-[11.5px] leading-snug">{b}</div>
                    </div>
                  ))}
                </div>
              ) : s.layout === 'visual' && s.visual ? (
                <div className="flex-1 min-h-0 overflow-hidden scale-[0.94] origin-top-left">
                  <VisualCanvasBlock data={s.visual} compact />
                </div>
              ) : (
                <ul className="m-0 pl-5 text-[14px] flex flex-col gap-2 leading-relaxed">
                  {(s.bullets || []).map((b, bi) => <li key={bi}>{b}</li>)}
                </ul>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1 mt-1">
              <div className="h-1 w-3/4 rounded" style={{ backgroundColor: t.muted, opacity: 0.45 }} />
              <div className="h-1 w-1/2 rounded" style={{ backgroundColor: t.muted, opacity: 0.3 }} />
            </div>
          )}
        </div>
      )}

      {!isThumb ? (
        <div className="relative z-10 flex items-center justify-between text-[9.5px] opacity-60 pt-1">
          <span>{data.title}</span>
          <span className="font-mono-ui">{slideNum + 1} / {slides.length}</span>
        </div>
      ) : null}
    </div>
  );

  const stage = (
    <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-[var(--border-strong)] shadow-md">
      {renderSlideContent(slide)}
    </div>
  );

  if (presenting) {
    const mins = String(Math.floor(presentElapsed / 60)).padStart(2, '0');
    const secs = String(presentElapsed % 60).padStart(2, '0');
    const nextSlide = slides[safeIdx + 1];
    return (
      <div className="print-hide fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-full max-w-[1220px] flex items-center justify-between text-white/80 text-[13px]">
          <span className="font-semibold">{data.title} — Slide {safeIdx + 1} / {slides.length}</span>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-white/10 font-mono-ui text-[11.5px] tabular-nums">{mins}:{secs}</span>
            <button type="button" onClick={() => setIdx((i) => Math.max(0, i - 1))} className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer">Prev</button>
            <button type="button" onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))} className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer">Next</button>
            <button type="button" onClick={() => setPresenting(false)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer">
              <Minimize2 className="w-3.5 h-3.5" /> Exit
            </button>
          </div>
        </div>
        <div className="w-full max-w-[1220px]">{stage}</div>
        <div className="w-full max-w-[1220px] grid grid-cols-1 md:grid-cols-[1fr_200px] gap-3 items-stretch">
          <div className="px-4 py-2.5 rounded-xl bg-white/10 text-white/85 text-[12.5px]">
            <strong className="text-[var(--accent)] mr-2">Speaker Notes:</strong>
            {slide.speakerNotes || 'No speaker notes for this slide.'}
          </div>
          {nextSlide ? (
            <button
              type="button"
              onClick={() => setIdx(safeIdx + 1)}
              className="rounded-xl bg-white/5 border border-white/15 p-2 text-left hover:bg-white/10 cursor-pointer flex flex-col gap-1"
            >
              <span className="text-[9.5px] uppercase tracking-wider text-white/55">Up Next</span>
              <span className="text-[11.5px] text-white/90 font-medium truncate">{nextSlide.title}</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="my-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden max-w-[880px]">
      {/* Toolbar */}
      <div className="print-hide px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Presentation className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-[12.5px] font-semibold text-[var(--ink)] truncate">{data.title}</span>
          {onChange ? (
            <OntSelect
              value={data.theme}
              menuWidth={195}
              onChange={(tk) => onChange({ ...data, theme: tk as DeckThemeId })}
              options={(Object.keys(DECK_THEMES) as DeckThemeId[]).map((tk) => ({
                value: tk,
                label: DECK_THEMES[tk].label,
                icon: (
                  <span
                    className="w-3 h-3 rounded-full border border-white/25 inline-block"
                    style={{ background: `linear-gradient(135deg, ${DECK_THEMES[tk].bg} 45%, ${DECK_THEMES[tk].accent} 55%)` }}
                  />
                ),
              }))}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div className="inline-flex p-0.5 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)] mr-1">
            <button
              type="button"
              onClick={() => setViewMode('slides')}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] cursor-pointer ${
                viewMode === 'slides' ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium' : 'text-[var(--ink-muted)]'
              }`}
              title="16:9 Slide Deck View"
            >
              <LayoutGrid className="w-3 h-3" /> Slides
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gamma')}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] cursor-pointer ${
                viewMode === 'gamma' ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium' : 'text-[var(--ink-muted)]'
              }`}
              title="Gamma-style Vertical Scrollable Cards"
            >
              <Rows3 className="w-3 h-3" /> Cards
            </button>
          </div>
          {onChange ? (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                editing ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              <Edit3 className="w-3 h-3" /> Edit
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
            title="Full-screen presenter mode with speaker notes"
          >
            <Maximize2 className="w-3 h-3" /> Present
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExportPptx(false)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] btn-primary cursor-pointer"
            title="Download real editable PowerPoint (.pptx)"
          >
            <Download className="w-3 h-3" /> {exporting ? 'Building…' : 'PPTX'}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExportPptx(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
            title="Downloads .pptx and opens Google Slides — choose File > Open > Upload"
          >
            <ExternalLink className="w-3 h-3" /> Google Slides
          </button>
          <button type="button" onClick={handleExportMd} title="Export Markdown script" className="p-1 rounded-md border border-[var(--border-subtle)] text-[var(--ink-secondary)] cursor-pointer">
            <FileText className="w-3 h-3" />
          </button>
          {onInsertIntoPage ? (
            <button type="button" onClick={triggerInsert} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-[var(--accent)]/50 text-[var(--accent)] bg-[var(--accent-soft)] cursor-pointer">
              <FilePlus2 className="w-3 h-3" /> {inserted ? 'Inserted' : 'Insert'}
            </button>
          ) : null}
          {onRemove ? (
            <button type="button" onClick={onRemove} className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer">
              <Trash2 className="w-3 h-3" />
            </button>
          ) : null}
        </div>
      </div>

      {gSlidesTip ? (
        <div className="px-3 py-1.5 bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] flex items-center justify-between">
          <span>Downloaded editable <strong>.pptx</strong>! In Google Slides, click <strong>File → Open → Upload</strong> to import it natively.</span>
          <button type="button" onClick={() => setGSlidesTip(false)} className="cursor-pointer px-1">×</button>
        </div>
      ) : null}

      {/* Main Stage (Slides mode OR Gamma scrollable multi-card stack) */}
      {viewMode === 'gamma' ? (
        <div className="p-4 flex flex-col gap-4 max-h-[780px] overflow-y-auto">
          {slides.map((sl, si) => (
            <div
              key={sl.id}
              onClick={() => setIdx(si)}
              className={`rounded-2xl overflow-hidden border-2 shadow-lg aspect-[16/9] shrink-0 cursor-pointer transition-all ${
                si === safeIdx ? 'border-[var(--accent)]' : 'border-[var(--border-strong)] hover:border-[var(--accent)]/60'
              }`}
            >
              {renderSlideContent(sl, false, si)}
            </div>
          ))}
          {onChange ? (
            <button
              type="button"
              onClick={addSlide}
              className="py-3 rounded-xl border border-dashed border-[var(--border-strong)] text-[12px] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Card / Slide
            </button>
          ) : null}
        </div>
      ) : (
      <div className="p-3.5 flex flex-col gap-3">
        {stage}

        {/* Nav + Filmstrip */}
        <div className="print-hide flex items-center gap-2">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-35 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto py-0.5">
            {slides.map((sl, si) => (
              <button
                key={sl.id}
                type="button"
                onClick={() => setIdx(si)}
                className={`w-[88px] aspect-[16/9] rounded-md overflow-hidden border-2 shrink-0 cursor-pointer ${
                  si === safeIdx ? 'border-[var(--accent)]' : 'border-[var(--border-subtle)] opacity-75 hover:opacity-100'
                }`}
              >
                {renderSlideContent(sl, true)}
              </button>
            ))}
            {onChange ? (
              <button
                type="button"
                onClick={addSlide}
                title="Add new slide"
                className="w-[54px] aspect-[16/9] rounded-md border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            disabled={safeIdx === slides.length - 1}
            onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-35 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Slide Editor */}
        {editing && onChange ? (
          <div className="print-hide p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 flex flex-col gap-2 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--ink)]">Slide {safeIdx + 1}</span>
                <OntSelect
                  value={slide.layout}
                  menuWidth={165}
                  onChange={(ly) => updateSlide({ layout: ly as SlideLayout })}
                  options={(['title', 'bullets', 'two_column', 'stats', 'timeline', 'table', 'quote', 'visual', 'summary'] as SlideLayout[]).map((ly) => ({
                    value: ly,
                    label: ly.replace('_', ' '),
                  }))}
                />
              </div>
              <div className="flex items-center gap-1">
                <button type="button" disabled={safeIdx === 0} onClick={() => moveSlide(-1)} className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 cursor-pointer" title="Move slide up"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" disabled={safeIdx >= slides.length - 1} onClick={() => moveSlide(1)} className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 cursor-pointer" title="Move slide down"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={duplicateSlide} className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer" title="Duplicate slide"><Copy className="w-3.5 h-3.5" /></button>
                <button type="button" disabled={slides.length <= 1} onClick={deleteSlide} className="p-1 rounded hover:bg-red-500/10 text-[var(--danger)] disabled:opacity-35 cursor-pointer" title="Delete slide"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <input type="text" value={slide.title} onChange={(e) => updateSlide({ title: e.target.value })} placeholder="Slide title" className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px]" />
            <input type="text" value={slide.subtitle || ''} onChange={(e) => updateSlide({ subtitle: e.target.value })} placeholder="Subtitle (optional)" className="input-field rounded-lg px-2.5 py-1.5 text-[12px]" />
            {(slide.layout === 'bullets' || slide.layout === 'timeline' || slide.layout === 'summary') ? (
              <textarea
                rows={4}
                value={(slide.bullets || []).join('\n')}
                onChange={(e) => updateSlide({ bullets: e.target.value.split('\n').filter(Boolean) })}
                placeholder="One bullet per line…"
                className="input-field rounded-lg px-2.5 py-1.5 text-[12px] resize-y"
              />
            ) : null}
            <textarea
              rows={2}
              value={slide.speakerNotes || ''}
              onChange={(e) => updateSlide({ speakerNotes: e.target.value })}
              placeholder="Speaker notes (shown in Presenter Mode & exported to PPTX)…"
              className="input-field rounded-lg px-2.5 py-1.5 text-[11.5px] resize-y"
            />
          </div>
        ) : null}
      </div>
      )}

      {/* In-Place Refine Bar for Slide Decks */}
      {onChange ? (
        <div className="print-hide px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <input
              type="text"
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runRefine();
                }
              }}
              placeholder="Refine deck in place… (e.g. make slides punchier, add a risks slide, switch to midnight theme)"
              className="flex-1 input-field rounded-lg px-2.5 py-1 text-[11.5px] min-w-0"
            />
            <button
              type="button"
              disabled={refining || !refineText.trim()}
              onClick={() => runRefine()}
              className="px-2.5 py-1 rounded-lg text-[11px] btn-primary cursor-pointer disabled:opacity-45 shrink-0 inline-flex items-center gap-1"
            >
              {refining ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Refine
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {['Make more concise', 'Executive tone', 'Theme midnight', 'Add next steps slide'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={refining}
                  onClick={() => runRefine(chip)}
                  className="px-1.5 py-0.5 rounded-full text-[10px] border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/50 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
            {refineMsg ? (
              <span className={`text-[10.5px] font-medium ${refineMsg.kind === 'err' ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                {refineMsg.text}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Bottom Action Bar for reliable one-click Insert */}
      {onInsertIntoPage ? (
        <div className="print-hide px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--ink-muted)] truncate">
            {slides.length} slide{slides.length === 1 ? '' : 's'} · ready to insert
          </span>
          <button
            type="button"
            onClick={triggerInsert}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            {inserted ? 'Inserted into Page!' : 'Insert Deck into Page'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
