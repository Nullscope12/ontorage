import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

const STORAGE_KEY = 'ontorage:ont-ai-bubble-pos-v4';
const SIZE = 54;
const MARGIN = 14;

function clampPos(x: number, y: number) {
  const maxX = Math.max(MARGIN, window.innerWidth - SIZE - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - SIZE - MARGIN);
  return {
    x: Math.min(Math.max(MARGIN, x), maxX),
    y: Math.min(Math.max(MARGIN, y), maxY),
  };
}

interface OntAiBubbleProps {
  open: boolean;
  onToggle: () => void;
}

export function OntAiBubble({ open, onToggle }: OntAiBubbleProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        return clampPos(saved.x, saved.y);
      }
    } catch {
      // ignore
    }
    return clampPos(window.innerWidth - SIZE - 26, window.innerHeight - SIZE - 28);
  });
  const [dragging, setDragging] = useState(false);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => setPos((p) => clampPos(p.x, p.y));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      curX: pos.x,
      curY: pos.y,
      moved: false,
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    const next = clampPos(d.origX + dx, d.origY + dy);
    d.curX = next.x;
    d.curY = next.y;
    setPos(next);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!d) return;
    if (d.moved) {
      const next = clampPos(d.curX, d.curY);
      setPos(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    } else {
      onToggle();
    }
  };

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${SIZE}px`,
        height: `${SIZE}px`,
        touchAction: 'none',
      }}
      title="Ont Ai — click to open, drag anywhere (Alt+Space / Ctrl+J)"
      aria-label="Toggle Ont Ai side panel"
      className={`print-hide fixed z-40 rounded-full flex items-center justify-center select-none border transition-transform ${
        dragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
      } ${
        open
          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent shadow-[0_12px_32px_-8px_rgba(232,168,75,0.65)]'
          : 'bg-[var(--bg-elevated)] text-[var(--accent)] border-[var(--border-strong)] shadow-[0_12px_34px_-10px_rgba(0,0,0,0.65)] hover:border-[var(--accent)]'
      }`}
    >
      <div className="flex flex-col items-center justify-center leading-none">
        <Sparkles className="w-4.5 h-4.5" />
        <span className="text-[8.5px] font-bold tracking-wider uppercase mt-0.5">Ont</span>
      </div>
    </button>
  );
}
