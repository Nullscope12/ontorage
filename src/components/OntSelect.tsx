import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface OntSelectOption<T extends string = string> {
  value: T;
  label: string;
  desc?: string;
  group?: string;
  badge?: string;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}

interface OntSelectProps<T extends string = string> {
  value: T;
  options: Array<OntSelectOption<T>>;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  triggerClassName?: string;
  menuWidth?: number;
  icon?: React.ReactNode;
  align?: 'left' | 'right';
}

export function OntSelect<T extends string = string>({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Filter options…',
  triggerClassName = '',
  menuWidth,
  icon,
  align = 'left',
}: OntSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.desc || ''} ${o.group || ''} ${o.badge || ''}`.toLowerCase().includes(q)
    );
  }, [options, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.max(menuWidth || 0, Math.min(340, Math.max(rect.width, 180)));
    const rawLeft = align === 'right' ? rect.right - w : rect.left;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rawLeft));
    const spaceBelow = window.innerHeight - rect.bottom;
    const up = spaceBelow < 250 && rect.top > spaceBelow;
    const top = up ? rect.top - 6 : rect.bottom + 6;
    setPos({ top, left, width: w, up });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    if (searchable) setTimeout(() => searchRef.current?.focus(), 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onScroll = () => updatePosition();
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          setQuery('');
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-between gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--border-strong)] px-2.5 py-1 text-[12px] text-[var(--ink)] cursor-pointer disabled:opacity-45 transition-colors outline-none focus:border-[var(--accent)] ${
          open ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]' : ''
        } ${triggerClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate" style={selected?.style}>
          {selected?.icon || icon ? <span className="shrink-0 opacity-85">{selected?.icon || icon}</span> : null}
          <span className="truncate">{selected?.label || placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--accent)]' : ''
          }`}
        />
      </button>

      {open && pos
        ? createPortal(
            <div
              ref={menuRef}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                left: `${pos.left}px`,
                width: `${pos.width}px`,
                top: pos.up ? undefined : `${pos.top}px`,
                bottom: pos.up ? `${window.innerHeight - pos.top}px` : undefined,
                zIndex: 9998,
              }}
              className="ont-dropdown rounded-xl p-1.5 flex flex-col gap-1 max-h-[300px] overflow-hidden animate-in"
            >
              {searchable ? (
                <div className="relative px-0.5 pb-1 border-b border-[var(--border-subtle)] shrink-0">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 -mt-0.5 pointer-events-none" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg pl-7 pr-2 py-1 text-[11.5px] text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              ) : null}

              <div className="overflow-y-auto flex flex-col gap-0.5 pr-0.5">
                {filtered.length === 0 ? (
                  <div className="px-3 py-3 text-center text-[11.5px] text-[var(--ink-muted)]">
                    No matching options
                  </div>
                ) : (
                  filtered.map((opt, idx) => {
                    const active = opt.value === value;
                    const showGroup = opt.group && (idx === 0 || filtered[idx - 1].group !== opt.group);
                    return (
                      <React.Fragment key={`${opt.value}-${idx}`}>
                        {showGroup ? (
                          <div className="px-2 pt-1.5 pb-0.5 text-[9.5px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
                            {opt.group}
                          </div>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            onChange(opt.value);
                            setOpen(false);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {opt.icon ? <span className="shrink-0">{opt.icon}</span> : null}
                            <div className="min-w-0">
                              <div className="text-[12px] font-medium truncate text-[var(--ink)]" style={opt.style}>
                                {opt.label}
                              </div>
                              {opt.desc ? (
                                <div className="text-[10.5px] text-[var(--ink-muted)] truncate">
                                  {opt.desc}
                                </div>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {opt.badge ? (
                              <span className="text-[9.5px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-input)] text-[var(--ink-muted)]">
                                {opt.badge}
                              </span>
                            ) : null}
                            {active ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : null}
                          </div>
                        </button>
                      </React.Fragment>
                    );
                  })
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
