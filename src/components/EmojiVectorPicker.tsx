import React, { useEffect, useRef, useState } from 'react';
import {
  Star,
  Rocket,
  Zap,
  CheckCircle2,
  Flame,
  Lightbulb,
  Target,
  Heart,
  Flag,
  Lock,
  Bookmark,
  Sparkles,
  Code2,
  Database,
  Cloud,
  Globe,
  Shield,
  TrendingUp,
  Award,
  AlertTriangle,
} from 'lucide-react';

export const POPULAR_EMOJIS = [
  '✨', '🚀', '🔥', '💡', '🎯', '✅', '📌', '📋', '📝', '📚',
  '🧠', '⚡', '💎', '🎨', '🎬', '🎥', '🎵', '📸', '💻', '🛠️',
  '⚙️', '🔒', '🔑', '🌍', '☁️', '📊', '📈', '💰', '🏆', '🎉',
  '❤️', '👍', '🙌', '👀', '🤔', '⚠️', '❌', '⏳', '🗓️', '⏰',
  '🔗', '📂', '🏷️', '💬', '📣', '🧪', '🧩', '🧭', '🌟', '☕',
  '🌙', '☀️', '🌲', '🌊', '🦋', '🤖', '👾', '🎮', '✍️', '📎',
];

export const INLINE_VECTORS: Record<string, { label: string; Icon: React.FC<{ className?: string }> }> = {
  star: { label: 'Star', Icon: Star },
  rocket: { label: 'Rocket', Icon: Rocket },
  zap: { label: 'Zap', Icon: Zap },
  check: { label: 'Check', Icon: CheckCircle2 },
  flame: { label: 'Flame', Icon: Flame },
  bulb: { label: 'Idea', Icon: Lightbulb },
  target: { label: 'Target', Icon: Target },
  heart: { label: 'Heart', Icon: Heart },
  flag: { label: 'Flag', Icon: Flag },
  lock: { label: 'Lock', Icon: Lock },
  bookmark: { label: 'Bookmark', Icon: Bookmark },
  sparkles: { label: 'Sparkles', Icon: Sparkles },
  code: { label: 'Code', Icon: Code2 },
  db: { label: 'Database', Icon: Database },
  cloud: { label: 'Cloud', Icon: Cloud },
  globe: { label: 'Globe', Icon: Globe },
  shield: { label: 'Shield', Icon: Shield },
  trend: { label: 'Growth', Icon: TrendingUp },
  award: { label: 'Award', Icon: Award },
  alert: { label: 'Alert', Icon: AlertTriangle },
};

export function EmojiVectorPicker({
  onPick,
  onClose,
}: {
  onPick: (token: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'emoji' | 'vector'>('emoji');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const t = window.setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.preventDefault()}
      className="w-[300px] p-2 rounded-xl surface-elevated flex flex-col gap-2 z-50"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
        <div className="inline-flex gap-1">
          <button
            type="button"
            onClick={() => setTab('emoji')}
            className={`px-2 py-0.5 rounded text-[11.5px] font-medium cursor-pointer ${
              tab === 'emoji' ? 'bg-[var(--bg-active)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            Emojis
          </button>
          <button
            type="button"
            onClick={() => setTab('vector')}
            className={`px-2 py-0.5 rounded text-[11.5px] font-medium cursor-pointer ${
              tab === 'vector' ? 'bg-[var(--bg-active)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            Vectors
          </button>
        </div>
        <button type="button" onClick={onClose} className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer px-1">
          ×
        </button>
      </div>
      {tab === 'emoji' ? (
        <div className="grid grid-cols-10 gap-0.5 max-h-[180px] overflow-y-auto">
          {POPULAR_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => onPick(em)}
              className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center text-[16px] cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1 max-h-[180px] overflow-y-auto">
          {Object.entries(INLINE_VECTORS).map(([key, { label, Icon }]) => (
            <button
              key={key}
              type="button"
              title={label}
              onClick={() => onPick(`[vec:${key}]`)}
              className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--accent)] flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] text-[var(--ink-muted)]">{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
