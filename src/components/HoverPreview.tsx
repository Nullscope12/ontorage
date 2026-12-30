import React, { useRef, useState } from 'react';

interface HoverHintProps {
  title: string;
  desc?: string;
  shortcut?: string;
  badge?: string;
  side?: 'right' | 'top' | 'bottom';
  children: React.ReactNode;
}

export function HoverHint({
  title,
  desc,
  shortcut,
  badge,
  side = 'right',
  children,
}: HoverHintProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const timerRef = useRef<number | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const show = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const target = (hostRef.current?.firstElementChild as HTMLElement | null) || hostRef.current;
      const r = target?.getBoundingClientRect();
      if (!r || (r.width === 0 && r.height === 0)) return;
      if (side === 'right') {
        setCoords({ x: Math.min(window.innerWidth - 260, r.right + 10), y: Math.min(window.innerHeight - 100, r.top) });
      } else if (side === 'bottom') {
        setCoords({ x: Math.min(window.innerWidth - 260, Math.max(10, r.left)), y: Math.min(window.innerHeight - 90, r.bottom + 8) });
      } else {
        setCoords({ x: Math.min(window.innerWidth - 260, Math.max(10, r.left)), y: Math.max(10, r.top - 72) });
      }
      setOpen(true);
    }, 380);
  };

  const hide = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setOpen(false);
  };

  return (
    <div ref={hostRef} onMouseEnter={show} onMouseLeave={hide} onMouseDown={hide} className="contents">
      {children}
      {open ? (
        <div
          style={{ left: `${coords.x}px`, top: `${coords.y}px` }}
          className="print-hide fixed z-[90] pointer-events-none max-w-[240px] px-3 py-2 rounded-xl surface-elevated text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--ink)] truncate">{title}</span>
            {shortcut ? (
              <kbd className="text-[10px] font-mono-ui px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-muted)] shrink-0">
                {shortcut}
              </kbd>
            ) : null}
          </div>
          {desc ? (
            <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5 leading-snug line-clamp-2">
              {desc}
            </div>
          ) : null}
          {badge ? (
            <div className="text-[10px] font-mono-ui text-[var(--ink-muted)] mt-1">
              {badge}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
