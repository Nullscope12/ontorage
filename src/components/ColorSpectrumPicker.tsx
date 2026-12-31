import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pipette } from 'lucide-react';

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const m = String(hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return { h: 36, s: 0.68, v: 0.91 };
  const intVal = parseInt(m[1], 16);
  const r = ((intVal >> 16) & 255) / 255;
  const g = ((intVal >> 8) & 255) / 255;
  const b = (intVal & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

interface ColorSpectrumPickerProps {
  value?: string;
  onChange: (hex: string) => void;
  title?: string;
  size?: 'sm' | 'md';
  onOpenChange?: (open: boolean) => void;
}

export function ColorSpectrumPicker({
  value = '#e8a84b',
  onChange,
  title = 'Pick custom color from spectrum',
  size = 'sm',
  onOpenChange,
}: ColorSpectrumPickerProps) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value.startsWith('#') ? value : '#e8a84b');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const svRef = useRef<HTMLDivElement | null>(null);
  const draggingSvRef = useRef(false);

  const toggle = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (value && /^#[0-9a-f]{6}$/i.test(value)) {
      setHexDraft(value);
      setHsv(hexToHsv(value));
    }
  }, [value]);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const w = 228;
    const h = 236;
    const left = Math.max(10, Math.min(window.innerWidth - w - 10, r.left + r.width / 2 - w / 2));
    const top = r.bottom + 8 + h > window.innerHeight ? Math.max(10, r.top - h - 8) : r.bottom + 8;
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || popRef.current?.contains(target)) return;
      toggle(false);
    };
    const onMove = (e: PointerEvent) => {
      if (!draggingSvRef.current || !svRef.current) return;
      const r = svRef.current.getBoundingClientRect();
      const s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
      setHsv((prev) => {
        const next = { ...prev, s, v };
        const hx = hsvToHex(next.h, next.s, next.v);
        setHexDraft(hx);
        onChange(hx);
        return next;
      });
    };
    const onUp = () => {
      draggingSvRef.current = false;
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const updateSvAt = (clientX: number, clientY: number) => {
    if (!svRef.current) return;
    const r = svRef.current.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - r.top) / r.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    const hx = hsvToHex(next.h, next.s, next.v);
    setHexDraft(hx);
    onChange(hx);
  };

  const applyHex = (raw: string) => {
    setHexDraft(raw);
    const cleaned = raw.trim();
    if (/^#[0-9a-f]{6}$/i.test(cleaned)) {
      setHsv(hexToHsv(cleaned));
      onChange(cleaned);
    }
  };

  const dim = size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          toggle(!open);
        }}
        className={`${dim} rounded-full cursor-pointer border border-white/35 shrink-0 transition-transform hover:scale-110 flex items-center justify-center ${
          open ? 'ring-2 ring-[var(--accent)] scale-110' : ''
        }`}
        style={{
          background:
            'conic-gradient(from 0deg, #ff4d4d, #facc15, #4ade80, #38bdf8, #818cf8, #f472b6, #ff4d4d)',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white/90 shadow-sm" />
      </button>

      {open && pos
        ? createPortal(
            <div
              ref={popRef}
              data-color-spectrum-portal="true"
              onMouseDown={(e) => {
                if ((e.target as HTMLElement).tagName !== 'INPUT') {
                  e.preventDefault();
                }
                e.stopPropagation();
              }}
              style={{ position: 'fixed', top: `${pos.top}px`, left: `${pos.left}px`, width: '228px', zIndex: 9999 }}
              className="print-hide ont-dropdown rounded-2xl p-2.5 flex flex-col gap-2.5 animate-in select-none"
            >
              {/* 2D Saturation / Brightness Spectrum Pad */}
              <div
                ref={svRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  draggingSvRef.current = true;
                  updateSvAt(e.clientX, e.clientY);
                }}
                style={{
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                  backgroundImage:
                    'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
                }}
                className="relative w-full h-[136px] rounded-xl cursor-crosshair overflow-hidden border border-white/15"
              >
                <span
                  style={{
                    left: `${hsv.s * 100}%`,
                    top: `${(1 - hsv.v) * 100}%`,
                    backgroundColor: hexDraft,
                  }}
                  className="pointer-events-none absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)]"
                />
              </div>

              {/* Hue Spectrum Slider */}
              <input
                type="range"
                min={0}
                max={360}
                value={Math.round(hsv.h)}
                onChange={(e) => {
                  const h = Number(e.target.value);
                  const next = { ...hsv, h };
                  setHsv(next);
                  const hx = hsvToHex(next.h, next.s, next.v);
                  setHexDraft(hx);
                  onChange(hx);
                }}
                className="w-full h-3 rounded-full appearance-none cursor-pointer outline-none"
                style={{
                  background:
                    'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                }}
              />

              {/* Hex Input + Swatch + Native Eyedropper */}
              <div className="flex items-center gap-1.5">
                <span
                  className="w-6 h-6 rounded-lg border border-white/25 shrink-0"
                  style={{ backgroundColor: hexDraft }}
                />
                <input
                  type="text"
                  value={hexDraft}
                  onChange={(e) => applyHex(e.target.value)}
                  className="flex-1 min-w-0 input-field rounded-lg px-2 py-1 text-[11.5px] font-mono-ui"
                  placeholder="#e8a84b"
                />
                <button
                  type="button"
                  title="Eyedropper / Apply"
                  onClick={async () => {
                    const win = window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };
                    if (win.EyeDropper) {
                      try {
                        const res = await new win.EyeDropper().open();
                        if (res?.sRGBHex) applyHex(res.sRGBHex);
                      } catch {
                        // cancelled
                      }
                    } else {
                      onChange(hexDraft);
                      toggle(false);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
